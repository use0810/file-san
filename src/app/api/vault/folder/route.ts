import { NextRequest, NextResponse } from "next/server";
import { createVaultFolder } from "@/lib/vault";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { path?: string };
    if (!body.path?.trim()) {
      return NextResponse.json(
        { error: "フォルダ名を入力してください" },
        { status: 400 },
      );
    }
    await createVaultFolder(body.path.trim());
    return NextResponse.json({
      ok: true,
      path: body.path
        .trim()
        .replace(/\\/g, "/")
        .replace(/^\/+|\/+$/g, ""),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "不明なエラー";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
