"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SearchHit, VaultEntry } from "@/lib/types";
import { FileTree } from "./FileTree";
import { DocPane } from "./DocPane";
import { ChatPane } from "./ChatPane";
import { SearchBar } from "./SearchBar";
import { NewFileDialog } from "./NewFileDialog";
import { StorageHome } from "./StorageHome";

export function AppShell() {
  const [tree, setTree] = useState<VaultEntry[]>([]);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [html, setHtml] = useState("");
  const [editable, setEditable] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [indexInfo, setIndexInfo] = useState<{
    updatedAt: string | null;
    chunks: number;
  }>({ updatedAt: null, chunks: 0 });
  const [indexing, setIndexing] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [mainView, setMainView] = useState<"home" | "doc">("home");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshTree = useCallback(async () => {
    const res = await fetch("/api/vault");
    const data = await res.json();
    if (data.tree) setTree(data.tree);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [treeRes, indexRes] = await Promise.all([
        fetch("/api/vault"),
        fetch("/api/index"),
      ]);
      const treeData = await treeRes.json();
      const indexData = await indexRes.json();
      if (cancelled) return;
      if (treeData.tree) setTree(treeData.tree);
      setIndexInfo({
        updatedAt: indexData.updatedAt ?? null,
        chunks: indexData.chunks ?? 0,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const openFile = useCallback(async (path: string) => {
    if (
      dirty &&
      selectedPath &&
      selectedPath !== path &&
      mainView === "doc" &&
      !window.confirm("未保存の変更があります。破棄して開きますか？")
    ) {
      return;
    }
    setLoadingDoc(true);
    setStatus(null);
    try {
      const res = await fetch(
        `/api/vault/file?path=${encodeURIComponent(path)}`,
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "読み込み失敗");
      setSelectedPath(path);
      setContent(data.content ?? "");
      setHtml(data.html ?? "");
      setEditable(Boolean(data.editable));
      setDirty(false);
      setMainView("doc");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "読み込み失敗");
    } finally {
      setLoadingDoc(false);
    }
  }, [dirty, selectedPath, mainView]);

  const saveFile = useCallback(async () => {
    if (!selectedPath || !editable) return;
    setStatus(null);
    const res = await fetch("/api/vault/file", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: selectedPath, content }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatus(data.error || "保存失敗");
      return;
    }
    setDirty(false);
    setStatus("保存しました（再インデックスで RAG に反映）");
  }, [selectedPath, content, editable]);

  const createFile = useCallback(
    async (path: string) => {
      setStatus(null);
      const res = await fetch("/api/vault/file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error || "作成失敗");
        return;
      }
      await refreshTree();
      await openFile(path);
    },
    [openFile, refreshTree],
  );

  const createFolder = useCallback(
    async (path: string) => {
      setStatus(null);
      const res = await fetch("/api/vault/folder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error || "フォルダ作成失敗");
        return;
      }
      await refreshTree();
      setStatus(`フォルダを作成しました: ${data.path}/`);
    },
    [refreshTree],
  );

  const moveEntry = useCallback(
    async (from: string, toDir: string) => {
      setStatus(null);
      const res = await fetch("/api/vault/move", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from, toDir }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error || "移動失敗");
        return;
      }
      await refreshTree();
      setStatus(`移動しました: ${data.from} → ${data.to}`);

      if (selectedPath === from || selectedPath?.startsWith(`${from}/`)) {
        const next =
          selectedPath === from
            ? (data.to as string)
            : `${data.to}${selectedPath.slice(from.length)}`;
        await openFile(next);
      }
    },
    [openFile, refreshTree, selectedPath],
  );

  const uploadFile = useCallback(
    async (file: File) => {
      setStatus(null);
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/vault/upload", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error || "アップロード失敗");
        return;
      }
      await refreshTree();
      await openFile(data.path as string);
      setStatus(`アップロード完了: ${data.path}`);
    },
    [openFile, refreshTree],
  );

  const reindex = useCallback(async () => {
    setIndexing(true);
    setStatus(null);
    try {
      const res = await fetch("/api/index", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "インデックス失敗");
      setIndexInfo({ updatedAt: data.updatedAt, chunks: data.chunks });
      const skipped = Array.isArray(data.skipped) ? data.skipped.length : 0;
      setStatus(
        skipped > 0
          ? `インデックス完了: ${data.files} ファイル / ${data.chunks} チャンク（${skipped}件スキップ）`
          : `インデックス完了: ${data.files} ファイル / ${data.chunks} チャンク`,
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "インデックス失敗");
    } finally {
      setIndexing(false);
    }
  }, []);

  const onSearchSelect = useCallback(
    (hit: SearchHit) => {
      void openFile(hit.path);
    },
    [openFile],
  );

  const goHome = useCallback(() => {
    if (dirty && !window.confirm("未保存の変更があります。ホームに戻りますか？")) {
      return;
    }
    setDirty(false);
    setMainView("home");
  }, [dirty]);

  const gridCols = (() => {
    if (leftOpen && rightOpen) return "md:grid-cols-[280px_minmax(0,1fr)_340px]";
    if (leftOpen) return "md:grid-cols-[280px_minmax(0,1fr)]";
    if (rightOpen) return "md:grid-cols-[minmax(0,1fr)_340px]";
    return "md:grid-cols-[minmax(0,1fr)]";
  })();

  return (
    <div className="flex h-screen flex-col bg-[var(--bg)] text-[var(--fg)]">
      <header className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-2">
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => goHome()}
            className="font-[family-name:var(--font-display)] text-lg tracking-tight"
            title="ホーム"
          >
            ファイルさん
          </button>
          <div className="text-[11px] text-[var(--muted)]">
            md / txt / csv / json / pdf / xlsx / docx + 根拠付き案内
          </div>
        </div>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            onClick={() => goHome()}
            aria-pressed={mainView === "home"}
            title="ストレージのトップ"
            className={`rounded-md border px-2.5 py-1.5 text-xs ${
              mainView === "home"
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] bg-[var(--panel)] text-[var(--muted)] hover:bg-[var(--panel-hover)]"
            }`}
          >
            ホーム
          </button>
          <button
            type="button"
            onClick={() => setLeftOpen((v) => !v)}
            aria-pressed={leftOpen}
            title={leftOpen ? "ファイル一覧を閉じる" : "ファイル一覧を開く"}
            className={`rounded-md border px-2.5 py-1.5 text-xs ${
              leftOpen
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] bg-[var(--panel)] text-[var(--muted)] hover:bg-[var(--panel-hover)]"
            }`}
          >
            一覧
          </button>
          <button
            type="button"
            onClick={() => setRightOpen((v) => !v)}
            aria-pressed={rightOpen}
            title={rightOpen ? "AI案内を閉じる" : "AI案内を開く"}
            className={`rounded-md border px-2.5 py-1.5 text-xs ${
              rightOpen
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] bg-[var(--panel)] text-[var(--muted)] hover:bg-[var(--panel-hover)]"
            }`}
          >
            AI
          </button>
        </div>
        <div className="min-w-0 flex-1">
          <SearchBar onSelect={onSearchSelect} />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.txt,.csv,.json,.pdf,.xlsx,.docx,text/markdown,text/plain,text/csv,application/json,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void uploadFile(f);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 py-1.5 text-sm hover:bg-[var(--panel-hover)]"
          >
            アップロード
          </button>
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            className="rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 py-1.5 text-sm hover:bg-[var(--panel-hover)]"
          >
            新規
          </button>
          <button
            type="button"
            onClick={() => void reindex()}
            disabled={indexing}
            className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm text-white disabled:opacity-50"
          >
            {indexing ? "索引中…" : "再インデックス"}
          </button>
        </div>
      </header>

      {(status || indexInfo.updatedAt) && (
        <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--panel)] px-4 py-1 text-xs text-[var(--muted)]">
          <span>{status}</span>
          <span>
            索引: {indexInfo.chunks} チャンク
            {indexInfo.updatedAt
              ? ` / ${new Date(indexInfo.updatedAt).toLocaleString("ja-JP")}`
              : " / 未作成"}
          </span>
        </div>
      )}

      <div className={`grid min-h-0 flex-1 grid-cols-1 ${gridCols}`}>
        {leftOpen && (
          <aside className="relative min-h-0 overflow-auto border-r border-[var(--border)] bg-[var(--panel)] p-3 pt-8">
            <button
              type="button"
              onClick={() => setLeftOpen(false)}
              className="absolute right-2 top-2 z-10 rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 text-[10px] text-[var(--muted)] hover:bg-[var(--panel-hover)]"
              title="一覧を閉じる"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => goHome()}
              className={`mb-2 w-full rounded-md px-2 py-1.5 text-left text-sm ${
                mainView === "home"
                  ? "bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                  : "hover:bg-[var(--panel-hover)]"
              }`}
            >
              ホーム
            </button>
            <FileTree
              tree={tree}
              selectedPath={selectedPath}
              onSelect={(p) => void openFile(p)}
              onMove={(from, toDir) => moveEntry(from, toDir)}
            />
          </aside>
        )}

        <main className="relative min-h-0 overflow-hidden">
          {!leftOpen && (
            <button
              type="button"
              onClick={() => setLeftOpen(true)}
              className="absolute left-2 top-2 z-10 rounded border border-[var(--border)] bg-[var(--panel)] px-2 py-1 text-[10px] text-[var(--muted)] shadow-sm hover:bg-[var(--panel-hover)]"
              title="一覧を開く"
            >
              一覧 →
            </button>
          )}
          {!rightOpen && (
            <button
              type="button"
              onClick={() => setRightOpen(true)}
              className="absolute right-2 top-2 z-10 rounded border border-[var(--border)] bg-[var(--panel)] px-2 py-1 text-[10px] text-[var(--muted)] shadow-sm hover:bg-[var(--panel-hover)]"
              title="AI案内を開く"
            >
              ← AI
            </button>
          )}
          {mainView === "home" || !selectedPath ? (
            <StorageHome tree={tree} onOpen={(p) => void openFile(p)} />
          ) : (
            <DocPane
              path={selectedPath}
              content={content}
              html={html}
              dirty={dirty}
              loading={loadingDoc}
              editable={editable}
              onChange={(v) => {
                setContent(v);
                setDirty(true);
              }}
              onSave={() => void saveFile()}
              onOpenFile={(p) => void openFile(p)}
            />
          )}
        </main>

        {rightOpen && (
          <aside className="relative min-h-0 border-l border-[var(--border)] bg-[var(--panel)]">
            <button
              type="button"
              onClick={() => setRightOpen(false)}
              className="absolute right-2 top-2 z-10 rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 text-[10px] text-[var(--muted)] hover:bg-[var(--panel-hover)]"
              title="AI案内を閉じる"
            >
              →
            </button>
            <div className="h-full pt-0">
              <ChatPane onOpenCitation={(path) => void openFile(path)} />
            </div>
          </aside>
        )}
      </div>

      <NewFileDialog
        key={newOpen ? "open" : "closed"}
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreateFile={(path) => void createFile(path)}
        onCreateFolder={(path) => void createFolder(path)}
      />
    </div>
  );
}
