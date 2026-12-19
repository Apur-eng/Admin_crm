import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Columns3,
  Download,
  Edit3,
  Filter,
  PhoneCall,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserMinus,
  UserPlus,
} from "lucide-react";
import {
  Badge,
  Customer,
  Empty,
  Filters,
  Head,
  Info,
  Modal,
  Panel,
  Person,
  Select,
  Selection,
  Table,
  Tabs,
  url,
  useCRM,
} from "./ui";
import {
  assign,
  bucket,
  bulkUpdateStatus,
  completeFollowUp,
  day,
  distribute,
  fmt,
  getStatusNames,
  leadSourceLabel,
  matches,
  next,
  performanceRows,
  queryEvents,
  queryLeads,
  scheduleFollowUp,
  shortDate,
  stamp,
  submitUpdate,
  unassignLeads,
  updateLeadDetails,
} from "./model";
import { exportCsv, exportXlsx } from "./files";

function buildExportRows(list, people, campaigns) {
  return list.map((l) => ({
    "Lead ID": l.id,
    "Customer Name": l.name,
    "Phone Number": l.phone,
    "Alternate Phone": l.alt || "",
    Email: l.email || "",
    Address: l.address || "",
    "Lead Source": leadSourceLabel(l, campaigns),
    Campaign: campaigns[l.campaign]?.name || "",
    "Assigned Telecaller": people[l.owner]?.name || "Unassigned",
    "Current Status": l.status,
    "Last Contacted": stamp(l.last),
    "Next Follow-up": stamp(next(l)?.at),
    "Last Updated": stamp(l.updated || l.last || l.created),
    Remarks: l.remarks || "",
  }));
}

