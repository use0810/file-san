import fs from "fs/promises";
import path from "path";
import { extractPdfText } from "./extract";
import {
  defaultContentFor,
  getFileKind,
  isSupportedPath,
  isTextEditable,
  type FileKind,
} from "./file-types";
import {
  buildEmptyDocx,
  buildXlsxBuffer,
  emptyXlsxWorkbook,
  extractDocx,
  parseXlsx,
} from "./office";
import { VAULT_DIR, resolveVaultPath, toVaultRelative } from "./paths";
import type { VaultEntry } from "./types";

export type { VaultEntry };

export type VaultFilePayload = {
  path: string;
  kind: FileKind;
  content: string;
  editable: boolean;
  html?: string;
};

async function ensureVault(): Promise<void> {
  await fs.mkdir(VAULT_DIR, { recursive: true });
}

export async function listVaultTree(
  dir: string = VAULT_DIR,
): Promise<VaultEntry[]> {
  await ensureVault();
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const result: VaultEntry[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const abs = path.join(dir, entry.name);
    const rel = toVaultRelative(abs);

    if (entry.isDirectory()) {
      result.push({
        path: rel,
        name: entry.name,
        type: "dir",
        children: await listVaultTree(abs),
      });
    } else if (entry.isFile() && isSupportedPath(entry.name)) {
      result.push({
        path: rel,
        name: entry.name,
        type: "file",
        kind: getFileKind(entry.name) || undefined,
      });
    }
  }

  result.sort((a, b) => {
    if (a.type !== b.type) return a.type === "dir" ? -1 : 1;
    return a.name.localeCompare(b.name, "ja");
  });
  return result;
}

export async function readVaultContent(
  relativePath: string,
): Promise<VaultFilePayload> {
  const abs = resolveVaultPath(relativePath);
  const kind = getFileKind(relativePath);
  if (!kind) throw new Error("未対応のファイル形式です");

  if (kind === "pdf") {
    const buf = await fs.readFile(abs);
    const content = await extractPdfText(buf);
    return { path: relativePath, kind, content, editable: false };
  }

  if (kind === "xlsx") {
    const buf = await fs.readFile(abs);
    const workbook = await parseXlsx(buf);
    return {
      path: relativePath,
      kind,
      content: JSON.stringify(workbook),
      editable: true,
    };
  }

  if (kind === "docx") {
    const buf = await fs.readFile(abs);
    const { text, html } = await extractDocx(buf);
    return {
      path: relativePath,
      kind,
      content: text,
      html,
      editable: false,
    };
  }

  const content = await fs.readFile(abs, "utf-8");
  return {
    path: relativePath,
    kind,
    content,
    editable: isTextEditable(relativePath),
  };
}

export async function readVaultBuffer(relativePath: string): Promise<Buffer> {
  const abs = resolveVaultPath(relativePath);
  const kind = getFileKind(relativePath);
  if (kind !== "pdf" && kind !== "xlsx" && kind !== "docx") {
    throw new Error("この形式の直接読み込みには対応していません");
  }
  return fs.readFile(abs);
}

export async function writeVaultFile(
  relativePath: string,
  content: string,
): Promise<void> {
  const abs = resolveVaultPath(relativePath);
  const kind = getFileKind(relativePath);

  if (kind === "xlsx") {
    let data;
    try {
      data = JSON.parse(content);
    } catch {
      throw new Error("Excelデータの形式が正しくありません");
    }
    const buf = await buildXlsxBuffer(data);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, buf);
    return;
  }

  if (!isTextEditable(relativePath)) {
    throw new Error("この形式はテキストとしては保存できません");
  }
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, content, "utf-8");
}

export async function writeVaultBinary(
  relativePath: string,
  data: Buffer,
): Promise<void> {
  const abs = resolveVaultPath(relativePath);
  const kind = getFileKind(relativePath);
  if (kind !== "pdf" && kind !== "xlsx" && kind !== "docx") {
    throw new Error("この形式の保存には対応していません");
  }
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, data);
}

