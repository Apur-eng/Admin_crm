import Papa from "papaparse";
import { api } from "./api.js";
import { phoneKey, validEmail, validPhone } from "./model.js";

export const fields = {
  name: "Customer name",
  phone: "Phone number",
  alt: "Alternate phone",
  email: "Email",
  address: "Address",
  source: "Lead source",
  notes: "Additional information",
};

export async function parse(file, onProgress) {
  if (!file.size || file.size > 10 * 1024 * 1024)
    throw Error("Choose a non-empty file up to 10 MB.");
  onProgress?.(18);
  const parsed = await api.parse(file);
  onProgress?.(100);
  return parsed;
}

export function validate(
  data,
  map,
  leads,
  excluded = new Set(),
  customFieldMap = null,
) {
  const seen = new Set((leads || []).map((l) => phoneKey(l.phone)));
  const mappedHeaders = new Set(Object.values(map).filter(Boolean));

  const entries = (data || []).map((raw, i) => {
    const row = Object.fromEntries(
      Object.keys(fields).map((k) => [k, String(raw[map[k]] ?? "").trim()]),
    );

    const extra = {};
    for (const [header, val] of Object.entries(raw)) {
      if (mappedHeaders.has(header)) continue;
      if (customFieldMap) {
        const setting = customFieldMap[header];
        if (setting && setting.include !== false) {
          const key = (setting.label || header).trim();
          if (key && val) extra[key] = val;
        }
      } else if (val) {
        extra[header] = val;
      }
    }
    row.extra = extra;

    const missing = !row.name || !row.phone;
    const invalidPhone = !!row.phone && !validPhone(row.phone);
    const invalidEmail = !!row.email && !validEmail(row.email);
    const key = phoneKey(row.phone);
    const duplicate = !missing && !invalidPhone && seen.has(key);
    const isExcluded = excluded.has(i);

    let reason = "Ready";
    if (missing) reason = "Missing required fields";
    else if (invalidPhone) reason = "Invalid phone";
    else if (isExcluded) reason = "Excluded";
    else if (duplicate) reason = "Duplicate";
    else if (invalidEmail) reason = "Invalid email";

    if (reason === "Ready") seen.add(key);
    return {
      id: i,
      raw,
      row,
      missing,
      invalidPhone,
      invalidEmail,
      invalid: invalidPhone || invalidEmail,
      duplicate,
      excluded: isExcluded,
      reason,
    };
  });

  const count = (r) => entries.filter((e) => e.reason === r).length;
  const readyEntries = entries.filter((e) => e.reason === "Ready");

  return {
    entries,
    rows: readyEntries.map((e) => e.row),
    validCount: readyEntries.length,
    duplicates: count("Duplicate"),
    missingCount: count("Missing required fields"),
    invalidPhoneCount: count("Invalid phone"),
    invalidEmailCount: count("Invalid email"),
    invalid:
      count("Missing required fields") +
      count("Invalid phone") +
      count("Invalid email"),
    excluded: count("Excluded"),
  };
}

export function buildTemplateCsv() {
  return Papa.unparse([Object.values(fields)]);
}

export function exportCsv(records, filename) {
  const content = Papa.unparse(records, { escapeFormulae: true });
  const blob = new Blob(["\ufeff", content], {
    type: "text/csv;charset=utf-8",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export async function exportXlsx(records, filename, sheetName = "Export") {
  const XLSX = await import("@e965/xlsx");
  const sheet = XLSX.utils.json_to_sheet(records);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, sheetName.slice(0, 31));
  XLSX.writeFile(book, filename);
}
