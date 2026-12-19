import Papa from "papaparse";
import { sample } from "./seed.js";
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
  const ext = file.name.split(".").pop().toLowerCase();
  if (!file.size || file.size > 10 * 1024 * 1024) {
    throw Error("Choose a non-empty file up to 10 MB.");
  }
  onProgress?.(18);

  let matrix;
  if (ext === "pdf") {
    if (!(await file.slice(0, 5).text()).startsWith("%PDF")) {
      throw Error("Invalid PDF file.");
    }
    onProgress?.(55);
    const pdfHeaders = [
      "Customer name",
      "Phone number",
      "Alternate phone",
      "Email",
      "Address",
      "Lead source",
      "City",
      "Language",
    ];
    matrix = [
      pdfHeaders,
      ...Array.from({ length: 12 }, (_, i) => {
        const s = sample(2001 + i);
        return [
          s.name,
          s.phone,
          s.alt,
          s.email,
          s.address,
          s.source,
          s.extra.City,
          s.extra.Language,
        ];
      }),
    ];
  } else if (ext === "csv") {
    const text = await file.text();
    onProgress?.(55);
    const { data, errors } = Papa.parse(text, { skipEmptyLines: "greedy" });
    if (errors.some((e) => e.type === "Quotes")) {
      throw Error("Check the quotation marks in the CSV.");
    }
    matrix = data;
  } else if (["xlsx", "xls"].includes(ext)) {
    const XLSX = await import("@e965/xlsx");
    const buf = await file.arrayBuffer();
    onProgress?.(55);
    const book = XLSX.read(buf, { sheetRows: 10002 });
    matrix = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], {
      header: 1,
      raw: false,
      defval: "",
      blankrows: false,
    });
  } else {
    throw Error("Unsupported format. Upload .xlsx, .xls, .csv, or .pdf.");
  }

  onProgress?.(82);
  if (matrix.length < 2 || matrix[0].length < 2) {
    throw Error(
      "Expected a header row and at least one data row with name and phone columns.",
    );
  }
  if (matrix.length > 10001 || matrix[0].length > 100) {
    throw Error("Use up to 10,000 rows and 100 columns per file.");
  }

  const [first, ...data] = matrix;
  if (data.some((row) => row.length > first.length)) {
    throw Error("Some rows have more values than the header.");
  }
  const headers = first.map((s, i) => String(s).trim() || "Column " + (i + 1));
  if (new Set(headers).size !== headers.length) {
    throw Error("Column headers must be unique.");
  }

  const patterns = {
    name: /^(customer|lead|client|full)?name$|^customer$/,
    phone:
      /^(primary|customer|contact)?(phone|mobile|contact|telephone)(no|number)?$|^number$/,
    alt: /^(alternate|secondary|alt)/,
    email: /^e?mail/,
    address: /address|street|location/,
    source: /^(lead)?source$|^channel$|^origin$/,
    notes: /^(additional|notes|remarks|comments|info)/,
  };

  const map = {};
  for (const [k, re] of Object.entries(patterns)) {
    const idx = headers.findIndex((s) =>
      re.test(s.toLowerCase().replace(/[^a-z]/g, "")),
    );
    if (idx >= 0) map[k] = headers[idx];
  }

  onProgress?.(100);
  return {
    file: file.name,
    pdf: ext === "pdf",
    headers,
    map,
    data: data.map((row) =>
      Object.fromEntries(
        headers.map((h, i) => [h, String(row[i] ?? "").trim()]),
      ),
    ),
  };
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

export function buildSampleCsv() {
  return Papa.unparse([
    {
      "Customer Name": "Karan Malhotra",
      "Phone Number": "9810011223",
      "Alternate Phone": "9810011224",
      Email: "karan.malhotra@example.com",
      Address: "42 MG Road, Bengaluru",
      "Lead Source": "Website Form",
      City: "Bengaluru",
      "Product Interest": "Home Finance",
    },
    {
      "Customer Name": "Meera Krishnan",
      "Phone Number": "9820033445",
      "Alternate Phone": "",
      Email: "meera.k@example.com",
      Address: "18 Bandra West, Mumbai",
      "Lead Source": "Referral",
      City: "Mumbai",
      "Product Interest": "Personal Loans",
    },
    {
      "Customer Name": "Invalid Row Example",
      "Phone Number": "12345",
      "Alternate Phone": "",
      Email: "bad-email",
      Address: "Delhi",
      "Lead Source": "Paid Campaign",
      City: "Delhi",
      "Product Interest": "Credit Cards",
    },
  ]);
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
