import React, { useMemo, useState } from "react";
import { ArrowRight, Upload, UserPlus } from "lucide-react";
import {
  Badge,
  Empty,
  Head,
  KPI,
  Panel,
  Person,
  Tabs,
  useCRM,
  url,
} from "./ui";
import {
  ago,
  buildAnalytics,
  collectFollowUps,
  fmt,
  performanceRows,
  rate,
  shortDate,
  stamp,
  stats,
} from "./model";

export function Dashboard() {
  const { db } = useCRM();
  const [granularity, setGranularity] = useState("daily");

  const s = useMemo(() => stats(db.leads, db), [db]);
  const activeTelecallers = useMemo(
    () => db.staff.filter((p) => p.active).length,
    [db.staff],
  );
  const analytics = useMemo(
    () => buildAnalytics(db, { granularity }),
    [db, granularity],
  );
  const teamPerf = useMemo(
    () =>
      performanceRows(db, db.leads).sort(
        (a, b) => b.converted - a.converted || b.calls - a.calls,
      ),
    [db],
  );
  const dueFollowUps = useMemo(() => {
    const all = collectFollowUps(db);
    const overdue = all.filter((f) => f.bucket === "Overdue");
    const todayAndUpcoming = all.filter(
      (f) => f.bucket === "Today" || f.bucket === "Upcoming",
    );
    return [...overdue, ...todayAndUpcoming].slice(0, 8);
  }, [db]);

  const recentUpdates = useMemo(
    () =>
      db.events
        .filter(
          (e) =>
            e.lead &&
            e.type !== "Remarks submitted" &&
            e.type !== "Lead imported",
        )
        .slice(0, 8),
    [db.events],
  );

  const recentImports = useMemo(() => db.imports.slice(0, 6), [db.imports]);
  const maxCalls = Math.max(
    1,
    ...analytics.activitySeries.map((r) => r.calls || 0),
  );

  return (
    <>
      <Head
        title="Operations Overview"
        subtitle={`${db.settings?.companyName || "Relay CRM"} · Company-wide lead & telecaller metrics`}
      >
        <a className="btn" href={url("assignment")}>
          <UserPlus size={15} />
          Assign Leads ({fmt(s.unassigned)})
        </a>
        <a className="btn primary" href={url("import")}>
          <Upload size={15} />
          Import Leads
        </a>
      </Head>

      <section className="kpiGrid" aria-label="Key performance indicators">
        <KPI label="Total leads" value={s.total} href={url("leads")} />
        <KPI
          label="Assigned leads"
          value={s.assigned}
          hint={`${rate(s.assigned, s.total)} allocated`}
          href={url("leads", { assigned: "assigned" })}
        />
        <KPI
          label="Unassigned leads"
          value={s.unassigned}
          tone={s.unassigned > 0 ? "warning" : ""}
          hint="Ready for distribution"
          href={url("leads", { owner: "none" })}
        />
        <KPI
          label="Leads contacted"
          value={s.contacted}
          hint={`${rate(s.contacted, s.total)} outreach`}
          href={url("leads", { contacted: "1" })}
        />
        <KPI
          label="Pending leads"
          value={s.pending}
          hint="Active pipeline"
          href={url("leads", { pending: "1" })}
        />
        <KPI
          label="Interested leads"
          value={s.interested}
          href={url("leads", { status: "Interested" })}
        />
        <KPI
          label="Converted leads"
          value={s.converted}
          tone="success"
          href={url("leads", { status: "Converted" })}
        />
        <KPI
          label="Follow-ups due"
          value={s.overdue + s.dueToday}
          tone={s.overdue > 0 ? "danger" : ""}
          hint={`${fmt(s.overdue)} overdue · ${fmt(s.dueToday)} today`}
          href={url("follow-ups", { tab: "Due" })}
        />
        <KPI
          label="Active telecallers"
          value={activeTelecallers}
          hint={`of ${db.staff.length} accounts`}
          href={url("team", { active: "1" })}
        />
        <KPI
          label="Conversion rate"
          value={s.rate}
          tone="success"
          hint={`${fmt(s.converted)} of ${fmt(s.total)}`}
          href={url("reports")}
        />
      </section>

      <div className="grid2">
        <Panel
          title="Lead status distribution"
          subtitle="Click any status to inspect matching leads"
          action={
            <a className="btn sm" href={url("leads")}>
              All leads <ArrowRight size={13} />
            </a>
          }
        >
          <div className="pad stack">
            <div
              className="stackedBar"
              role="img"
              aria-label="Lead status distribution bar"
            >
              {analytics.statusDistribution.map((row) =>
                row.count > 0 ? (
                  <div
                    key={row.status}
                    className="stackedBarSegment"
                    style={{
                      width: `${Math.max(1.5, row.share)}%`,
                      background: row.color,
                    }}
                    title={`${row.status}: ${fmt(row.count)} (${row.share.toFixed(1)}%)`}
                  />
                ) : null,
              )}
            </div>
            <div>
              {analytics.statusDistribution.map((row) => (
                <a
                  key={row.status}
                  href={url("leads", { status: row.status })}
                  className="distRow"
                  style={{ color: "inherit", textDecoration: "none" }}
                >
                  <span
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontWeight: 500,
                    }}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 999,
                        background: row.color,
                        flexShrink: 0,
                      }}
                    />
                    {row.status}
                  </span>
                  <div className="barTrack">
                    <div
                      className="barFill"
                      style={{ width: `${row.share}%`, background: row.color }}
                    />
                  </div>
                  <strong className="num" style={{ textAlign: "right" }}>
                    {fmt(row.count)}
                  </strong>
                  <span className="muted num" style={{ textAlign: "right" }}>
                    {row.share.toFixed(1)}%
                  </span>
                </a>
              ))}
            </div>
          </div>
        </Panel>

        <Panel
          title="Calling activity & conversion trend"
          subtitle="Based on submitted call outcomes and logged conversions"
          action={
            <a className="btn sm" href={url("reports")}>
              Full reports <ArrowRight size={13} />
            </a>
          }
        >
          <Tabs
            options={[
              { id: "daily", label: "Daily (14d)" },
              { id: "weekly", label: "Weekly" },
            ]}
            value={granularity}
            set={setGranularity}
          />
          <div className="pad stack">
            {analytics.activitySeries.length ? (
              <>
                <div
                  className="miniChart"
                  role="img"
                  aria-label="Calling and conversion chart"
                >
                  {analytics.activitySeries.map((pt) => (
                    <div
                      className="miniChartCol"
                      key={pt.period}
                      title={`${pt.period}: ${pt.calls} calls logged, ${pt.conversions} converted`}
                    >
                      <div className="miniBarWrap">
                        <div
                          className="miniBar"
                          style={{
                            height: `${Math.max(6, (pt.calls / maxCalls) * 100)}%`,
                          }}
                        />
                        {pt.conversions > 0 && (
                          <div
                            className="miniBar conv"
                            style={{
                              height: `${Math.max(6, (pt.conversions / maxCalls) * 100)}%`,
                            }}
                          />
                        )}
                      </div>
                      <span className="miniLabel num">
                        {pt.period.slice(5)}
                      </span>
                    </div>
                  ))}
                </div>
                <div
                  className="actions"
                  style={{ justifyContent: "space-between", fontSize: 12 }}
                >
                  <span className="muted">
                    Dark bar: Submitted calls · Green bar: Conversions
                  </span>
                  <span className="num strong">
                    Total outcomes in period: {fmt(analytics.totalCallOutcomes)}
                  </span>
                </div>
              </>
            ) : (
              <Empty>No call outcomes recorded yet.</Empty>
            )}
          </div>
        </Panel>
      </div>

      <Panel
        title="Telecaller performance"
        subtitle="Workload and outcome metrics across telecallers"
        action={
          <a className="btn sm" href={url("team")}>
            Manage team <ArrowRight size={13} />
          </a>
        }
      >
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Telecaller</th>
                <th>Status</th>
                <th>Assigned</th>
                <th>Contacted</th>
                <th>Pending</th>
                <th>Converted</th>
                <th>Conv. Rate</th>
                <th>Overdue Follow-ups</th>
                <th>Calls Today</th>
              </tr>
            </thead>
            <tbody>
              {!teamPerf.length && (
                <tr>
                  <td colSpan={9}>
                    <Empty>No telecallers yet.</Empty>
                  </td>
                </tr>
              )}
              {teamPerf.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Person id={p.id} />
                  </td>
                  <td>
                    <Badge value={p.active ? "Active" : "Inactive"} />
                  </td>
                  <td className="num">
                    <a href={url("leads", { owner: p.id })}>{fmt(p.total)}</a>
                  </td>
                  <td className="num">{fmt(p.contacted)}</td>
                  <td className="num">{fmt(p.pending)}</td>
                  <td className="num strong">{fmt(p.converted)}</td>
                  <td className="num">{p.rate}</td>
                  <td className="num">
                    {p.overdue > 0 ? (
                      <a
                        href={url("follow-ups", {
                          owner: p.id,
                          tab: "Overdue",
                        })}
                        style={{ color: "#b91c1c", fontWeight: 600 }}
                      >
                        {fmt(p.overdue)}
                      </a>
                    ) : (
                      "0"
                    )}
                  </td>
                  <td className="num">{fmt(p.today)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid2">
        <Panel
          title="Upcoming & overdue follow-ups"
          subtitle="Prioritized by urgency"
          action={
            <a className="btn sm" href={url("follow-ups")}>
              All follow-ups <ArrowRight size={13} />
            </a>
          }
        >
          {dueFollowUps.length ? (
            dueFollowUps.map((f) => (
              <div className="entry" key={f.id}>
                <div
                  className="actions"
                  style={{ justifyContent: "space-between" }}
                >
                  <div className="actions">
                    <a className="strong" href={url("leads/" + f.leadId)}>
                      {f.leadName}
                    </a>
                    <span className="muted mono">{f.leadId}</span>
                  </div>
                  <Badge value={f.bucket} />
                </div>
                <small>
                  {stamp(f.at)} · <Person id={f.ownerId} />
                </small>
                {f.remarks && <p>{f.remarks}</p>}
              </div>
            ))
          ) : (
            <Empty>No pending follow-ups scheduled.</Empty>
          )}
        </Panel>

        <div className="stack">
          <Panel
            title="Recent lead updates"
            action={
              <a className="btn sm" href={url("activity")}>
                Activity logs <ArrowRight size={13} />
              </a>
            }
          >
            {recentUpdates.length ? (
              recentUpdates.map((e, idx) => (
                <div className="entry" key={idx}>
                  <div
                    className="actions"
                    style={{ justifyContent: "space-between" }}
                  >
                    <span className="strong">{e.outcome || e.type}</span>
                    <small>{ago(e.time)}</small>
                  </div>
                  <small>
                    {e.user} · <a href={url("leads/" + e.lead)}>{e.lead}</a>
                  </small>
                  <p>{e.detail}</p>
                </div>
              ))
            ) : (
              <Empty>No recent updates.</Empty>
            )}
          </Panel>

          <Panel
            title="Recent imports"
            action={
              <a className="btn sm" href={url("import")}>
                Import history <ArrowRight size={13} />
              </a>
            }
          >
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Batch / File</th>
                    <th>Imported</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {!recentImports.length && (
                    <tr>
                      <td colSpan={3}>
                        <Empty>No imports yet.</Empty>
                      </td>
                    </tr>
                  )}
                  {recentImports.map((imp) => (
                    <tr key={imp.id || imp.file + imp.time}>
                      <td>
                        <a
                          className="strong"
                          href={url("leads", { batchId: imp.id || imp.file })}
                        >
                          {imp.batchName || imp.file}
                        </a>
                        <div className="muted" style={{ fontSize: 11.5 }}>
                          {imp.file} · {imp.user}
                        </div>
                      </td>
                      <td className="num">
                        {fmt(imp.success)} / {fmt(imp.total)}
                      </td>
                      <td className="muted num">{shortDate(imp.time)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
