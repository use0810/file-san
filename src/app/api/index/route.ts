import { NextResponse } from "next/server";
import { rebuildIndex } from "@/lib/index-docs";
import { loadIndex } from "@/lib/store";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function GET() {
  const index = await loadIndex();
  return NextResponse.json({
    updatedAt: index.updatedAt || null,
    chunks: index.chunks.length,
  });
}

export async function POST() {
  try {
    const result = await rebuildIndex();
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "不明なエラー";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
