import { get, set, update } from "idb-keyval";
import { defaultSettings, seed } from "./seed.js";
import {
  assign,
  buildAnalytics,
  bulkUpdateStatus,
  collectFollowUps,
  completeFollowUp,
  createCampaign,
  createTelecaller,
  importRows,
  queryEvents,
  queryLeads,
  requestPasswordReset,
  scheduleFollowUp,
  setTelecallerActive,
  submitUpdate,
  toggleCampaign,
  unassignLeads,
  updateLeadDetails,
  updateSettings,
  updateTelecaller,
} from "./model.js";

const DB_KEY = "relay-v1";
const SESSION_KEY = "relay-session-v1";

export function normalizeDb(db) {
  if (!db) return seed();
  if (!db.settings) db.settings = defaultSettings();
  if (!db.settings.statuses?.length)
    db.settings.statuses = defaultSettings().statuses;
  if (!db.settings.leadSources?.length)
    db.settings.leadSources = defaultSettings().leadSources;
  if (!db.admin.id) db.admin.id = "ADM-001";
  if (!db.admin.role) db.admin.role = "admin";

  const campaignsMap = Object.fromEntries(
    (db.campaigns || []).map((c) => [c.id, c]),
  );
  for (const l of db.leads || []) {
    if (!l.updated) l.updated = l.last || l.created;
    if (!l.source) l.source = campaignsMap[l.campaign]?.name || "";
    if (!l.extra) l.extra = {};
    if (!Array.isArray(l.follow)) l.follow = [];
  }
  for (let i = 0; i < (db.imports || []).length; i++) {
    const imp = db.imports[i];
    if (!imp.id) imp.id = "IMP-" + (1001 + i);
    if (!imp.batchName)
      imp.batchName = imp.file?.replace(/\.[^.]+$/, "") || imp.id;
    if (!imp.sourceLabel)
      imp.sourceLabel = campaignsMap[imp.campaignId]?.name || "Import";
  }
  for (const p of db.staff || []) {
    if (!p.role) p.role = "telecaller";
  }
  return db;
}

export function getStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function storeSession(session) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage quota errors
  }
}

function assertRole(session, allowedRoles) {
  if (!session || !allowedRoles.includes(session.role)) {
    throw Error("Unauthorized: insufficient permissions for this action.");
  }
}

