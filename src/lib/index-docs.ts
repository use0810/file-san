import { chunkByKind } from "./extract";
import { embedTexts } from "./embed";
import { getFileKind } from "./file-types";
import { saveIndex, type IndexedChunk, type VectorIndex } from "./store";
import { extractTags, listAllVaultFiles, readVaultContent } from "./vault";

export type IndexResult = {
  files: number;
  chunks: number;
  updatedAt: string;
  skipped: string[];
};

export async function rebuildIndex(): Promise<IndexResult> {
  const files = await listAllVaultFiles();
  const allChunks: Omit<IndexedChunk, "embedding">[] = [];
  const skipped: string[] = [];

  for (const filePath of files) {
    try {
      const { content } = await readVaultContent(filePath);
      const tags = extractTags(content);
      const kind = getFileKind(filePath);
      if (kind) tags.push(`type:${kind}`);
      const chunks = chunkByKind(filePath, content);
      for (const chunk of chunks) {
        allChunks.push({ ...chunk, tags });
      }
    } catch {
      skipped.push(filePath);
    }
  }

  const embeddings =
    allChunks.length > 0
      ? await embedTexts(allChunks.map((c) => `${c.heading}\n${c.text}`))
      : [];

  const indexed: IndexedChunk[] = allChunks.map((c, i) => ({
    ...c,
    embedding: embeddings[i],
  }));

  const updatedAt = new Date().toISOString();
  const index: VectorIndex = { updatedAt, chunks: indexed };
  await saveIndex(index);

  return {
    files: files.length - skipped.length,
    chunks: indexed.length,
    updatedAt,
    skipped,
  };
}
