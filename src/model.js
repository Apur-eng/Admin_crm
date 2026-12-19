export const statuses = [
  "Not contacted",
  "No response",
  "Interested",
  "Follow-up required",
  "Converted",
  "Not interested",
];

export const colors = [
  "#8c96a6",
  "#64748b",
  "#2563eb",
  "#d97706",
  "#15803d",
  "#b91c1c",
];

export const statusPresets = [
  {
    id: "Not contacted",
    label: "Not contacted",
    color: "#8c96a6",
    terminal: false,
    system: true,
    active: true,
  },
  {
    id: "No response",
    label: "No response",
    color: "#64748b",
    terminal: false,
    system: true,
    active: true,
  },
  {
    id: "Interested",
    label: "Interested",
    color: "#2563eb",
    terminal: false,
    system: true,
    active: true,
  },
  {
    id: "Follow-up required",
    label: "Follow-up required",
    color: "#d97706",
    terminal: false,
    system: true,
    active: true,
  },
  {
    id: "Converted",
    label: "Converted",
    color: "#15803d",
    terminal: true,
    system: true,
    active: true,
  },
  {
    id: "Not interested",
    label: "Not interested",
    color: "#b91c1c",
    terminal: true,
    system: true,
    active: true,
  },
  {
    id: "New",
    label: "New",
    color: "#6366f1",
    terminal: false,
    system: false,
    active: false,
  },
  {
    id: "Assigned",
    label: "Assigned",
    color: "#4f46e5",
    terminal: false,
    system: false,
    active: false,
  },
  {
    id: "Contacted",
    label: "Contacted",
    color: "#0284c7",
    terminal: false,
    system: false,
    active: false,
  },
  {
    id: "Not Answered",
    label: "Not Answered",
    color: "#64748b",
    terminal: false,
    system: false,
    active: false,
  },
  {
    id: "Invalid Number",
    label: "Invalid Number",
    color: "#dc2626",
    terminal: true,
    system: false,
    active: false,
  },
  {
    id: "Closed",
    label: "Closed",
    color: "#475569",
    terminal: true,
    system: false,
    active: false,
  },
];

export const defaultLeadSources = [
  "Excel / CSV Import",
  "Website Form",
  "Referral",
  "Partner Channel",
  "Paid Campaign",
  "Walk-in",
];

export const fmt = (n) => Number(n || 0).toLocaleString("en-US");

export const day = (t) => {
  const d = new Date(t);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};

export const today = () => day(Date.now());

export const shortDate = (t) =>
  t
    ? new Date(t).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

export const stamp = (t) =>
  t
    ? shortDate(t) +
      ", " +
      new Date(t).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";

export function ago(t) {
  if (!t) return "No activity";
  const m = Math.floor((Date.now() - t) / 60000);
  return m < 1
    ? "Just now"
    : m < 60
      ? m + " min ago"
      : m < 1440
        ? Math.floor(m / 60) + " hr ago"
        : shortDate(t);
}

export const within = (t, f = {}) =>
  !!t && (!f.from || day(t) >= f.from) && (!f.to || day(t) <= f.to);

export function getStatusConfigs(db, includeInactive = false) {
  const list = db?.settings?.statuses?.length
    ? db.settings.statuses
    : statusPresets.filter((s) => s.system);
  return includeInactive ? list : list.filter((s) => s.active !== false);
}

export function getStatusNames(db, includeInactive = false) {
  return getStatusConfigs(db, includeInactive).map((s) => s.label);
}

export function getStatusColor(value, db) {
  const configured = db?.settings?.statuses?.find(
    (s) => s.label === value || s.id === value,
  );
  if (configured) return configured.color;
  const k = statuses.indexOf(value);
  if (k >= 0) return colors[k];
  return (
    {
      Active: "#15803d",
      Inactive: "#64748b",
      Completed: "#15803d",
      Partial: "#d97706",
      Overdue: "#b91c1c",
      Today: "#b45309",
      Upcoming: "#2563eb",
      "Invalid Number": "#dc2626",
      Closed: "#475569",
      New: "#6366f1",
      Assigned: "#4f46e5",
      Contacted: "#0284c7",
      "Not Answered": "#64748b",
      Ready: "#15803d",
      Duplicate: "#b45309",
      "Invalid email": "#b45309",
      "Invalid phone": "#b91c1c",
      "Missing required fields": "#b91c1c",
      Excluded: "#64748b",
      "Lead assigned": "#2563eb",
      "Lead reassigned": "#4f46e5",
      "Lead unassigned": "#64748b",
      "Lead updated": "#0284c7",
      "Lead status updated": "#334155",
      "Lead imported": "#15803d",
      "Follow-up scheduled": "#b45309",
      "Follow-up completed": "#15803d",
      "Telecaller created": "#15803d",
      "Telecaller updated": "#0284c7",
      "Telecaller activated": "#15803d",
      "Telecaller deactivated": "#b91c1c",
      "Password reset initiated": "#b45309",
      "Settings updated": "#475569",
      "Campaign created": "#2563eb",
    }[value] || "#64748b"
  );
}

