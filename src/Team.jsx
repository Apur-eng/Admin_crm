import {
  assign,
  createTelecaller,
  updateTelecaller,
  setTelecallerActive,
  changePassword,
} from "./api";
import React, { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Edit3,
  RefreshCw,
  KeyRound,
  Power,
  UserPlus,
  Users,
} from "lucide-react";
import {
  Avatar,
  Badge,
  Customer,
  Empty,
  ErrorBanner,
  Head,
  Info,
  KPI,
  Modal,
  Panel,
  SearchBox,
  Select,
  Table,
  Tabs,
  url,
  useCRM,
} from "./ui";
import {
  ago,
  buildAnalytics,
  collectFollowUps,
  fmt,
  leadSourceLabel,
  next,
  pending,
  performanceRows,
  queryEvents,
  rate,
  shortDate,
  stamp,
} from "./model";

function PasswordField({ name, label }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="credentialField">
      <label htmlFor={name}>{label} *</label>
      <div className="actions">
        <input
          id={name}
          name={name}
          required
          autoComplete="new-password"
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby="password-rules"
          type={visible ? "text" : "password"}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-controls={name}
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
    </div>
  );
}

function accountError(error) {
  if (error.status === 409)
    return "Email address or employee ID already in use. Check both and try again.";
  if (error.status === 404)
    return "Telecaller not found. Refresh the team list.";
  if (error.status === 429)
    return "Too many requests. Wait a moment before trying again.";
  if (error.status === 422)
    return "Check the employee details and password requirements.";
  if (error instanceof TypeError)
    return "Network connection lost. Check whether the change was saved before retrying.";
  return "Unable to save changes. Check the account and try again.";
}

