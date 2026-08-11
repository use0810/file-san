import type { FileKind, VaultEntry } from "./types";

export type FlatFile = {
  path: string;
  name: string;
  kind?: FileKind;
  genre: string;
};

export function fileGenre(path: string): string {
  const parts = path.replace(/\\/g, "/").split("/").filter(Boolean);
  return parts.length > 1 ? parts[0] : "ルート";
}

export function flattenFiles(tree: VaultEntry[]): FlatFile[] {
  const out: FlatFile[] = [];
  const walk = (entries: VaultEntry[]) => {
    for (const e of entries) {
      if (e.type === "dir") walk(e.children || []);
      else
        out.push({
          path: e.path,
          name: e.name,
          kind: e.kind,
          genre: fileGenre(e.path),
        });
    }
  };
  walk(tree);
  return out;
}

export function listGenres(tree: VaultEntry[]): string[] {
  const dirs = tree
    .filter((e) => e.type === "dir")
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b, "ja"));
  const hasRootFiles = tree.some((e) => e.type === "file");
  return hasRootFiles ? [...dirs, "ルート"] : dirs;
}