export function isTerminalStatus(status, db) {
  const configured = db?.settings?.statuses?.find(
    (s) => s.label === status || s.id === status,
  );
  if (configured) return !!configured.terminal;
  return ["Converted", "Not interested", "Closed", "Invalid Number"].includes(
    status,
  );
}

export const pending = (l, db) => !isTerminalStatus(l.status, db);

export const next = (l) => (l.follow || []).find((x) => !x.done);

export const bucket = (x) =>
  x.done
    ? "Completed"
    : x.at < Date.now()
      ? "Overdue"
      : day(x.at) === today()
        ? "Today"
        : "Upcoming";

export const rate = (n, d) => (d ? ((100 * n) / d).toFixed(1) + "%" : "—");

export const digits = (s) => String(s || "").replace(/\D/g, "");

export const phoneKey = (s) => digits(s).replace(/^91(?=\d{10}$)/, "");

export const validPhone = (s) =>
  /^\+?[\d\s().-]+$/.test(String(s || "").trim()) &&
  /^\d{10}$/.test(phoneKey(s));

export const validEmail = (s) => {
  const v = String(s || "").trim();
  if (!v) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
};

export function leadSourceLabel(lead, campaignsMap) {
  if (lead.source) return lead.source;
  if (lead.campaign && campaignsMap?.[lead.campaign])
    return campaignsMap[lead.campaign].name;
  return lead.file || "—";
}

export function matches(l, f = {}, db = null) {
  const q = f.q?.trim().toLowerCase();
  const qDigits = digits(q);
  if (q) {
    const textHit = [l.name, l.phone, l.alt, l.email, l.id, l.source, l.remarks]
      .filter(Boolean)
      .some((s) => String(s).toLowerCase().includes(q));
    const digitHit =
      qDigits &&
      (digits(l.phone).includes(qDigits) ||
        (l.alt && digits(l.alt).includes(qDigits)));
    if (!textHit && !digitHit) return false;
  }
  if (f.owner && (l.owner || "none") !== f.owner) return false;
  if (f.assigned === "assigned" && !l.owner) return false;
  if (f.assigned === "unassigned" && l.owner) return false;
  if (f.campaign && l.campaign !== f.campaign) return false;
  if (f.source && (l.source || "") !== f.source) return false;
  if (f.status && l.status !== f.status) return false;
  if (f.batchId && l.batchId !== f.batchId && l.file !== f.batchId)
    return false;
  if (f.contacted && !l.last) return false;
  if (f.first && l.last) return false;
  if (f.pending && !pending(l, db)) return false;
  if (f.followState) {
    const open = next(l);
    if (f.followState === "none" && open) return false;
    if (f.followState === "overdue" && (!open || open.at >= Date.now()))
      return false;
    if (
      f.followState === "today" &&
      (!open || open.at < Date.now() || day(open.at) !== today())
    )
      return false;
    if (f.followState === "upcoming" && (!open || day(open.at) <= today()))
      return false;
    if (
      f.followState === "due" &&
      (!open || (open.at >= Date.now() && day(open.at) !== today()))
    )
      return false;
  }
  if ((f.from || f.to) && !within(l.created, f)) return false;
  if (
    (f.updatedFrom || f.updatedTo) &&
    !within(l.updated || l.last || l.created, {
      from: f.updatedFrom,
      to: f.updatedTo,
    })
  )
    return false;
  return true;
}

export function stats(ls, db = null) {
  const count = (fn) => ls.filter(fn).length;
  const converted = count((l) => l.status === "Converted");
  const left = count((l) => pending(l, db));
  const now = Date.now();
  return {
    total: ls.length,
    assigned: count((l) => !!l.owner),
    unassigned: count((l) => !l.owner),
    contacted: count((l) => !!l.last),
    interested: count((l) => l.status === "Interested"),
    converted,
    rate: rate(converted, ls.length),
    conversionPct: ls.length ? (100 * converted) / ls.length : 0,
    pending: left,
    completed: ls.length - left,
    follow: count((l) => !!next(l)),
    dueToday: count((l) => {
      const o = next(l);
      return o && o.at >= now && day(o.at) === today();
    }),
    overdue: count((l) => next(l)?.at < now),
  };
}

