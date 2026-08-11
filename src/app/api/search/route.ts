import { NextRequest, NextResponse } from "next/server";
import { hybridSearch, keywordSearch } from "@/lib/retrieve";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const mode = req.nextUrl.searchParams.get("mode") || "hybrid";

  if (!q) {
    return NextResponse.json({ results: [] });
  }

  try {
    const results =
      mode === "keyword"
        ? await keywordSearch(q, 15)
        : await hybridSearch(q, 10);

    return NextResponse.json({
      results: results.map((r) => ({
        id: r.id,
        path: r.path,
        heading: r.heading,
        excerpt: r.text.slice(0, 200).replace(/\s+/g, " "),
        score: r.score,
        tags: r.tags,
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "不明なエラー";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
