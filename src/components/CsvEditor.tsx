"use client";

import { useCallback, useMemo } from "react";
import Papa from "papaparse";

type Props = {
  content: string;
  onChange: (csv: string) => void;
};

function normalizeGrid(rows: string[][]): string[][] {
  if (rows.length === 0) return [[""]];
  const width = Math.max(...rows.map((r) => r.length), 1);
  return rows.map((r) => {
    const next = [...r];
    while (next.length < width) next.push("");
    return next;
  });
}

export function CsvEditor({ content, onChange }: Props) {
  const grid = useMemo(() => {
    const parsed = Papa.parse<string[]>(content, {
      header: false,
      skipEmptyLines: false,
    });
    const data = (parsed.data || []) as string[][];
    return normalizeGrid(data.length ? data : [[""]]);
  }, [content]);

  const emit = useCallback(
    (next: string[][]) => {
      onChange(Papa.unparse(next));
    },
    [onChange],
  );

  const updateCell = (r: number, c: number, value: string) => {
    const next = grid.map((row) => [...row]);
    next[r][c] = value;
    emit(next);
  };

  const addRow = () => {
    const width = grid[0]?.length || 1;
    emit([...grid, Array.from({ length: width }, () => "")]);
  };

  const addCol = () => {
    emit(grid.map((row) => [...row, ""]));
  };

  const removeRow = (r: number) => {
    if (grid.length <= 1) return;
    emit(grid.filter((_, i) => i !== r));
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex gap-2 border-b border-[var(--border)] px-3 py-2">
        <button
          type="button"
          onClick={addRow}
          className="rounded border border-[var(--border)] px-2 py-1 text-xs hover:bg-[var(--panel-hover)]"
        >
          行を追加
        </button>
        <button
          type="button"
          onClick={addCol}
          className="rounded border border-[var(--border)] px-2 py-1 text-xs hover:bg-[var(--panel-hover)]"
        >
          列を追加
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
                <td className="border border-[var(--border)] px-1">
                  <button
                    type="button"
                    onClick={() => removeRow(r)}
                    className="text-[10px] text-[var(--muted)] hover:text-red-600"
                    title="行を削除"
                  >
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
