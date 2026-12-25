export const statuses = [
  "Not Contacted",
  "No Response",
  "Interested",
  "Follow-up Required",
  "Converted",
  "Not Interested",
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
    id: "Not Contacted",
    label: "Not Contacted",
    color: "#8c96a6",
    terminal: false,
    system: true,
    active: true,
  },
  {
    id: "No Response",
    label: "No Response",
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
    id: "Follow-up Required",
    label: "Follow-up Required",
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
    id: "Not Interested",
    label: "Not Interested",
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
  return ["Converted", "Not Interested", "Closed", "Invalid Number"].includes(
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
