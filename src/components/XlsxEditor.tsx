"use client";

import { useMemo, useState } from "react";
import type { XlsxWorkbook } from "@/lib/types";

type Props = {
  content: string;
  onChange: (json: string) => void;
};

function parseWorkbook(content: string): XlsxWorkbook {
  try {
    const data = JSON.parse(content) as XlsxWorkbook;
    if (!data.sheets?.length) {
      return { sheets: [{ name: "Sheet1", rows: [[""]] }] };
    }
    return data;
  } catch {
    return { sheets: [{ name: "Sheet1", rows: [[""]] }] };
  }
}

function normalizeRows(rows: string[][]): string[][] {
  if (!rows.length) return [[""]];
  const width = Math.max(...rows.map((r) => r.length), 1);
  return rows.map((r) => {
    const next = [...r];
    while (next.length < width) next.push("");
    return next;
  });
}

export function XlsxEditor({ content, onChange }: Props) {
  const workbook = useMemo(() => parseWorkbook(content), [content]);
  const [sheetIndex, setSheetIndex] = useState(0);
  const safeIndex = Math.min(sheetIndex, workbook.sheets.length - 1);
  const sheet = workbook.sheets[safeIndex];
  const grid = normalizeRows(sheet?.rows || [[""]]);

  const emit = (next: XlsxWorkbook) => {
    onChange(JSON.stringify(next));
  };

  const updateCell = (r: number, c: number, value: string) => {
    const sheets = workbook.sheets.map((s, i) => {
      if (i !== safeIndex) return s;
      const rows = normalizeRows(s.rows).map((row) => [...row]);
      rows[r][c] = value;
      return { ...s, rows };
    });
    emit({ sheets });
  };

  const addRow = () => {
    const width = grid[0]?.length || 1;
    const sheets = workbook.sheets.map((s, i) => {
      if (i !== safeIndex) return s;
      return {
        ...s,
        rows: [...normalizeRows(s.rows), Array.from({ length: width }, () => "")],
      };
    });
    emit({ sheets });
  };

  const addCol = () => {
    const sheets = workbook.sheets.map((s, i) => {
      if (i !== safeIndex) return s;
      return {
        ...s,
        rows: normalizeRows(s.rows).map((row) => [...row, ""]),
      };
    });
    emit({ sheets });
  };

  const addSheet = () => {
    const name = `Sheet${workbook.sheets.length + 1}`;
    emit({
      sheets: [
        ...workbook.sheets,
        { name, rows: [["列A", "列B"], ["", ""]] },
      ],
    });
    setSheetIndex(workbook.sheets.length);
  };

  const renameSheet = () => {
    const current = workbook.sheets[safeIndex]?.name || "Sheet";
    const name = window.prompt("シート名", current);
    if (!name?.trim()) return;
    const sheets = workbook.sheets.map((s, i) =>
      i === safeIndex ? { ...s, name: name.trim() } : s,
    );
    emit({ sheets });
  };

  const deleteSheet = () => {
    if (workbook.sheets.length <= 1) {
      window.alert("最後のシートは削除できません");
      return;
    }
    const name = workbook.sheets[safeIndex]?.name || "Sheet";
    if (!window.confirm(`シート「${name}」を削除しますか？`)) return;
    const sheets = workbook.sheets.filter((_, i) => i !== safeIndex);
    emit({ sheets });
    setSheetIndex(Math.max(0, safeIndex - 1));
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] px-3 py-2">
        <div className="flex flex-wrap gap-1">
          {workbook.sheets.map((s, i) => (
            <button
              key={`${s.name}-${i}`}
              type="button"
              onClick={() => setSheetIndex(i)}
              className={`rounded px-2 py-1 text-xs ${
                i === safeIndex
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border border-[var(--border)] hover:bg-[var(--panel-hover)]"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={addSheet}
          className="rounded border border-[var(--border)] px-2 py-1 text-xs"
        >
          シート追加
        </button>
        <button
          type="button"
          onClick={renameSheet}
          className="rounded border border-[var(--border)] px-2 py-1 text-xs"
        >
          名前変更
        </button>
        <button
          type="button"
          onClick={deleteSheet}
          disabled={workbook.sheets.length <= 1}
          className="rounded border border-[var(--border)] px-2 py-1 text-xs text-red-700 disabled:opacity-40"
        >
          シート削除
        </button>
        <button
          type="button"
          onClick={addRow}
          className="rounded border border-[var(--border)] px-2 py-1 text-xs"
        >
          行追加
        </button>
        <button
          type="button"
          onClick={addCol}
          className="rounded border border-[var(--border)] px-2 py-1 text-xs"
        >
          列追加
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-2">
        <table className="min-w-full border-collapse text-sm">
          <tbody>
            {grid.map((row, r) => (
              <tr key={r}>
                <td className="w-8 border border-[var(--border)] bg-[var(--panel)] px-1 text-center text-[10px] text-[var(--muted)]">
                  {r + 1}
                </td>
                {row.map((cell, c) => (
                  <td key={c} className="border border-[var(--border)] p-0">
                    <input
                      value={cell}
                      onChange={(e) => updateCell(r, c, e.target.value)}
                      className={`w-full min-w-[7rem] bg-transparent px-2 py-1.5 outline-none focus:bg-[var(--accent-soft)] ${
                        r === 0 ? "font-semibold" : ""
                      }`}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