function AccountForm({
  children,
  close,
  title,
  action,
  message,
  change,
  passwordLabel,
}) {
  const { save } = useCRM();
  const formRef = useRef(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [generated, setGenerated] = useState(false);

  function dismiss() {
    if (pending.current) return;
    if (passwordLabel) {
      const fields = formRef.current.elements;
      fields.password.value = fields.confirmation.value = "";
    }
    close();
  }

  function generate() {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    const fields = formRef.current.elements;
    fields.password.value = fields.confirmation.value = btoa(
      String.fromCharCode(...bytes),
    );
    setGenerated(true);
    setError("");
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const fields = event.currentTarget.elements;
    const password = fields.password?.value;
    if (passwordLabel) {
      // FastAPI counts Unicode code points, not UTF-16 code units.
      const length = Array.from(password).length;
      if (length < 12 || length > 256)
        return setError("Use 12 to 256 characters.");
      if (password !== fields.confirmation.value)
        return setError("Passwords do not match.");
    }
    pending.current = true;
    setBusy(true);
    setError("");
    let saved;
    try {
      saved = await save(
        (db) => change(db, password),
        message,
        (err) => setError(accountError(err)),
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
    if (saved && formRef.current) dismiss();
  }

  return (
    <Modal title={title} close={dismiss}>
      <form
        ref={formRef}
        className="stack"
        onSubmit={submit}
        aria-busy={busy}
        onInput={(e) => {
          setError("");
          if (e.target.name === "password" || e.target.name === "confirmation")
            setGenerated(false);
        }}
      >
        <fieldset className="stack accountFields" disabled={busy}>
          {children}
          {passwordLabel && (
            <>
              <PasswordField name="password" label={passwordLabel} />
              <div className="actions wrap">
                <small className="muted" id="password-rules">
                  Use 12 to 256 characters.
                </small>
                <button type="button" className="sm" onClick={generate}>
                  <RefreshCw size={13} />
                  Generate password
                </button>
              </div>
              <PasswordField name="confirmation" label="Confirm password" />
              {generated && (
                <small role="status" className="muted">
                  Both fields filled. Use Show to view the password before
                  saving. You cannot retrieve it later.
                </small>
              )}
            </>
          )}
        </fieldset>
        <ErrorBanner message={error} />
        <div className="actions end">
          <button type="button" disabled={busy} onClick={dismiss}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className="primary">
            {busy ? "Saving..." : action}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ChangePasswordModal({ person, close }) {
  return (
    <AccountForm
      title="Change Password"
      close={close}
      passwordLabel="New password"
      action="Save"
      message="Password changed. All previous sessions ended."
      change={(db, password) => changePassword(db, person.id, password)}
    >
      <div className="accountIdentity">
        <strong>{person.name}</strong>{" "}
        <span className="muted">({person.id})</span>
        <div className="muted">{person.email}</div>
      </div>
      <div className="alertBanner">
        Saving will sign this telecaller out on all devices and invalidate
        existing password reset links.
      </div>
    </AccountForm>
  );
}

function TelecallerFormModal({ initial, close }) {
  const isEdit = Boolean(initial);
  const [form, setForm] = useState({
    id: initial?.id || "",
    name: initial?.name || "",
    phone: initial?.phone || "",
    email: initial?.email || "",
    active: initial ? initial.active : true,
  });

  return (
    <AccountForm
      title={isEdit ? `Edit ${initial.name}` : "Create telecaller account"}
      close={close}
      passwordLabel={isEdit ? null : "Initial password"}
      action={isEdit ? "Save changes" : "Create account"}
      message={isEdit ? "Telecaller updated" : "Telecaller account created"}
      change={(db, password) =>
        isEdit
          ? updateTelecaller(db, initial.id, form)
          : createTelecaller(db, { ...form, password })
      }
    >
      {!isEdit && (
        <label>
          Employee ID (optional — auto-assigned if blank)
          <input
            value={form.id}
            onChange={(e) => setForm({ ...form, id: e.target.value })}
            pattern="[a-zA-Z0-9_\x2D]{1,80}"
            title="Use up to 80 letters, numbers, underscores or hyphens"
            placeholder="Employee ID"
          />
        </label>
      )}
      <label>
        Full name *
        <input
          required
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Full name"
        />
      </label>
      <label>
        Phone number *
        <input
          required
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          placeholder="10-digit mobile number"
        />
      </label>
      <label>
        Email address *
        <input
          required
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          placeholder="Work email"
        />
      </label>
      {isEdit &&
        form.email.trim().toLowerCase() !== initial.email.toLowerCase() && (
          <div className="alertBanner">
            Changing the email clears the current password and signs this
            telecaller out. Set a new password after saving.
          </div>
        )}
      {!isEdit && (
        <label className="check">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => setForm({ ...form, active: e.target.checked })}
          />
          Account active immediately
        </label>
      )}
    </AccountForm>
  );
}

function ReassignQueueModal({ person, close }) {
  const { db, save, session } = useCRM();
  const [target, setTarget] = useState("");
  const [scope, setScope] = useState("pending");
  const owned = db.leads.filter(
    (l) => l.owner === person.id && (scope === "all" || pending(l, db)),
  );
  const activePeers = db.staff.filter((s) => s.active && s.id !== person.id);

  return (
    <Modal title={`Reassign leads from ${person.name}`} close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await save(
            (d) =>
              assign(
                d,
                owned.map((l) => ({ id: l.id, owner: target })),
                session?.name,
              ),
            `${owned.length} leads reassigned`,
          );
          if (ok) close();
        }}
      >
        <div className="stack" style={{ gap: 6 }}>
          <label className="check">
            <input
              type="radio"
              checked={scope === "pending"}
              onChange={() => setScope("pending")}
            />
            Pending leads only (
            {fmt(
              db.leads.filter((l) => l.owner === person.id && pending(l, db))
                .length,
            )}
            )
          </label>
          <label className="check">
            <input
              type="radio"
              checked={scope === "all"}
              onChange={() => setScope("all")}
            />
            All assigned leads (
            {fmt(db.leads.filter((l) => l.owner === person.id).length)})
          </label>
        </div>
        <label>
          Target active telecaller *
          <Select
            required
            label="Select recipient telecaller"
            options={activePeers}
            value={target}
            change={setTarget}
          />
        </label>
        <div className="actions end">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button
            type="submit"
            className="primary"
            disabled={!target || !owned.length}
          >
            Reassign {fmt(owned.length)} leads
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ToggleStatusModal({ person, close }) {
  const { db, save } = useCRM();
  const [reassignTo, setReassignTo] = useState("");
  const pendingCount = db.leads.filter(
    (l) => l.owner === person.id && pending(l, db),
  ).length;
  const activePeers = db.staff.filter((s) => s.active && s.id !== person.id);

  return (
    <Modal
      title={`${person.active ? "Deactivate" : "Activate"} ${person.name}`}
      close={close}
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await save(
            (d) =>
              setTelecallerActive(d, person.id, !person.active, reassignTo),
            person.active ? "Telecaller deactivated" : "Telecaller activated",
          );
          if (ok) close();
        }}
      >
        <p className="muted" style={{ margin: 0 }}>
          {person.active
            ? "Deactivating blocks new lead assignments and signs out telecaller access while preserving all historical call records."
            : "Activating restores telecaller login access and enables lead distribution."}
        </p>
        {person.active && pendingCount > 0 && (
          <label>
            Optional: Reassign {fmt(pendingCount)} pending lead(s) immediately
            <Select
              label="Keep with current owner"
              options={activePeers}
              value={reassignTo}
              change={setReassignTo}
            />
          </label>
        )}
        <div className="actions end">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button
            type="submit"
            className={person.active ? "danger" : "primary"}
          >
            {person.active ? "Confirm deactivate" : "Confirm activate"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function Team() {
  const { db, params } = useCRM();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState(
    params.active === "1" ? "Active" : "",
  );
  const [modal, setModal] = useState(null);

  const rows = useMemo(() => {
    const all = performanceRows(db, db.leads);
    const search = q.trim().toLowerCase();
    return all.filter((p) => {
      if (statusFilter === "Active" && !p.active) return false;
      if (statusFilter === "Inactive" && p.active) return false;
      if (search) {
        return [p.name, p.id, p.email, p.phone].some((v) =>
          String(v || "")
            .toLowerCase()
            .includes(search),
        );
      }
      return true;
    });
  }, [db, q, statusFilter]);

  const activeCount = db.staff.filter((s) => s.active).length;
  const totalPending = rows.reduce((sum, r) => sum + r.pending, 0);
  const totalConverted = rows.reduce((sum, r) => sum + r.converted, 0);
  const totalAssigned = rows.reduce((sum, r) => sum + r.total, 0);

  return (
    <>
      <Head
        title="Telecaller Management"
        subtitle="Manage telecaller accounts, lead queues, account access, and individual performance"
      >
        <button
          type="button"
          className="primary"
          onClick={() => setModal({ type: "create" })}
        >
          <UserPlus size={14} />
          Add telecaller
        </button>
      </Head>

      <section className="kpiGrid">
        <KPI label="Total telecallers" value={db.staff.length} />
        <KPI label="Active accounts" value={activeCount} tone="success" />
        <KPI label="Inactive accounts" value={db.staff.length - activeCount} />
        <KPI label="Total assigned leads" value={totalAssigned} />
        <KPI
          label="Team pending / Conv."
          value={`${fmt(totalPending)} / ${rate(totalConverted, totalAssigned)}`}
        />
      </section>

      <Panel>
        <div className="filters">
          <SearchBox
            value={q}
            change={setQ}
            placeholder="Search name, employee ID, phone or email"
          />
          <Select
            label="All account statuses"
            options={["Active", "Inactive"]}
            value={statusFilter}
            change={setStatusFilter}
          />
          {(q || statusFilter) && (
            <button
              type="button"
              className="link"
              onClick={() => {
                setQ("");
                setStatusFilter("");
              }}
            >
              Reset
            </button>
          )}
        </div>

        <Table
          size={15}
          rows={rows}
          cols={[
            [
              "name",
              "Telecaller",
              (p) => (
                <a className="person" href={url("team/" + p.id)}>
                  <Avatar name={p.name} />
                  <span className="strong">{p.name}</span>
                </a>
              ),
            ],
            ["id", "Employee ID", (p) => <span className="mono">{p.id}</span>],
            [
              "contact",
              "Contact info",
              (p) => (
                <div>
                  <div className="num">{p.phone}</div>
                  <div className="muted" style={{ fontSize: 11.5 }}>
                    {p.email}
                  </div>
                </div>
              ),
              (p) => p.email,
            ],
            [
              "active",
              "Status",
              (p) => <Badge value={p.active ? "Active" : "Inactive"} />,
            ],
            [
              "total",
              "Assigned",
              (p) => <span className="num">{fmt(p.total)}</span>,
            ],
            [
              "contacted",
              "Contacted",
              (p) => <span className="num">{fmt(p.contacted)}</span>,
            ],
            [
              "pending",
              "Pending",
              (p) => <span className="num">{fmt(p.pending)}</span>,
            ],
            [
              "converted",
              "Converted",
              (p) => <span className="num strong">{fmt(p.converted)}</span>,
            ],
            [
              "due",
              "Follow-ups due",
              (p) => (
                <span className="num">
                  {fmt(p.overdue + p.dueToday)}{" "}
                  {p.overdue > 0 && (
                    <span style={{ color: "#b91c1c", fontSize: 11.5 }}>
                      ({p.overdue} overdue)
                    </span>
                  )}
                </span>
              ),
              (p) => p.overdue + p.dueToday,
            ],
            [
              "last",
              "Last activity",
              (p) => <span className="muted">{ago(p.last)}</span>,
            ],
            [
              "actions",
              "Actions",
              (p) => (
                <div className="actions" style={{ gap: 4 }}>
                  <a className="btn sm" href={url("team/" + p.id)}>
                    Profile
                  </a>
                  <button
                    type="button"
                    className="sm"
                    title="Edit account"
                    onClick={() => setModal({ type: "edit", person: p })}
                  >
                    <Edit3 size={12} />
                  </button>
                  <button
                    type="button"
                    className="sm"
                    title="Reassign queue"
                    onClick={() => setModal({ type: "reassign", person: p })}
                  >
                    <Users size={12} />
                  </button>
                  <button
                    type="button"
                    className="sm"
                    title="Change Password"
                    aria-label="Change Password"
                    onClick={() => setModal({ type: "password", person: p })}
                  >
                    <KeyRound size={12} />
                  </button>
                  <button
                    type="button"
                    className={`sm ${p.active ? "danger" : ""}`}
                    title={p.active ? "Deactivate" : "Activate"}
                    onClick={() => setModal({ type: "toggle", person: p })}
                  >
                    <Power size={12} />
                  </button>
                </div>
              ),
              false,
            ],
          ]}
        />
      </Panel>

      {modal?.type === "create" && (
        <TelecallerFormModal close={() => setModal(null)} />
      )}
      {modal?.type === "edit" && (
        <TelecallerFormModal
          initial={modal.person}
          close={() => setModal(null)}
        />
      )}
      {modal?.type === "reassign" && (
        <ReassignQueueModal
          person={modal.person}
          close={() => setModal(null)}
        />
      )}
      {modal?.type === "toggle" && (
        <ToggleStatusModal person={modal.person} close={() => setModal(null)} />
      )}
      {modal?.type === "password" && (
        <ChangePasswordModal
          person={modal.person}
          close={() => setModal(null)}
        />
      )}
    </>
  );
}

export function TelecallerProfile({ id }) {
  const { db, campaigns } = useCRM();
  const [tab, setTab] = useState("leads");
  const [perfRange, setPerfRange] = useState("daily");
  const [modal, setModal] = useState(null);

  const perfRow = useMemo(
    () => performanceRows(db, db.leads).find((p) => p.id === id),
    [db, id],
  );
  const ownedLeads = useMemo(
    () => db.leads.filter((l) => l.owner === id).reverse(),
    [db.leads, id],
  );
  const followUps = useMemo(
    () => collectFollowUps(db, { owner: id }),
    [db, id],
  );
  const events = useMemo(
    () =>
      queryEvents(db, { employee: id }).filter(
        (e) => e.type !== "Remarks submitted",
      ),
    [db, id],
  );
  const analytics = useMemo(
    () => buildAnalytics(db, { owner: id, granularity: perfRange }),
    [db, id, perfRange],
  );

  if (!perfRow) {
    return (
      <Panel>
        <Empty
          action={
            <a className="btn" href={url("team")}>
              Back to Telecaller Directory
            </a>
          }
        >
          Telecaller {id} not found.
        </Empty>
      </Panel>
    );
  }

  return (
    <>
      <Head
        title={perfRow.name}
        subtitle={`${perfRow.id} · ${perfRow.email} · ${perfRow.phone}`}
        back={["team", "Telecaller Management"]}
      >
        <button type="button" onClick={() => setModal("edit")}>
          <Edit3 size={14} />
          Edit account
        </button>
        <a className="btn" href={url("assignment", { target: perfRow.id })}>
          Assign leads
        </a>
        <button type="button" onClick={() => setModal("reassign")}>
          <Users size={14} />
          Reassign leads
        </button>
        <button type="button" onClick={() => setModal("password")}>
          <KeyRound size={14} />
          Change Password
        </button>
        <button
          type="button"
          className={perfRow.active ? "danger" : "primary"}
          onClick={() => setModal("toggle")}
        >
          <Power size={14} />
          {perfRow.active ? "Deactivate" : "Activate"}
        </button>
      </Head>

      <div className="meta">
        <Avatar name={perfRow.name} size="md" />
        <strong className="mono">{perfRow.id}</strong>
        <Badge value={perfRow.active ? "Active" : "Inactive"} />
        <span className="muted">Last activity: {ago(perfRow.last)}</span>
      </div>

      <section className="kpiGrid">
        <KPI
          label="Assigned leads"
          value={perfRow.total}
          href={url("leads", { owner: id })}
        />
        <KPI label="Contacted" value={perfRow.contacted} />
        <KPI label="Pending queue" value={perfRow.pending} />
        <KPI label="Converted" value={perfRow.converted} tone="success" />
        <KPI label="Conversion rate" value={perfRow.rate} tone="success" />
      </section>

      <div className="grid2">
        <Panel title="Telecaller account details">
          <Info
            items={{
              "Full name": perfRow.name,
              "Employee ID": perfRow.id,
              "Phone number": perfRow.phone,
              "Email address": perfRow.email,
              "Account status": (
                <Badge value={perfRow.active ? "Active" : "Inactive"} />
              ),
              "Joined CRM": shortDate(perfRow.createdAt),
              "Last login": stamp(perfRow.lastLoginAt),
              "Calls logged today": fmt(perfRow.today),
            }}
          />
        </Panel>

        <Panel
          title="Daily & weekly performance"
          subtitle="Submitted call outcomes and conversions"
        >
          <Tabs
            options={[
              { id: "daily", label: "Daily" },
              { id: "weekly", label: "Weekly" },
            ]}
            value={perfRange}
            set={setPerfRange}
          />
          {analytics.activitySeries.length ? (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Period</th>
                    <th>Calls logged</th>
                    <th>Unique leads</th>
                    <th>Conversions</th>
                    <th>Follow-ups done</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.activitySeries
                    .slice(-6)
                    .reverse()
                    .map((r) => (
                      <tr key={r.period}>
                        <td className="num">{r.period}</td>
                        <td className="num">{fmt(r.calls)}</td>
                        <td className="num">{fmt(r.uniqueLeads)}</td>
                        <td className="num strong">{fmt(r.conversions)}</td>
                        <td className="num">{fmt(r.followUpsDone)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>No call outcome records in this window.</Empty>
          )}
        </Panel>
      </div>

      <Panel>
        <Tabs
          options={[
            {
              id: "leads",
              label: `Assigned leads (${fmt(ownedLeads.length)})`,
            },
            {
              id: "followups",
              label: `Follow-up schedule (${fmt(followUps.length)})`,
            },
            {
              id: "activity",
              label: `Activity history (${fmt(events.length)})`,
            },
          ]}
          value={tab}
          set={setTab}
        />

        {tab === "leads" && (
          <Table
            size={10}
            rows={ownedLeads}
            cols={[
              [
                "id",
                "Lead ID",
                (l) => (
                  <a className="mono" href={url("leads/" + l.id)}>
                    {l.id}
                  </a>
                ),
              ],
              ["name", "Customer", (l) => <Customer l={l} />],
              ["phone", "Phone", (l) => <span className="num">{l.phone}</span>],
              ["source", "Source", (l) => leadSourceLabel(l, campaigns)],
              ["status", "Status", (l) => <Badge value={l.status} />],
              ["last", "Last contacted", (l) => stamp(l.last)],
              ["due", "Next follow-up", (l) => stamp(next(l)?.at)],
            ]}
          />
        )}

        {tab === "followups" && (
          <Table
            size={10}
            rows={followUps}
            cols={[
              [
                "leadName",
                "Lead",
                (f) => (
                  <a className="strong" href={url("leads/" + f.leadId)}>
                    {f.leadName}
                  </a>
                ),
              ],
              ["phone", "Phone", (f) => <span className="num">{f.phone}</span>],
              [
                "at",
                "Scheduled for",
                (f) => <span className="num">{stamp(f.at)}</span>,
              ],
              ["bucket", "State", (f) => <Badge value={f.bucket} />],
              ["remarks", "Remarks"],
            ]}
          />
        )}

        {tab === "activity" && (
          <Table
            size={10}
            rows={events}
            cols={[
              [
                "time",
                "Timestamp",
                (e) => <span className="num">{stamp(e.time)}</span>,
              ],
              ["type", "Event", (e) => <Badge value={e.type} />],
              [
                "lead",
                "Lead",
                (e) =>
                  e.lead ? (
                    <a className="mono" href={url("leads/" + e.lead)}>
                      {e.lead}
                    </a>
                  ) : (
                    "—"
                  ),
              ],
              ["detail", "Details", (e) => e.remarks || e.detail || "—"],
            ]}
          />
        )}
      </Panel>

      {modal === "edit" && (
        <TelecallerFormModal initial={perfRow} close={() => setModal(null)} />
      )}
      {modal === "reassign" && (
        <ReassignQueueModal person={perfRow} close={() => setModal(null)} />
      )}
      {modal === "toggle" && (
        <ToggleStatusModal person={perfRow} close={() => setModal(null)} />
      )}
      {modal === "password" && (
        <ChangePasswordModal
          key={perfRow.id}
          person={perfRow}
          close={() => setModal(null)}
        />
      )}
    </>
  );
}
