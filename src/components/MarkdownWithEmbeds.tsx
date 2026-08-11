"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { splitMarkdownEmbeds } from "@/lib/md-blocks";
import { EmbedCard } from "./EmbedCard";

type Props = {
  content: string;
  onOpenFile: (path: string) => void;
};

export function MarkdownWithEmbeds({ content, onOpenFile }: Props) {
  const parts = splitMarkdownEmbeds(content);

  if (parts.length === 0) {
    return (
      <article className="prose-doc mx-auto h-full max-w-3xl overflow-auto p-6">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
      </article>
    );
  }

  return (
    <article className="prose-doc mx-auto h-full max-w-3xl space-y-4 overflow-auto p-6">
      {parts.map((part, i) =>
        part.type === "embed" ? (
          <EmbedCard key={`${part.path}-${i}`} path={part.path} onOpen={onOpenFile} />
        ) : part.text.trim() ? (
          <ReactMarkdown key={i} remarkPlugins={[remarkGfm]}>
            {part.text}
          </ReactMarkdown>
        ) : null,
      )}
    </article>
  );
}
