"use client";

type Props = {
  path: string;
  html: string;
  text: string;
};

export function DocxViewer({ path, html, text }: Props) {
  const download = `/api/vault/raw?path=${encodeURIComponent(path)}`;

  return (
    <div className="grid h-full min-h-0 grid-rows-[auto_1fr] md:grid-rows-1 md:grid-cols-[1fr_260px]">
      <div className="min-h-0 overflow-auto border-b border-[var(--border)] p-6 md:border-b-0 md:border-r">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="text-xs text-[var(--muted)]">Word プレビュー（編集は非対応）</div>
          <a
            href={download}
            className="text-xs text-[var(--accent)] underline"
            download
          >
            原ファイルをダウンロード
          </a>
        </div>
        {html ? (
          <div
            className="prose-doc max-w-3xl"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <pre className="whitespace-pre-wrap text-sm leading-relaxed">{text}</pre>
        )}
      </div>
      <aside className="max-h-40 overflow-auto bg-[var(--panel)] p-3 md:max-h-none">
        <div className="mb-2 text-xs font-semibold text-[var(--muted)]">
          抽出テキスト（RAG用）
        </div>
        {text ? (
          <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed">
            {text}
          </pre>
        ) : (
          <p className="text-xs text-[var(--muted)]">テキストを抽出できませんでした。</p>
        )}
      </aside>
    </div>
  );
}
