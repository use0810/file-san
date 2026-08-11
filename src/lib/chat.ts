import type { RetrievedChunk } from "./retrieve";
import { chatModel, getOpenAI } from "./openai";

export type Citation = {
  path: string;
  heading: string;
  excerpt: string;
  score: number;
};

export type ChatResult = {
  answer: string;
  citations: Citation[];
};

function buildContext(chunks: RetrievedChunk[]): string {
  return chunks
    .map(
      (c, i) =>
        `[出典${i + 1}] ファイル: ${c.path} / 見出し: ${c.heading}\n${c.text}`,
    )
    .join("\n\n---\n\n");
}

export async function answerWithCitations(
  question: string,
  chunks: RetrievedChunk[],
): Promise<ChatResult> {
  const citations: Citation[] = chunks.map((c) => ({
    path: c.path,
    heading: c.heading,
    excerpt: c.text.slice(0, 240).replace(/\s+/g, " "),
    score: c.score,
  }));

  if (chunks.length === 0) {
    return {
      answer:
        "関連するドキュメントが見つかりませんでした。ストレージにファイルを追加し、「再インデックス」を実行してください。",
      citations: [],
    };
  }

  const client = getOpenAI();
  const context = buildContext(chunks);

  const completion = await client.chat.completions.create({
    model: chatModel(),
    temperature: 0.2,
    messages: [
      {
        role: "system",
        content: `あなたは個人ナレッジベースの案内役です。
与えられた出典コンテキストだけを根拠に、日本語で簡潔に答えてください。
推測で埋めないこと。根拠が足りない場合はその旨を述べること。
回答の末尾に、使った出典を次の形式で必ず列挙すること:
[出典: path#heading]
複数ある場合は改行で並べる。`,
      },
      {
        role: "user",
        content: `質問:\n${question}\n\n出典コンテキスト:\n${context}`,
      },
    ],
  });

  const answer =
    completion.choices[0]?.message?.content?.trim() ||
    "回答を生成できませんでした。";

  return { answer, citations };
}