export const api = {
  async load() {
    let db = await get(DB_KEY);
    if (!db) {
      db = seed();
      await set(DB_KEY, db);
    }
    return normalizeDb(db);
  },

  async save(version, change) {
    let db;
    let result;
    await update(DB_KEY, (current) => {
      if (!current || current.version !== version) {
        throw Error(
          "Data changed in another tab. Reload this page to continue.",
        );
      }
      db = normalizeDb(current);
      const old = db.events.length;
      result = change(db);
      db.events = [...db.events.splice(old).reverse(), ...db.events];
      db.version++;
      return db;
    });
    return { db, result };
  },

  async resetDemoData() {
    const fresh = seed();
    await set(DB_KEY, fresh);
    return fresh;
  },

  auth: {
    getSession() {
      return getStoredSession();
    },

    async login({ identifier, password, role }) {
      const db = await api.load();
      const cleanId = String(identifier || "")
        .trim()
        .toLowerCase();
      if (!cleanId) throw Error("Enter your email or employee ID.");
      if (!String(password || "").trim()) throw Error("Enter your password.");

      if (
        role === "admin" ||
        cleanId === db.admin.email.toLowerCase() ||
        cleanId === db.admin.id.toLowerCase()
      ) {
        if (
          cleanId !== db.admin.email.toLowerCase() &&
          cleanId !== db.admin.id.toLowerCase()
        ) {
          throw Error("Administrator account not found.");
        }
        const session = {
          userId: db.admin.id,
          name: db.admin.name,
          email: db.admin.email,
          role: "admin",
          loginAt: Date.now(),
          token: "demo-admin-jwt-" + Date.now(),
        };
        storeSession(session);
        return session;
      }

      const staff = db.staff.find(
        (s) =>
          s.id.toLowerCase() === cleanId || s.email.toLowerCase() === cleanId,
      );
      if (!staff) throw Error("Telecaller account not found.");
      if (!staff.active)
        throw Error(
          "This telecaller account is deactivated. Contact your administrator.",
        );

      await api.save(db.version, (draft) => {
        const target = draft.staff.find((s) => s.id === staff.id);
        if (target) target.lastLoginAt = Date.now();
      });

      const session = {
        userId: staff.id,
        name: staff.name,
        email: staff.email,
        role: "telecaller",
        loginAt: Date.now(),
        token: "demo-telecaller-jwt-" + staff.id + "-" + Date.now(),
      };
      storeSession(session);
      return session;
    },

    async logout() {
      storeSession(null);
    },

    async requestPasswordReset(identifier) {
      const db = await api.load();
      const clean = String(identifier || "")
        .trim()
        .toLowerCase();
      const staff = db.staff.find(
        (s) => s.id.toLowerCase() === clean || s.email.toLowerCase() === clean,
      );
      if (staff) {
        await api.save(db.version, (draft) =>
          requestPasswordReset(draft, staff.id),
        );
      }
      return {
        ok: true,
        message:
          "If an account matches that identifier, password reset instructions have been logged (simulated).",
      };
    },
  },

  leads: {
    async list(params = {}, session = getStoredSession()) {
      const db = await api.load();
      const scoped =
        session?.role === "telecaller"
          ? { ...params, owner: session.userId }
          : params;
      return queryLeads(db, scoped);
    },

    async get(id, session = getStoredSession()) {
      const db = await api.load();
      const lead = db.leads.find((l) => l.id === id);
      if (!lead) return null;
      if (session?.role === "telecaller" && lead.owner !== session.userId) {
        throw Error("Forbidden: telecallers can only view assigned leads.");
      }
      return lead;
    },

    async update(version, id, patch, session = getStoredSession()) {
      assertRole(session, ["admin"]);
      return api.save(version, (db) =>
        updateLeadDetails(db, id, patch, session.name),
      );
    },

    async assign(version, plan, session = getStoredSession()) {
      assertRole(session, ["admin"]);
      return api.save(version, (db) => assign(db, plan, session.name));
    },

    async unassign(version, leadIds, reason, session = getStoredSession()) {
      assertRole(session, ["admin"]);
      return api.save(version, (db) =>
        unassignLeads(db, leadIds, reason, session.name),
      );
    },

    async bulkStatus(
      version,
      leadIds,
      status,
      reason,
      session = getStoredSession(),
    ) {
      assertRole(session, ["admin"]);
      return api.save(version, (db) =>
        bulkUpdateStatus(db, leadIds, status, reason, session.name),
      );
    },

    async submitCallUpdate(
      version,
      leadId,
      payload,
      session = getStoredSession(),
    ) {
      assertRole(session, ["admin", "telecaller"]);
      return api.save(version, (db) => {
        if (session?.role === "telecaller") {
          const lead = db.leads.find((l) => l.id === leadId);
          if (!lead || lead.owner !== session.userId) {
            throw Error(
              "Forbidden: you can only update leads assigned to you.",
            );
          }
        }
        return submitUpdate(db, leadId, payload, session);
      });
    },
  },

  imports: {
    async commit(version, payload, session = getStoredSession()) {
      assertRole(session, ["admin"]);
      return api.save(version, (db) => importRows(db, payload));
    },
    async history() {
      const db = await api.load();
      return db.imports;
    },
  },

  telecallers: {
    async list() {
      const db = await api.load();
      return db.staff;
    },
    async create(version, data, session = getStoredSession()) {
      assertRole(session, ["admin"]);
      return api.save(version, (db) => createTelecaller(db, data));
    },
    async update(version, id, data, session = getStoredSession()) {
      assertRole(session, ["admin"]);
      return api.save(version, (db) => updateTelecaller(db, id, data));
    },
    async setActive(
      version,
      id,
      active,
      reassignTo,
      session = getStoredSession(),
    ) {
      assertRole(session, ["admin"]);
      return api.save(version, (db) =>
        setTelecallerActive(db, id, active, reassignTo),
      );
    },
    async resetPassword(version, id, session = getStoredSession()) {
      assertRole(session, ["admin"]);
      return api.save(version, (db) => requestPasswordReset(db, id));
    },
  },

  followUps: {
    async list(params = {}, session = getStoredSession()) {
      const db = await api.load();
      const scoped =
        session?.role === "telecaller"
          ? { ...params, owner: session.userId }
          : params;
      return collectFollowUps(db, scoped);
    },
    async schedule(version, leadId, payload, session = getStoredSession()) {
      assertRole(session, ["admin", "telecaller"]);
      return api.save(version, (db) =>
        scheduleFollowUp(db, leadId, payload, session),
      );
    },
    async complete(
      version,
      leadId,
      followIdOrAt,
      remarks,
      session = getStoredSession(),
    ) {
      assertRole(session, ["admin", "telecaller"]);
      return api.save(version, (db) =>
        completeFollowUp(db, leadId, followIdOrAt, remarks, session),
      );
    },
  },

  reports: {
    async summary(params = {}) {
      const db = await api.load();
      return buildAnalytics(db, params);
    },
  },

  activityLogs: {
    async list(params = {}) {
      const db = await api.load();
      return queryEvents(db, params);
    },
  },

  settings: {
    async get() {
      const db = await api.load();
      return db.settings;
    },
    async update(version, patch, session = getStoredSession()) {
      assertRole(session, ["admin"]);
      return api.save(version, (db) => updateSettings(db, patch));
    },
    async createCampaign(
      version,
      name,
      sourceType,
      session = getStoredSession(),
    ) {
      assertRole(session, ["admin"]);
      return api.save(version, (db) => createCampaign(db, name, sourceType));
    },
    async toggleCampaign(version, id, active, session = getStoredSession()) {
      assertRole(session, ["admin"]);
      return api.save(version, (db) => toggleCampaign(db, id, active));
    },
  },
};
