export * from "../src/model.js";
import {statuses,statusPresets,defaultLeadSources,stamp,getStatusNames,isTerminalStatus,pending,next,phoneKey,validPhone,validEmail,distribute} from "../src/model.js";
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
  if (!due && status === "Follow-up Required" && (!open || complete)) {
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

