"use client";

import { useCallback, useState } from "react";
import type { FileKind, VaultEntry } from "@/lib/types";

type Props = {
  tree: VaultEntry[];
  selectedPath: string | null;
  onSelect: (path: string) => void;
  onMove: (from: string, toDir: string) => Promise<void>;
};

const COLLAPSE_KEY = "docrag-collapsed-folders";

const KIND_META: Record<
  FileKind,
  { label: string; className: string }
> = {
  txt: { label: "TXT", className: "bg-[#e8e4d8] text-[#5a5648]" },
  md: { label: "MD", className: "bg-[#e2ebe6] text-[#2f5d48]" },
  csv: { label: "CSV", className: "bg-[#e7eef5] text-[#3a5570]" },
  json: { label: "JSON", className: "bg-[#efe6f3] text-[#5a4068]" },
  xlsx: { label: "XLS", className: "bg-[#e4efe6] text-[#2f6b3a]" },
  docx: { label: "DOC", className: "bg-[#e6eef8] text-[#355a8a]" },
  pdf: { label: "PDF", className: "bg-[#f5e6e4] text-[#8a3d35]" },
};

function loadCollapsed(): Set<string> {
  try {
    const raw = localStorage.getItem(COLLAPSE_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

function saveCollapsed(set: Set<string>) {
  localStorage.setItem(COLLAPSE_KEY, JSON.stringify([...set]));
}

function displayName(name: string, kind?: FileKind): string {
  if (!kind) return name;
  const map: Record<FileKind, string> = {
    txt: ".txt",
    md: ".md",
    csv: ".csv",
    json: ".json",
    xlsx: ".xlsx",
    docx: ".docx",
    pdf: ".pdf",
  };
  const suffix = map[kind];
  if (name.toLowerCase().endsWith(suffix)) {
    return name.slice(0, -suffix.length);
  }
  return name;
}

function FolderIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden
      className="shrink-0"
    >
      <path
        d="M1.5 4.5A1.5 1.5 0 0 1 3 3h3.2L8 4.5H13a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 13 13.5H3A1.5 1.5 0 0 1 1.5 12V4.5Z"
        fill="#c4b48a"
        stroke="#8a7a52"
        strokeWidth="1"
      />
    </svg>
  );
}

function KindBadge({ kind }: { kind?: FileKind }) {
  if (!kind) return null;
  const meta = KIND_META[kind];
  return (
    <span
      className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold tracking-wide ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

function Node({
  entry,
  selectedPath,
  onSelect,
  onMove,
  depth,
  collapsed,
  toggleCollapsed,
  dragOverPath,
  setDragOverPath,
}: {
  entry: VaultEntry;
  selectedPath: string | null;
  onSelect: (path: string) => void;
  onMove: (from: string, toDir: string) => Promise<void>;
  depth: number;
  collapsed: Set<string>;
  toggleCollapsed: (path: string) => void;
  dragOverPath: string | null;
  setDragOverPath: (path: string | null) => void;
}) {
  const padLeft = 10 + depth * 14;

  if (entry.type === "dir") {
    const isOpen = !collapsed.has(entry.path);
    const isOver = dragOverPath === entry.path;
    const childCount = entry.children?.length ?? 0;

    return (
      <div className="mb-0.5">
        <div
          className={`group flex w-full items-center gap-1.5 rounded-md py-1.5 pr-2 text-left transition-colors ${
            isOver
              ? "bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]"
              : "hover:bg-[var(--panel-hover)]"
          }`}
          style={{ paddingLeft: padLeft }}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData(
              "application/x-docrag",
              JSON.stringify({ path: entry.path, type: "dir" }),
            );
            e.dataTransfer.effectAllowed = "move";
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = "move";
            setDragOverPath(entry.path);
          }}
          onDragLeave={(e) => {
            e.stopPropagation();
            if (dragOverPath === entry.path) setDragOverPath(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragOverPath(null);
            try {
              const raw = e.dataTransfer.getData("application/x-docrag");
              const data = JSON.parse(raw) as { path: string };
              if (!data.path || data.path === entry.path) return;
              void onMove(data.path, entry.path);
            } catch {
              /* ignore */
            }
          }}
        >
          <button
            type="button"
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--muted)] hover:bg-[var(--bg)] hover:text-[var(--fg)]"
            onClick={() => toggleCollapsed(entry.path)}
            title={isOpen ? "折りたたむ" : "展開する"}
          >
            <span className="text-[10px] leading-none">
              {isOpen ? "▾" : "▸"}
            </span>
          </button>
          <button
            type="button"
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
            onClick={() => toggleCollapsed(entry.path)}
          >
            <span
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#ebe3d0]"
              aria-hidden
            >
              <FolderIcon />
            </span>
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[var(--fg)]">
              {entry.name}
            </span>
            <span className="shrink-0 text-[10px] tabular-nums text-[var(--muted)]">
              {childCount}
            </span>
          </button>
        </div>
        {isOpen && (
          <div className="relative">
            {depth >= 0 && (
              <div
                className="pointer-events-none absolute bottom-1 top-0 w-px bg-[var(--border)]"
                style={{ left: padLeft + 10 }}
              />
            )}
            {entry.children?.length ? (
              entry.children.map((child) => (
                <Node
                  key={child.path}
                  entry={child}
                  selectedPath={selectedPath}
                  onSelect={onSelect}
                  onMove={onMove}
                  depth={depth + 1}
                  collapsed={collapsed}
                  toggleCollapsed={toggleCollapsed}
                  dragOverPath={dragOverPath}
                  setDragOverPath={setDragOverPath}
                />
              ))
            ) : (
              <div
                className="py-1 text-[11px] italic text-[var(--muted)]"
                style={{ paddingLeft: padLeft + 28 }}
              >
                （空）
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  const active = selectedPath === entry.path;

  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(
          "application/x-docrag",
          JSON.stringify({ path: entry.path, type: "file" }),
        );
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={() => onSelect(entry.path)}
      className={`mb-0.5 flex w-full items-center gap-2 rounded-md py-1.5 pr-2 text-left transition-colors ${
        active
          ? "bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/30"
          : "text-[var(--fg)] hover:bg-[var(--panel-hover)]"
      }`}
      style={{ paddingLeft: padLeft + 20 }}
      title={`${entry.path}（ドラッグで移動）`}
    >
      <span className="min-w-0 flex-1 truncate text-[13px] leading-snug">
        {displayName(entry.name, entry.kind)}
      </span>
      <KindBadge kind={entry.kind} />
    </button>
  );
}

export function FileTree({ tree, selectedPath, onSelect, onMove }: Props) {
  const [collapsed, setCollapsed] = useState<Set<string>>(
    () => (typeof window === "undefined" ? new Set() : loadCollapsed()),
  );
  const [dragOverPath, setDragOverPath] = useState<string | null>(null);

  const toggleCollapsed = useCallback((path: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      saveCollapsed(next);
      return next;
    });
  }, []);

  if (tree.length === 0) {
    return (
      <p className="px-1 text-sm leading-relaxed text-[var(--muted)]">
        ファイルがありません。
        <br />
        「新規」から作成してください。
      </p>
    );
  }

  return (
    <nav
      className={`-mx-1 rounded-md px-1 py-1 ${
        dragOverPath === ""
          ? "bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]"
          : ""
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setDragOverPath("");
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setDragOverPath(null);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragOverPath(null);
        try {
          const raw = e.dataTransfer.getData("application/x-docrag");
          const data = JSON.parse(raw) as { path: string };
          if (!data.path) return;
          const parent = data.path.includes("/")
            ? data.path.slice(0, data.path.lastIndexOf("/"))
            : "";
          if (parent === "") return;
          void onMove(data.path, "");
        } catch {
          /* ignore */
        }
      }}
    >
      {tree.map((entry) => (
        <Node
          key={entry.path}
          entry={entry}
          selectedPath={selectedPath}
          onSelect={onSelect}
          onMove={onMove}
          depth={0}
          collapsed={collapsed}
          toggleCollapsed={toggleCollapsed}
          dragOverPath={dragOverPath}
          setDragOverPath={setDragOverPath}
        />
      ))}
    </nav>
  );
}