export function performanceRows(db, leads, filter = {}) {
  const ids = new Set(leads.map((l) => l.id));
  const updates = db.events.filter(
    (e) => e.outcome && ids.has(e.lead) && within(e.time, filter),
  );
  return db.staff.map((person) => {
    const owned = leads.filter((l) => l.owner === person.id);
    const events = updates.filter((e) => e.employee === person.id);
    const latestAny = db.events.find(
      (e) => e.employee === person.id || e.user === person.name,
    );
    return {
      ...person,
      ...stats(owned, db),
      last: events[0]?.time || latestAny?.time || null,
      calls: events.length,
      today: new Set(
        events.filter((e) => day(e.time) === today()).map((e) => e.lead),
      ).size,
    };
  });
}

export function queryLeads(db, params = {}) {
  const campaignsMap = Object.fromEntries(
    (db.campaigns || []).map((c) => [c.id, c]),
  );
  const staffMap = Object.fromEntries((db.staff || []).map((s) => [s.id, s]));
  const filtered = (db.leads || []).filter((l) => matches(l, params, db));
  const sortBy = params.sortBy || "created";
  const sortDir = params.sortDir === 1 ? 1 : -1;

  const getters = {
    id: (l) => l.id,
    name: (l) => l.name,
    phone: (l) => l.phone,
    email: (l) => l.email || "",
    source: (l) => leadSourceLabel(l, campaignsMap),
    campaign: (l) => campaignsMap[l.campaign]?.name || "",
    owner: (l) => staffMap[l.owner]?.name || "Unassigned",
    status: (l) => l.status,
    last: (l) => l.last || 0,
    due: (l) => next(l)?.at || (sortDir === 1 ? Number.MAX_SAFE_INTEGER : 0),
    updated: (l) => l.updated || l.last || l.created || 0,
    created: (l) => l.created || 0,
  };

  const get = getters[sortBy] || getters.created;
  const sorted = [...filtered].sort((a, b) => {
    const x = get(a);
    const y = get(b);
    if (typeof x === "number" && typeof y === "number")
      return sortDir * (x - y);
    return (
      sortDir *
      String(x ?? "").localeCompare(String(y ?? ""), "en", { numeric: true })
    );
  });

  const pageSize = Math.max(1, Number(params.pageSize || 25));
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, Number(params.page || 1)), totalPages);
  const start = (page - 1) * pageSize;
  return {
    items: sorted.slice(start, start + pageSize),
    allFiltered: sorted,
    total,
    page,
    pageSize,
    totalPages,
  };
}

export function distribute(
  leads,
  people,
  mode = "round-robin",
  workloadByOwner = null,
) {
  const targets = (people || []).filter(Boolean);
  if (!targets.length || !leads.length) return [];

  if (mode === "equal" && workloadByOwner) {
    const loads = new Map(
      targets.map((id) => [id, Number(workloadByOwner[id] || 0)]),
    );
    return leads
      .map((l) => {
        const sorted = [...targets].sort(
          (a, b) => (loads.get(a) || 0) - (loads.get(b) || 0),
        );
        const owner = sorted[0];
        loads.set(owner, (loads.get(owner) || 0) + 1);
        return { id: l.id, owner };
      })
      .filter((p) => {
        const lead = leads.find((l) => l.id === p.id);
        return p.owner && p.owner !== lead?.owner;
      });
  }

  return leads
    .map((l, i) => ({ id: l.id, owner: targets[i % targets.length] }))
    .filter((p, i) => p.owner && p.owner !== leads[i].owner);
}

export function blankLead(id, row, campaign, file, time, extraMeta = {}) {
  return {
    name: row.name || "",
    phone: row.phone || "",
    alt: row.alt || "",
    email: row.email || "",
    address: row.address || "",
    source: row.source || extraMeta.source || "",
    notes: row.notes || "",
    extra: row.extra || {},
    id: "LD-" + (10001 + id),
    campaign,
    file,
    batchId: extraMeta.batchId || "",
    created: time,
    updated: time,
    status: extraMeta.status || statuses[0],
    follow: [],
    owner: "",
    last: null,
    remarks: "",
  };
}

export function log(db, event) {
  db.events.push({
    time: Date.now(),
    user: db.admin.name,
    actorRole: "admin",
    ...event,
  });
}

