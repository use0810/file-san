import { extractText, getDocumentProxy } from "unpdf";
import { chunkMarkdown, type Chunk, splitLongText } from "./chunk";
import type { XlsxWorkbook } from "@/lib/types";
import { getFileKind } from "./file-types";

export { type Chunk };

export async function extractPdfText(buffer: Buffer): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const { text } = await extractText(pdf, { mergePages: true });
  return (text || "").trim();
}

export function chunkPlainText(
  path: string,
  content: string,
  heading = "(本文)",
): Chunk[] {
  const trimmed = content.trim();
  if (!trimmed) return [];
  const parts = splitLongText(trimmed, 1200);
  return parts.map((text, idx) => ({
    id: `${path}#${idx}`,
    path,
    heading: parts.length > 1 ? `${heading} (${idx + 1})` : heading,
    text,
    startLine: 1,
  }));
}

export function chunkCsv(path: string, content: string): Chunk[] {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return [];

  const header = lines[0];
  const rows = lines.slice(1);
  if (rows.length === 0) {
    return [
      {
        id: `${path}#0`,
        path,
        heading: "CSVヘッダー",
        text: header,
        startLine: 1,
      },
    ];
  }

  const batchSize = 25;
  const chunks: Chunk[] = [];
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const startRow = i + 2;
    const endRow = i + batch.length + 1;
    chunks.push({
      id: `${path}#${chunks.length}`,
      path,
      heading: `行 ${startRow}-${endRow}`,
      text: [header, ...batch].join("\n"),
      startLine: startRow,
    });
  }
  return chunks;
}

export function chunkXlsxJson(path: string, content: string): Chunk[] {
  let data: XlsxWorkbook;
  try {
    data = JSON.parse(content) as XlsxWorkbook;
  } catch {
    return chunkPlainText(path, content, "Excel");
  }

  const chunks: Chunk[] = [];
  for (const sheet of data.sheets || []) {
    const rows = sheet.rows || [];
    if (rows.length === 0) continue;
    const header = (rows[0] || []).join("\t");
    const body = rows.slice(1);
    const batchSize = 25;

    if (body.length === 0) {
      chunks.push({
        id: `${path}#${chunks.length}`,
        path,
        heading: `${sheet.name} / ヘッダー`,
        text: header,
        startLine: 1,
      });
      continue;
    }

    for (let i = 0; i < body.length; i += batchSize) {
      const batch = body.slice(i, i + batchSize);
      const startRow = i + 2;
      const endRow = i + batch.length + 1;
      const text = [
        header,
        ...batch.map((r) => r.join("\t")),
      ].join("\n");
      chunks.push({
        id: `${path}#${chunks.length}`,
        path,
        heading: `${sheet.name} / 行 ${startRow}-${endRow}`,
        text,
        startLine: startRow,
      });
    }
  }

  if (chunks.length === 0) {
    return chunkPlainText(path, content, "Excel");
  }
  return chunks;
}

export function chunkByKind(path: string, content: string): Chunk[] {
  const kind = getFileKind(path);
  switch (kind) {
    case "md":
      return chunkMarkdown(path, content);
    case "csv":
      return chunkCsv(path, content);
    case "xlsx":
      return chunkXlsxJson(path, content);
    case "txt":
      return chunkPlainText(path, content, "テキスト");
    case "json":
      return chunkPlainText(path, content, "JSON");
    case "pdf":
      return chunkPlainText(path, content, "PDF抽出テキスト");
    case "docx":
      return chunkPlainText(path, content, "Word抽出テキスト");
    default:
      return chunkPlainText(path, content);
  }
}
