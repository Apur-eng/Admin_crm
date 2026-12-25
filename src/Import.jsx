import React, { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Trash2,
  UploadCloud,
} from "lucide-react";
import {
  Badge,
  ErrorBanner,
  Head,
  Info,
  Modal,
  Panel,
  Select,
  Summary,
  Table,
  url,
  useCRM,
} from "./ui";
import { buildTemplateCsv, fields, parse, validate } from "./files";
import { importRows } from "./api";
import { fmt, stamp } from "./model";

const STEPS = [
  "Upload",
  "Column Mapping",
  "Data Preview",
  "Validation",
  "Import Confirmation",
  "Import Summary",
];

export function Import() {
  const { db, save } = useCRM();
  const fileInputRef = useRef(null);

  const [step, setStep] = useState(0);
  const [source, setSource] = useState(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  const [map, setMap] = useState({});
  const [customFields, setCustomFields] = useState({});
  const [excluded, setExcluded] = useState(new Set());
  const [filter, setFilter] = useState("");

  const [batchName, setBatchName] = useState("");
  const [sourceLabel, setSourceLabel] = useState("");
  const [campaign, setCampaign] = useState("");
  const [newCampaignName, setNewCampaignName] = useState("");
  const [assignMode, setAssignMode] = useState("unassigned");
  const [singleOwner, setSingleOwner] = useState("");
  const [distMode, setDistMode] = useState("round-robin");
  const [distOwners, setDistOwners] = useState(new Set());

  const [result, setResult] = useState(null);
  const [batchModal, setBatchModal] = useState(null);

  const activeStaff = useMemo(
    () => db.staff.filter((s) => s.active),
    [db.staff],
  );

  const check = useMemo(
    () =>
      source
        ? validate(source.data, map, db.leads, excluded, customFields)
        : null,
    [source, map, db.leads, excluded, customFields],
  );

  const unmappedHeaders = useMemo(() => {
    if (!source) return [];
    const used = new Set(Object.values(map).filter(Boolean));
    return source.headers.filter((h) => !used.has(h));
  }, [source, map]);

  const mappedValues = Object.values(map).filter(Boolean);
  const mappingValid =
    Boolean(map.name && map.phone) &&
    mappedValues.length === new Set(mappedValues).size;

  async function upload(file) {
    if (!file || busy) return;
    setError("");
    setBusy(true);
    setProgress(8);
    try {
      const info = await parse(file, (p) => setProgress(p));
      setSource({ ...info, size: Math.max(1, Math.ceil(file.size / 1024)) });
      setMap(info.map);
      const initCustom = {};
      info.headers.forEach((h) => {
        initCustom[h] = { include: true, label: h };
      });
      setCustomFields(initCustom);
      setExcluded(new Set());
      setFilter("");
      setBatchName(file.name.replace(/\.[^.]+$/, ""));
      setSourceLabel("");
    } catch (e) {
      setSource(null);
      setError(e.message);
      setProgress(0);
    } finally {
      setBusy(false);
    }
  }

  function resetAll() {
    setSource(null);
    setStep(0);
    setProgress(0);
    setError("");
    setMap({});
    setCustomFields({});
    setExcluded(new Set());
    setFilter("");
    setBatchName("");
    setSourceLabel("");
    setCampaign("");
    setNewCampaignName("");
    setAssignMode("unassigned");
    setSingleOwner("");
    setDistOwners(new Set());
    setResult(null);
  }

  function editCell(rowIdx, header, value) {
    if (!source || !header) return;
    const nextData = source.data.map((r, i) =>
      i === rowIdx ? { ...r, [header]: value } : r,
    );
    setSource({ ...source, data: nextData });
  }

  function downloadTemplate() {
    const csv = buildTemplateCsv();
    const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "relay-leads-template.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const targetOwnersList =
    assignMode === "single"
      ? singleOwner
        ? [singleOwner]
        : []
      : assignMode === "distribute"
        ? [...distOwners]
        : [];

  const canConfirmImport =
    Boolean(check?.rows?.length) &&
    Boolean(campaign) &&
    (campaign !== "new" || Boolean(newCampaignName.trim())) &&
    (assignMode === "unassigned" ||
      (assignMode === "single" && Boolean(singleOwner)) ||
      (assignMode === "distribute" && distOwners.size > 0));

  const mappedFieldKeys = Object.keys(fields).filter((k) => map[k]);

  return (
    <>
      <Head
        title="Import Leads"
        subtitle="6-step validated import workflow for Excel (.xlsx/.xls), CSV, and PDF files"
      >
        <button type="button" onClick={downloadTemplate}>
          <Download size={14} />
          Download CSV template
        </button>
      </Head>

      <Panel>
        <div className="steps" role="list" aria-label="Import steps">
          {STEPS.map((label, i) => (
            <span
              key={label}
              role="listitem"
              className={i < step ? "done" : i === step ? "current" : ""}
            >
              <i>{i < step ? "✓" : i + 1}</i>
              <span>{label}</span>
            </span>
          ))}
        </div>

        {/* STEP 1: UPLOAD */}
        {step === 0 && (
          <div className="pad stack">
            <label
              className={`drop ${dragging ? "dragging" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                upload(e.dataTransfer.files[0]);
              }}
            >
              <UploadCloud size={30} />
              <h2>
                {busy
                  ? "Reading and parsing file…"
                  : "Drop your lead file here or click to browse"}
              </h2>
              <span className="muted">
                Supported formats: Excel (.xlsx, .xls), CSV (.csv), PDF (.pdf) ·
                Max 10 MB · Up to 10,000 rows
              </span>
              {busy && (
                <div className="progressTrack" aria-label="Upload progress">
                  <div
                    className="progressFill"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}
              <input
                ref={fileInputRef}
                aria-label="Upload lead file"
                type="file"
                disabled={busy}
                accept=".csv,.xlsx,.xls,.pdf"
                onChange={(e) => {
                  upload(e.target.files[0]);
                  e.target.value = "";
                }}
              />
            </label>

            <ErrorBanner message={error} />

            {source && (
              <div className="meta" style={{ borderRadius: "var(--radius)" }}>
                <FileSpreadsheet size={16} />
                <strong>{source.file}</strong>
                <span className="muted num">
                  {source.size} KB · {fmt(source.data.length)} detected row(s) ·{" "}
                  {source.headers.length} columns
                </span>
                {source.pdf && (
                  <span className="badge" style={{ "--tone": "#b45309" }}>
                    PDF
                  </span>
                )}
                <div className="actions" style={{ marginLeft: "auto" }}>
                  <button
                    type="button"
                    className="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <RefreshCw size={13} />
                    Replace file
                  </button>
                  <button
                    type="button"
                    className="sm danger"
                    onClick={resetAll}
                  >
                    <Trash2 size={13} />
                    Remove
                  </button>
                </div>
              </div>
            )}

            <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>
              Include a header row with customer name and primary phone columns
              on the first sheet. PDFs must contain selectable text in spaced
              columns.
            </p>
          </div>
        )}

        {/* FILE META HEADER FOR STEPS 2-5 */}
        {source && step > 0 && step < 5 && (
          <div className="meta">
            <FileSpreadsheet size={16} />
            <strong>{source.file}</strong>
            <span className="muted num">
              {source.size} KB · {fmt(source.data.length)} rows
            </span>
            {source.pdf && (
              <span className="badge" style={{ "--tone": "#b45309" }}>
                PDF
              </span>
            )}
            <button
              type="button"
              className="sm"
              style={{ marginLeft: "auto" }}
              onClick={() => setStep(0)}
            >
              Change file
            </button>
          </div>
        )}

        {/* STEP 2: COLUMN MAPPING */}
        {step === 1 && source && (
          <div className="pad stack">
            <div>
              <h2 style={{ margin: "0 0 4px", fontSize: 15 }}>
                Map file columns to CRM fields
              </h2>
              <p className="muted" style={{ margin: 0 }}>
                Customer name and Phone number are required. Each column can
                only be mapped once.
              </p>
            </div>

            {!mappingValid && (
              <div className="alertBanner warn">
                Map Customer name and Phone number to distinct columns before
                continuing.
              </div>
            )}

            <div className="fields3">
              {Object.entries(fields).map(([key, label]) => (
                <label key={key}>
                  <span>
                    {label}{" "}
                    {["name", "phone"].includes(key) && (
                      <strong style={{ color: "#b91c1c" }}>*</strong>
                    )}
                  </span>
                  <Select
                    options={source.headers}
                    label="Unmapped"
                    value={map[key] || ""}
                    change={(v) => {
                      setMap({ ...map, [key]: v });
                      setExcluded(new Set());
                    }}
                  />
                </label>
              ))}
            </div>

            <div
              className="panel"
              style={{ background: "var(--surface-subtle)", marginTop: 4 }}
            >
              <header>
                <h2>
                  Unmapped columns &amp; custom fields ({unmappedHeaders.length}
                  )
                </h2>
              </header>
              <div className="pad stack">
                {unmappedHeaders.length ? (
                  unmappedHeaders.map((h) => {
                    const cfg = customFields[h] || { include: true, label: h };
                    return (
                      <div
                        key={h}
                        className="actions wrap"
                        style={{ justifyContent: "space-between" }}
                      >
                        <label className="check" style={{ minWidth: 200 }}>
                          <input
                            type="checkbox"
                            checked={cfg.include !== false}
                            onChange={(e) =>
                              setCustomFields({
                                ...customFields,
                                [h]: { ...cfg, include: e.target.checked },
                              })
                            }
                          />
                          <span>
                            Column <code>{h}</code>
                          </span>
                        </label>
                        {cfg.include !== false ? (
                          <div className="actions">
                            <span className="muted" style={{ fontSize: 12 }}>
                              Save as custom field:
                            </span>
                            <input
                              value={cfg.label}
                              onChange={(e) =>
                                setCustomFields({
                                  ...customFields,
                                  [h]: { ...cfg, label: e.target.value },
                                })
                              }
                            />
                          </div>
                        ) : (
                          <span className="muted" style={{ fontSize: 12 }}>
                            Ignored during import
                          </span>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <span className="muted">
                    All columns from the file are mapped to standard CRM fields.
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 & STEP 4: EDITABLE DATA PREVIEW + VALIDATION */}
        {(step === 2 || step === 3) && check && (
          <>
            <Summary
              items={{
                "Total detected": check.entries.length,
                "Valid / Ready": check.validCount,
                "Missing required": check.missingCount,
                "Invalid phone": check.invalidPhoneCount,
                "Invalid email": check.invalidEmailCount,
                Duplicates: check.duplicates,
                Excluded: check.excluded,
              }}
            />

            <div className="filters">
              {step === 2 ? (
                <span className="muted" style={{ fontSize: 12.5 }}>
                  Click any cell below to edit values inline before validation.
                  Unmapped custom fields active:{" "}
                  <strong>
                    {
                      unmappedHeaders.filter(
                        (h) => customFields[h]?.include !== false,
                      ).length
                    }
                  </strong>
                  .
                </span>
              ) : (
                <>
                  <Select
                    label="All validation states"
                    options={[
                      "Ready",
                      "Missing required fields",
                      "Invalid phone",
                      "Invalid email",
                      "Duplicate",
                      "Excluded",
                    ]}
                    value={filter}
                    change={setFilter}
                  />
                  <button
                    type="button"
                    className="sm"
                    onClick={() => {
                      const nextExcluded = new Set(excluded);
                      check.entries.forEach((e) => {
                        if (e.reason !== "Ready") nextExcluded.add(e.id);
                      });
                      setExcluded(nextExcluded);
                    }}
                  >
                    Exclude all non-ready rows
                  </button>
                  <button
                    type="button"
                    className="sm"
                    onClick={() => setExcluded(new Set())}
                  >
                    Clear exclusions
                  </button>
                  <span className="muted" style={{ fontSize: 12 }}>
                    Fix cells inline or uncheck problematic records to skip
                    them.
                  </span>
                </>
              )}
            </div>

            <Table
              key={step + filter}
              size={10}
              rows={check.entries.filter(
                (e) => step === 2 || !filter || e.reason === filter,
              )}
              cols={[
                ...(step === 3
                  ? [
                      [
                        "include",
                        "Include",
                        (e) => (
                          <input
                            type="checkbox"
                            aria-label={"Include row " + (e.id + 1)}
                            disabled={
                              e.missing ||
                              e.invalidPhone ||
                              e.invalidEmail ||
                              e.duplicate
                            }
                            checked={e.reason === "Ready"}
                            onChange={() => {
                              const s = new Set(excluded);
                              if (s.has(e.id)) s.delete(e.id);
                              else s.add(e.id);
                              setExcluded(s);
                            }}
                          />
                        ),
                        false,
                      ],
                    ]
                  : []),
                [
                  "id",
                  "#",
                  (e) => <span className="muted num">{e.id + 1}</span>,
                ],
                ["reason", "Validation", (e) => <Badge value={e.reason} />],
                ...mappedFieldKeys.map((fieldKey) => {
                  const header = map[fieldKey];
                  return [
                    "field_" + fieldKey,
                    fields[fieldKey],
                    (e) => {
                      const isMissingCell =
                        (fieldKey === "name" || fieldKey === "phone") &&
                        !e.row[fieldKey];
                      const isBadPhone = fieldKey === "phone" && e.invalidPhone;
                      const isBadEmail = fieldKey === "email" && e.invalidEmail;
                      const isDup = fieldKey === "phone" && e.duplicate;
                      const cellClass =
                        isMissingCell || isBadPhone
                          ? "cellInvalid"
                          : isBadEmail || isDup
                            ? "cellWarn"
                            : "";
                      return (
                        <input
                          className={`inlineCellInput ${cellClass}`}
                          aria-label={`Row ${e.id + 1} ${fields[fieldKey]}`}
                          value={e.raw[header] || ""}
                          onChange={(ev) =>
                            editCell(e.id, header, ev.target.value)
                          }
                        />
                      );
                    },
                    (e) => e.raw[header] || "",
                  ];
                }),
                ...(unmappedHeaders.length
                  ? [
                      [
                        "extraPreview",
                        "Custom fields",
                        (e) => {
                          const entries = Object.entries(e.row.extra || {});
                          return entries.length ? (
                            <span className="muted" style={{ fontSize: 12 }}>
                              {entries
                                .map(([k, v]) => `${k}: ${v}`)
                                .join(" · ")}
                            </span>
                          ) : (
                            <span className="muted">—</span>
                          );
                        },
                        false,
                      ],
                    ]
                  : []),
              ]}
            />
          </>
        )}

        {/* STEP 5: IMPORT CONFIRMATION */}
        {step === 4 && check && (
          <div className="pad stack narrow">
            <div>
              <h2 style={{ margin: "0 0 4px", fontSize: 15 }}>
                Confirm import for {fmt(check.rows.length)} ready leads
              </h2>
              <p className="muted" style={{ margin: 0 }}>
                Configure batch metadata, campaign categorization, and initial
                telecaller distribution.
              </p>
            </div>

            <div className="fields">
              <label>
                Import batch name *
                <input
                  required
                  maxLength={80}
                  value={batchName}
                  onChange={(e) => setBatchName(e.target.value)}
                  placeholder="e.g., Q4 Home Loan Leads"
                />
              </label>
              <label>
                Lead source label (optional)
                <input
                  maxLength={80}
                  value={sourceLabel}
                  onChange={(e) => setSourceLabel(e.target.value)}
                  placeholder="e.g., Meta Ads / Partner Sheet"
                />
              </label>
            </div>

            <div className="fields">
              <label>
                Campaign *
                <Select
                  label="Choose campaign"
                  options={[
                    ...db.campaigns.filter((c) => c.active),
                    { id: "new", name: "+ Create new campaign" },
                  ]}
                  value={campaign}
                  change={setCampaign}
                />
              </label>
              {campaign === "new" && (
                <label>
                  New campaign name *
                  <input
                    maxLength={80}
                    value={newCampaignName}
                    onChange={(e) => setNewCampaignName(e.target.value)}
                    placeholder="Enter campaign name"
                  />
                </label>
              )}
            </div>

            <div className="stack" style={{ gap: 8 }}>
              <strong style={{ fontSize: 12.5 }}>
                Initial lead assignment
              </strong>
              <div className="actions wrap">
                {[
                  { id: "unassigned", label: "Import as unassigned" },
                  { id: "single", label: "Assign to one telecaller" },
                  {
                    id: "distribute",
                    label: "Distribute among selected telecallers",
                  },
                ].map((opt) => (
                  <label
                    className="check"
                    key={opt.id}
                    style={{
                      padding: "4px 8px",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius)",
                    }}
                  >
                    <input
                      type="radio"
                      name="assignMode"
                      checked={assignMode === opt.id}
                      onChange={() => setAssignMode(opt.id)}
                    />
                    {opt.label}
                  </label>
                ))}
              </div>

              {assignMode === "single" && (
                <label>
                  Select telecaller *
                  <Select
                    label="Choose active telecaller"
                    options={activeStaff}
                    value={singleOwner}
                    change={setSingleOwner}
                  />
                </label>
              )}

              {assignMode === "distribute" && (
                <div
                  className="panel"
                  style={{ padding: 12, background: "var(--surface-subtle)" }}
                >
                  <div className="stack">
                    <div className="actions">
                      <span className="muted" style={{ fontSize: 12.5 }}>
                        Distribution method:
                      </span>
                      <button
                        type="button"
                        className={`sm ${distMode === "round-robin" ? "primary" : ""}`}
                        onClick={() => setDistMode("round-robin")}
                      >
                        Round-robin
                      </button>
                      <button
                        type="button"
                        className={`sm ${distMode === "equal" ? "primary" : ""}`}
                        onClick={() => setDistMode("equal")}
                      >
                        Equal balance
                      </button>
                    </div>
                    <div className="fields">
                      {activeStaff.map((s) => (
                        <label className="check" key={s.id}>
                          <input
                            type="checkbox"
                            checked={distOwners.has(s.id)}
                            onChange={(e) => {
                              const next = new Set(distOwners);
                              if (e.target.checked) next.add(s.id);
                              else next.delete(s.id);
                              setDistOwners(next);
                            }}
                          />
                          <span>{s.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 6: IMPORT SUMMARY */}
        {step === 5 && result && (
          <div className="stack">
            <div className="pad">
              <div className="alertBanner success">
                <CheckCircle2 size={18} />
                <span>
                  Batch <strong>{result.batchName}</strong> ({result.id})
                  imported successfully.
                </span>
              </div>
            </div>
            <Summary
              items={{
                "Successful records": result.success,
                "Skipped duplicates": result.duplicates,
                "Invalid skipped": result.invalid,
                "Excluded manually": result.excluded,
                "Failed records": result.failed,
              }}
            />
            <div className="pad actions wrap">
              <button type="button" onClick={resetAll}>
                Import another file
              </button>
              <a className="btn" href={url("assignment")}>
                Go to Lead Assignment
              </a>
              <a
                className="btn primary"
                href={url("leads", { batchId: result.id })}
              >
                View imported leads <ArrowRight size={14} />
              </a>
            </div>
          </div>
        )}

        {step < 5 && (
          <footer>
            <div>
              {step > 0 && (
                <button type="button" onClick={() => setStep(step - 1)}>
                  Back
                </button>
              )}
            </div>
            <button
              type="button"
              className="primary"
              disabled={
                !source ||
                busy ||
                (step === 1 && !mappingValid) ||
                (step === 3 && (!mappingValid || !check?.rows?.length)) ||
                (step === 4 && !canConfirmImport)
              }
              onClick={async () => {
                if (step < 4) {
                  setStep(step + 1);
                  return;
                }
                setBusy(true);
                const saved = await save(
                  (d) =>
                    importRows(d, {
                      rows: check.rows,
                      invalid: check.invalid,
                      duplicates: check.duplicates,
                      excluded: check.excluded,
                      file: source.file,
                      pdf: source.pdf,
                      campaign: campaign === "new" ? "" : campaign,
                      name: newCampaignName,
                      owners: targetOwnersList,
                      assignmentMode:
                        assignMode === "unassigned"
                          ? "unassigned"
                          : assignMode === "single"
                            ? "single"
                            : distMode,
                      batchName,
                      sourceLabel,
                    }),
                  "Lead import completed",
                );
                setBusy(false);
                if (saved) {
                  setResult(saved.result);
                  setStep(5);
                }
              }}
            >
              {step === 4 ? "Confirm & import leads" : "Continue"}
              <ArrowRight size={14} />
            </button>
          </footer>
        )}
      </Panel>

      <Panel
        title="Import history"
        subtitle={`${fmt(db.imports.length)} recorded import batches`}
      >
        <Table
          size={10}
          rows={db.imports}
          cols={[
            [
              "batchName",
              "Batch / File",
              (r) => (
                <div>
                  <button
                    type="button"
                    className="link"
                    style={{ padding: 0, fontWeight: 600 }}
                    onClick={() => setBatchModal(r)}
                  >
                    {r.batchName || r.file}
                  </button>
                  <div className="muted" style={{ fontSize: 11.5 }}>
                    {r.file} {r.pdf ? "(PDF)" : ""}
                  </div>
                </div>
              ),
            ],
            ["sourceLabel", "Source", (r) => r.sourceLabel || "—"],
            ["user", "Imported by"],
            [
              "time",
              "Timestamp",
              (r) => <span className="num">{stamp(r.time)}</span>,
            ],
            [
              "total",
              "Total",
              (r) => <span className="num">{fmt(r.total)}</span>,
            ],
            [
              "success",
              "Successful",
              (r) => <span className="num strong">{fmt(r.success)}</span>,
            ],
            [
              "skipped",
              "Skipped",
              (r) => (
                <span className="num">
                  {fmt(
                    (r.duplicates || 0) + (r.invalid || 0) + (r.excluded || 0),
                  )}
                </span>
              ),
              false,
            ],
            [
              "failed",
              "Failed",
              (r) => <span className="num">{fmt(r.failed)}</span>,
            ],
            [
              "state",
              "Status",
              (r) => <Badge value={r.failed ? "Partial" : "Completed"} />,
              false,
            ],
          ]}
        />
      </Panel>

      {batchModal && (
        <Modal
          title={`Import batch · ${batchModal.batchName || batchModal.file}`}
          close={() => setBatchModal(null)}
        >
          <div className="stack">
            <Info
              items={{
                "Batch ID": batchModal.id || "—",
                "Batch name": batchModal.batchName || "—",
                Filename: batchModal.file + (batchModal.pdf ? " (PDF)" : ""),
                "Source label": batchModal.sourceLabel || "—",
                "Imported by": batchModal.user,
                Timestamp: stamp(batchModal.time),
                "Total detected": fmt(batchModal.total),
                Successful: fmt(batchModal.success),
                Duplicates: fmt(batchModal.duplicates),
                Invalid: fmt(batchModal.invalid),
                Excluded: fmt(batchModal.excluded),
                Failed: fmt(batchModal.failed),
              }}
            />
            <div className="actions end">
              <button type="button" onClick={() => setBatchModal(null)}>
                Close
              </button>
              <a
                className="btn primary"
                href={url("leads", {
                  batchId: batchModal.id || batchModal.file,
                })}
                onClick={() => setBatchModal(null)}
              >
                View batch leads <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
