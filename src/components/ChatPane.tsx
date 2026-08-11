"use client";

import { useState, type FormEvent } from "react";
import type { Citation } from "@/lib/types";

export type { Citation };

type Message = {
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
};

type Props = {
  onOpenCitation: (path: string) => void;
};

export function ChatPane({ onOpenCitation }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const question = input.trim();
    if (!question || loading) return;

    setInput("");
    setError(null);
    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "チャット失敗");

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.answer as string,
          citations: (data.citations as Citation[]) || [],
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "チャット失敗");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-2 border-b border-[var(--border)] px-4 py-3 pr-10">
        <div>
          <h2 className="text-sm font-semibold">AI 案内</h2>
          <p className="text-xs text-[var(--muted)]">
            質問すると関連ドキュメントを根拠付きで案内します
          </p>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-auto p-3">
        {messages.length === 0 && (
          <p className="text-sm text-[var(--muted)]">
            例: 「オンボーディング手順は？」「タグ #project のメモをまとめて」
          </p>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`rounded-lg px-3 py-2 text-sm ${
              m.role === "user"
                ? "ml-6 bg-[var(--accent-soft)]"
                : "mr-2 bg-[var(--bg)] border border-[var(--border)]"
            }`}
          >
            <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
            {m.citations && m.citations.length > 0 && (
              <div className="mt-3 space-y-2 border-t border-[var(--border)] pt-2">
                <div className="text-[11px] font-medium text-[var(--muted)]">
                  根拠ドキュメント
                </div>
                {m.citations.map((c, j) => (
                  <button
                    key={`${c.path}-${j}`}
                    type="button"
                    onClick={() => onOpenCitation(c.path)}
                    className="block w-full rounded border border-[var(--border)] bg-[var(--panel)] px-2 py-1.5 text-left hover:border-[var(--accent)]"
                  >
                    <div className="truncate text-xs font-medium text-[var(--accent)]">
                      {c.path}#{c.heading}
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] text-[var(--muted)]">
                      {c.excerpt}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="text-sm text-[var(--muted)]">検索・回答中…</div>
        )}
        {error && <div className="text-sm text-red-600">{error}</div>}
      </div>

      <form
        onSubmit={(e) => void onSubmit(e)}
        className="border-t border-[var(--border)] p-3"
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={3}
          placeholder="ストレージについて質問…"
          className="w-full resize-none rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void onSubmit(e as unknown as FormEvent);
            }
          }}
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="mt-2 w-full rounded-md bg-[var(--accent)] py-2 text-sm text-white disabled:opacity-50"
        >
          送信
        </button>
      </form>
    </div>
  );
}
