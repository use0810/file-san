"use client";

import { useMemo, useState } from "react";
import { getFileKind } from "@/lib/file-types";
import { CsvEditor } from "./CsvEditor";
import { DocxViewer } from "./DocxViewer";
import { MarkdownWithEmbeds } from "./MarkdownWithEmbeds";
import { NoteEditor } from "./NoteEditor";
import { PdfViewer } from "./PdfViewer";
import { XlsxEditor } from "./XlsxEditor";

type MdMode = "read" | "write" | "raw";

type Props = {
  path: string | null;
  content: string;
  html?: string;
  dirty: boolean;
  loading: boolean;
  editable: boolean;
  onChange: (value: string) => void;
  onSave: () => void;
  onOpenFile: (path: string) => void;
};

export function DocPane({
  path,
  content,
  html = "",
  dirty,
  loading,
  editable,
  onChange,
  onSave,
  onOpenFile,
}: Props) {
  const [mode, setMode] = useState<MdMode>("read");
  const [modePath, setModePath] = useState(path);
  if (path !== modePath) {
    setModePath(path);
    setMode("read");
  }
  const kind = path ? getFileKind(path) : null;
  const title = useMemo(() => path ?? "ドキュメント未選択", [path]);

  if (!path) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-[var(--muted)]">
        左の一覧から選ぶか、新規 / アップロードしてください。
      </div>
    );
  }

  const showMdToggle = kind === "md";
  const showSave = editable;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-[var(--border)] px-4 py-2">
        <div className="min-w-0 flex-1 truncate text-sm font-medium" title={path}>
          <span className="mr-2 rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] uppercase text-[var(--accent)]">
            {kind}
          </span>
          {title}
          {dirty ? <span className="ml-2 text-[var(--accent)]">•</span> : null}
        </div>
        {showMdToggle && (
          <div className="flex rounded-md border border-[var(--border)] text-xs">
            {(
              [
                ["read", "読む"],
                ["write", "書く"],
                ["raw", "中身"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`px-2 py-1 ${mode === id ? "bg-[var(--accent-soft)]" : ""}`}
                onClick={() => setMode(id)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {showSave && (
          <button
            type="button"
            onClick={onSave}
            disabled={!dirty}
            className="rounded-md border border-[var(--border)] px-3 py-1 text-sm disabled:opacity-40"
          >
            保存
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        {loading ? (
          <div className="p-4 text-sm text-[var(--muted)]">読み込み中…</div>
        ) : kind === "pdf" ? (
          <PdfViewer path={path} extractedText={content} />
        ) : kind === "docx" ? (
          <DocxViewer path={path} html={html} text={content} />
        ) : kind === "xlsx" ? (
          <XlsxEditor content={content} onChange={onChange} />
        ) : kind === "csv" ? (
          <CsvEditor content={content} onChange={onChange} />
        ) : kind === "txt" || kind === "json" ? (
          <textarea
            className="h-full w-full resize-none bg-transparent p-4 font-mono text-sm leading-relaxed outline-none"
            value={content}
            onChange={(e) => onChange(e.target.value)}
            spellCheck={false}
          />
        ) : mode === "write" ? (
          <NoteEditor
            key={`${path}-write`}
            path={path}
            content={content}
            onChange={onChange}
            onOpenFile={onOpenFile}
          />
        ) : mode === "raw" ? (
          <textarea
            className="h-full w-full resize-none overflow-auto bg-transparent p-4 font-mono text-sm leading-relaxed outline-none"
            value={content}
            onChange={(e) => onChange(e.target.value)}
            spellCheck={false}
          />
        ) : (
          <MarkdownWithEmbeds content={content} onOpenFile={onOpenFile} />
        )}
      </div>
    </div>
  );
}
