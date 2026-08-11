import { chunkByKind } from "./extract";
import { embedQuery } from "./embed";
import { cosineSimilarity, loadIndex, type IndexedChunk } from "./store";
import {
  extractTags,
  listAllVaultFiles,
  readVaultContent,
} from "./vault";

export type RetrievedChunk = IndexedChunk & { score: number };

export async function retrieveRelevant(
  query: string,
  topK = 6,
): Promise<RetrievedChunk[]> {
  const index = await loadIndex();
  if (index.chunks.length === 0) return [];

  const queryVec = await embedQuery(query);
  const scored = index.chunks.map((chunk) => ({
    ...chunk,
    score: cosineSimilarity(queryVec, chunk.embedding),
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK).filter((c) => c.score > 0.15);
}

function scoreTerms(hay: string, terms: string[]): number {
  let hits = 0;
  for (const term of terms) {
    if (hay.includes(term)) hits += 1;
  }
  return hits / terms.length;
}

async function keywordSearchVault(
  terms: string[],
  limit: number,
): Promise<RetrievedChunk[]> {
  const files = await listAllVaultFiles();
  const scored: RetrievedChunk[] = [];

  for (const filePath of files) {
    try {
      const { content } = await readVaultContent(filePath);
      const tags = extractTags(content);
      const chunks = chunkByKind(filePath, content);
      for (const chunk of chunks) {
        const hay =
          `${chunk.path}\n${chunk.heading}\n${chunk.text}\n${tags.join(" ")}`.toLowerCase();
        const score = scoreTerms(hay, terms);
        if (score > 0) {
          scored.push({
            ...chunk,
            tags,
            embedding: [],
            score,
          });
        }
      }
    } catch {
      // 壊れた PDF などがあっても検索全体は止めない
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

export async function keywordSearch(
  query: string,
  limit = 20,
): Promise<RetrievedChunk[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const terms = q.split(/\s+/).filter(Boolean);

  const index = await loadIndex();
  if (index.chunks.length === 0) {
    return keywordSearchVault(terms, limit);
  }

  const scored: RetrievedChunk[] = [];
  for (const chunk of index.chunks) {
    const hay =
      `${chunk.path}\n${chunk.heading}\n${chunk.text}\n${chunk.tags.join(" ")}`.toLowerCase();
    const score = scoreTerms(hay, terms);
    if (score > 0) scored.push({ ...chunk, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

export async function hybridSearch(
  query: string,
  topK = 10,
): Promise<RetrievedChunk[]> {
  const keyword = await keywordSearch(query, topK);

  let semantic: RetrievedChunk[] = [];
  try {
    semantic = await retrieveRelevant(query, topK);
  } catch {
    // No API key / empty index → keyword only
  }

  if (semantic.length === 0) return keyword.slice(0, topK);

  const map = new Map<string, RetrievedChunk>();
  for (const c of keyword) {
    map.set(c.id, { ...c, score: c.score * 0.4 });
  }
  for (const c of semantic) {
    const prev = map.get(c.id);
    if (prev) {
      map.set(c.id, { ...c, score: prev.score + c.score });
    } else {
      map.set(c.id, c);
    }
  }

  return [...map.values()].sort((a, b) => b.score - a.score).slice(0, topK);
}
