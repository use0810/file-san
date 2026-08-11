"use client";

import { useMemo, useState } from "react";
import { flattenFiles, listGenres } from "@/lib/tree";
import type { FileKind, VaultEntry } from "@/lib/types";

type Props = {
  tree: VaultEntry[];
  onOpen: (path: string) => void;
};

const KIND_META: Record<FileKind, { label: string; className: string }> = {
  txt: { label: "TXT", className: "bg-[#e8e4d8] text-[#5a5648]" },
  md: { label: "MD", className: "bg-[#e2ebe6] text-[#2f5d48]" },
  csv: { label: "CSV", className: "bg-[#e7eef5] text-[#3a5570]" },
  json: { label: "JSON", className: "bg-[#efe6f3] text-[#5a4068]" },
  xlsx: { label: "XLS", className: "bg-[#e4efe6] text-[#2f6b3a]" },
  docx: { label: "DOC", className: "bg-[#e6eef8] text-[#355a8a]" },
  pdf: { label: "PDF", className: "bg-[#f5e6e4] text-[#8a3d35]" },
};

const KIND_ORDER: FileKind[] = ["txt", "docx", "xlsx", "csv", "json", "md", "pdf"];

function stem(name: string): string {
  return name.replace(/\.[^.]+$/, "");
}

function KindBadge({ kind }: { kind?: FileKind }) {
  if (!kind) return null;
  const meta = KIND_META[kind];
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

export function StorageHome({ tree, onOpen }: Props) {
  const [q, setQ] = useState("");
  const [genre, setGenre] = useState<string | "all">("all");
  const [kind, setKind] = useState<FileKind | "all">("all");
  const [layout, setLayout] = useState<"card" | "table">("card");

  const allFiles = useMemo(() => flattenFiles(tree), [tree]);
  const genres = useMemo(() => listGenres(tree), [tree]);
  const kindsInUse = useMemo(() => {
    const set = new Set(allFiles.map((f) => f.kind).filter(Boolean) as FileKind[]);
    return KIND_ORDER.filter((k) => set.has(k));
  }, [allFiles]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return allFiles.filter((f) => {
      if (genre !== "all" && f.genre !== genre) return false;
      if (kind !== "all" && f.kind !== kind) return false;
      if (!query) return true;
      return `${f.path} ${f.name}`.toLowerCase().includes(query);
    });
  }, [allFiles, q, genre, kind]);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const f of filtered) {
      const list = map.get(f.genre) || [];
      list.push(f);
      map.set(f.genre, list);
    }
    const order = [...genres];
    return order
      .filter((g) => map.has(g))
      .map((g) => ({ genre: g, files: map.get(g)! }));
  }, [filtered, genres]);

  return (
    <div className="h-full overflow-auto">
      <div className="mx-auto max-w-5xl px-6 py-6">
        <div className="mb-1 font-[family-name:var(--font-display)] text-2xl">
          ストレージ
        </div>
        <p className="mb-5 text-sm text-[var(--muted)]">
          ジャンル（フォルダ）と種類で横断して探せます。深い階層を辿らなくて大丈夫です。
        </p>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="名前・パスで絞り込み"
            className="min-w-[12rem] flex-1 rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
          />
          <div className="flex rounded-md border border-[var(--border)] text-xs">
            <button
              type="button"
              className={`px-2.5 py-1.5 ${layout === "card" ? "bg-[var(--accent-soft)]" : ""}`}
              onClick={() => setLayout("card")}
            >
              カード
            </button>
            <button
              type="button"
              className={`px-2.5 py-1.5 ${layout === "table" ? "bg-[var(--accent-soft)]" : ""}`}
              onClick={() => setLayout("table")}
            >
              表
            </button>
          </div>
        </div>

        <div className="mb-2 flex flex-wrap gap-1.5">
          <FilterChip
            active={genre === "all"}
            onClick={() => setGenre("all")}
            label={`すべて ${allFiles.length}`}
          />
          {genres.map((g) => {
            const n = allFiles.filter((f) => f.genre === g).length;
            return (
              <FilterChip
                key={g}
                active={genre === g}
                onClick={() => setGenre(g)}
                label={`${g} ${n}`}
              />
            );
          })}
        </div>

        <div className="mb-6 flex flex-wrap gap-1.5">
          <FilterChip
            active={kind === "all"}
            onClick={() => setKind("all")}
            label="全種類"
          />
          {kindsInUse.map((k) => (
            <FilterChip
              key={k}
              active={kind === k}
              onClick={() => setKind(k)}
              label={KIND_META[k].label}
            />
          ))}
        </div>

        {filtered.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">
            該当するファイルがありません。条件を緩めるか、新規作成してください。
          </p>
        ) : layout === "table" ? (
          <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--panel)]">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-left text-xs text-[var(--muted)]">
                  <th className="px-3 py-2 font-medium">名前</th>
                  <th className="px-3 py-2 font-medium">ジャンル</th>
                  <th className="px-3 py-2 font-medium">種類</th>
                  <th className="px-3 py-2 font-medium">場所</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((f) => (
                  <tr
                    key={f.path}
                    className="cursor-pointer border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--panel-hover)]"
                    onClick={() => onOpen(f.path)}
                  >
                    <td className="px-3 py-2 font-medium">{stem(f.name)}</td>
                    <td className="px-3 py-2 text-[var(--muted)]">{f.genre}</td>
                    <td className="px-3 py-2">
                      <KindBadge kind={f.kind} />
                    </td>
                    <td className="px-3 py-2 text-xs text-[var(--muted)]">
                      {f.path}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-7">
            {grouped.map((group) => (
              <section key={group.genre}>
                <h2 className="mb-3 flex items-baseline gap-2 text-sm font-semibold">
                  {group.genre}
                  <span className="text-xs font-normal text-[var(--muted)]">
                    {group.files.length}
                  </span>
                </h2>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {group.files.map((f) => (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => onOpen(f.path)}
                      className="rounded-lg border border-[var(--border)] bg-[var(--panel)] px-3 py-3 text-left transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                    >
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <div className="min-w-0 truncate text-sm font-semibold">
                          {stem(f.name)}
                        </div>
                        <KindBadge kind={f.kind} />
                      </div>
                      <div className="truncate text-[11px] text-[var(--muted)]">
                        {f.path}
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function FilterChip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-2.5 py-1 text-xs ${
        active
          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
          : "border-[var(--border)] bg-[var(--panel)] text-[var(--muted)] hover:bg-[var(--panel-hover)]"
      }`}
    >
      {label}
    </button>
  );
}
