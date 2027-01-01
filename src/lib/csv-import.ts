import Papa from "papaparse";
import * as XLSX from "xlsx";

export interface ParsedMedicineRecord {
  brand_name: string;
  generic_name: string | null;
  manufacturer: string | null;
  pack_size: string | null;
  in_stock: boolean;
  ptr_price: number | null;
  ptc_price: number | null;
}

export interface ParsedRateItemRecord {
  category: string;
  name_en: string;
  name_mr: string | null;
  name_hi: string | null;
  price_inr: number;
  notes: string | null;
  is_active: boolean;
}

export interface ImportResult<T> {
  records: T[];
  skippedCount: number;
  headers: string[];
  mapping: Record<string, string>;
  headerRowIndex: number;
  sourceInfo: string;
}

function normalizeHeader(raw: string): string {
  return raw
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .replace(/\(.*?\)/g, (m) => m.replace(/[^a-z0-9]/g, ""))
    .replace(/[^a-z0-9]/g, "");
}

function cleanCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(/^\uFEFF/, "").replace(/\s+/g, " ").trim();
}

export function parseCurrencyNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  const raw = cleanCell(value);
  if (!raw || /^(-|n\/?a|nil|none|free|tbd)$/i.test(raw)) {
    return /^free$/i.test(raw) ? 0 : null;
  }

  // Strip currency markers, Indian/US commas, trailing "/-", and extract first numeric value
  const stripped = raw
    .replace(/₹|rs\.?|inr|\/-|per\s+\w+/gi, "")
    .replace(/,/g, "")
    .trim();

  const match = stripped.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;

  const num = Number(match[0]);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export function parseStockBoolean(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value > 0;

  const raw = cleanCell(value).toLowerCase();
  if (!raw) return true;

  const compact = raw.replace(/[^a-z0-9]/g, "");
  if (
    [
      "false",
      "0",
      "no",
      "n",
      "out",
      "outofstock",
      "oos",
      "nostock",
      "nil",
      "none",
      "unavailable",
      "notavailable",
      "na",
      "soldout",
      "discontinued",
      "inactive",
      "hidden",
    ].includes(compact)
  ) {
    return false;
  }

  // Handle quantity strings like "0 strips", "Qty: 0", "25 pcs"
  const qtyMatch = raw.match(/^(?:qty[:\s]*)?(-?\d+(?:\.\d+)?)\b/);
  if (qtyMatch) {
    const qty = Number(qtyMatch[1]);
    if (Number.isFinite(qty)) return qty > 0;
  }

  if (/\bout\s*of\s*stock\b|\bnot\s*available\b|\bzero\b/.test(raw)) {
    return false;
  }

  return true;
}

function parseActiveBoolean(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;

  const raw = cleanCell(value).toLowerCase();
  if (!raw) return true;
  const compact = raw.replace(/[^a-z0-9]/g, "");
  if (["false", "0", "no", "n", "hidden", "inactive", "disabled", "off"].includes(compact)) {
    return false;
  }
  return true;
}

function scoreHeaderRow(cells: string[], knownKeywords: string[]): number {
  let nonEmpty = 0;
  let keywordHits = 0;
  for (const raw of cells) {
    const norm = normalizeHeader(raw);
    if (!norm) continue;
    nonEmpty += 1;
    if (
      knownKeywords.some(
        (kw) => norm === kw || (kw.length >= 4 && norm.includes(kw))
      )
    ) {
      keywordHits += 1;
    }
  }
  if (nonEmpty < 1) return -1;
  return keywordHits * 10 + Math.min(nonEmpty, 8);
}

function isProbablyHeaderRow(cells: string[], knownKeywords: string[]): boolean {
  const nonEmpty = cells.map(cleanCell).filter(Boolean);
  if (nonEmpty.length === 0) return false;

  let keywordHits = 0;
  let numericOnly = 0;
  for (const cell of nonEmpty) {
    const norm = normalizeHeader(cell);
    if (
      knownKeywords.some(
        (kw) => norm === kw || (kw.length >= 3 && norm.includes(kw))
      )
    ) {
      keywordHits += 1;
    }
    if (/^[₹$€£\d.,\s/-]+$/.test(cell)) {
      numericOnly += 1;
    }
  }

  // If at least one known header word matches and row isn't mostly raw numbers
  return keywordHits >= 1 && numericOnly < nonEmpty.length;
}