export function assign(db, plan, actorName) {
  const byId = new Map(db.leads.map((l) => [l.id, l]));
  const time = Date.now();
  let changed = 0;
  for (const p of plan) {
    const l = byId.get(p.id);
    const person = db.staff.find((s) => s.id === p.owner && s.active);
    if (!l || !person)
      throw Error("Select an active telecaller and a valid lead.");
    if (l.owner === p.owner) continue;
    const old = db.staff.find((s) => s.id === l.owner);
    log(db, {
      time,
      user: actorName || db.admin.name,
      actorRole: "admin",
      type: old ? "Lead reassigned" : "Lead assigned",
      lead: l.id,
      employee: p.owner,
      previousOwner: l.owner,
      detail: old ? old.name + " → " + person.name : person.name,
    });
    l.owner = p.owner;
    l.updated = time;
    changed++;
  }
  return changed;
}

export function unassignLeads(
  db,
  leadIds,
  reason = "Returned to unassigned pool",
  actorName,
) {
  const byId = new Map(db.leads.map((l) => [l.id, l]));
  const time = Date.now();
  let changed = 0;
  for (const id of leadIds) {
    const l = byId.get(id);
    if (!l || !l.owner) continue;
    const old = db.staff.find((s) => s.id === l.owner);
    log(db, {
      time,
      user: actorName || db.admin.name,
      actorRole: "admin",
      type: "Lead unassigned",
      lead: l.id,
      previousOwner: l.owner,
      detail: `${old?.name || l.owner} → Unassigned${reason ? " · " + reason : ""}`,
    });
    l.owner = "";
    l.updated = time;
    changed++;
  }
  if (!changed) throw Error("Select at least one assigned lead to unassign.");
  return changed;
}

export function bulkUpdateStatus(db, leadIds, status, reason = "", actorName) {
  const allowed = getStatusNames(db);
  if (!allowed.includes(status)) throw Error("Select a valid lead status.");
  const byId = new Map(db.leads.map((l) => [l.id, l]));
  const time = Date.now();
  let changed = 0;
  for (const id of leadIds) {
    const l = byId.get(id);
    if (!l || l.status === status) continue;
    const prev = l.status;
    l.status = status;
    l.updated = time;
    log(db, {
      time,
      user: actorName || db.admin.name,
      actorRole: "admin",
      type: "Lead status updated",
      lead: l.id,
      employee: l.owner || undefined,
      previous: prev,
      status,
      detail: `${prev} → ${status}${reason ? " · " + reason : ""}`,
    });
    changed++;
  }
  if (!changed) throw Error("No selected leads changed status.");
  return changed;
}

export function updateLeadDetails(db, leadId, patch, actorName) {
  const l = db.leads.find((x) => x.id === leadId);
  if (!l) throw Error("Lead not found.");
  const name = String(patch.name ?? l.name).trim();
  const phone = String(patch.phone ?? l.phone).trim();
  const alt = String(patch.alt ?? l.alt ?? "").trim();
  const email = String(patch.email ?? l.email ?? "").trim();
  const address = String(patch.address ?? l.address ?? "").trim();
  const source = String(patch.source ?? l.source ?? "").trim();
  const notes = String(patch.notes ?? l.notes ?? "").trim();
  const campaign = patch.campaign ?? l.campaign;
  const nextStatus = patch.status ?? l.status;
  const extra = patch.extra !== undefined ? patch.extra : l.extra || {};

  if (!name) throw Error("Customer name is required.");
  if (!validPhone(phone))
    throw Error("Enter a valid 10-digit primary phone number.");
  if (alt && !validPhone(alt))
    throw Error("Enter a valid 10-digit alternate phone number.");
  if (!validEmail(email)) throw Error("Enter a valid email address.");

  const duplicate = db.leads.find(
    (other) => other.id !== l.id && phoneKey(other.phone) === phoneKey(phone),
  );
  if (duplicate)
    throw Error(
      `Phone number already belongs to ${duplicate.id} (${duplicate.name}).`,
    );

  const changes = [];
  if (name !== l.name) changes.push("Name");
  if (phone !== l.phone) changes.push("Phone");
  if (alt !== (l.alt || "")) changes.push("Alternate phone");
  if (email !== (l.email || "")) changes.push("Email");
  if (address !== (l.address || "")) changes.push("Address");
  if (source !== (l.source || "")) changes.push("Lead source");
  if (notes !== (l.notes || "")) changes.push("Notes");
  if (campaign !== l.campaign) changes.push("Campaign");
  if (JSON.stringify(extra) !== JSON.stringify(l.extra || {}))
    changes.push("Custom fields");

  const time = Date.now();
  const statusChanged = nextStatus !== l.status;
  const prevStatus = l.status;

  l.name = name;
  l.phone = phone;
  l.alt = alt;
  l.email = email;
  l.address = address;
  l.source = source;
  l.notes = notes;
  l.campaign = campaign;
  l.extra = extra;
  l.status = nextStatus;
  l.updated = time;

  if (changes.length) {
    log(db, {
      time,
      user: actorName || db.admin.name,
      actorRole: "admin",
      type: "Lead updated",
      lead: l.id,
      employee: l.owner || undefined,
      detail: `Updated ${changes.join(", ")}`,
    });
  }
  if (statusChanged) {
    log(db, {
      time,
      user: actorName || db.admin.name,
      actorRole: "admin",
      type: "Lead status updated",
      lead: l.id,
      employee: l.owner || undefined,
      previous: prevStatus,
      status: nextStatus,
      detail: `${prevStatus} → ${nextStatus}`,
    });
  }
  return l;
}

