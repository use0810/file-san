"use client";

import { useEffect, useState } from "react";
import { getFileKind } from "@/lib/file-types";
import type { FileKind, XlsxWorkbook } from "@/lib/types";

type Props = {
  path: string;
  onOpen: (path: string) => void;
  onRemove?: () => void;
};

function previewTable(rows: string[][], maxRows = 6): string[][] {
  return rows.slice(0, maxRows);
}

export function EmbedCard({ path, onOpen, onRemove }: Props) {
  const kind = getFileKind(path);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [rows, setRows] = useState<string[][] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/vault/file?path=${encodeURIComponent(path)}`,
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "読み込み失敗");
        if (cancelled) return;

        const k = (data.kind as FileKind) || kind;
        if (k === "xlsx") {
          try {
            const wb = JSON.parse(data.content || "{}") as XlsxWorkbook;
            setRows(previewTable(wb.sheets?.[0]?.rows || []));
            setText("");
          } catch {
            setText(String(data.content || "").slice(0, 400));
          }
        } else if (k === "csv") {
          const lines = String(data.content || "")
            .split(/\r?\n/)
            .filter((l: string) => l.length > 0)
            .slice(0, 6)
            .map((l: string) => l.split(","));
          setRows(lines);
          setText("");
        } else {
          setRows(null);
          setText(String(data.content || "").slice(0, 480));
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "読み込み失敗");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [path, kind]);

  return (
    <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--panel)]">
      <div className="flex items-center gap-2 border-b border-[var(--border)] px-3 py-1.5">
        <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] uppercase text-[var(--accent)]">
          {kind || "file"}
        </span>
        <button
          type="button"
          onClick={() => onOpen(path)}
          className="min-w-0 flex-1 truncate text-left text-xs font-medium text-[var(--accent)] hover:underline"
          title="原本を開く"
        >
          {path}
        </button>
        <span className="shrink-0 text-[10px] text-[var(--muted)]">生きた引用</span>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="text-[10px] text-[var(--muted)] hover:text-red-700"
          >
            外す
          </button>
        )}
      </div>
      <div className="max-h-48 overflow-auto px-3 py-2">
        {loading && (
          <div className="text-xs text-[var(--muted)]">読み込み中…</div>
        )}
        {error && <div className="text-xs text-red-600">{error}</div>}
        {!loading && !error && rows && (
          <table className="w-full border-collapse text-[11px]">
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td
                      key={j}
                      className={`border border-[var(--border)] px-1.5 py-0.5 ${
                        i === 0 ? "font-semibold" : ""
                      }`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loading && !error && !rows && (
          <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[var(--fg)]">
            {text || "（空）"}
          </pre>
        )}
      </div>
    </div>
  );
}
