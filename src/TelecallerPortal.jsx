import { submitUpdate, completeFollowUp } from "./api";
import React, { useMemo, useState } from "react";
import { CheckCircle2, PhoneCall } from "lucide-react";
import {
  Badge,
  Empty,
  Head,
  Info,
  KPI,
  Modal,
  Panel,
  SearchBox,
  Select,
  Table,
  Tabs,
  useCRM,
} from "./ui";
import {
  bucket,
  collectFollowUps,
  day,
  fmt,
  getStatusNames,
  leadSourceLabel,
  matches,
  next,
  queryEvents,
  stamp,
  stats,
} from "./model";

function TelecallerCallModal({ lead, close }) {
  const { db, save, session } = useCRM();
  const [status, setStatus] = useState("");
  const [complete, setComplete] = useState(false);
  const open = next(lead);
  const allowedStatuses = getStatusNames(db).slice(1);

  return (
    <Modal wide title={`Update lead · ${lead.name} (${lead.id})`} close={close}>
      <div className="stack">
        <Info
          items={{
            Customer: lead.name,
            Phone: lead.phone,
            "Alternate phone": lead.alt,
            Email: lead.email,
            "Current status": <Badge value={lead.status} />,
            "Last remarks": lead.remarks,
          }}
        />
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(e.currentTarget));
            const ok = await save(
              (d) =>
                submitUpdate(
                  d,
                  lead.id,
                  {
                    ...data,
                    status,
                    complete,
                    due: data.due ? new Date(data.due).getTime() : null,
                  },
                  session,
                ),
              "Call update submitted",
            );
            if (ok) close();
          }}
        >
          <div className="fields">
            <label>
              Call outcome *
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
              Updated status *
              <Select
                label="Select status"
                required
                options={allowedStatuses}
                value={status}
                change={setStatus}
              />
            </label>
          </div>
          <label>
            Customer response *
            <input
              name="response"
              required
              maxLength={240}
              placeholder="Summarize what the customer said"
            />
          </label>
          <label>
            Remarks *
            <textarea
              name="remarks"
              required
              rows={3}
              maxLength={1000}
              placeholder="Detailed call notes for admin & follow-up tracking"
            />
          </label>
          {open && (
            <label className="check">
              <input
                type="checkbox"
                checked={complete}
                onChange={(e) => setComplete(e.target.checked)}
              />
              Mark existing follow-up complete ({stamp(open.at)})
            </label>
          )}
          {(!open || complete) &&
            ![
              "Converted",
              "Not Interested",
              "Closed",
              "Invalid Number",
            ].includes(status) && (
              <label>
                Schedule next follow-up
                <input
                  name="due"
                  type="datetime-local"
                  min={day(Date.now()) + "T00:00"}
                  required={status === "Follow-up Required"}
                />
              </label>
            )}
          <div className="actions end">
            <button type="button" onClick={close}>
              Cancel
            </button>
            <button type="submit" className="primary">
              Submit call update
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}