export function submitUpdate(
  db,
  id,
  { outcome, response, remarks, status, due, complete },
  actor = null,
) {
  const l = db.leads.find((x) => x.id === id);
  const person = db.staff.find((s) => s.id === l?.owner && s.active);
  const allowedStatuses = getStatusNames(db).filter((s) => s !== statuses[0]);
  if (
    !person ||
    !allowedStatuses.includes(status) ||
    ![response, remarks, outcome].every((s) => s?.trim())
  ) {
    throw Error(
      "An active assigned telecaller and complete call details are required.",
    );
  }
  const time = Date.now();
  const open = next(l);
  if (due && !(due > time)) throw Error("Choose a future follow-up time.");
  if (open && !complete && (due || isTerminalStatus(status, db))) {
    throw Error("Mark the existing follow-up completed first.");
  }
  if (!due && status === "Follow-up required" && (!open || complete)) {
    throw Error("Schedule the next follow-up.");
  }

  const actorName = actor?.name || person.name;
  const actorRole = actor?.role || "telecaller";
  const meta = {
    user: actorName,
    actorRole,
    employee: person.id,
    lead: id,
    time,
  };

  if (open && complete) {
    open.done = time;
    open.by = person.id;
    open.remarks = remarks;
    log(db, { ...meta, type: "Follow-up completed", detail: remarks });
  }
  if (due) {
    l.follow.push({
      id: "FU-" + time + "-" + (l.follow.length + 1),
      at: due,
      remarks,
      scheduled: time,
    });
    log(db, { ...meta, type: "Follow-up scheduled", detail: stamp(due) });
  }
  log(db, { ...meta, type: "Remarks submitted", detail: remarks });
  log(db, {
    ...meta,
    type: "Lead status updated",
    detail: l.status + " → " + status,
    previous: l.status,
    status,
    remarks,
    response,
    outcome,
  });
  l.status = status;
  l.last = time;
  l.updated = time;
  l.remarks = remarks;
}

export function scheduleFollowUp(db, leadId, { at, remarks }, actor = null) {
  const l = db.leads.find((x) => x.id === leadId);
  if (!l) throw Error("Lead not found.");
  const time = Date.now();
  if (!at || at <= time)
    throw Error("Select a future follow-up date and time.");
  if (!remarks?.trim()) throw Error("Enter follow-up notes or objective.");
  if (next(l))
    throw Error("Complete the active follow-up before scheduling another.");
  l.follow.push({
    id: "FU-" + time + "-" + (l.follow.length + 1),
    at,
    scheduled: time,
    remarks: remarks.trim(),
  });
  l.updated = time;
  log(db, {
    time,
    user: actor?.name || db.admin.name,
    actorRole: actor?.role || "admin",
    employee: l.owner || undefined,
    lead: l.id,
    type: "Follow-up scheduled",
    detail: `${stamp(at)} · ${remarks.trim()}`,
  });
}

export function completeFollowUp(
  db,
  leadId,
  followIdOrAt,
  remarks,
  actor = null,
) {
  const l = db.leads.find((x) => x.id === leadId);
  if (!l) throw Error("Lead not found.");
  const open =
    l.follow.find(
      (x) => !x.done && (x.id === followIdOrAt || x.at === followIdOrAt),
    ) || next(l);
  if (!open) throw Error("No active follow-up found for this lead.");
  const time = Date.now();
  open.done = time;
  open.by = actor?.userId || l.owner || db.admin.id || "ADM-001";
  if (remarks?.trim()) open.remarks = remarks.trim();
  l.updated = time;
  log(db, {
    time,
    user: actor?.name || db.admin.name,
    actorRole: actor?.role || "admin",
    employee: l.owner || undefined,
    lead: l.id,
    type: "Follow-up completed",
    detail: open.remarks || "Follow-up marked complete",
  });
}

