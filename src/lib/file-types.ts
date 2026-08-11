export const TEXT_EXTENSIONS = [".md", ".txt", ".csv", ".json"] as const;
export const BINARY_EXTENSIONS = [".pdf", ".xlsx", ".docx"] as const;
export const SUPPORTED_EXTENSIONS = [
  ...TEXT_EXTENSIONS,
  ...BINARY_EXTENSIONS,
] as const;

export type FileKind =
  | "md"
  | "txt"
  | "csv"
  | "json"
  | "pdf"
  | "xlsx"
  | "docx";

export function getExtension(filePath: string): string {
  const base = filePath.replace(/\\/g, "/").split("/").pop() || "";
  const i = base.lastIndexOf(".");
  return i >= 0 ? base.slice(i).toLowerCase() : "";
}

export function getFileKind(filePath: string): FileKind | null {
  const ext = getExtension(filePath);
  if (ext === ".md") return "md";
  if (ext === ".txt") return "txt";
  if (ext === ".csv") return "csv";
  if (ext === ".json") return "json";
  if (ext === ".pdf") return "pdf";
  if (ext === ".xlsx") return "xlsx";
  if (ext === ".docx") return "docx";
  return null;
}

export function isSupportedPath(filePath: string): boolean {
  return getFileKind(filePath) !== null;
}

export function isTextEditable(filePath: string): boolean {
  const kind = getFileKind(filePath);
  return kind === "md" || kind === "txt" || kind === "csv" || kind === "json";
}

export function isBinaryKind(kind: FileKind | null): boolean {
  return kind === "pdf" || kind === "xlsx" || kind === "docx";
}

export function defaultContentFor(filePath: string): string {
  const kind = getFileKind(filePath);
  const name = filePath.replace(/\\/g, "/").split("/").pop() || "untitled";
  const stem = name.replace(/\.[^.]+$/, "");
  switch (kind) {
    case "md":
      return `# ${stem}\n\n空の行で \`/\` を押すと、見出し・引用・表・聞くが使えます。\n\n`;
    case "txt":
      return `${stem}\n\n`;
    case "csv":
      return "name,category,note\nサンプル,demo,メモ\n";
    case "json":
      return `${JSON.stringify(
        { title: stem, tags: [], notes: "" },
        null,
        2,
      )}\n`;
    default:
      return "";
  }
}
