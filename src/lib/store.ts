import fs from "fs/promises";
import { DATA_DIR, INDEX_PATH } from "./paths";
import type { Chunk } from "./chunk";

export type IndexedChunk = Chunk & {
  embedding: number[];
  tags: string[];
};

export type VectorIndex = {
  updatedAt: string;
  chunks: IndexedChunk[];
};

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function loadIndex(): Promise<VectorIndex> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(INDEX_PATH, "utf-8");
    return JSON.parse(raw) as VectorIndex;
  } catch {
    return { updatedAt: "", chunks: [] };
  }
}

export async function saveIndex(index: VectorIndex): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(INDEX_PATH, JSON.stringify(index), "utf-8");
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}
