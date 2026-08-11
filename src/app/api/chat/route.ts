import { NextRequest, NextResponse } from "next/server";
import { answerWithCitations } from "@/lib/chat";
import { retrieveRelevant } from "@/lib/retrieve";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { question?: string };
    const question = body.question?.trim();
    if (!question) {
      return NextResponse.json(
        { error: "質問を入力してください" },
        { status: 400 },
      );
    }

    const chunks = await retrieveRelevant(question, 6);
    const result = await answerWithCitations(question, chunks);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "不明なエラー";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
