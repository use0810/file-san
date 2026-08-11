export type FileKind =
  | "md"
  | "txt"
  | "csv"
  | "json"
  | "pdf"
  | "xlsx"
  | "docx";

export type VaultEntry = {
  path: string;
  name: string;
  type: "file" | "dir";
  kind?: FileKind;
  children?: VaultEntry[];
};

export type Citation = {
  path: string;
  heading: string;
  excerpt: string;
  score: number;
};

export type SearchHit = {
  id: string;
  path: string;
  heading: string;
  excerpt: string;
  score: number;
  tags: string[];
};

export type XlsxSheet = {
  name: string;
  rows: string[][];
};

export type XlsxWorkbook = {
  sheets: XlsxSheet[];
};
