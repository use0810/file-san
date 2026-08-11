"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  newBlockId,
  parseMdBlocks,
  serializeMdBlocks,
  type MdBlock,
} from "@/lib/md-blocks";
import { EmbedCard } from "./EmbedCard";
import { FilePicker } from "./FilePicker";
import type { FileKind } from "@/lib/types";

type Props = {
  path: string;
  content: string;
  onChange: (value: string) => void;
  onOpenFile: (path: string) => void;
};

type SlashItem = {
  id: string;
  label: string;
  hint: string;
  action: "h1" | "h2" | "h3" | "li" | "todo" | "quote" | "table" | "ask";
};

const SLASH: SlashItem[] = [
  { id: "h1", label: "見出し", hint: "大きな見出し", action: "h1" },
  { id: "h2", label: "小見出し", hint: "一段小さい見出し", action: "h2" },
  { id: "h3", label: "小々見出し", hint: "さらに小さい見出し", action: "h3" },
  { id: "li", label: "リスト", hint: "箇条書き", action: "li" },
  { id: "todo", label: "ToDo", hint: "チェックリスト", action: "todo" },
  { id: "quote", label: "引用", hint: "ストレージから生きた断片", action: "quote" },
  { id: "table", label: "表", hint: "CSV / Excel を置く", action: "table" },
  { id: "ask", label: "聞く", hint: "質問して答えと出典を挿入", action: "ask" },
];

