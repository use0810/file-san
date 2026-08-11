import { NextRequest, NextResponse } from "next/server";
import { moveVaultEntry } from "@/lib/vault";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      from?: string;
      toDir?: string;
    };
    if (!body.from) {
      return NextResponse.json(
        { error: "移動元を指定してください" },
        { status: 400 },
      );
    }
    const result = await moveVaultEntry(body.from, body.toDir ?? "");
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "不明なエラー";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