export function createCampaign(db, name, sourceType = "Campaign") {
  if (
    !name?.trim() ||
    db.campaigns.some((c) => c.name.toLowerCase() === name.trim().toLowerCase())
  ) {
    throw Error("Enter a unique campaign name.");
  }
  const c = {
    id: "C" + (db.campaigns.length + 1),
    name: name.trim(),
    sourceType,
    created: Date.now(),
    active: true,
  };
  db.campaigns.push(c);
  log(db, { type: "Campaign created", detail: c.name });
  return c.id;
}

export function toggleCampaign(db, id, active) {
  const c = db.campaigns.find((x) => x.id === id);
  if (!c) throw Error("Campaign not found.");
  c.active = !!active;
  log(db, {
    type: "Settings updated",
    detail: `Campaign ${c.name} ${active ? "activated" : "archived"}`,
  });
}

export function createTelecaller(
  db,
  { id, name, phone, email, active = true },
) {
  const cleanName = String(name || "").trim();
  const cleanPhone = String(phone || "").trim();
  const cleanEmail = String(email || "")
    .trim()
    .toLowerCase();
  const nextNum =
    101 +
    db.staff.reduce((max, s) => {
      const m = /^TC-(\d+)$/i.exec(s.id);
      return m ? Math.max(max, Number(m[1]) - 100) : max;
    }, db.staff.length);
  const cleanId = String(id || `TC-${nextNum}`)
    .trim()
    .toUpperCase();

  if (!cleanName) throw Error("Telecaller name is required.");
  if (!validPhone(cleanPhone))
    throw Error("Enter a valid 10-digit phone number.");
  if (!cleanEmail || !validEmail(cleanEmail))
    throw Error("Enter a valid email address.");
  if (db.staff.some((s) => s.id.toLowerCase() === cleanId.toLowerCase())) {
    throw Error(`Employee ID ${cleanId} already exists.`);
  }
  if (db.staff.some((s) => s.email.toLowerCase() === cleanEmail)) {
    throw Error(`Email ${cleanEmail} is already registered.`);
  }

  const person = {
    id: cleanId,
    name: cleanName,
    phone: cleanPhone,
    email: cleanEmail,
    active: !!active,
    role: "telecaller",
    createdAt: Date.now(),
    lastLoginAt: null,
    passwordResetRequestedAt: null,
  };
  db.staff.push(person);
  log(db, {
    type: "Telecaller created",
    employee: person.id,
    detail: `${person.name} (${person.id})`,
  });
  return person;
}

export function updateTelecaller(db, id, { name, phone, email }) {
  const person = db.staff.find((s) => s.id === id);
  if (!person) throw Error("Telecaller not found.");
  const cleanName = String(name ?? person.name).trim();
  const cleanPhone = String(phone ?? person.phone).trim();
  const cleanEmail = String(email ?? person.email)
    .trim()
    .toLowerCase();

  if (!cleanName) throw Error("Telecaller name is required.");
  if (!validPhone(cleanPhone))
    throw Error("Enter a valid 10-digit phone number.");
  if (!cleanEmail || !validEmail(cleanEmail))
    throw Error("Enter a valid email address.");
  if (
    db.staff.some((s) => s.id !== id && s.email.toLowerCase() === cleanEmail)
  ) {
    throw Error(`Email ${cleanEmail} belongs to another telecaller.`);
  }

  person.name = cleanName;
  person.phone = cleanPhone;
  person.email = cleanEmail;
  log(db, {
    type: "Telecaller updated",
    employee: person.id,
    detail: `${person.name} · ${person.phone} · ${person.email}`,
  });
  return person;
}

export function setTelecallerActive(db, id, active, reassignTo = "") {
  const person = db.staff.find((s) => s.id === id);
  if (!person) throw Error("Telecaller not found.");
  person.active = !!active;
  log(db, {
    type: active ? "Telecaller activated" : "Telecaller deactivated",
    employee: person.id,
    detail: person.name,
  });
  if (!active && reassignTo) {
    const leadsToMove = db.leads.filter(
      (l) => l.owner === id && pending(l, db),
    );
    if (leadsToMove.length) {
      assign(
        db,
        leadsToMove.map((l) => ({ id: l.id, owner: reassignTo })),
      );
    }
  }
  return person;
}

export function requestPasswordReset(db, id) {
  const person = db.staff.find((s) => s.id === id);
  if (!person) throw Error("Telecaller not found.");
  const time = Date.now();
  person.passwordResetRequestedAt = time;
  log(db, {
    time,
    type: "Password reset initiated",
    employee: person.id,
    detail: `Reset link prepared for ${person.email} (simulated delivery)`,
  });
  return {
    employeeId: person.id,
    email: person.email,
    requestedAt: time,
    simulatedToken: `RST-${person.id}-${String(time).slice(-6)}`,
  };
}