export function TelecallerPortal() {
  const { db, campaigns, session, save } = useCRM();
  const [tab, setTab] = useState("leads");
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [activeLead, setActiveLead] = useState(null);

  const myLeads = useMemo(
    () => db.leads.filter((l) => l.owner === session?.userId).reverse(),
    [db.leads, session?.userId],
  );

  const s = useMemo(() => stats(myLeads, db), [myLeads, db]);

  const filteredLeads = useMemo(
    () => myLeads.filter((l) => matches(l, { q, status: statusFilter }, db)),
    [myLeads, q, statusFilter, db],
  );

  const myFollowUps = useMemo(
    () => collectFollowUps(db, { owner: session?.userId, q }),
    [db, session?.userId, q],
  );

  const myEvents = useMemo(
    () =>
      queryEvents(db, { employee: session?.userId, q }).filter(
        (e) => e.type !== "Remarks submitted",
      ),
    [db, session?.userId, q],
  );

  return (
    <>
      <Head
        title={`Telecaller Workspace · ${session?.name}`}
        subtitle={`${session?.userId} · Restricted view showing only leads assigned to your account`}
      />

      <section className="kpiGrid">
        <KPI label="My assigned leads" value={s.total} />
        <KPI label="Contacted" value={s.contacted} />
        <KPI label="Pending queue" value={s.pending} />
        <KPI
          label="Follow-ups due"
          value={s.overdue + s.dueToday}
          tone={s.overdue > 0 ? "danger" : ""}
          hint={`${fmt(s.overdue)} overdue · ${fmt(s.dueToday)} today`}
        />
        <KPI
          label="Converted"
          value={s.converted}
          tone="success"
          hint={s.rate}
        />
      </section>

      <Panel>
        <Tabs
          options={[
            {
              id: "leads",
              label: `My Assigned Leads (${fmt(myLeads.length)})`,
            },
            {
              id: "followups",
              label: `My Follow-ups (${fmt(myFollowUps.length)})`,
            },
            {
              id: "activity",
              label: `My Call History (${fmt(myEvents.length)})`,
            },
          ]}
          value={tab}
          set={setTab}
        />

        <div className="filters">
          <SearchBox
            value={q}
            change={setQ}
            placeholder="Search assigned lead name, ID, or phone"
          />
          {tab === "leads" && (
            <Select
              label="All statuses"
              options={getStatusNames(db)}
              value={statusFilter}
              change={setStatusFilter}
            />
          )}
        </div>

        {tab === "leads" && (
          <Table
            size={15}
            rows={filteredLeads}
            empty="No assigned leads match your filters."
            cols={[
              ["id", "Lead ID", (l) => <span className="mono">{l.id}</span>],
              [
                "name",
                "Customer",
                (l) => <span className="strong">{l.name}</span>,
              ],
              ["phone", "Phone", (l) => <span className="num">{l.phone}</span>],
              ["source", "Source", (l) => leadSourceLabel(l, campaigns)],
              ["status", "Status", (l) => <Badge value={l.status} />],
              ["last", "Last contacted", (l) => stamp(l.last)],
              [
                "due",
                "Next follow-up",
                (l) => {
                  const open = next(l);
                  if (!open) return <span className="muted">—</span>;
                  return (
                    <span className="actions" style={{ gap: 6 }}>
                      <span className="num">{stamp(open.at)}</span>
                      <Badge value={bucket(open)} />
                    </span>
                  );
                },
              ],
              [
                "actions",
                "Actions",
                (l) => (
                  <button
                    type="button"
                    className="sm primary"
                    onClick={() => setActiveLead(l)}
                  >
                    <PhoneCall size={13} />
                    Log call
                  </button>
                ),
                false,
              ],
            ]}
          />
        )}

        {tab === "followups" && (
          <Table
            size={15}
            rows={myFollowUps}
            empty="No follow-ups scheduled for your leads."
            cols={[
              [
                "leadId",
                "Lead ID",
                (f) => <span className="mono">{f.leadId}</span>,
              ],
              [
                "leadName",
                "Customer",
                (f) => <span className="strong">{f.leadName}</span>,
              ],
              ["phone", "Phone", (f) => <span className="num">{f.phone}</span>],
              [
                "at",
                "Scheduled for",
                (f) => <span className="num">{stamp(f.at)}</span>,
              ],
              ["bucket", "State", (f) => <Badge value={f.bucket} />],
              ["remarks", "Remarks"],
              [
                "actions",
                "Actions",
                (f) =>
                  !f.done ? (
                    <div className="actions" style={{ gap: 4 }}>
                      <button
                        type="button"
                        className="sm"
                        onClick={() =>
                          save(
                            (d) =>
                              completeFollowUp(
                                d,
                                f.leadId,
                                f.id || f.at,
                                f.remarks,
                                session,
                              ),
                            "Follow-up completed",
                          )
                        }
                      >
                        <CheckCircle2 size={13} /> Complete
                      </button>
                      <button
                        type="button"
                        className="sm primary"
                        onClick={() => {
                          const target = myLeads.find((l) => l.id === f.leadId);
                          if (target) setActiveLead(target);
                        }}
                      >
                        Log call
                      </button>
                    </div>
                  ) : (
                    <span className="muted">Done</span>
                  ),
                false,
              ],
            ]}
          />
        )}

        {tab === "activity" &&
          (myEvents.length ? (
            <Table
              size={15}
              rows={myEvents}
              cols={[
                [
                  "time",
                  "Timestamp",
                  (e) => <span className="num">{stamp(e.time)}</span>,
                ],
                ["type", "Action", (e) => <Badge value={e.type} />],
                [
                  "lead",
                  "Lead ID",
                  (e) => <span className="mono">{e.lead || "—"}</span>,
                ],
                [
                  "detail",
                  "Outcome / Details",
                  (e) =>
                    e.outcome
                      ? `${e.outcome} · ${e.response} · ${e.remarks}`
                      : e.detail || "—",
                ],
              ]}
            />
          ) : (
            <Empty>No submissions logged yet.</Empty>
          ))}
      </Panel>

      {activeLead && (
        <TelecallerCallModal
          lead={activeLead}
          close={() => setActiveLead(null)}
        />
      )}
    </>
  );
}
