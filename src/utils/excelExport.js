import XLSX from "xlsx-js-style";

const HEADER_FILL_HEX = "1E1B18"; // Deep BiteFlow Charcoal
const TITLE_FILL_HEX = "B45309"; // Rich Warm Amber-Gold Banner
const ZEBRA_FILL_HEX = "FAF6EC"; // Warm Cream alternating row
const WHITE_HEX = "FFFFFF";
const BORDER_COLOR_HEX = "DDD3C3";
const HEADER_TEXT_HEX = "FDE047"; // High-contrast BiteFlow Gold
const TEXT_DARK_HEX = "1E1B18";

function thinBorder(color = BORDER_COLOR_HEX) {
  return {
    top: { style: "thin", color: { rgb: color } },
    bottom: { style: "thin", color: { rgb: color } },
    left: { style: "thin", color: { rgb: color } },
    right: { style: "thin", color: { rgb: color } }
  };
}

/**
 * Builds a styled Excel (.xlsx) workbook with:
 *  - Row 1: Prominent merged Report Title Banner
 *  - Row 2: Strongly highlighted, bold, uppercase Column Header Row (clearly distinct from content below)
 *  - Row 3+: Clean zebra-striped listing rows with subtle grid borders & auto-fitted column widths
 */
export function buildStyledExcelWorkbook({
  sheetName = "Report",
  reportTitle = "BiteFlow Burgers Export",
  headers = [],
  rows = [],
  numericColumnIndices = []
}) {
  const safeSheetName = String(sheetName || "Report")
    .replace(/[\\/?*[\]:]/g, " ")
    .trim()
    .slice(0, 31) || "Report";

  const colCount = Math.max(1, headers.length);
  const numericSet = new Set(numericColumnIndices);

  const exportDateStr = new Date().toISOString().slice(0, 10);
  const titleRow = [`${reportTitle}  ·  Exported ${exportDateStr}`];
  for (let c = 1; c < colCount; c += 1) titleRow.push("");

  const upperHeaders = headers.map((h) => String(h ?? "").toUpperCase());
  const aoa = [titleRow, upperHeaders, ...rows];

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Merge Row 1 across all columns for the prominent report title banner
  if (colCount > 1) {
    ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } }];
  }

  // Enable Excel AutoFilter on Row 2 (the highlighted headers row) through the last data row
  const lastRowIdx = Math.max(1, aoa.length - 1);
  const lastColLetter = XLSX.utils.encode_col(colCount - 1);
  ws["!autofilter"] = { ref: `A2:${lastColLetter}${lastRowIdx + 1}` };

  // Style Row 1: Title Banner
  for (let c = 0; c < colCount; c += 1) {
    const addr = XLSX.utils.encode_cell({ r: 0, c });
    if (!ws[addr]) ws[addr] = { t: "s", v: "" };
    ws[addr].s = {
      font: { name: "Calibri", sz: 13, bold: true, color: { rgb: WHITE_HEX } },
      fill: { fgColor: { rgb: TITLE_FILL_HEX } },
      alignment: { horizontal: "left", vertical: "center" },
      border: thinBorder(TITLE_FILL_HEX)
    };
  }

  // Style Row 2: Prominent Highlighted Column Header Options
  for (let c = 0; c < colCount; c += 1) {
    const addr = XLSX.utils.encode_cell({ r: 1, c });
    if (!ws[addr]) ws[addr] = { t: "s", v: "" };
    ws[addr].s = {
      font: { name: "Calibri", sz: 11, bold: true, color: { rgb: HEADER_TEXT_HEX } },
      fill: { fgColor: { rgb: HEADER_FILL_HEX } },
      alignment: {
        horizontal: numericSet.has(c) ? "right" : "left",
        vertical: "center",
        wrapText: true
      },
      border: {
        top: { style: "medium", color: { rgb: HEADER_TEXT_HEX } },
        bottom: { style: "medium", color: { rgb: HEADER_TEXT_HEX } },
        left: { style: "thin", color: { rgb: "3B3630" } },
        right: { style: "thin", color: { rgb: "3B3630" } }
      }
    };
  }

  // Style Row 3+: Distinct, clean listing content rows with gentle zebra striping
  for (let r = 2; r < aoa.length; r += 1) {
    const isEvenDataRow = (r - 2) % 2 === 1;
    const fillRgb = isEvenDataRow ? ZEBRA_FILL_HEX : WHITE_HEX;
    for (let c = 0; c < colCount; c += 1) {
      const addr = XLSX.utils.encode_cell({ r, c });
      if (!ws[addr]) ws[addr] = { t: "s", v: "" };
      ws[addr].s = {
        font: { name: "Calibri", sz: 10.5, bold: false, color: { rgb: TEXT_DARK_HEX } },
        fill: { fgColor: { rgb: fillRgb } },
        alignment: {
          horizontal: numericSet.has(c) ? "right" : "left",
          vertical: "center",
          wrapText: false
        },
        border: thinBorder(BORDER_COLOR_HEX)
      };
    }
  }

  // Row heights: prominent title + taller highlighted header row + comfortable data rows
  ws["!rows"] = [
    { hpt: 28 },
    { hpt: 26 },
    ...rows.map(() => ({ hpt: 20 }))
  ];

  // Auto-calculate clean column widths so headers and values never clip in Excel
  const colWidths = [];
  for (let c = 0; c < colCount; c += 1) {
    let maxLen = String(upperHeaders[c] || "").length + 4;
    for (let r = 0; r < rows.length; r += 1) {
      const val = rows[r]?.[c];
      const len = String(val ?? "").length + 2;
      if (len > maxLen) maxLen = len;
    }
    colWidths.push({ wch: Math.min(46, Math.max(13, maxLen)) });
  }
  ws["!cols"] = colWidths;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
  return { workbook: wb, worksheet: ws, sheetName: safeSheetName };
}