export function Leads() {
  const { db, people, campaigns, params, save, session } = useCRM();
  const [f, setF] = useState(params);
  const [selected, select] = useState(new Set());
  const [panel, show] = useState("");
  const [hidden, hide] = useState([]);
  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(
      params.assigned ||
      params.contacted ||
      params.first ||
      params.pending ||
      params.followState ||
      params.updatedFrom ||
      params.updatedTo,
    ),
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [sortBy, setSortBy] = useState("created");
  const [sortDir, setSortDir] = useState(-1);
  const [bulkStatusValue, setBulkStatusValue] = useState("");
  const [bulkStatusReason, setBulkStatusReason] = useState("");

  useEffect(() => {
    setF(params);
    setPage(1);
    select(new Set());
  }, [JSON.stringify(params)]);

  const updateFilter = (nextFilter) => {
    setF(nextFilter);
    setPage(1);
    select(new Set());
  };

  const result = useMemo(
    () =>
      queryLeads(db, {
        ...f,
        sortBy,
        sortDir,
        page,
        pageSize,
      }),
    [db, f, sortBy, sortDir, page, pageSize],
  );

  const picked = useMemo(
    () => result.allFiltered.filter((l) => selected.has(l.id)),
    [result.allFiltered, selected],
  );

  const statusOptions = getStatusNames(db);
  const cols = [
    [
      "id",
      "Lead ID",
      (l) => (
        <a className="mono" href={url("leads/" + l.id)}>
          {l.id}
        </a>
      ),
    ],
    ["name", "Customer name", (l) => <Customer l={l} />],
    ["phone", "Phone number", (l) => <span className="num">{l.phone}</span>],
    ["email", "Email", (l) => l.email || <span className="muted">—</span>],
    ["source", "Lead source", (l) => leadSourceLabel(l, campaigns)],
    ["owner", "Assigned telecaller", (l) => <Person id={l.owner} />],
    ["status", "Current status", (l) => <Badge value={l.status} />],
    [
      "last",
      "Last contacted",
      (l) => <span className="num">{stamp(l.last)}</span>,
    ],
    [
      "due",
      "Next follow-up",
      (l) => {
        const open = next(l);
        if (!open) return <span className="muted">—</span>;
        const state = bucket(open);
        return (
          <span className="actions" style={{ gap: 6 }}>
            <span className="num">{stamp(open.at)}</span>
            {state === "Overdue" && <Badge value="Overdue" />}
          </span>
        );
      },
    ],
    [
      "updated",
      "Last updated",
      (l) => (
        <span className="num">{stamp(l.updated || l.last || l.created)}</span>
      ),
    ],
    [
      "actions",
      "Actions",
      (l) => (
        <div className="actions" style={{ gap: 4 }}>
          <a className="btn sm" href={url("leads/" + l.id)}>
            View
          </a>
          <button type="button" className="sm" onClick={() => show(l)}>
            {l.owner ? "Reassign" : "Assign"}
          </button>
        </div>
      ),
      false,
    ],
  ];

  return (
    <>
      <Head
        title="All Leads"
        subtitle={`${fmt(result.total)} matching leads · Server-pagination ready view`}
      >
        <button
          type="button"
          disabled={!result.total}
          onClick={() =>
            exportCsv(
              buildExportRows(
                selected.size ? picked : result.allFiltered,
                people,
                campaigns,
              ),
              "relay-leads.csv",
            )
          }
        >
          <Download size={14} />
          Export {selected.size ? `selected (${selected.size})` : "CSV"}
        </button>
        <button
          type="button"
          disabled={!result.total}
          onClick={() =>
            exportXlsx(
              buildExportRows(
                selected.size ? picked : result.allFiltered,
                people,
                campaigns,
              ),
              "relay-leads.xlsx",
              "Leads",
            )
          }
        >
          <Download size={14} />
          Excel
        </button>
        <a className="btn primary" href={url("import")}>
          <Upload size={14} />
          Import Leads
        </a>
      </Head>

      <Panel>
        <Filters
          search="Search name, phone, email or lead ID"
          status
          f={f}
          set={updateFilter}
        >
          <button type="button" onClick={() => setShowAdvanced((v) => !v)}>
            <SlidersHorizontal size={14} />
            {showAdvanced ? "Hide advanced" : "Advanced filters"}
          </button>
          <button type="button" onClick={() => show("columns")}>
            <Columns3 size={14} />
            Columns
          </button>
        </Filters>

        {showAdvanced && (
          <div className="filters contextual">
            <Select
              label="Assignment state"
              options={[
                { id: "assigned", name: "Assigned only" },
                { id: "unassigned", name: "Unassigned only" },
              ]}
              value={f.assigned || ""}
              change={(v) => updateFilter({ ...f, assigned: v })}
            />
            <Select
              label="Follow-up state"
              options={[
                { id: "due", name: "Overdue or Today" },
                { id: "overdue", name: "Overdue only" },
                { id: "today", name: "Due today" },
                { id: "upcoming", name: "Upcoming" },
                { id: "none", name: "No follow-up" },
              ]}
              value={f.followState || ""}
              change={(v) => updateFilter({ ...f, followState: v })}
            />
            <Select
              label="Lead source label"
              options={[
                ...new Set(db.leads.map((l) => l.source).filter(Boolean)),
              ].sort()}
              value={f.source || ""}
              change={(v) => updateFilter({ ...f, source: v })}
            />
            <label
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <input
                type="checkbox"
                checked={Boolean(f.contacted)}
                onChange={(e) =>
                  updateFilter({
                    ...f,
                    contacted: e.target.checked ? "1" : "",
                    first: e.target.checked ? "" : f.first,
                  })
                }
              />
              Contacted only
            </label>
            <label
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <input
                type="checkbox"
                checked={Boolean(f.pending)}
                onChange={(e) =>
                  updateFilter({ ...f, pending: e.target.checked ? "1" : "" })
                }
              />
              Pending pipeline only
            </label>
          </div>
        )}

        {selected.size > 0 && (
          <Selection rows={result.allFiltered} selected={selected} set={select}>
            <button
              type="button"
              className="primary sm"
              onClick={() => show("bulk")}
            >
              <UserPlus size={13} />
              Assign / Reassign
            </button>
            <button
              type="button"
              className="sm"
              onClick={() => {
                setBulkStatusValue("");
                setBulkStatusReason("");
                show("bulk-status");
              }}
            >
              <RefreshCw size={13} />
              Update Status
            </button>
            <button
              type="button"
              className="sm danger"
              disabled={!picked.some((l) => l.owner)}
              onClick={async () => {
                const assignedIds = picked
                  .filter((l) => l.owner)
                  .map((l) => l.id);
                if (!assignedIds.length) return;
                const ok = await save(
                  (d) =>
                    unassignLeads(
                      d,
                      assignedIds,
                      "Bulk unassignment",
                      session?.name,
                    ),
                  `${assignedIds.length} leads unassigned`,
                );
                if (ok) select(new Set());
              }}
            >
              <UserMinus size={13} />
              Unassign
            </button>
          </Selection>
        )}

        <Table
          rows={result.items}
          cols={cols.filter((c) => !hidden.includes(c[0]))}
          selection={selected}
          setSelection={select}
          server={{
            total: result.total,
            page: result.page,
            pageSize: result.pageSize,
            sortBy,
            sortDir,
            onPageChange: setPage,
            onPageSizeChange: (nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            },
            onSortChange: (key, dir) => {
              setSortBy(key);
              setSortDir(dir);
              setPage(1);
            },
          }}
        />
      </Panel>

      {panel === "columns" && (
        <Modal title="Visible columns" close={() => show("")}>
          <div className="stack">
            {cols
              .filter((c) => !["name", "actions"].includes(c[0]))
              .map(([k, t]) => (
                <label className="check" key={k}>
                  <input
                    type="checkbox"
                    checked={!hidden.includes(k)}
                    onChange={(e) =>
                      hide(
                        e.target.checked
                          ? hidden.filter((v) => v !== k)
                          : [...hidden, k],
                      )
                    }
                  />
                  {t}
                </label>
              ))}
          </div>
        </Modal>
      )}

      {panel === "bulk-status" && (
        <Modal
          title={`Update status for ${picked.length} leads`}
          close={() => show("")}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await save(
                (d) =>
                  bulkUpdateStatus(
                    d,
                    picked.map((l) => l.id),
                    bulkStatusValue,
                    bulkStatusReason,
                    session?.name,
                  ),
                `Status updated for selected leads`,
              );
              if (ok) {
                show("");
                select(new Set());
              }
            }}
          >
            <label>
              Target status
              <Select
                label="Choose new status"
                required
                options={statusOptions}
                value={bulkStatusValue}
                change={setBulkStatusValue}
              />
            </label>
            <label>
              Reason / Administrative note (optional)
              <input
                value={bulkStatusReason}
                maxLength={180}
                onChange={(e) => setBulkStatusReason(e.target.value)}
                placeholder="e.g., Re-opened for Q4 follow-up campaign"
              />
            </label>
            <div className="actions end">
              <button type="button" onClick={() => show("")}>
                Cancel
              </button>
              <button
                type="submit"
                className="primary"
                disabled={!bulkStatusValue}
              >
                Apply status
              </button>
            </div>
          </form>
        </Modal>
      )}

      {panel && panel !== "columns" && panel !== "bulk-status" && (
        <Modal wide title="Assign or reassign leads" close={() => show("")}>
          <Distribution
            leads={panel === "bulk" ? picked : [panel]}
            done={() => {
              show("");
              select(new Set());
            }}
          />
        </Modal>
      )}
    </>
  );
}