function buildMatrixObjects(
  matrix: string[][],
  knownKeywords: string[]
): {
  rows: Record<string, string>[];
  headers: string[];
  headerRowIndex: number;
} {
  const cleanedMatrix = matrix
    .map((row) => row.map(cleanCell))
    .filter((row) => row.some((c) => c.length > 0));

  if (cleanedMatrix.length === 0) {
    return { rows: [], headers: [], headerRowIndex: -1 };
  }

  // Inspect up to first 12 rows to locate the real header row (skips ERP title/date banners)
  const scanLimit = Math.min(cleanedMatrix.length, 12);
  let bestIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < scanLimit; i++) {
    const score = scoreHeaderRow(cleanedMatrix[i], knownKeywords);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  const candidateHeader = cleanedMatrix[bestIdx];
  const hasRealHeader = isProbablyHeaderRow(candidateHeader, knownKeywords);

  if (!hasRealHeader) {
    // Headerless CSV: generate col_1, col_2... and keep every row as data
    const maxCols = Math.max(...cleanedMatrix.map((r) => r.length));
    const headers = Array.from({ length: maxCols }, (_, idx) => `col_${idx + 1}`);
    const rows = cleanedMatrix.map((cells) => {
      const obj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        obj[h] = cells[idx] ?? "";
      });
      return obj;
    });
    return { rows, headers, headerRowIndex: -1 };
  }

  // Deduplicate empty or repeated headers safely
  const seen = new Map<string, number>();
  const headers = candidateHeader.map((h, idx) => {
    const base = h || `col_${idx + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });

  const rows: Record<string, string>[] = [];
  for (let r = bestIdx + 1; r < cleanedMatrix.length; r++) {
    const cells = cleanedMatrix[r];
    if (!cells.some((c) => c.length > 0)) continue;

    // Skip repeated header rows or pure total/footer rows
    const firstNorm = normalizeHeader(cells[0] ?? "");
    if (/^(grandtotal|subtotal|total|generatedby|printedon|endofreport)$/.test(firstNorm)) {
      continue;
    }

    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = cells[idx] ?? "";
    });
    rows.push(obj);
  }

  return { rows, headers, headerRowIndex: bestIdx };
}

async function readFileAsMatrix(
  file: File
): Promise<{ matrix: string[][]; sourceInfo: string }> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (["xlsx", "xls", "xlsm", "ods"].includes(ext)) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array", raw: false });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      return { matrix: [], sourceInfo: "Empty workbook" };
    }
    const sheet = workbook.Sheets[sheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: "",
      blankrows: false,
    });
    return {
      matrix: matrix.map((row) =>
        Array.isArray(row) ? row.map(cleanCell) : []
      ),
      sourceInfo: `Excel sheet "${sheetName}"`,
    };
  }

  // Decode text cleanly (supports UTF-8 with/without BOM)
  const rawText = (await file.text()).replace(/^\uFEFF/, "");

  // Let PapaParse auto-detect delimiter (comma, semicolon, tab, pipe)
  const parsed = Papa.parse<string[]>(rawText, {
    header: false,
    delimiter: "",
    delimitersToGuess: [",", ";", "\t", "|"],
    skipEmptyLines: "greedy",
  });

  const usedDelimiter = parsed.meta.delimiter;
  const delimLabel =
    usedDelimiter === "\t"
      ? "TAB"
      : usedDelimiter === ";"
        ? "semicolon"
        : usedDelimiter === "|"
          ? "pipe"
          : "comma";

  return {
    matrix: parsed.data.map((row) => (Array.isArray(row) ? row.map(cleanCell) : [])),
    sourceInfo: `${delimLabel}-separated CSV`,
  };
}

function findBestHeader(
  headers: string[],
  exactAliases: string[],
  fuzzyKeywords: string[],
  used: Set<string>
): string | null {
  const available = headers.filter((h) => !used.has(h));
  const normExact = exactAliases.map(normalizeHeader);

  // 1. Exact alias match (in priority order)
  for (const alias of normExact) {
    const hit = available.find((h) => normalizeHeader(h) === alias);
    if (hit) return hit;
  }

  // 2. Fuzzy substring match (only longer meaningful keywords)
  for (const kw of fuzzyKeywords) {
    const normKw = normalizeHeader(kw);
    if (normKw.length < 3) continue;
    const hit = available.find((h) => normalizeHeader(h).includes(normKw));
    if (hit) return hit;
  }

  return null;
}

const MEDICINE_HEADER_KEYWORDS = [
  "brand",
  "medicine",
  "product",
  "item",
  "drug",
  "particulars",
  "generic",
  "salt",
  "composition",
  "molecule",
  "manufacturer",
  "mfg",
  "mfr",
  "company",
  "pack",
  "packing",
  "unit",
  "stock",
  "available",
  "qty",
  "quantity",
  "balance",
  "ptr",
  "ptc",
  "mrp",
  "price",
  "rate",
  "purchase",
  "selling",
];

const RATE_HEADER_KEYWORDS = [
  "category",
  "department",
  "dept",
  "group",
  "service",
  "test",
  "procedure",
  "investigation",
  "name",
  "english",
  "marathi",
  "hindi",
  "particulars",
  "description",
  "price",
  "rate",
  "fee",
  "fees",
  "charge",
  "charges",
  "amount",
  "tariff",
  "mrp",
  "notes",
  "note",
  "remarks",
  "active",
  "status",
];

export async function parseMedicineImportFile(
  file: File
): Promise<ImportResult<ParsedMedicineRecord>> {
  const { matrix, sourceInfo } = await readFileAsMatrix(file);
  const { rows, headers, headerRowIndex } = buildMatrixObjects(
    matrix,
    MEDICINE_HEADER_KEYWORDS
  );

  const used = new Set<string>();
  const mapping: Record<string, string> = {};

  const pick = (field: string, exact: string[], fuzzy: string[]) => {
    const match = findBestHeader(headers, exact, fuzzy, used);
    if (match) {
      used.add(match);
      mapping[field] = match;
    }
    return match;
  };

  let brandCol = pick(
    "brand_name",
    [
      "brand_name",
      "brand",
      "medicine_name",
      "medicine",
      "product_name",
      "product",
      "item_name",
      "item",
      "drug_name",
      "drug",
      "med_name",
      "particulars",
      "description",
      "name",
      "title",
      "sku_name",
    ],
    ["brand", "medicine", "product", "itemname", "drugname", "particular"]
  );

  const genericCol = pick(
    "generic_name",
    [
      "generic_name",
      "generic",
      "salt",
      "salt_name",
      "composition",
      "formula",
      "molecule",
      "ingredient",
      "active_ingredient",
      "chemical",
      "contents",
    ],
    ["generic", "salt", "composition", "molecule", "formula", "ingredient"]
  );

  const mfgCol = pick(
    "manufacturer",
    [
      "manufacturer",
      "mfg",
      "mfg_by",
      "mfr",
      "company",
      "company_name",
      "maker",
      "pharma_company",
      "brand_owner",
      "supplier",
      "vendor",
      "mkt_by",
      "marketed_by",
      "make",
      "lab",
    ],
    ["manufactur", "company", "marketed", "supplier", "vendor", "mfg"]
  );

  const packCol = pick(
    "pack_size",
    [
      "pack_size",
      "pack",
      "packing",
      "packaging",
      "size",
      "unit",
      "uom",
      "strip_size",
      "pack_type",
      "presentation",
      "volume",
      "weight",
    ],
    ["pack", "packing", "uom", "strip", "unit"]
  );

  const stockCol = pick(
    "in_stock",
    [
      "in_stock",
      "stock",
      "stock_status",
      "status",
      "available",
      "availability",
      "closing_stock",
      "closing_qty",
      "balance_qty",
      "current_stock",
      "on_hand",
      "qty",
      "quantity",
      "balance",
      "units_in_stock",
      "count",
    ],
    ["stock", "availab", "closingqty", "balanceqty", "quantity", "onhand"]
  );

  const ptrCol = pick(
    "ptr_price",
    [
      "ptr_price",
      "ptr",
      "purchase_price",
      "purchase_rate",
      "p_rate",
      "prate",
      "wholesale_price",
      "dealer_price",
      "pts",
      "cost",
      "cost_price",
      "buy_price",
      "net_rate",
      "rate_to_retailer",
    ],
    ["ptr", "purchaserate", "purchaseprice", "wholesale", "costprice", "netrate"]
  );

  const ptcCol = pick(
    "ptc_price",
    [
      "ptc_price",
      "ptc",
      "mrp",
      "mrp_price",
      "max_retail_price",
      "selling_price",
      "sale_price",
      "s_rate",
      "srate",
      "retail_price",
      "customer_price",
      "price",
      "rate",
      "unit_price",
      "final_price",
      "amount",
    ],
    ["mrp", "ptc", "selling", "saleprice", "retailprice", "price", "rate"]
  );

  // Headerless or unrecognized column fallback: first non-numeric column becomes brand_name
  if (!brandCol && headers.length > 0 && rows.length > 0) {
    const firstTextCol = headers.find((h) => {
      if (used.has(h)) return false;
      const sample = rows.slice(0, 5).map((r) => r[h]).filter(Boolean);
      return sample.some((v) => /[a-zA-Z]/.test(v));
    });
    if (firstTextCol) {
      brandCol = firstTextCol;
      mapping.brand_name = `${firstTextCol} (auto)`;
    }
  }

  let skippedCount = 0;
  const records: ParsedMedicineRecord[] = [];

  for (const row of rows) {
    const brandName = brandCol ? cleanCell(row[brandCol]) : "";
    if (!brandName || /^[₹$€£\d.,\s/-]+$/.test(brandName)) {
      skippedCount += 1;
      continue;
    }

    let ptc = ptcCol ? parseCurrencyNumber(row[ptcCol]) : null;
    const ptr = ptrCol ? parseCurrencyNumber(row[ptrCol]) : null;

    // Headerless fallback: if no price column matched, grab first numeric column
    if (ptc === null && !ptcCol && headerRowIndex === -1) {
      for (const h of headers) {
        if (h === brandCol) continue;
        const candidate = parseCurrencyNumber(row[h]);
        if (candidate !== null) {
          ptc = candidate;
          break;
        }
      }
    }

    records.push({
      brand_name: brandName,
      generic_name: genericCol ? cleanCell(row[genericCol]) || null : null,
      manufacturer: mfgCol ? cleanCell(row[mfgCol]) || null : null,
      pack_size: packCol ? cleanCell(row[packCol]) || null : null,
      in_stock: stockCol ? parseStockBoolean(row[stockCol]) : true,
      ptr_price: ptr,
      ptc_price: ptc,
    });
  }

  return {
    records,
    skippedCount,
    headers,
    mapping,
    headerRowIndex,
    sourceInfo,
  };
}

export async function parseRateItemImportFile(
  file: File
): Promise<ImportResult<ParsedRateItemRecord>> {
  const { matrix, sourceInfo } = await readFileAsMatrix(file);
  const { rows, headers, headerRowIndex } = buildMatrixObjects(
    matrix,
    RATE_HEADER_KEYWORDS
  );

  const used = new Set<string>();
  const mapping: Record<string, string> = {};

  const pick = (field: string, exact: string[], fuzzy: string[]) => {
    const match = findBestHeader(headers, exact, fuzzy, used);
    if (match) {
      used.add(match);
      mapping[field] = match;
    }
    return match;
  };

  const categoryCol = pick(
    "category",
    [
      "category",
      "group",
      "department",
      "dept",
      "section",
      "type",
      "head",
      "test_group",
      "service_type",
      "specialty",
      "speciality",
      "class",
      "sub_category",
    ],
    ["categ", "depart", "group", "section", "special"]
  );

  let nameEnCol = pick(
    "name_en",
    [
      "name_en",
      "english_name",
      "english",
      "service",
      "service_name",
      "test",
      "test_name",
      "procedure",
      "procedure_name",
      "investigation",
      "item_name",
      "item",
      "particulars",
      "description",
      "name",
      "title",
      "treatment",
      "package",
      "consultation",
    ],
    ["nameen", "english", "service", "testname", "procedure", "investigat", "particular"]
  );

  const nameMrCol = pick(
    "name_mr",
    ["name_mr", "marathi", "marathi_name", "mr", "name_marathi", "local_name", "regional_name"],
    ["marathi", "namemr"]
  );

  const nameHiCol = pick(
    "name_hi",
    ["name_hi", "hindi", "hindi_name", "hi", "name_hindi"],
    ["hindi", "namehi"]
  );

  let priceCol = pick(
    "price_inr",
    [
      "price_inr",
      "price",
      "rate",
      "fees",
      "fee",
      "charge",
      "charges",
      "amount",
      "amt",
      "cost",
      "tariff",
      "inr",
      "rs",
      "mrp",
      "opd_fee",
      "test_rate",
      "total",
      "value",
    ],
    ["price", "rate", "fee", "charge", "tariff", "amount", "cost", "inr"]
  );

  const notesCol = pick(
    "notes",
    [
      "notes",
      "note",
      "remarks",
      "remark",
      "comment",
      "comments",
      "details",
      "info",
      "instructions",
      "turnaround",
      "tat",
      "report_time",
      "validity",
    ],
    ["note", "remark", "comment", "instruct", "reporttime", "validit"]
  );

  const activeCol = pick(
    "is_active",
    ["is_active", "active", "status", "visible", "enabled", "show"],
    ["active", "visibl", "enabl"]
  );

  // Headerless / unknown column fallbacks
  if (!nameEnCol && headers.length > 0 && rows.length > 0) {
    const firstTextCol = headers.find((h) => {
      if (used.has(h)) return false;
      const sample = rows.slice(0, 5).map((r) => r[h]).filter(Boolean);
      return sample.some((v) => /[a-zA-Z\u0900-\u097F]/.test(v));
    });
    if (firstTextCol) {
      nameEnCol = firstTextCol;
      used.add(firstTextCol);
      mapping.name_en = `${firstTextCol} (auto)`;
    }
  }

  if (!priceCol && headers.length > 0 && rows.length > 0) {
    const firstNumCol = headers.find((h) => {
      if (used.has(h)) return false;
      const sample = rows.slice(0, 5).map((r) => r[h]).filter(Boolean);
      return sample.some((v) => parseCurrencyNumber(v) !== null);
    });
    if (firstNumCol) {
      priceCol = firstNumCol;
      used.add(firstNumCol);
      mapping.price_inr = `${firstNumCol} (auto)`;
    }
  }

  let skippedCount = 0;
  const records: ParsedRateItemRecord[] = [];

  for (const row of rows) {
    const nameEn = nameEnCol ? cleanCell(row[nameEnCol]) : "";
    if (!nameEn) {
      skippedCount += 1;
      continue;
    }

    const price = priceCol ? parseCurrencyNumber(row[priceCol]) : null;
    if (price === null) {
      skippedCount += 1;
      continue;
    }

    records.push({
      category: (categoryCol ? cleanCell(row[categoryCol]) : "") || "General",
      name_en: nameEn,
      name_mr: nameMrCol ? cleanCell(row[nameMrCol]) || null : null,
      name_hi: nameHiCol ? cleanCell(row[nameHiCol]) || null : null,
      price_inr: price,
      notes: notesCol ? cleanCell(row[notesCol]) || null : null,
      is_active: activeCol ? parseActiveBoolean(row[activeCol]) : true,
    });
  }

  return {
    records,
    skippedCount,
    headers,
    mapping,
    headerRowIndex,
    sourceInfo,
  };
}

export function formatImportMappingSummary(mapping: Record<string, string>): string {
  const entries = Object.entries(mapping);
  if (entries.length === 0) return "";
  return entries.map(([field, col]) => `${field} ← "${col}"`).join(", ");
}

export const UNIVERSAL_SPREADSHEET_ACCEPT =
  ".csv,.tsv,.txt,.xlsx,.xls,.xlsm,.ods,text/csv,text/tab-separated-values,text/plain,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
