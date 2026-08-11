import path from "path";

export const ROOT = process.cwd();
export const VAULT_DIR = process.env.DOCRAG_VAULT_DIR
  ? path.resolve(process.env.DOCRAG_VAULT_DIR)
  : path.join(ROOT, "vault");
export const DATA_DIR = process.env.DOCRAG_DATA_DIR
  ? path.resolve(process.env.DOCRAG_DATA_DIR)
  : path.join(ROOT, "data");
export const INDEX_PATH = path.join(DATA_DIR, "index.json");

/** Resolve a vault-relative path safely (no traversal outside vault). */
export function resolveVaultPath(relativePath: string): string {
  const normalized = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("\0")) {
    throw new Error("不正なパスです");
  }
  const resolved = path.resolve(VAULT_DIR, normalized);
  const vaultResolved = path.resolve(VAULT_DIR);
  const resolvedCmp =
    process.platform === "win32" ? resolved.toLowerCase() : resolved;
  const vaultCmp =
    process.platform === "win32"
      ? vaultResolved.toLowerCase()
      : vaultResolved;
  if (
    resolvedCmp !== vaultCmp &&
    !resolvedCmp.startsWith(vaultCmp + path.sep)
  ) {
    throw new Error("ストレージの外にはアクセスできません");
  }
  return resolved;
}

export function toVaultRelative(absolutePath: string): string {
  return path.relative(VAULT_DIR, absolutePath).replace(/\\/g, "/");
}
