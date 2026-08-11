import ExcelJS from "exceljs";
import mammoth from "mammoth";
import type { XlsxSheet, XlsxWorkbook } from "./types";

export type { XlsxSheet, XlsxWorkbook };
function cellToString(value: ExcelJS.CellValue): string {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") {
    if ("text" in value && typeof value.text === "string") return value.text;
    if ("result" in value && value.result != null) return String(value.result);
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((t) => t.text).join("");
    }
    if ("formula" in value) return String(value.result ?? "");
  }
  return String(value);
}

export async function parseXlsx(buffer: Buffer): Promise<XlsxWorkbook> {
  const wb = new ExcelJS.Workbook();
  // exceljs typings accept Buffer via ArrayBuffer-like
  await wb.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  const sheets: XlsxSheet[] = [];

  wb.eachSheet((sheet) => {
    const rows: string[][] = [];
    const maxCol = Math.max(sheet.actualColumnCount || 0, 1);
    const maxRow = Math.max(sheet.actualRowCount || 0, 1);
    for (let r = 1; r <= maxRow; r++) {
      const row: string[] = [];
      for (let c = 1; c <= maxCol; c++) {
        row.push(cellToString(sheet.getCell(r, c).value));
      }
      rows.push(row);
    }
    if (rows.length === 0) rows.push([""]);
    sheets.push({ name: sheet.name, rows });
  });

  if (sheets.length === 0) {
    sheets.push({ name: "Sheet1", rows: [[""]] });
  }
  return { sheets };
}

export async function buildXlsxBuffer(data: XlsxWorkbook): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheets =
    data.sheets?.length > 0
      ? data.sheets
      : [{ name: "Sheet1", rows: [[""]] }];

  for (const s of sheets) {
    const sheet = wb.addWorksheet(s.name || "Sheet");
    const rows = s.rows?.length ? s.rows : [[""]];
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) {
        sheet.getCell(r + 1, c + 1).value = row[c] ?? "";
      }
    }
  }

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

export function xlsxToIndexText(data: XlsxWorkbook): string {
  return data.sheets
    .map((s) => {
      const body = s.rows.map((r) => r.join("\t")).join("\n");
      return `## ${s.name}\n${body}`;
    })
    .join("\n\n");
}

export async function extractDocx(buffer: Buffer): Promise<{
  text: string;
  html: string;
}> {
  const [textRes, htmlRes] = await Promise.all([
    mammoth.extractRawText({ buffer }),
    mammoth.convertToHtml({ buffer }),
  ]);
  return {
    text: (textRes.value || "").trim(),
    html: htmlRes.value || "",
  };
}

export function emptyXlsxWorkbook(): XlsxWorkbook {
  return {
    sheets: [
      {
        name: "Sheet1",
        rows: [
          ["項目", "値", "メモ"],
          ["サンプル", "1", "xlsx編集テスト"],
        ],
      },
    ],
  };
}

export async function buildEmptyDocx(title = "新しい文書"): Promise<Buffer> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`,
  );
  zip.folder("_rels")?.file(
    ".rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
  );
  zip.folder("word")?.folder("_rels")?.file(
    "document.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`,
  );
  const escape = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const paras = [
    title,
    "ここに本文を書いて、Word で開いて編集できます。",
    "このアプリではプレビューと RAG 抽出が使えます。",
  ];
  const body = paras
    .map(
      (t, i) =>
        `<w:p><w:r><w:rPr><w:sz w:val="${i === 0 ? "32" : "22"}"/></w:rPr><w:t xml:space="preserve">${escape(t)}</w:t></w:r></w:p>`,
    )
    .join("");
  zip.folder("word")?.file(
    "document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${body}<w:sectPr/></w:body>
</w:document>`,
  );
  return zip.generateAsync({ type: "nodebuffer" });
}

