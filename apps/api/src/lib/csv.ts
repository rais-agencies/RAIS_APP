/**
 * Escapes a single CSV field following RFC-4180 and neutralizes leading formula
 * characters (=, +, -, @) to protect spreadsheet tools.
 */
export function escapeCsvCell(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  let str = String(raw);
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function buildCsvDocument(
  headers: string[],
  rows: Array<Array<unknown>>,
): string {
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(","));
  }
  return lines.join("\r\n");
}

/**
 * Parses an RFC-4180 CSV string into header-keyed record objects.
 */
export function parseCsvRecords(csvText: string): Array<Record<string, string>> {
  const clean = csvText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]!;
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  const nonEmptyRows = rows.filter((r) =>
    r.some((cell) => cell.trim().length > 0),
  );
  if (nonEmptyRows.length < 2) return [];

  const headers = nonEmptyRows[0]!.map((h) => h.trim());
  const records: Array<Record<string, string>> = [];

  for (let r = 1; r < nonEmptyRows.length; r++) {
    const row = nonEmptyRows[r]!;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      if (!key) continue;
      obj[key] = (row[c] ?? "").trim();
    }
    records.push(obj);
  }

  return records;
}
