import React, { useState } from "react";
import { Download, Plus, RotateCcw, Save } from "lucide-react";
import { Badge, Head, Panel, useCRM } from "./ui";
import {
  createCampaign,
  fmt,
  getStatusConfigs,
  toggleCampaign,
  updateSettings,
} from "./model";

export function Settings() {
  const { db, save, resetDemo } = useCRM();
  const statusConfigs = getStatusConfigs(db, true);

  const [companyName, setCompanyName] = useState(
    db.settings?.companyName || "Relay Financial CRM",
  );
  const [countryCode, setCountryCode] = useState(
    db.settings?.defaultCountryCode || "+91",
  );
  const [newStatusLabel, setNewStatusLabel] = useState("");
  const [newStatusColor, setNewStatusColor] = useState("#2563eb");
  const [newStatusTerminal, setNewStatusTerminal] = useState(false);
  const [newCampaign, setNewCampaign] = useState("");
  const [newCampaignSource, setNewCampaignSource] = useState("Website Form");

  function updateStatusItem(id, patch) {
    const next = statusConfigs.map((s) =>
      s.id === id ? { ...s, ...patch } : s,
    );
    save((d) => updateSettings(d, { statuses: next }), "Lead statuses updated");
  }

  function addCustomStatus(e) {
    e.preventDefault();
    const clean = newStatusLabel.trim();
    if (!clean) return;
    if (
      statusConfigs.some((s) => s.label.toLowerCase() === clean.toLowerCase())
    ) {
      alert("Status name already exists.");
      return;
    }
    const next = [
      ...statusConfigs,
      {
        id: clean,
        label: clean,
        color: newStatusColor,
        terminal: newStatusTerminal,
        system: false,
        active: true,
      },
    ];
    save(
      (d) => updateSettings(d, { statuses: next }),
      `Added status "${clean}"`,
    );
    setNewStatusLabel("");
    setNewStatusTerminal(false);
  }

  function exportSnapshot() {
    const blob = new Blob([JSON.stringify(db, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "relay-crm-snapshot.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  return (
    <>
      <Head
        title="Settings"
        subtitle="Centralized lead statuses, campaigns, import defaults, and workspace configuration"
      />

      <div className="grid2">
        <Panel
          title="Configurable lead statuses"
          subtitle="Core statuses are preserved by default; enable additional CRM statuses or add custom stages"
        >
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Type</th>
                  <th>Terminal / Closed</th>
                  <th>Active</th>
                </tr>
              </thead>
              <tbody>
                {statusConfigs.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Badge value={s.label} />
                    </td>
                    <td className="muted" style={{ fontSize: 12 }}>
                      {s.system ? "Core default" : "Configurable"}
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Mark ${s.label} as terminal`}
                        disabled={s.system}
                        checked={s.terminal}
                        onChange={(e) =>
                          updateStatusItem(s.id, { terminal: e.target.checked })
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Enable ${s.label}`}
                        disabled={s.system}
                        checked={s.active !== false}
                        onChange={(e) =>
                          updateStatusItem(s.id, { active: e.target.checked })
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <form
            className="pad actions wrap"
            style={{ borderTop: "1px solid var(--border)" }}
            onSubmit={addCustomStatus}
          >
            <input
              placeholder="New status label"
              value={newStatusLabel}
              onChange={(e) => setNewStatusLabel(e.target.value)}
            />
            <input
              type="color"
              aria-label="Status badge color"
              value={newStatusColor}
              onChange={(e) => setNewStatusColor(e.target.value)}
              style={{ width: 38, height: 32, padding: 2 }}
            />
            <label className="check">
              <input
                type="checkbox"
                checked={newStatusTerminal}
                onChange={(e) => setNewStatusTerminal(e.target.checked)}
              />
              Terminal
            </label>
            <button type="submit" className="primary sm">
              <Plus size={13} /> Add status
            </button>
          </form>
        </Panel>

        <div className="stack">
          <Panel title="Workspace & import defaults">
            <form
              className="pad stack"
              onSubmit={(e) => {
                e.preventDefault();
                save(
                  (d) =>
                    updateSettings(d, {
                      companyName: companyName.trim() || "Relay CRM",
                      defaultCountryCode: countryCode.trim() || "+91",
                    }),
                  "Workspace settings saved",
                );
              }}
            >
              <label>
                Company / CRM workspace name
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </label>
              <label>
                Default phone country prefix (deduplication normalization)
                <input
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                />
              </label>
              <div className="actions end">
                <button type="submit" className="primary">
                  <Save size={14} /> Save settings
                </button>
              </div>
            </form>
          </Panel>

          <Panel
            title="Campaigns & lead sources"
            subtitle={`${fmt(db.campaigns.length)} configured campaigns`}
          >
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Campaign</th>
                    <th>Source type</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {db.campaigns.map((c) => (
                    <tr key={c.id}>
                      <td className="strong">{c.name}</td>
                      <td className="muted">{c.sourceType || "Campaign"}</td>
                      <td>
                        <Badge value={c.active ? "Active" : "Inactive"} />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="sm"
                          onClick={() =>
                            save(
                              (d) => toggleCampaign(d, c.id, !c.active),
                              `Campaign ${c.active ? "archived" : "activated"}`,
                            )
                          }
                        >
                          {c.active ? "Archive" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <form
              className="pad actions wrap"
              style={{ borderTop: "1px solid var(--border)" }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newCampaign.trim()) return;
                const ok = await save(
                  (d) => createCampaign(d, newCampaign, newCampaignSource),
                  "Campaign created",
                );
                if (ok) setNewCampaign("");
              }}
            >
              <input
                placeholder="New campaign name"
                value={newCampaign}
                onChange={(e) => setNewCampaign(e.target.value)}
              />
              <input
                placeholder="Source type"
                value={newCampaignSource}
                onChange={(e) => setNewCampaignSource(e.target.value)}
              />
              <button type="submit" className="primary sm">
                <Plus size={13} /> Add campaign
              </button>
            </form>
          </Panel>

          <Panel title="Local state & demo utilities">
            <div className="pad stack">
              <p className="muted" style={{ margin: 0 }}>
                Frontend persistence currently uses browser IndexedDB (
                <code>relay-v1</code>, schema version{" "}
                <strong>{db.version}</strong>) shared between the Administrator
                and Telecaller views.
              </p>
              <div className="actions wrap">
                <button type="button" onClick={exportSnapshot}>
                  <Download size={14} /> Export JSON snapshot
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={() => {
                    if (
                      confirm(
                        "Reset all local CRM changes back to the initial 1,292-lead demo dataset?",
                      )
                    ) {
                      resetDemo();
                    }
                  }}
                >
                  <RotateCcw size={14} /> Reset demo data
                </button>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
