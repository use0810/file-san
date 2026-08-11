"use client";

type Props = {
  path: string;
  extractedText: string;
};

export function PdfViewer({ path, extractedText }: Props) {
  const src = `/api/vault/raw?path=${encodeURIComponent(path)}`;

  return (
    <div className="grid h-full min-h-0 grid-rows-[1fr_auto] md:grid-rows-1 md:grid-cols-[1fr_280px]">
      <iframe title={path} src={src} className="h-full w-full border-0 bg-white" />
      <aside className="max-h-48 overflow-auto border-t border-[var(--border)] bg-[var(--panel)] p-3 md:max-h-none md:border-t-0 md:border-l">
        <div className="mb-2 text-xs font-semibold text-[var(--muted)]">
          抽出テキスト（RAG用）
        </div>
        {extractedText ? (
          <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[var(--fg)]">
            {extractedText}
          </pre>
        ) : (
          <p className="text-xs text-[var(--muted)]">
            テキストを抽出できませんでした（画像のみの PDF の可能性）。
          </p>
        )}
      </aside>
    </div>
  );
}