export async function moveVaultEntry(
  fromPath: string,
  toDir: string,
): Promise<{ from: string; to: string }> {
  const from = fromPath.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  const destDir = toDir.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");

  if (!from) throw new Error("移動元が指定されていません");

  const fromAbs = resolveVaultPath(from);
  const baseName = path.basename(from);
  const toRel = destDir ? `${destDir}/${baseName}` : baseName;

  if (toRel === from) {
    return { from, to: toRel };
  }

  // Prevent moving a folder into itself or a descendant
  if (from && (toRel === from || toRel.startsWith(from + "/"))) {
    throw new Error("フォルダを自分の中には移動できません");
  }
  if (destDir === from || destDir.startsWith(from + "/")) {
    throw new Error("フォルダを自分の中には移動できません");
  }

  const toAbs = resolveVaultPath(toRel);

  try {
    await fs.access(toAbs);
    throw new Error("移動先に同じ名前が既にあります");
  } catch (err) {
    if (err instanceof Error && err.message === "移動先に同じ名前が既にあります") {
      throw err;
    }
  }

  if (destDir) {
    await fs.mkdir(resolveVaultPath(destDir), { recursive: true });
  }
  await fs.rename(fromAbs, toAbs);
  return { from, to: toRel };
}

export async function createVaultFolder(relativePath: string): Promise<void> {
  const normalized = relativePath
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
  if (!normalized) throw new Error("フォルダ名が空です");
  if (normalized.includes("..") || normalized.includes("\0")) {
    throw new Error("不正なパスです");
  }
  // Reject if it looks like a file with supported extension
  if (isSupportedPath(normalized)) {
    throw new Error("ファイル名ではなくフォルダ名を指定してください");
  }
  const abs = resolveVaultPath(normalized);
  try {
    const stat = await fs.stat(abs);
    if (stat.isDirectory()) throw new Error("同じ名前のフォルダが既にあります");
    throw new Error("同名のファイルが既にあります");
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message === "同じ名前のフォルダが既にあります" ||
        err.message === "同名のファイルが既にあります")
    ) {
      throw err;
    }
  }
  await fs.mkdir(abs, { recursive: true });
}

export async function createVaultFile(
  relativePath: string,
  content = "",
): Promise<void> {
  const abs = resolveVaultPath(relativePath);
  const kind = getFileKind(relativePath);
  if (!kind) throw new Error("未対応のファイル形式です");

  if (kind === "pdf") {
    throw new Error("PDF はアップロードで追加してください");
  }

  try {
    await fs.access(abs);
    throw new Error("同じ名前のファイルが既にあります");
  } catch (err) {
    if (err instanceof Error && err.message === "同じ名前のファイルが既にあります")
      throw err;
  }

  await fs.mkdir(path.dirname(abs), { recursive: true });

  if (kind === "xlsx") {
    const buf = await buildXlsxBuffer(emptyXlsxWorkbook());
    await fs.writeFile(abs, buf);
    return;
  }

  if (kind === "docx") {
    const stem = path.basename(relativePath, ".docx");
    const buf = await buildEmptyDocx(stem || "新しい文書");
    await fs.writeFile(abs, buf);
    return;
  }

  const body = content || defaultContentFor(relativePath);
  await fs.writeFile(abs, body, "utf-8");
}

export async function listAllVaultFiles(
  dir: string = VAULT_DIR,
): Promise<string[]> {
  await ensureVault();
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listAllVaultFiles(abs)));
    } else if (entry.isFile() && isSupportedPath(entry.name)) {
      files.push(toVaultRelative(abs));
    }
  }
  return files;
}

export async function listAllMarkdownFiles(): Promise<string[]> {
  return listAllVaultFiles();
}

export async function readVaultFile(relativePath: string): Promise<string> {
  const { content } = await readVaultContent(relativePath);
  return content;
}

export function extractTags(content: string): string[] {
  const tags = new Set<string>();
  const re = /(?:^|\s)#([A-Za-z0-9_\u3040-\u30ff\u4e00-\u9fff-]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    tags.add(m[1]);
  }
  return [...tags];
}
