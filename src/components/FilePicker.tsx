"use client";

import { useEffect, useMemo, useState } from "react";
import { flattenFiles } from "@/lib/tree";
import type { FileKind, VaultEntry } from "@/lib/types";

type Props = {
  open: boolean;
  title: string;
  allowKinds?: FileKind[];
  excludePath?: string | null;
  onClose: () => void;
  onPick: (path: string) => void;
};

export function FilePicker({
  open,
  title,
  allowKinds,
  excludePath,
  onClose,
  onPick,
}: Props) {
  const [tree, setTree] = useState<VaultEntry[]>([]);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void (async () => {
      const res = await fetch("/api/vault");
      const data = await res.json();
      if (!cancelled && data.tree) setTree(data.tree);
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const files = useMemo(() => {
    return flattenFiles(tree).filter((f) => {
      if (f.path === excludePath) return false;
      if (allowKinds && f.kind && !allowKinds.includes(f.kind)) return false;
      if (allowKinds && !f.kind) return false;
      if (!q.trim()) return true;
      const hay = `${f.path} ${f.name}`.toLowerCase();
      return hay.includes(q.trim().toLowerCase());
    });
  }, [tree, q, allowKinds, excludePath]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="flex max-h-[70vh] w-full max-w-md flex-col rounded-lg border border-[var(--border)] bg-[var(--panel)] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-[var(--border)] px-4 py-3">
          <h2 className="text-sm font-semibold">{title}</h2>
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ファイル名で絞り込み"
            className="mt-2 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
          />
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-2">
          {files.length === 0 && (
            <p className="px-2 py-3 text-xs text-[var(--muted)]">
              該当ファイルがありません
            </p>
          )}
          {files.map((f) => (
            <button
              key={f.path}
              type="button"
              onClick={() => {
                onPick(f.path);
                onClose();
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-[var(--panel-hover)]"
            >
              <span className="w-10 shrink-0 text-[10px] uppercase text-[var(--muted)]">
                {f.kind}
              </span>
              <span className="min-w-0 truncate">{f.path}</span>
            </button>
          ))}
        </div>
        <div className="border-t border-[var(--border)] px-4 py-2 text-right">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[var(--border)] px-3 py-1 text-sm"
          >
            キャンセル
          </button>
        </div>
      </div>
    </div>
  );
}