export function updateSettings(db, patch) {
  if (!db.settings)
    db.settings = {
      statuses: statusPresets.filter((s) => s.system),
      leadSources: defaultLeadSources,
    };
  Object.assign(db.settings, patch);
  log(db, {
    type: "Settings updated",
    detail: "Workspace configuration updated",
  });
  return db.settings;
}

export function importRows(
  db,
  {
    file,
    rows,
    campaign,
    name,
    owner,
    owners = [],
    assignmentMode = "unassigned",
    batchName = "",
    sourceLabel = "",
    invalid = 0,
    duplicates = 0,
    excluded = 0,
    pdf = false,
  },
) {
  if (!rows.length) throw Error("Select at least one valid record.");
  if (!campaign) campaign = createCampaign(db, name);
  const campaignObj = db.campaigns.find((c) => c.id === campaign && c.active);
  if (!campaignObj) throw Error("Choose an active campaign.");

  const time = Date.now();
  const batchId = "IMP-" + (1001 + (db.imports?.length || 0));
  const resolvedSource = sourceLabel.trim() || campaignObj.name;
  const resolvedBatch = batchName.trim() || file.replace(/\.[^.]+$/, "");
  const seen = new Set(db.leads.map((l) => phoneKey(l.phone)));
  let failed = 0;
  let success = 0;
  const createdLeads = [];

  for (const row of rows) {
    const key = phoneKey(row.phone);
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    if (!validPhone(row.phone) || !row.name?.trim()) {
      failed++;
      continue;
    }
    seen.add(key);
    const l = blankLead(
      db.leads.length,
      { ...row, source: row.source || resolvedSource },
      campaign,
      file,
      time,
      { batchId, source: row.source || resolvedSource },
    );
    db.leads.push(l);
    createdLeads.push(l);
    success++;
    log(db, {
      time,
      type: "Lead imported",
      lead: l.id,
      detail: `${resolvedBatch} (${file})${pdf ? " [simulated PDF]" : ""}`,
    });
  }

  let effectiveMode = assignmentMode;
  let targetOwners = owners.filter(Boolean);
  if (owner && !targetOwners.length) {
    targetOwners = [owner];
    effectiveMode = "single";
  }
  if (targetOwners.length && createdLeads.length) {
    const workloadMap = Object.fromEntries(
      db.staff.map((s) => [
        s.id,
        db.leads.filter((l) => l.owner === s.id && pending(l, db)).length,
      ]),
    );
    const plan = distribute(
      createdLeads,
      targetOwners,
      effectiveMode === "equal" ? "equal" : "round-robin",
      workloadMap,
    );
    if (plan.length) assign(db, plan);
  }

  const result = {
    id: batchId,
    batchName: resolvedBatch,
    sourceLabel: resolvedSource,
    campaignId: campaign,
    file,
    time,
    user: db.admin.name,
    total: success + duplicates + invalid + excluded + failed,
    success,
    duplicates,
    invalid,
    failed,
    excluded,
    pdf,
    assignedMode: targetOwners.length ? effectiveMode : "unassigned",
  };
  db.imports.unshift(result);
  return result;
}

export function collectFollowUps(db, params = {}) {
  const staffMap = Object.fromEntries((db.staff || []).map((s) => [s.id, s]));
  const campaignsMap = Object.fromEntries(
    (db.campaigns || []).map((c) => [c.id, c]),
  );
  const q = params.q?.trim().toLowerCase();
  const items = [];

  for (const l of db.leads || []) {
    if (params.owner && (l.owner || "none") !== params.owner) continue;
    if (params.status && l.status !== params.status) continue;
    for (const f of l.follow || []) {
      const state = bucket(f);
      if (params.tab && params.tab !== "All") {
        if (params.tab === "Due") {
          if (state !== "Overdue" && state !== "Today") continue;
        } else if (state !== params.tab) {
          continue;
        }
      }
      if ((params.from || params.to) && !within(f.at, params)) continue;
      const ownerObj = staffMap[l.owner];
      if (q) {
        const hit = [l.id, l.name, l.phone, f.remarks, ownerObj?.name]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q));
        if (!hit) continue;
      }
      items.push({
        id: f.id || `${l.id}-${f.at}`,
        leadId: l.id,
        leadName: l.name,
        phone: l.phone,
        leadStatus: l.status,
        campaignName: campaignsMap[l.campaign]?.name || "—",
        ownerId: l.owner,
        ownerName: ownerObj?.name || "Unassigned",
        at: f.at,
        scheduled: f.scheduled,
        done: f.done || null,
        remarks: f.remarks || "",
        bucket: state,
      });
    }
  }

  items.sort((a, b) => {
    if (a.bucket === "Completed" && b.bucket !== "Completed") return 1;
    if (a.bucket !== "Completed" && b.bucket === "Completed") return -1;
    return a.at - b.at;
  });
  return items;
}

