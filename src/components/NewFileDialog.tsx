"use client";

import { useState, type FormEvent } from "react";

export type CreatableKind = "md" | "txt" | "csv" | "xlsx" | "docx" | "json";

const KINDS: { id: CreatableKind; label: string; hint: string }[] = [
  { id: "txt", label: "テキスト", hint: ".txt — プレーンテキスト" },
  { id: "docx", label: "Word", hint: ".docx — 文書（プレビュー）" },
  { id: "xlsx", label: "Excel", hint: ".xlsx — シートつき表" },
  { id: "csv", label: "CSV", hint: ".csv — 表データ" },
  { id: "json", label: "JSON", hint: ".json — 構造化メモ・設定" },
  { id: "md", label: "Markdown", hint: ".md — ノート・文書" },
];

const EXT_RE = /\.(md|txt|csv|xlsx|docx|json)$/i;

type Props = {
  open: boolean;
  onClose: () => void;
  onCreateFile: (path: string) => void;
  onCreateFolder: (path: string) => void;
};

export function NewFileDialog({
  open,
  onClose,
  onCreateFile,
  onCreateFolder,
}: Props) {
  const [mode, setMode] = useState<"file" | "folder">("file");
  const [kind, setKind] = useState<CreatableKind>("txt");
  const [name, setName] = useState("untitled");

  if (!open) return null;

  const switchMode = (next: "file" | "folder") => {
    setMode(next);
    setName(next === "folder" ? "new-folder" : "untitled");
  };

  const raw = name.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  const preview =
    mode === "folder"
      ? raw || "new-folder"
      : (raw.replace(EXT_RE, "") || "untitled") + `.${kind}`;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === "folder") {
      if (!raw) return;
      onCreateFolder(raw);
      onClose();
      return;
    }
    const withoutExt = raw.replace(EXT_RE, "");
    if (!withoutExt) return;
    onCreateFile(`${withoutExt}.${kind}`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
      onClick={onClose}
      role="presentation"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
        className="w-full max-w-md rounded-lg border border-[var(--border)] bg-[var(--panel)] p-4 shadow-xl"
      >
        <h2 className="font-[family-name:var(--font-display)] text-lg">新規</h2>
        <p className="mt-1 text-xs text-[var(--muted)]">
          ファイルまたはフォルダを作成します
        </p>

        <div className="mt-3 flex rounded-md border border-[var(--border)] text-xs">
          <button
            type="button"
            onClick={() => switchMode("file")}
            className={`flex-1 px-3 py-1.5 ${
              mode === "file" ? "bg-[var(--accent-soft)] text-[var(--accent)]" : ""
            }`}
          >
            ファイル
          </button>
          <button
            type="button"
            onClick={() => switchMode("folder")}
            className={`flex-1 px-3 py-1.5 ${
              mode === "folder"
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : ""
            }`}
          >
            フォルダ
          </button>
        </div>

        {mode === "file" && (
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setKind(k.id)}
                className={`rounded-md border px-3 py-2 text-left ${
                  kind === k.id
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--border)] hover:bg-[var(--panel-hover)]"
                }`}
              >
                <div className="text-sm font-medium">{k.label}</div>
                <div className="text-[11px] text-[var(--muted)]">{k.hint}</div>
              </button>
            ))}
          </div>
        )}

        <label className="mt-4 block text-xs text-[var(--muted)]">
          {mode === "folder" ? "フォルダ名" : "ファイル名"}
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            placeholder={mode === "folder" ? "projects/2026" : "untitled"}
          />
        </label>
        <div className="mt-1 text-[11px] text-[var(--muted)]">
          作成先: <span className="text-[var(--fg)]">{preview}</span>
          {mode === "folder" ? "/" : ""}
        </div>
        {mode === "file" && (
          <p className="mt-2 text-[11px] text-[var(--muted)]">
            ヒント: <code className="text-[var(--fg)]">notes/memo</code>{" "}
            のように書くと、途中のフォルダも一緒に作れます
          </p>
        )}

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm"
          >
            キャンセル
          </button>
          <button
            type="submit"
            className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm text-white"
          >
            作成
          </button>
        </div>
      </form>
    </div>
  );
}
