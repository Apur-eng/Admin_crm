import React, { useMemo, useState } from "react";
import { Download } from "lucide-react";
import {
  Badge,
  Dates,
  Empty,
  Head,
  KPI,
  Panel,
  Person,
  Select,
  Tabs,
  url,
  useCRM,
} from "./ui";
import { buildAnalytics, fmt, rate } from "./model";
import { exportCsv, exportXlsx } from "./files";

export function Reports() {
  const { db } = useCRM();
  const [f, setF] = useState({ owner: "", from: "", to: "", range: "" });
  const [granularity, setGranularity] = useState("daily");
  const [reportTab, setReportTab] = useState("overview");

  const data = useMemo(
    () => buildAnalytics(db, { ...f, granularity }),
    [db, f, granularity],
  );

  function exportActiveReport(format) {
    let rows = [];
    let filename = "relay-report";
    if (reportTab === "telecallers" || reportTab === "overview") {
      filename = "relay-telecaller-performance";
      rows = data.telecallerPerformance.map((p) => ({
        "Employee ID": p.id,
        Telecaller: p.name,
        Status: p.active ? "Active" : "Inactive",
        Assigned: p.total,
        Contacted: p.contacted,
        Pending: p.pending,
        Interested: p.interested,
        Converted: p.converted,
        "Conversion Rate": p.rate,
        "Calls Logged": p.calls,
        "Overdue Follow-ups": p.overdue,
      }));
    } else if (reportTab === "sources") {
      filename = "relay-source-performance";
      rows = data.sourcePerformance.map((s) => ({
        "Source / Campaign": s.name,
        Total: s.total,
        Assigned: s.assigned,
        Contacted: s.contacted,
        Interested: s.interested,
        Converted: s.converted,
        "Conversion Rate": s.rate,
        Pending: s.pending,
      }));
    } else if (reportTab === "followups") {
      filename = "relay-followup-completion";
      rows = [
        {
          Total: data.followSummary.total,
          Completed: data.followSummary.completed,
          Overdue: data.followSummary.overdue,
          Today: data.followSummary.today,
          Upcoming: data.followSummary.upcoming,
          "Completion Rate": data.followSummary.completionRate,
        },
      ];
    } else {
      filename = `relay-activity-${granularity}`;
      rows = data.activitySeries.map((r) => ({
        Period: r.period,
        "Submitted Call Outcomes": r.calls,
        "Unique Leads Contacted": r.uniqueLeads,
        Conversions: r.conversions,
        "Follow-ups Completed": r.followUpsDone,
        "Outcome Conversion Rate": r.conversionRate,
      }));
    }

    if (format === "xlsx") exportXlsx(rows, `${filename}.xlsx`, "Report");
    else exportCsv(rows, `${filename}.csv`);
  }

  const s = data.summary;
  const maxCalls = Math.max(1, ...data.activitySeries.map((r) => r.calls || 0));

  return (
    <>
      <Head
        title="Reports & Analytics"
        subtitle="Operational reports calculated strictly from submitted call outcomes, follow-ups, and lead statuses"
      >
        <button type="button" onClick={() => exportActiveReport("csv")}>
          <Download size={14} />
          Export CSV
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => exportActiveReport("xlsx")}
        >
          <Download size={14} />
          Export Excel
        </button>
      </Head>

      <Panel>
        <div className="filters">
          <Select
            label="All telecallers"
            options={db.staff}
            value={f.owner}
            change={(v) => setF({ ...f, owner: v })}
          />
          <Dates label="Report period" f={f} set={setF} />
          {(f.owner || f.from || f.to) && (
            <button
              type="button"
              className="link"
              onClick={() => setF({ owner: "", from: "", to: "", range: "" })}
            >
              Reset filters
            </button>
          )}
          <span className="muted" style={{ marginLeft: "auto", fontSize: 12 }}>
            Call analytics reflect submitted call outcomes (personal phone
            calls, no auto-dialer durations).
          </span>
        </div>

        <Tabs
          options={[
            { id: "overview", label: "Lead Conversion & Status" },
            { id: "telecallers", label: "Telecaller Performance" },
            { id: "sources", label: "Lead Source Performance" },
            { id: "followups", label: "Follow-up Completion" },
            { id: "activity", label: "Daily / Weekly / Monthly Activity" },
          ]}
          value={reportTab}
          set={setReportTab}
        />
      </Panel>

      <section className="kpiGrid">
        <KPI label="Filtered leads" value={s.total} />
        <KPI
          label="Contacted"
          value={s.contacted}
          hint={rate(s.contacted, s.total)}
        />
        <KPI
          label="Interested"
          value={s.interested}
          hint={rate(s.interested, s.total)}
        />
        <KPI label="Converted" value={s.converted} tone="success" />
        <KPI label="Conversion rate" value={s.rate} tone="success" />
      </section>

      {reportTab === "overview" && (
        <div className="grid2">
          <Panel
            title="Lead conversion funnel"
            subtitle="Pipeline progression from import to conversion"
          >
            <div className="pad stack">
              {[
                { label: "Total Leads", count: s.total, color: "#475569" },
                {
                  label: "Assigned to Telecaller",
                  count: s.assigned,
                  color: "#334155",
                },
                {
                  label: "Contacted (Outcome Logged)",
                  count: s.contacted,
                  color: "#0284c7",
                },
                { label: "Interested", count: s.interested, color: "#2563eb" },
                { label: "Converted", count: s.converted, color: "#15803d" },
              ].map((step) => {
                const pct = s.total ? (100 * step.count) / s.total : 0;
                return (
                  <div
                    className="distRow"
                    key={step.label}
                    style={{ gridTemplateColumns: "190px 1fr 70px 65px" }}
                  >
                    <span className="strong">{step.label}</span>
                    <div className="barTrack">
                      <div
                        className="barFill"
                        style={{ width: `${pct}%`, background: step.color }}
                      />
                    </div>
                    <span className="num strong" style={{ textAlign: "right" }}>
                      {fmt(step.count)}
                    </span>
                    <span className="muted num" style={{ textAlign: "right" }}>
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel
            title="Lead status distribution"
            subtitle="Breakdown across configured statuses"
          >
            <div className="pad stack">
              {data.statusDistribution.map((row) => (
                <a
                  key={row.status}
                  href={url("leads", { status: row.status, owner: f.owner })}
                  className="distRow"
                  style={{ color: "inherit", textDecoration: "none" }}
                >
                  <span
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 999,
                        background: row.color,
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
          </Panel>
        </div>
      )}

      {(reportTab === "overview" || reportTab === "telecallers") && (
        <Panel
          title="Telecaller performance report"
          subtitle="Submitted outcomes, pipeline queue, and conversion rates"
        >
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Employee ID</th>
                  <th>Telecaller</th>
                  <th>Status</th>
                  <th>Assigned</th>
                  <th>Contacted</th>
                  <th>Pending</th>
                  <th>Interested</th>
                  <th>Converted</th>
                  <th>Conversion Rate</th>
                  <th>Submitted Calls</th>
                  <th>Overdue</th>
                </tr>
              </thead>
              <tbody>
                {data.telecallerPerformance.map((p) => (
                  <tr key={p.id}>
                    <td className="mono">{p.id}</td>
                    <td>
                      <Person id={p.id} />
                    </td>
                    <td>
                      <Badge value={p.active ? "Active" : "Inactive"} />
                    </td>
                    <td className="num">{fmt(p.total)}</td>
                    <td className="num">{fmt(p.contacted)}</td>
                    <td className="num">{fmt(p.pending)}</td>
                    <td className="num">{fmt(p.interested)}</td>
                    <td className="num strong">{fmt(p.converted)}</td>
                    <td className="num">{p.rate}</td>
                    <td className="num">{fmt(p.calls)}</td>
                    <td
                      className="num"
                      style={{ color: p.overdue ? "#b91c1c" : undefined }}
                    >
                      {fmt(p.overdue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {(reportTab === "overview" || reportTab === "sources") && (
        <Panel
          title="Lead source & campaign performance"
          subtitle="Lead volume and conversion efficiency by campaign/source"
        >
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Campaign / Source</th>
                  <th>State</th>
                  <th>Total Leads</th>
                  <th>Assigned</th>
                  <th>Contacted</th>
                  <th>Interested</th>
                  <th>Converted</th>
                  <th>Pending</th>
                  <th>Conversion Rate</th>
                </tr>
              </thead>
              <tbody>
                {data.sourcePerformance.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <a
                        className="strong"
                        href={url("leads", { campaign: c.id })}
                      >
                        {c.name}
                      </a>
                    </td>
                    <td>
                      <Badge value={c.active ? "Active" : "Inactive"} />
                    </td>
                    <td className="num">{fmt(c.total)}</td>
                    <td className="num">{fmt(c.assigned)}</td>
                    <td className="num">{fmt(c.contacted)}</td>
                    <td className="num">{fmt(c.interested)}</td>
                    <td className="num strong">{fmt(c.converted)}</td>
                    <td className="num">{fmt(c.pending)}</td>
                    <td className="num">{c.rate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {(reportTab === "overview" || reportTab === "followups") && (
        <Panel
          title="Follow-up completion report"
          subtitle="Scheduled vs completed vs overdue follow-ups"
        >
          <div className="pad">
            <div className="kpiGrid">
              <KPI label="Total scheduled" value={data.followSummary.total} />
              <KPI
                label="Completed"
                value={data.followSummary.completed}
                tone="success"
              />
              <KPI
                label="Overdue"
                value={data.followSummary.overdue}
                tone={data.followSummary.overdue > 0 ? "danger" : ""}
              />
              <KPI
                label="Due today"
                value={data.followSummary.today}
                tone="warning"
              />
              <KPI
                label="Completion rate"
                value={data.followSummary.completionRate}
                tone="success"
              />
            </div>
          </div>
        </Panel>
      )}

      {(reportTab === "overview" || reportTab === "activity") && (
        <Panel
          title="Daily, weekly & monthly calling activity"
          subtitle="Submitted call outcomes, follow-ups completed, and conversions"
        >
          <Tabs
            options={[
              { id: "daily", label: "Daily" },
              { id: "weekly", label: "Weekly" },
              { id: "monthly", label: "Monthly" },
            ]}
            value={granularity}
            set={setGranularity}
          />
          {data.activitySeries.length ? (
            <>
              <div className="pad">
                <div className="miniChart">
                  {data.activitySeries.map((pt) => (
                    <div
                      className="miniChartCol"
                      key={pt.period}
                      title={`${pt.period}: ${pt.calls} calls, ${pt.conversions} conversions`}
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
                      <span className="miniLabel num">{pt.period}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Period</th>
                      <th>Submitted Call Outcomes</th>
                      <th>Unique Leads Touched</th>
                      <th>Follow-ups Completed</th>
                      <th>Conversions</th>
                      <th>Outcome Conv. Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...data.activitySeries].reverse().map((r) => (
                      <tr key={r.period}>
                        <td className="num strong">{r.period}</td>
                        <td className="num">{fmt(r.calls)}</td>
                        <td className="num">{fmt(r.uniqueLeads)}</td>
                        <td className="num">{fmt(r.followUpsDone)}</td>
                        <td className="num strong">{fmt(r.conversions)}</td>
                        <td className="num">{r.conversionRate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <Empty>No call activity recorded for the selected filters.</Empty>
          )}
        </Panel>
      )}
    </>
  );
}
