"use client";

import { useEffect, useRef, useState } from "react";
import type { SearchHit } from "@/lib/types";

export type { SearchHit };

type Props = {
  onSelect: (hit: SearchHit) => void;
};

export function SearchBar({ onSelect }: Props) {
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<"hybrid" | "keyword">("hybrid");
  const [results, setResults] = useState<SearchHit[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    if (!q.trim()) return;

    const handle = window.setTimeout(() => {
      void (async () => {
        setLoading(true);
        setError(null);
        try {
          const res = await fetch(
            `/api/search?q=${encodeURIComponent(q)}&mode=${mode}`,
          );
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "検索失敗");
          setResults(data.results || []);
          setOpen(true);
        } catch (err) {
          setError(err instanceof Error ? err.message : "検索失敗");
          setResults([]);
        } finally {
          setLoading(false);
        }
      })();
    }, 280);

    return () => window.clearTimeout(handle);
  }, [q, mode]);

  return (
    <div ref={boxRef} className="relative w-full">
      <div className="flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => q.trim() && results.length > 0 && setOpen(true)}
          placeholder="ストレージを横断検索…"
          className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
        />
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value as "hybrid" | "keyword")}
          className="max-w-[9.5rem] rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 text-xs"
          title={
            mode === "hybrid"
              ? "意味+文字: 言い回しが違っても近い内容を探し、文字一致も併用（APIキーと索引が必要）"
              : "文字一致: 入力した語句がそのまま含まれる箇所だけを探す"
          }
        >
          <option value="hybrid">意味+文字</option>
          <option value="keyword">文字一致</option>
        </select>
      </div>

      {open && q.trim() && (
        <div className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-md border border-[var(--border)] bg-[var(--panel)] shadow-lg">
          {loading && (
            <div className="px-3 py-2 text-xs text-[var(--muted)]">検索中…</div>
          )}
          {error && (
            <div className="px-3 py-2 text-xs text-red-600">{error}</div>
          )}
          {!loading && !error && results.length === 0 && (
            <div className="px-3 py-2 text-xs text-[var(--muted)]">
              {mode === "hybrid"
                ? "ヒットなし。再インデックス済みか、文字一致に切り替えてみてください。"
                : "ヒットなし。別の語句か、意味+文字に切り替えてみてください。"}
            </div>
          )}
          {results.map((hit) => (
            <button
              key={hit.id}
              type="button"
              className="block w-full border-b border-[var(--border)] px-3 py-2 text-left last:border-b-0 hover:bg-[var(--panel-hover)]"
              onClick={() => {
                onSelect(hit);
                setOpen(false);
                setQ("");
              }}
            >
              <div className="truncate text-sm font-medium">
                {hit.path}
                <span className="text-[var(--muted)]"> #{hit.heading}</span>
              </div>
              <div className="mt-0.5 line-clamp-2 text-xs text-[var(--muted)]">
                {hit.excerpt}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
