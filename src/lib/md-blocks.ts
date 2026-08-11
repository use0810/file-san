export type MdBlock =
  | { id: string; type: "h1" | "h2" | "h3"; text: string }
  | { id: string; type: "p"; text: string }
  | { id: string; type: "li"; text: string }
  | { id: string; type: "todo"; checked: boolean; text: string }
  | { id: string; type: "embed"; path: string };

let seq = 0;

export function newBlockId(): string {
  seq += 1;
  return `b-${seq}-${Date.now().toString(36)}`;
}

export function parseMdBlocks(md: string): MdBlock[] {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const blocks: MdBlock[] = [];
  let para: string[] = [];

  const flushPara = () => {
    const text = para.join("\n").trim();
    para = [];
    if (text) blocks.push({ id: newBlockId(), type: "p", text });
  };

  for (const line of lines) {
    const embed = /^!\[\[(.+?)\]\]\s*$/.exec(line);
    if (embed) {
      flushPara();
      blocks.push({ id: newBlockId(), type: "embed", path: embed[1].trim() });
      continue;
    }
    if (line.startsWith("# ")) {
      flushPara();
      blocks.push({ id: newBlockId(), type: "h1", text: line.slice(2) });
      continue;
    }
    if (line.startsWith("## ")) {
      flushPara();
      blocks.push({ id: newBlockId(), type: "h2", text: line.slice(3) });
      continue;
    }
    if (line.startsWith("### ")) {
      flushPara();
      blocks.push({ id: newBlockId(), type: "h3", text: line.slice(4) });
      continue;
    }
    const todo = /^- \[([ xX])\] (.*)$/.exec(line);
    if (todo) {
      flushPara();
      blocks.push({
        id: newBlockId(),
        type: "todo",
        checked: todo[1] !== " ",
        text: todo[2],
      });
      continue;
    }
    if (line.startsWith("- ")) {
      flushPara();
      blocks.push({ id: newBlockId(), type: "li", text: line.slice(2) });
      continue;
    }
    if (line.trim() === "") {
      flushPara();
      continue;
    }
    para.push(line);
  }
  flushPara();
  if (blocks.length === 0) {
    blocks.push({ id: newBlockId(), type: "p", text: "" });
  }
  return blocks;
}

export function serializeMdBlocks(blocks: MdBlock[]): string {
  const parts: string[] = [];
  const listish = (t: MdBlock["type"]) => t === "li" || t === "todo";

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    switch (b.type) {
      case "h1":
        parts.push(`# ${b.text}`);
        break;
      case "h2":
        parts.push(`## ${b.text}`);
        break;
      case "h3":
        parts.push(`### ${b.text}`);
        break;
      case "p":
        parts.push(b.text);
        break;
      case "li":
        parts.push(`- ${b.text}`);
        break;
      case "todo":
        parts.push(`- [${b.checked ? "x" : " "}] ${b.text}`);
        break;
      case "embed":
        parts.push(`![[${b.path}]]`);
        break;
    }
    if (i < blocks.length - 1) {
      const next = blocks[i + 1];
      parts.push(listish(b.type) && listish(next.type) ? "\n" : "\n\n");
    }
  }
  return parts.join("");
}

export function splitMarkdownEmbeds(
  content: string,
): Array<{ type: "md"; text: string } | { type: "embed"; path: string }> {
  const parts: Array<
    { type: "md"; text: string } | { type: "embed"; path: string }
  > = [];
  const re = /!\[\[(.+?)\]\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    if (m.index > last) {
      parts.push({ type: "md", text: content.slice(last, m.index) });
    }
    parts.push({ type: "embed", path: m[1].trim() });
    last = m.index + m[0].length;
  }
  if (last < content.length) {
    parts.push({ type: "md", text: content.slice(last) });
  }
  return parts;
}