/**
 * Serializes a styled workbook into Uint8Array (.xlsx binary).
 */
export function buildStyledExcelBytes(options) {
  const { workbook } = buildStyledExcelWorkbook(options);
  const out = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  return new Uint8Array(out);
}

/**
 * Triggers browser download of a formatted Excel (.xlsx) file with highlighted headers.
 */
export function downloadStyledExcelSheet({
  filename = "biteflow-export.xlsx",
  sheetName = "Report",
  reportTitle = "BiteFlow Burgers Report",
  headers = [],
  rows = [],
  numericColumnIndices = []
}) {
  const safeName = filename.toLowerCase().endsWith(".xlsx")
    ? filename
    : filename.replace(/\.csv$/i, "") + ".xlsx";

  const bytes = buildStyledExcelBytes({
    sheetName,
    reportTitle,
    headers,
    rows,
    numericColumnIndices
  });

  const blob = new Blob([bytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", safeName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return safeName;
}

/**
 * Reads an uploaded .csv, .xlsx, or .xls file into a 2D array of string rows.
 * Automatically skips a single-cell report title banner row (e.g. Row 1 of BiteFlow
 * styled Excel exports) so exported .xlsx files can be imported right back without editing.
 */
export async function readSpreadsheetFileAsRows(file) {
  if (!file) return [];
  const name = String(file.name || "").toLowerCase();
  let rawRows = [];

  if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: "array" });
    const firstSheetName = wb.SheetNames[0];
    if (!firstSheetName) return [];
    const ws = wb.Sheets[firstSheetName];
    rawRows = XLSX.utils
      .sheet_to_json(ws, { header: 1, defval: "" })
      .map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? "").trim()) : []))
      .filter((r) => r.some((c) => c !== ""));
  } else {
    const text = await file.text();
    const clean = String(text || "").replace(/^\uFEFF/, "").trim();
    if (!clean) return [];
    let row = [];
    let cell = "";
    let inQuotes = false;
    for (let i = 0; i < clean.length; i += 1) {
      const ch = clean[i];
      const next = clean[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cell += '"';
          i += 1;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell.trim());
        cell = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(cell.trim());
        if (row.some((c) => c !== "")) rawRows.push(row);
        row = [];
        cell = "";
        i += 1;
      } else if (ch === "\n" || ch === "\r") {
        row.push(cell.trim());
        if (row.some((c) => c !== "")) rawRows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
    row.push(cell.trim());
    if (row.some((c) => c !== "")) rawRows.push(row);
  }

  // If Row 1 is a single-cell title banner (e.g., "BiteFlow Burgers — ... · Exported 2026-12-15")
  // and Row 2 has multiple non-empty header columns, strip Row 1 so Row 2 becomes headers.
  if (rawRows.length >= 2) {
    const row0NonEmpty = rawRows[0].filter((c) => c !== "").length;
    const row1NonEmpty = rawRows[1].filter((c) => c !== "").length;
    if (row0NonEmpty === 1 && row1NonEmpty >= 2) {
      return rawRows.slice(1);
    }
  }
  return rawRows;
}

/**
 * Converts a 2D array of rows into RFC-4180 CSV text (for handing .xlsx uploads to existing CSV APIs).
 */
export function rowsToCsvText(rows = []) {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const s = String(cell ?? "");
          return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(",")
    )
    .join("\n");
}

