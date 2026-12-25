import { completeFollowUp } from "./api";
import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  List,
} from "lucide-react";
import {
  Badge,
  Dates,
  Empty,
  Head,
  KPI,
  Panel,
  Person,
  SearchBox,
  Select,
  Table,
  Tabs,
  url,
  useCRM,
} from "./ui";
import { collectFollowUps, day, fmt, stamp, today } from "./model";

function buildMonthGrid(year, month) {
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7; // Monday first
  const startDate = new Date(year, month, 1 - startOffset);
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(startDate);
    d.setDate(startDate.getDate() + i);
    cells.push({
      dateStr: day(d.getTime()),
      dayNum: d.getDate(),
      inMonth: d.getMonth() === month,
    });
  }
  return cells;
}

export function FollowUps() {
  const { db, params, save, session } = useCRM();
  const [tab, setTab] = useState(params.tab || "Due");
  const [view, setView] = useState("table");
  const [f, setF] = useState({
    q: params.q || "",
    owner: params.owner || "",
    from: params.from || "",
    to: params.to || "",
    range: params.range || "",
  });
  const nowDate = new Date();
  const [calMonth, setCalMonth] = useState({
    year: nowDate.getFullYear(),
    month: nowDate.getMonth(),
  });
  const [selectedDay, setSelectedDay] = useState(today());

  useEffect(() => {
    if (params.tab) setTab(params.tab);
    if (params.owner) setF((prev) => ({ ...prev, owner: params.owner }));
  }, [params.tab, params.owner]);

  const allUnfiltered = useMemo(
    () =>
      collectFollowUps(db, { owner: f.owner, q: f.q, from: f.from, to: f.to }),
    [db, f],
  );

  const counts = useMemo(() => {
    const c = {
      All: allUnfiltered.length,
      Overdue: 0,
      Today: 0,
      Upcoming: 0,
      Completed: 0,
    };
    for (const item of allUnfiltered) c[item.bucket]++;
    c.Due = c.Overdue + c.Today;
    return c;
  }, [allUnfiltered]);

  const filtered = useMemo(
    () =>
      allUnfiltered.filter((item) => {
        if (tab === "All") return true;
        if (tab === "Due")
          return item.bucket === "Overdue" || item.bucket === "Today";
        return item.bucket === tab;
      }),
    [allUnfiltered, tab],
  );

  const groupedByDay = useMemo(() => {
    const map = {};
    for (const item of filtered) {
      const k = day(item.at);
      if (!map[k]) map[k] = [];
      map[k].push(item);
    }
    return map;
  }, [filtered]);

  const calendarCells = useMemo(
    () => buildMonthGrid(calMonth.year, calMonth.month),
    [calMonth],
  );
  const monthLabel = new Date(
    calMonth.year,
    calMonth.month,
    1,
  ).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const shiftMonth = (delta) => {
    const next = new Date(calMonth.year, calMonth.month + delta, 1);
    setCalMonth({ year: next.getFullYear(), month: next.getMonth() });
  };

  return (
    <>
      <Head
        title="Follow-up Management"
        subtitle="Track overdue, today's, upcoming, and completed customer callbacks across telecallers"
      >
        <div className="actions">
          <button
            type="button"
            className={view === "table" ? "primary" : ""}
            onClick={() => setView("table")}
          >
            <List size={14} />
            Table view
          </button>
          <button
            type="button"
            className={view === "calendar" ? "primary" : ""}
            onClick={() => setView("calendar")}
          >
            <Calendar size={14} />
            Calendar view
          </button>
        </div>
      </Head>

      <section className="kpiGrid">
        <KPI
          label="Overdue follow-ups"
          value={counts.Overdue}
          tone={counts.Overdue > 0 ? "danger" : ""}
        />
        <KPI
          label="Due today"
          value={counts.Today}
          tone={counts.Today > 0 ? "warning" : ""}
        />
        <KPI label="Upcoming" value={counts.Upcoming} />
        <KPI label="Completed" value={counts.Completed} tone="success" />
        <KPI label="Total matching" value={counts.All} />
      </section>

      <Panel>
        <Tabs
          options={[
            { id: "Due", label: `Due & Overdue (${fmt(counts.Due)})` },
            { id: "Overdue", label: `Overdue (${fmt(counts.Overdue)})` },
            { id: "Today", label: `Today (${fmt(counts.Today)})` },
            { id: "Upcoming", label: `Upcoming (${fmt(counts.Upcoming)})` },
            { id: "Completed", label: `Completed (${fmt(counts.Completed)})` },
            { id: "All", label: `All (${fmt(counts.All)})` },
          ]}
          value={tab}
          set={setTab}
        />

        <div className="filters">
          <SearchBox
            value={f.q}
            change={(v) => setF({ ...f, q: v })}
            placeholder="Search lead ID, customer, phone, or remarks"
          />
          <Select
            label="All telecallers"
            options={[{ id: "none", name: "Unassigned" }, ...db.staff]}
            value={f.owner}
            change={(v) => setF({ ...f, owner: v })}
          />
          <Dates label="Scheduled date" f={f} set={setF} />
          {(f.q || f.owner || f.from || f.to) && (
            <button
              type="button"
              className="link"
              onClick={() =>
                setF({ q: "", owner: "", from: "", to: "", range: "" })
              }
            >
              Reset filters
            </button>
          )}
        </div>

        {view === "table" ? (
          <Table
            size={15}
            rows={filtered}
            cols={[
              [
                "leadId",
                "Lead ID",
                (item) => (
                  <a className="mono" href={url("leads/" + item.leadId)}>
                    {item.leadId}
                  </a>
                ),
              ],
              [
                "leadName",
                "Customer",
                (item) => (
                  <a className="strong" href={url("leads/" + item.leadId)}>
                    {item.leadName}
                  </a>
                ),
              ],
              [
                "phone",
                "Phone",
                (item) => <span className="num">{item.phone}</span>,
              ],
              [
                "ownerName",
                "Telecaller",
                (item) => <Person id={item.ownerId} />,
              ],
              [
                "at",
                "Scheduled for",
                (item) => <span className="num">{stamp(item.at)}</span>,
              ],
              [
                "bucket",
                "Schedule state",
                (item) => <Badge value={item.bucket} />,
              ],
              [
                "leadStatus",
                "Lead status",
                (item) => <Badge value={item.leadStatus} />,
              ],
              ["remarks", "Remarks"],
              [
                "actions",
                "Actions",
                (item) => (
                  <div className="actions" style={{ gap: 4 }}>
                    <a className="btn sm" href={url("leads/" + item.leadId)}>
                      Open lead
                    </a>
                    {!item.done && (
                      <button
                        type="button"
                        className="sm"
                        onClick={() =>
                          save(
                            (d) =>
                              completeFollowUp(
                                d,
                                item.leadId,
                                item.id || item.at,
                                item.remarks,
                                session,
                              ),
                            "Follow-up marked complete",
                          )
                        }
                      >
                        <CheckCircle2 size={13} />
                        Complete
                      </button>
                    )}
                  </div>
                ),
                false,
              ],
            ]}
          />
        ) : (
          <div>
            <div
              className="filters"
              style={{ justifyContent: "space-between" }}
            >
              <div className="actions">
                <button
                  type="button"
                  className="sm"
                  onClick={() => shiftMonth(-1)}
                >
                  <ChevronLeft size={14} />
                </button>
                <strong style={{ minWidth: 140, textAlign: "center" }}>
                  {monthLabel}
                </strong>
                <button
                  type="button"
                  className="sm"
                  onClick={() => shiftMonth(1)}
                >
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  className="sm"
                  onClick={() => {
                    const n = new Date();
                    setCalMonth({ year: n.getFullYear(), month: n.getMonth() });
                    setSelectedDay(today());
                  }}
                >
                  Today
                </button>
              </div>
              <span className="muted" style={{ fontSize: 12 }}>
                Click any date to inspect all scheduled follow-ups
              </span>
            </div>

            <div className="calendarGrid">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <div className="calHead" key={d}>
                  {d}
                </div>
              ))}
              {calendarCells.map((cell) => {
                const items = groupedByDay[cell.dateStr] || [];
                const isToday = cell.dateStr === today();
                return (
                  <button
                    type="button"
                    key={cell.dateStr}
                    className={`calCell ${cell.inMonth ? "" : "dim"} ${selectedDay === cell.dateStr ? "selected" : ""}`}
                    onClick={() => setSelectedDay(cell.dateStr)}
                  >
                    <div className="calDayRow">
                      <span>{cell.dayNum}</span>
                      {isToday && (
                        <span
                          className="badge"
                          style={{
                            "--tone": "#b45309",
                            padding: "0 4px",
                            fontSize: 10,
                          }}
                        >
                          Today
                        </span>
                      )}
                    </div>
                    {items.slice(0, 3).map((it) => (
                      <span key={it.id} className={`calPill ${it.bucket}`}>
                        {it.leadName}
                      </span>
                    ))}
                    {items.length > 3 && (
                      <span className="muted" style={{ fontSize: 11 }}>
                        +{items.length - 3} more
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div
              className="pad"
              style={{ borderTop: "1px solid var(--border)" }}
            >
              <h3 style={{ margin: "0 0 10px", fontSize: 14 }}>
                Follow-ups on {selectedDay} (
                {(groupedByDay[selectedDay] || []).length})
              </h3>
              {(groupedByDay[selectedDay] || []).length ? (
                (groupedByDay[selectedDay] || []).map((item) => (
                  <div className="entry" key={item.id}>
                    <div
                      className="actions"
                      style={{ justifyContent: "space-between" }}
                    >
                      <div className="actions">
                        <a
                          className="strong"
                          href={url("leads/" + item.leadId)}
                        >
                          {item.leadName}
                        </a>
                        <span className="mono muted">{item.leadId}</span>
                        <Badge value={item.bucket} />
                      </div>
                      {!item.done && (
                        <button
                          type="button"
                          className="sm"
                          onClick={() =>
                            save(
                              (d) =>
                                completeFollowUp(
                                  d,
                                  item.leadId,
                                  item.id || item.at,
                                  item.remarks,
                                  session,
                                ),
                              "Follow-up completed",
                            )
                          }
                        >
                          <CheckCircle2 size={13} /> Complete
                        </button>
                      )}
                    </div>
                    <small>
                      {stamp(item.at)} · <Person id={item.ownerId} /> ·{" "}
                      {item.phone}
                    </small>
                    {item.remarks && <p>{item.remarks}</p>}
                  </div>
                ))
              ) : (
                <Empty>
                  No matching follow-ups scheduled for {selectedDay}.
                </Empty>
              )}
            </div>
          </div>
        )}
      </Panel>
    </>
  );
}