export function NoteEditor({ path, content, onChange, onOpenFile }: Props) {
  const [blocks, setBlocks] = useState<MdBlock[]>(() => parseMdBlocks(content));
  const [focusId, setFocusId] = useState<string | null>(null);
  const [slashFor, setSlashFor] = useState<string | null>(null);
  const [slashQ, setSlashQ] = useState("");
  const [picker, setPicker] = useState<{
    kinds?: FileKind[];
    title: string;
    at: string;
  } | null>(null);
  const [askFor, setAskFor] = useState<string | null>(null);
  const [askQ, setAskQ] = useState("");
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const emitTimer = useRef<number | null>(null);

  const apply = useCallback(
    (updater: (prev: MdBlock[]) => MdBlock[]) => {
      setBlocks((prev) => {
        const next = updater(prev);
        if (emitTimer.current) window.clearTimeout(emitTimer.current);
        emitTimer.current = window.setTimeout(() => {
          onChange(serializeMdBlocks(next));
        }, 40);
        return next;
      });
    },
    [onChange],
  );

  useEffect(() => {
    return () => {
      if (emitTimer.current) window.clearTimeout(emitTimer.current);
    };
  }, []);

  const update = (id: string, patch: Partial<MdBlock>) => {
    apply((prev) =>
      prev.map((b) => (b.id === id ? ({ ...b, ...patch } as MdBlock) : b)),
    );
  };

  const insertAfter = (id: string, extras: MdBlock[], removeCurrent = false) => {
    apply((prev) => {
      const idx = prev.findIndex((b) => b.id === id);
      if (idx < 0) return prev;
      const next = [...prev];
      if (removeCurrent) next.splice(idx, 1, ...extras);
      else next.splice(idx + 1, 0, ...extras);
      return next;
    });
    const focus = extras[extras.length - 1];
    if (focus && focus.type !== "embed") setFocusId(focus.id);
  };

  const removeBlock = (id: string) => {
    apply((prev) => {
      const idx = prev.findIndex((b) => b.id === id);
      const next = prev.filter((b) => b.id !== id);
      const fallback =
        next.length > 0 ? next : [{ id: newBlockId(), type: "p" as const, text: "" }];
      const prevBlock = idx > 0 ? prev[idx - 1] : null;
      if (prevBlock && prevBlock.type !== "embed") setFocusId(prevBlock.id);
      return fallback;
    });
  };

  const runSlash = (id: string, action: SlashItem["action"]) => {
    setSlashFor(null);
    setSlashQ("");
    if (action === "quote") {
      setPicker({ title: "引用するファイル", at: id });
      return;
    }
    if (action === "table") {
      setPicker({
        title: "表として置くファイル",
        kinds: ["csv", "xlsx"],
        at: id,
      });
      return;
    }
    if (action === "ask") {
      setAskFor(id);
      setAskQ("");
      setAskError(null);
      return;
    }
    const map: Record<string, MdBlock> = {
      h1: { id: newBlockId(), type: "h1", text: "" },
      h2: { id: newBlockId(), type: "h2", text: "" },
      h3: { id: newBlockId(), type: "h3", text: "" },
      li: { id: newBlockId(), type: "li", text: "" },
      todo: { id: newBlockId(), type: "todo", checked: false, text: "" },
    };
    const created = map[action];
    if (created) insertAfter(id, [created], true);
  };

  const submitAsk = async () => {
    if (!askFor || !askQ.trim() || asking) return;
    setAsking(true);
    setAskError(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: askQ.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "質問に失敗しました");
      const cites = Array.from(
        new Set(
          ((data.citations as { path: string }[]) || []).map((c) => c.path),
        ),
      );
      const extras: MdBlock[] = [
        {
          id: newBlockId(),
          type: "p",
          text: String(data.answer || "").trim(),
        },
        ...cites.map(
          (p): MdBlock => ({ id: newBlockId(), type: "embed", path: p }),
        ),
        { id: newBlockId(), type: "p", text: "" },
      ];
      insertAfter(askFor, extras, true);
      setAskFor(null);
      setAskQ("");
    } catch (err) {
      setAskError(err instanceof Error ? err.message : "質問に失敗しました");
    } finally {
      setAsking(false);
    }
  };

  const filteredSlash = SLASH.filter((s) => {
    if (!slashQ) return true;
    const q = slashQ.toLowerCase();
    return s.label.includes(slashQ) || s.id.includes(q) || s.hint.includes(slashQ);
  });

  return (
    <div className="mx-auto h-full max-w-3xl overflow-auto px-6 py-5">
      <p className="mb-4 text-[11px] text-[var(--muted)]">
        空の行で <kbd className="rounded border border-[var(--border)] px-1">/</kbd>{" "}
        → 見出し・引用・表・聞く。引用は原本とつながったままです。
      </p>

      <div className="space-y-1">
        {blocks.map((block) => {
          if (block.type === "embed") {
            return (
              <div key={block.id} className="py-2">
                <EmbedCard
                  path={block.path}
                  onOpen={onOpenFile}
                  onRemove={() => removeBlock(block.id)}
                />
              </div>
            );
          }

          const slashOpen = slashFor === block.id && block.type === "p";
          return (
            <div key={block.id} className="relative">
              <BlockRow
                block={block}
                focused={focusId === block.id}
                onFocus={() => setFocusId(block.id)}
                onText={(text) => {
                  if (block.type === "p" && text.startsWith("/")) {
                    setSlashFor(block.id);
                    setSlashQ(text.slice(1));
                  } else if (slashFor === block.id) {
                    setSlashFor(null);
                    setSlashQ("");
                  }
                  update(block.id, { text } as Partial<MdBlock>);
                }}
                onToggle={() => {
                  if (block.type === "todo") {
                    update(block.id, { checked: !block.checked });
                  }
                }}
                onKeyDown={(e) => {
                  if (slashOpen && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
                    e.preventDefault();
                    return;
                  }
                  if (slashOpen && e.key === "Enter" && filteredSlash[0]) {
                    e.preventDefault();
                    runSlash(block.id, filteredSlash[0].action);
                    return;
                  }
                  if (slashOpen && e.key === "Escape") {
                    e.preventDefault();
                    setSlashFor(null);
                    return;
                  }
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    insertAfter(block.id, [
                      { id: newBlockId(), type: "p", text: "" },
                    ]);
                  }
                  if (
                    e.key === "Backspace" &&
                    "text" in block &&
                    block.text === "" &&
                    blocks.length > 1
                  ) {
                    e.preventDefault();
                    removeBlock(block.id);
                  }
                }}
              />
              {slashOpen && (
                <div className="absolute left-0 top-full z-20 mt-1 w-72 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--panel)] shadow-lg">
                  {filteredSlash.length === 0 && (
                    <div className="px-3 py-2 text-xs text-[var(--muted)]">
                      一致なし
                    </div>
                  )}
                  {filteredSlash.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className="flex w-full flex-col px-3 py-2 text-left hover:bg-[var(--accent-soft)]"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        runSlash(block.id, s.action);
                      }}
                    >
                      <span className="text-sm font-medium">{s.label}</span>
                      <span className="text-[11px] text-[var(--muted)]">
                        {s.hint}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <FilePicker
        key={picker ? "open" : "closed"}
        open={Boolean(picker)}
        title={picker?.title || ""}
        allowKinds={picker?.kinds}
        excludePath={path}
        onClose={() => setPicker(null)}
        onPick={(picked) => {
          if (!picker) return;
          insertAfter(
            picker.at,
            [
              { id: newBlockId(), type: "embed", path: picked },
              { id: newBlockId(), type: "p", text: "" },
            ],
            true,
          );
          setPicker(null);
        }}
      />

      {askFor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
          onClick={() => !asking && setAskFor(null)}
          role="presentation"
        >
          <form
            className="w-full max-w-md rounded-lg border border-[var(--border)] bg-[var(--panel)] p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              void submitAsk();
            }}
          >
            <h2 className="text-sm font-semibold">ストレージに聞く</h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              答えと、根拠になったファイルの引用がノートに入ります
            </p>
            <textarea
              autoFocus
              value={askQ}
              onChange={(e) => setAskQ(e.target.value)}
              rows={3}
              className="mt-3 w-full resize-none rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
              placeholder="例: 出張精算の締め切りは？"
            />
            {askError && (
              <p className="mt-2 text-xs text-red-600">{askError}</p>
            )}
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                disabled={asking}
                onClick={() => setAskFor(null)}
                className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm"
              >
                キャンセル
              </button>
              <button
                type="submit"
                disabled={asking || !askQ.trim()}
                className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm text-white disabled:opacity-50"
              >
                {asking ? "検索中…" : "挿入"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function BlockRow({
  block,
  focused,
  onFocus,
  onText,
  onToggle,
  onKeyDown,
}: {
  block: Exclude<MdBlock, { type: "embed" }>;
  focused: boolean;
  onFocus: () => void;
  onText: (text: string) => void;
  onToggle: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (focused) ref.current?.focus();
  }, [focused]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [block]);

  const text = "text" in block ? block.text : "";
  const style =
    block.type === "h1"
      ? "text-2xl font-semibold leading-snug"
      : block.type === "h2"
        ? "text-xl font-semibold leading-snug"
        : block.type === "h3"
          ? "text-lg font-semibold leading-snug"
          : "text-[15px] leading-relaxed";

  return (
    <div className="flex items-start gap-2 rounded-md px-1 py-0.5 hover:bg-[var(--panel)]">
      {block.type === "todo" && (
        <input
          type="checkbox"
          checked={block.checked}
          onChange={onToggle}
          className="mt-2"
        />
      )}
      {block.type === "li" && (
        <span className="mt-2 w-3 text-center text-[var(--muted)]">•</span>
      )}
      <textarea
        ref={ref}
        value={text}
        onFocus={onFocus}
        onChange={(e) => onText(e.target.value)}
        onKeyDown={onKeyDown}
        rows={1}
        placeholder={
          block.type === "p"
            ? "書き始めるか、/ でコマンド"
            : block.type.startsWith("h")
              ? "見出し"
              : "項目"
        }
        className={`w-full resize-none bg-transparent outline-none ${style}`}
        spellCheck={false}
      />
    </div>
  );
}