export function Distribution({ leads, done, initial }) {
  const { db, save, session } = useCRM();
  const [method, choose] = useState(leads.length === 1 ? "Manual" : "Bulk");
  const [ids, set] = useState(new Set(initial ? [initial] : []));

  useEffect(() => {
    if (leads.length <= 1 && method === "Manual") return;
    if (leads.length > 1 && method === "Manual") choose("Bulk");
  }, [leads.length]);

  const people = useMemo(() => performanceRows(db, db.leads), [db]);
  const workloadMap = useMemo(
    () => Object.fromEntries(people.map((p) => [p.id, p.pending])),
    [people],
  );
  const selectedIds = [...ids];
  const modeKey =
    method === "Equal distribution"
      ? "equal"
      : method === "Round-robin"
        ? "round-robin"
        : "bulk";
  const plan = useMemo(
    () =>
      method === "Unassign"
        ? []
        : distribute(leads, selectedIds, modeKey, workloadMap),
    [leads, selectedIds, method, modeKey, workloadMap],
  );

  const multiSelect =
    method === "Equal distribution" || method === "Round-robin";
  const changes = plan.filter(
    (a) => leads.find((l) => l.id === a.id)?.owner,
  ).length;
  const assignedCount = leads.filter((l) => l.owner).length;

  return (
    <div className="stack">
      <Tabs
        options={[
          "Manual",
          "Bulk",
          "Equal distribution",
          "Round-robin",
          ...(assignedCount > 0 ? ["Unassign"] : []),
        ]}
        value={method}
        set={(v) => {
          choose(v);
          set(new Set());
        }}
      />

      <div className="pad" style={{ paddingBottom: 4 }}>
        <p className="muted" style={{ margin: 0 }}>
          {method === "Manual" &&
            "Assign a single selected lead to one active telecaller."}
          {method === "Bulk" &&
            "Assign all selected leads to a single active telecaller."}
          {method === "Equal distribution" &&
            "Distributes selected leads to balance pending workload across selected telecallers."}
          {method === "Round-robin" &&
            "Rotates selected leads sequentially (1-to-1 cycle) across selected telecallers."}
          {method === "Unassign" &&
            "Removes the current telecaller assignment and returns leads to the unassigned pool."}
        </p>
      </div>

      {method !== "Unassign" && (
        <Table
          size={8}
          rows={people}
          cols={[
            [
              "name",
              "Telecaller",
              (p) => (
                <label className="check">
                  <input
                    type={multiSelect ? "checkbox" : "radio"}
                    name="target"
                    disabled={!p.active}
                    checked={ids.has(p.id)}
                    onChange={(e) =>
                      set(
                        new Set(
                          e.target.checked
                            ? multiSelect
                              ? [...ids, p.id]
                              : [p.id]
                            : [...ids].filter((v) => v !== p.id),
                        ),
                      )
                    }
                  />
                  <span>{p.name}</span>
                  <span className="muted mono" style={{ fontSize: 11 }}>
                    {p.id}
                  </span>
                </label>
              ),
            ],
            [
              "active",
              "Account",
              (p) => <Badge value={p.active ? "Active" : "Inactive"} />,
            ],
            [
              "total",
              "Workload",
              (p) => <span className="num">{fmt(p.total)}</span>,
            ],
            [
              "pending",
              "Pending",
              (p) => <span className="num">{fmt(p.pending)}</span>,
            ],
            [
              "completed",
              "Completed",
              (p) => <span className="num">{fmt(p.completed)}</span>,
            ],
            [
              "overdue",
              "Overdue",
              (p) => <span className="num">{fmt(p.overdue)}</span>,
            ],
          ]}
        />
      )}

      <div
        className="pad stack"
        style={{
          background: "var(--surface-subtle)",
          borderTop: "1px solid var(--border)",
        }}
      >
        <div className="actions" style={{ justifyContent: "space-between" }}>
          <h3 style={{ margin: 0, fontSize: 13.5 }}>Assignment preview</h3>
          <span className="muted num" style={{ fontSize: 12.5 }}>
            {fmt(leads.length)} leads selected
          </span>
        </div>

        {method === "Unassign" ? (
          <p className="muted" style={{ margin: 0 }}>
            <strong>{fmt(assignedCount)}</strong> assigned lead(s) will be
            returned to the unassigned pool.
          </p>
        ) : ids.size ? (
          <div className="stack" style={{ gap: 6 }}>
            {[...ids].map((id) => {
              const person = people.find((p) => p.id === id);
              const added = plan.filter((a) => a.owner === id).length;
              return (
                <div
                  key={id}
                  className="actions"
                  style={{ justifyContent: "space-between", fontSize: 13 }}
                >
                  <span>
                    {person?.name} ({id})
                  </span>
                  <span className="num">
                    +{fmt(added)} leads · Projected pending:{" "}
                    <strong>{fmt((person?.pending || 0) + added)}</strong>
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <span className="muted">
            Choose at least one active telecaller to preview distribution.
          </span>
        )}

        {method === "Manual" && leads.length > 1 && (
          <span className="warn">
            Manual mode supports 1 lead at a time. Switch to Bulk, Equal
            distribution, or Round-robin.
          </span>
        )}
        {changes > 0 && (
          <span className="muted" style={{ fontSize: 12.5 }}>
            {fmt(changes)} existing assignment(s) will be reassigned. All
            activity history is preserved.
          </span>
        )}

        <div className="actions end">
          {method === "Unassign" ? (
            <button
              type="button"
              className="danger"
              disabled={!assignedCount}
              onClick={async () => {
                const targetIds = leads.filter((l) => l.owner).map((l) => l.id);
                if (
                  await save(
                    (d) =>
                      unassignLeads(
                        d,
                        targetIds,
                        "Removed in assignment workspace",
                        session?.name,
                      ),
                    `${targetIds.length} leads unassigned`,
                  )
                ) {
                  done();
                }
              }}
            >
              <UserMinus size={14} />
              Confirm unassign ({fmt(assignedCount)})
            </button>
          ) : (
            <button
              type="button"
              className="primary"
              disabled={
                !plan.length || (method === "Manual" && leads.length !== 1)
              }
              onClick={async () => {
                if (
                  changes &&
                  !confirm(`Reassign ${changes} existing lead assignment(s)?`)
                )
                  return;
                if (
                  await save(
                    (d) => assign(d, plan, session?.name),
                    `${plan.length} leads assigned`,
                  )
                ) {
                  done();
                }
              }}
            >
              Confirm assignment ({fmt(plan.length)})
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function Assignment() {
  const { db, campaigns, params } = useCRM();
  const [mode, choose] = useState("Unassigned");
  const [f, set] = useState({});
  const [selected, select] = useState(new Set());

  const rows = useMemo(
    () =>
      db.leads
        .filter(
          (l) =>
            !!l.owner === (mode === "Reassign / Unassign") && matches(l, f, db),
        )
        .reverse(),
    [db, mode, f],
  );

  const assignmentHistory = useMemo(
    () =>
      queryEvents(db, {})
        .filter((e) =>
          ["Lead assigned", "Lead reassigned", "Lead unassigned"].includes(
            e.type,
          ),
        )
        .slice(0, 20),
    [db],
  );

  function filter(v) {
    set(v);
    select(new Set());
  }

  return (
    <>
      <Head
        title="Lead Assignment"
        subtitle="Distribute unassigned leads or rebalance existing telecaller queues"
      />

      <div className="split">
        <Panel
          title="Lead pool"
          action={
            <div className="actions">
              <strong className="num">{fmt(rows.length)} leads</strong>
              {selected.size > 0 && (
                <span className="badge" style={{ "--tone": "#2563eb" }}>
                  {fmt(selected.size)} selected
                </span>
              )}
            </div>
          }
        >
          <Tabs
            options={["Unassigned", "Reassign / Unassign"]}
            value={mode}
            set={(v) => {
              choose(v);
              filter({});
            }}
          />
          <Filters
            f={f}
            set={filter}
            owner={mode === "Reassign / Unassign"}
            search="Find leads by name, phone or ID"
          />
          <Selection rows={rows} selected={selected} set={select} />
          <Table
            key={mode + JSON.stringify(f)}
            size={8}
            rows={rows}
            selection={selected}
            setSelection={select}
            cols={[
              ["name", "Customer", (l) => <Customer l={l} />],
              ["phone", "Phone", (l) => <span className="num">{l.phone}</span>],
              ["campaign", "Source", (l) => leadSourceLabel(l, campaigns)],
              ["status", "Status", (l) => <Badge value={l.status} />],
              ["created", "Imported", (l) => shortDate(l.created)],
              ...(mode === "Reassign / Unassign"
                ? [
                    [
                      "owner",
                      "Current telecaller",
                      (l) => <Person id={l.owner} />,
                    ],
                  ]
                : []),
            ]}
          />
        </Panel>

        <Panel
          title="Available telecallers & distribution"
          subtitle="Select leads on the left, then pick distribution method"
        >
          <Distribution
            leads={rows.filter((l) => selected.has(l.id))}
            initial={params.target}
            done={() => filter({})}
          />
        </Panel>
      </div>

      <Panel
        title="Assignment history"
        subtitle="Most recent assignment, reassignment, and unassignment actions"
        action={
          <a
            className="btn sm"
            href={url("activity", { type: "Lead assigned" })}
          >
            Full activity logs <ArrowRight size={13} />
          </a>
        }
      >
        <Table
          size={8}
          rows={assignmentHistory}
          cols={[
            [
              "time",
              "Timestamp",
              (e) => <span className="num">{stamp(e.time)}</span>,
            ],
            ["type", "Action", (e) => <Badge value={e.type} />],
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
            ["detail", "Change"],
            ["user", "Performed by"],
          ]}
        />
      </Panel>
    </>
  );
}

function UpdateCallModal({ l, close }) {
  const { save, people, db } = useCRM();
  const [status, set] = useState("");
  const [complete, mark] = useState(false);
  const open = next(l);
  const allowedStatuses = getStatusNames(db).slice(1);

  return (
    <Modal title="Log call outcome & update" close={close}>
      <p className="muted" style={{ marginTop: 0 }}>
        Submitting on behalf of assigned telecaller{" "}
        <strong>{people[l.owner]?.name}</strong> (Demo simulator)
      </p>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          if (
            await save(
              (d) =>
                submitUpdate(d, l.id, {
                  ...data,
                  status,
                  complete,
                  due: data.due ? new Date(data.due).getTime() : null,
                }),
              "Call outcome recorded",
            )
          ) {
            close();
          }
        }}
      >
        <label>
          Call outcome
          <select name="outcome" required>
            <option value="">Select outcome</option>
            {[
              "Spoke to customer",
              "No answer",
              "Busy",
              "Unreachable",
              "Wrong number",
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Customer response
          <input
            name="response"
            required
            maxLength={240}
            placeholder="Summary of customer response"
          />
        </label>
        <label>
          Telecaller remarks
          <textarea
            name="remarks"
            required
            maxLength={1000}
            rows={3}
            placeholder="Detailed call notes"
          />
        </label>
        <label>
          Updated lead status
          <Select
            label="Select status"
            required
            options={allowedStatuses}
            value={status}
            change={set}
          />
        </label>
        {open && (
          <label className="check">
            <input
              type="checkbox"
              checked={complete}
              onChange={(e) => mark(e.target.checked)}
            />
            Complete open follow-up ({stamp(open.at)})
          </label>
        )}
        {(!open || complete) &&
          !["Converted", "Not interested", "Closed", "Invalid Number"].includes(
            status,
          ) && (
            <label>
              Next follow-up
              <input
                name="due"
                type="datetime-local"
                min={day(Date.now()) + "T00:00"}
                required={status === "Follow-up required"}
              />
            </label>
          )}
        <div className="actions end">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button type="submit" className="primary">
            Submit update
          </button>
        </div>
      </form>
    </Modal>
  );
}

function EditLeadModal({ l, close }) {
  const { db, save, session } = useCRM();
  const [form, setForm] = useState({
    name: l.name || "",
    phone: l.phone || "",
    alt: l.alt || "",
    email: l.email || "",
    address: l.address || "",
    source: l.source || "",
    campaign: l.campaign || "",
    status: l.status || "",
    notes: l.notes || "",
  });
  const [extraRows, setExtraRows] = useState(
    Object.entries(l.extra || {}).map(([k, v]) => ({ k, v })),
  );

  return (
    <Modal wide title={`Edit ${l.name} (${l.id})`} close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const extra = Object.fromEntries(
            extraRows.map((r) => [r.k.trim(), r.v.trim()]).filter(([k]) => k),
          );
          const ok = await save(
            (d) =>
              updateLeadDetails(d, l.id, { ...form, extra }, session?.name),
            "Lead details updated",
          );
          if (ok) close();
        }}
      >
        <div className="fields">
          <label>
            Customer name *
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label>
            Primary phone *
            <input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </label>
          <label>
            Alternate phone
            <input
              value={form.alt}
              onChange={(e) => setForm({ ...form, alt: e.target.value })}
            />
          </label>
          <label>
            Email address
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>
          <label>
            Lead source
            <input
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
            />
          </label>
          <label>
            Campaign
            <Select
              label="Choose campaign"
              options={db.campaigns}
              value={form.campaign}
              change={(v) => setForm({ ...form, campaign: v })}
            />
          </label>
        </div>

        <div className="fields">
          <label>
            Address
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </label>
          <label>
            Current status
            <Select
              label="Choose status"
              required
              options={getStatusNames(db)}
              value={form.status}
              change={(v) => setForm({ ...form, status: v })}
            />
          </label>
        </div>

        <label>
          Additional notes
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </label>

        <div className="stack" style={{ gap: 8 }}>
          <div className="actions" style={{ justifyContent: "space-between" }}>
            <strong style={{ fontSize: 12.5 }}>
              Custom / Additional imported fields
            </strong>
            <button
              type="button"
              className="sm"
              onClick={() => setExtraRows([...extraRows, { k: "", v: "" }])}
            >
              <Plus size={13} />
              Add field
            </button>
          </div>
          {extraRows.map((row, idx) => (
            <div className="actions" key={idx}>
              <input
                placeholder="Field name"
                value={row.k}
                onChange={(e) =>
                  setExtraRows(
                    extraRows.map((r, i) =>
                      i === idx ? { ...r, k: e.target.value } : r,
                    ),
                  )
                }
              />
              <input
                style={{ flex: 1 }}
                placeholder="Field value"
                value={row.v}
                onChange={(e) =>
                  setExtraRows(
                    extraRows.map((r, i) =>
                      i === idx ? { ...r, v: e.target.value } : r,
                    ),
                  )
                }
              />
              <button
                type="button"
                className="icon"
                aria-label="Remove field"
                onClick={() =>
                  setExtraRows(extraRows.filter((_, i) => i !== idx))
                }
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <div className="actions end">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button type="submit" className="primary">
            Save changes
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function LeadProfile({ id }) {
  const { db, people, campaigns, byLead, save, session } = useCRM();
  const [modal, show] = useState("");
  const [followAt, setFollowAt] = useState("");
  const [followNotes, setFollowNotes] = useState("");
  const l = byLead[id];
  const close = () => show("");

  if (!l) {
    return (
      <Panel>
        <Empty
          action={
            <a className="btn" href={url("leads")}>
              Back to All Leads
            </a>
          }
        >
          Lead {id} was not found.
        </Empty>
      </Panel>
    );
  }

  const timeline = db.events.filter(
    (e) => e.lead === id && e.type !== "Remarks submitted",
  );
  const callHistory = db.events.filter((e) => e.lead === id && e.outcome);
  const assignmentHistory = db.events.filter(
    (e) =>
      e.lead === id &&
      ["Lead assigned", "Lead reassigned", "Lead unassigned"].includes(e.type),
  );
  const open = next(l);

  return (
    <>
      <Head
        title={l.name}
        subtitle={`Lead record ${l.id} · Imported ${shortDate(l.created)}`}
        back={["leads", "All Leads"]}
      >
        <button type="button" onClick={() => show("edit")}>
          <Edit3 size={14} />
          Edit lead
        </button>
        <button type="button" onClick={() => show("assign")}>
          <UserPlus size={14} />
          {l.owner ? "Reassign" : "Assign"}
        </button>
        {people[l.owner]?.active && (
          <button
            type="button"
            className="primary"
            onClick={() => show("update")}
          >
            <PhoneCall size={14} />
            Log call update
          </button>
        )}
      </Head>

      <div className="meta">
        <strong className="mono">{id}</strong>
        <Badge value={l.status} />
        <Person id={l.owner} />
        <a href={url("leads", { campaign: l.campaign })}>
          {campaigns[l.campaign]?.name || l.source || "General"}
        </a>
        <span className="muted" style={{ marginLeft: "auto", fontSize: 12 }}>
          Last updated: {stamp(l.updated || l.last || l.created)}
        </span>
      </div>

      <div className="split">
        <div className="stack">
          <Panel
            title="Customer & contact information"
            action={
              <button type="button" className="sm" onClick={() => show("edit")}>
                Edit
              </button>
            }
          >
            <Info
              items={{
                "Customer name": l.name,
                "Primary phone": l.phone,
                "Alternate phone": l.alt,
                Email: l.email,
                Address: l.address,
                "Current status": <Badge value={l.status} />,
              }}
            />
          </Panel>

          <Panel title="Imported lead & custom fields">
            <Info
              items={{
                "Lead source": leadSourceLabel(l, campaigns),
                Campaign: campaigns[l.campaign]?.name,
                "Source file": l.file,
                "Import batch": l.batchId || "—",
                "Import date": stamp(l.created),
                "Additional notes": l.notes,
                ...(l.extra || {}),
              }}
            />
          </Panel>

          <Panel
            title="Scheduled & completed follow-ups"
            action={
              !open && (
                <button
                  type="button"
                  className="sm"
                  onClick={() => {
                    setFollowAt("");
                    setFollowNotes("");
                    show("schedule");
                  }}
                >
                  <Plus size={13} />
                  Schedule
                </button>
              )
            }
          >
            <Info
              items={{
                "Active follow-up": open ? stamp(open.at) : "None scheduled",
                State: open ? (
                  <Badge value={bucket(open)} />
                ) : l.follow.length ? (
                  "Completed"
                ) : (
                  "—"
                ),
              }}
            />
            {open && (
              <div
                className="pad"
                style={{ borderBottom: "1px solid var(--border)" }}
              >
                <div
                  className="actions"
                  style={{ justifyContent: "space-between" }}
                >
                  <span>{open.remarks}</span>
                  <button
                    type="button"
                    className="sm primary"
                    onClick={() =>
                      save(
                        (d) =>
                          completeFollowUp(
                            d,
                            l.id,
                            open.id || open.at,
                            open.remarks,
                            session,
                          ),
                        "Follow-up completed",
                      )
                    }
                  >
                    <CheckCircle2 size={13} />
                    Mark complete
                  </button>
                </div>
              </div>
            )}
            {l.follow
              .filter((x) => x.done)
              .reverse()
              .map((x, idx) => (
                <div className="entry" key={x.id || idx}>
                  <small>
                    Scheduled {stamp(x.at)} · Completed {stamp(x.done)}
                  </small>
                  <p>{x.remarks}</p>
                </div>
              ))}
          </Panel>

          <Panel title="Assignment history">
            {assignmentHistory.length ? (
              assignmentHistory.map((e, i) => (
                <div className="entry" key={i}>
                  <small>
                    {stamp(e.time)} · {e.user}
                  </small>
                  <strong>{e.type}</strong>
                  <p>{e.detail}</p>
                </div>
              ))
            ) : (
              <Empty>No assignment history recorded yet.</Empty>
            )}
          </Panel>
        </div>

        <div className="stack">
          <Panel
            title="Call outcomes & telecaller remarks"
            subtitle={`${fmt(callHistory.length)} submitted call record(s)`}
          >
            {callHistory.length ? (
              callHistory.map((e, idx) => (
                <div className="entry" key={idx}>
                  <div
                    className="actions"
                    style={{ justifyContent: "space-between" }}
                  >
                    <strong>{e.outcome}</strong>
                    <small>{stamp(e.time)}</small>
                  </div>
                  <small>
                    Telecaller: {e.user} · <Badge value={e.status} />
                  </small>
                  <p>
                    <strong>Response:</strong> {e.response}
                  </p>
                  <p>
                    <strong>Remarks:</strong> {e.remarks}
                  </p>
                </div>
              ))
            ) : (
              <Empty>No call outcomes submitted yet.</Empty>
            )}
          </Panel>

          <Panel
            title="Complete chronological activity timeline"
            action={<span className="muted">Newest first</span>}
          >
            {timeline.length ? (
              timeline.map((e, i) => (
                <div className="entry" key={i}>
                  <small>
                    {stamp(e.time)} · {e.user} ({e.actorRole || "admin"})
                  </small>
                  <h3>{e.outcome || e.type}</h3>
                  {e.outcome ? (
                    <>
                      <div className="actions">
                        <Badge value={e.previous} />
                        <ArrowRight size={13} />
                        <Badge value={e.status} />
                      </div>
                      <p>
                        <strong>Response:</strong> {e.response}
                      </p>
                      <p>
                        <strong>Remarks:</strong> {e.remarks}
                      </p>
                    </>
                  ) : (
                    <p>{e.detail}</p>
                  )}
                </div>
              ))
            ) : (
              <Empty>No activity events yet.</Empty>
            )}
          </Panel>
        </div>
      </div>

      {modal === "assign" && (
        <Modal wide title={`Assign or reassign ${l.id}`} close={close}>
          <Distribution leads={[l]} done={close} />
        </Modal>
      )}
      {modal === "update" && <UpdateCallModal l={l} close={close} />}
      {modal === "edit" && <EditLeadModal l={l} close={close} />}
      {modal === "schedule" && (
        <Modal title="Schedule follow-up" close={close}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const ts = new Date(followAt).getTime();
              if (
                await save(
                  (d) =>
                    scheduleFollowUp(
                      d,
                      l.id,
                      { at: ts, remarks: followNotes },
                      session,
                    ),
                  "Follow-up scheduled",
                )
              ) {
                close();
              }
            }}
          >
            <label>
              Follow-up date &amp; time
              <input
                type="datetime-local"
                required
                min={day(Date.now()) + "T00:00"}
                value={followAt}
                onChange={(e) => setFollowAt(e.target.value)}
              />
            </label>
            <label>
              Notes / Call objective
              <textarea
                required
                rows={3}
                value={followNotes}
                onChange={(e) => setFollowNotes(e.target.value)}
                placeholder="Reminder details for assigned telecaller"
              />
            </label>
            <div className="actions end">
              <button type="button" onClick={close}>
                Cancel
              </button>
              <button type="submit" className="primary">
                Save follow-up
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