export function queryEvents(db, params = {}) {
  const q = params.q?.trim().toLowerCase();
  const items = (db.events || []).filter((e) => {
    if (params.type && e.type !== params.type) return false;
    if (
      params.employee &&
      e.employee !== params.employee &&
      e.user !== params.employee
    )
      return false;
    if (params.lead && e.lead !== params.lead) return false;
    if ((params.from || params.to) && !within(e.time, params)) return false;
    if (q) {
      const hit = [
        e.type,
        e.user,
        e.lead,
        e.detail,
        e.remarks,
        e.outcome,
        e.response,
        e.status,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
      if (!hit) return false;
    }
    return true;
  });
  return items;
}

export function buildAnalytics(db, params = {}) {
  const leads = (db.leads || []).filter((l) => {
    if (params.owner && (l.owner || "none") !== params.owner) return false;
    if ((params.from || params.to) && !within(l.created, params)) return false;
    return true;
  });
  const leadIds = new Set(leads.map((l) => l.id));
  const events = (db.events || []).filter(
    (e) =>
      (!params.owner || e.employee === params.owner) &&
      (!e.lead || leadIds.has(e.lead) || !params.from) &&
      within(e.time, params),
  );

  const summary = stats(leads, db);
  const callEvents = events.filter((e) => e.outcome);

  const statusNames = getStatusNames(db);
  const statusDistribution = statusNames.map((name) => {
    const count = leads.filter((l) => l.status === name).length;
    return {
      status: name,
      color: getStatusColor(name, db),
      count,
      share: leads.length ? (100 * count) / leads.length : 0,
    };
  });

  const telecallerPerformance = performanceRows(db, leads, params).filter(
    (p) => !params.owner || p.id === params.owner,
  );

  const sourcePerformance = (db.campaigns || []).map((c) => {
    const slice = leads.filter((l) => l.campaign === c.id);
    return {
      id: c.id,
      name: c.name,
      active: c.active,
      ...stats(slice, db),
    };
  });

  const followUps = collectFollowUps(db, {
    owner: params.owner,
    from: params.from,
    to: params.to,
  });
  const followSummary = {
    total: followUps.length,
    completed: followUps.filter((f) => f.bucket === "Completed").length,
    overdue: followUps.filter((f) => f.bucket === "Overdue").length,
    today: followUps.filter((f) => f.bucket === "Today").length,
    upcoming: followUps.filter((f) => f.bucket === "Upcoming").length,
    completionRate: rate(
      followUps.filter((f) => f.bucket === "Completed").length,
      followUps.length,
    ),
  };

  const periodMap = new Map();
  const granularity = params.granularity || "daily";
  const bucketKey = (t) => {
    const d = new Date(t);
    if (granularity === "monthly") {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    }
    if (granularity === "weekly") {
      const copy = new Date(d);
      const diff = (copy.getDay() + 6) % 7;
      copy.setDate(copy.getDate() - diff);
      return day(copy.getTime());
    }
    return day(t);
  };

  for (const e of events) {
    if (!e.outcome && e.type !== "Follow-up completed") continue;
    const k = bucketKey(e.time);
    if (!periodMap.has(k)) {
      periodMap.set(k, {
        period: k,
        calls: 0,
        conversions: 0,
        followUpsDone: 0,
        leadsSet: new Set(),
      });
    }
    const row = periodMap.get(k);
    if (e.outcome) {
      row.calls++;
      if (e.lead) row.leadsSet.add(e.lead);
      if (e.status === "Converted") row.conversions++;
    }
    if (e.type === "Follow-up completed") row.followUpsDone++;
  }

  const activitySeries = [...periodMap.values()]
    .sort((a, b) => a.period.localeCompare(b.period))
    .slice(-(granularity === "daily" ? 14 : 12))
    .map((r) => ({
      period: r.period,
      calls: r.calls,
      uniqueLeads: r.leadsSet.size,
      conversions: r.conversions,
      followUpsDone: r.followUpsDone,
      conversionRate: r.calls
        ? ((100 * r.conversions) / r.calls).toFixed(1) + "%"
        : "0.0%",
    }));

  return {
    summary,
    totalCallOutcomes: callEvents.length,
    statusDistribution,
    telecallerPerformance,
    sourcePerformance,
    followSummary,
    activitySeries,
  };
}
