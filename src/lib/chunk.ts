export type Chunk = {
  id: string;
  path: string;
  heading: string;
  text: string;
  startLine: number;
};

/**
 * Split Markdown by headings (prefer Japanese docs).
 * Falls back to paragraph-sized windows when a section is very long.
 */
export function chunkMarkdown(path: string, content: string): Chunk[] {
  const lines = content.split(/\r?\n/);
  const sections: { heading: string; startLine: number; lines: string[] }[] =
    [];
  let current = { heading: "(冒頭)", startLine: 1, lines: [] as string[] };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(line);
    if (headingMatch) {
      if (current.lines.some((l) => l.trim())) {
        sections.push(current);
      }
      current = {
        heading: headingMatch[2].trim(),
        startLine: i + 1,
        lines: [line],
      };
    } else {
      current.lines.push(line);
    }
  }
  if (current.lines.some((l) => l.trim())) {
    sections.push(current);
  }

  const chunks: Chunk[] = [];
  let idx = 0;

  for (const section of sections) {
    const text = section.lines.join("\n").trim();
    if (!text) continue;

    const parts = splitLongText(text, 1200);
    for (const part of parts) {
      chunks.push({
        id: `${path}#${idx}`,
        path,
        heading: section.heading,
        text: part,
        startLine: section.startLine,
      });
      idx += 1;
    }
  }

  if (chunks.length === 0 && content.trim()) {
    chunks.push({
      id: `${path}#0`,
      path,
      heading: "(全体)",
      text: content.trim().slice(0, 2000),
      startLine: 1,
    });
  }

  return chunks;
}

export function splitLongText(text: string, maxLen: number): string[] {
  if (text.length <= maxLen) return [text];
  const paragraphs = text.split(/\n{2,}/);
  const parts: string[] = [];
  let buf = "";
  for (const p of paragraphs) {
    if (!buf) {
      buf = p;
    } else if (buf.length + p.length + 2 <= maxLen) {
      buf += "\n\n" + p;
    } else {
      parts.push(buf);
      buf = p;
    }
  }
  if (buf) parts.push(buf);

  const final: string[] = [];
  for (const part of parts) {
    if (part.length <= maxLen) {
      final.push(part);
    } else {
      for (let i = 0; i < part.length; i += maxLen) {
        final.push(part.slice(i, i + maxLen));
      }
    }
  }
  return final;
}
