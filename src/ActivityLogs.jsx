import React, { useMemo, useState } from "react";
import { Download } from "lucide-react";
import {
  Badge,
  Dates,
  Head,
  Panel,
  SearchBox,
  Select,
  Table,
  url,
  useCRM,
} from "./ui";
import { fmt, queryEvents, stamp } from "./model";
import { exportCsv } from "./files";

export function ActivityLogs() {
  const { db, params } = useCRM();
  const [f, setF] = useState({
    q: params.q || "",
    type: params.type || "",
    employee: params.employee || "",
    from: params.from || "",
    to: params.to || "",
    range: params.range || "",
  });

  const eventTypes = useMemo(() => {
    const set = new Set(db.events.map((e) => e.type).filter(Boolean));
    return [...set].sort();
  }, [db.events]);

  const userOptions = useMemo(
    () => [
      { id: db.admin.name, name: `${db.admin.name} (Admin)` },
      ...db.staff.map((s) => ({ id: s.id, name: `${s.name} (${s.id})` })),
    ],
    [db],
  );

  const rows = useMemo(() => queryEvents(db, f), [db, f]);

  return (
    <>
      <Head
        title="Activity Logs"
        subtitle={`${fmt(rows.length)} recorded audit event(s) across imports, assignments, calls, follow-ups, and account changes`}
      >
        <button
          type="button"
          disabled={!rows.length}
          onClick={() =>
            exportCsv(
              rows.map((e) => ({
                Timestamp: stamp(e.time),
                "Responsible User": e.user,
                Role: e.actorRole || "admin",
                "Activity Type": e.type,
                "Affected Lead": e.lead || "",
                "Affected Telecaller": e.employee || "",
                Details: e.remarks || e.detail || "",
              })),
              "relay-activity-logs.csv",
            )
          }
        >
          <Download size={14} />
          Export CSV
        </button>
      </Head>

      <Panel>
        <div className="filters">
          <SearchBox
            value={f.q}
            change={(v) => setF({ ...f, q: v })}
            placeholder="Search user, lead ID, remarks or details"
          />
          <Select
            label="All activity types"
            options={eventTypes}
            value={f.type}
            change={(v) => setF({ ...f, type: v })}
          />
          <Select
            label="All users"
            options={userOptions}
            value={f.employee}
            change={(v) => setF({ ...f, employee: v })}
          />
          <Dates label="Activity date" f={f} set={setF} />
          {(f.q || f.type || f.employee || f.from || f.to) && (
            <button
              type="button"
              className="link"
              onClick={() =>
                setF({
                  q: "",
                  type: "",
                  employee: "",
                  from: "",
                  to: "",
                  range: "",
                })
              }
            >
              Reset filters
            </button>
          )}
        </div>

        <Table
          size={20}
          rows={rows}
          cols={[
            [
              "time",
              "Timestamp",
              (e) => <span className="num">{stamp(e.time)}</span>,
            ],
            [
              "user",
              "Responsible user",
              (e) => (
                <div>
                  <span className="strong">{e.user}</span>{" "}
                  <span className="muted" style={{ fontSize: 11.5 }}>
                    ({e.actorRole || "admin"})
                  </span>
                </div>
              ),
            ],
            ["type", "Activity type", (e) => <Badge value={e.type} />],
            [
              "record",
              "Affected record",
              (e) => (
                <div className="actions" style={{ gap: 6 }}>
                  {e.lead && (
                    <a className="mono" href={url("leads/" + e.lead)}>
                      {e.lead}
                    </a>
                  )}
                  {e.employee && (
                    <a
                      href={url("team/" + e.employee)}
                      style={{ fontSize: 12 }}
                    >
                      {e.employee}
                    </a>
                  )}
                  {!e.lead && !e.employee && (
                    <span className="muted">System</span>
                  )}
                </div>
              ),
              (e) => e.lead || e.employee || "",
            ],
            [
              "detail",
              "Details",
              (e) => (
                <span>
                  {e.outcome
                    ? `${e.outcome} · ${e.response} · ${e.remarks}`
                    : e.detail || e.remarks || "—"}
                </span>
              ),
            ],
          ]}
        />
      </Panel>
    </>
  );
}
