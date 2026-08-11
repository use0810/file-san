import { NextRequest, NextResponse } from "next/server";
import {
  createVaultFile,
  readVaultContent,
  writeVaultFile,
} from "@/lib/vault";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const path = req.nextUrl.searchParams.get("path");
  if (!path) {
    return NextResponse.json({ error: "パスを指定してください" }, { status: 400 });
  }
  try {
    const data = await readVaultContent(path);
    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "不明なエラー";
    return NextResponse.json({ error: message }, { status: 404 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json()) as { path?: string; content?: string };
    if (!body.path || typeof body.content !== "string") {
      return NextResponse.json(
        { error: "パスと内容を指定してください" },
        { status: 400 },
      );
    }
    await writeVaultFile(body.path, body.content);
    return NextResponse.json({ ok: true, path: body.path });
  } catch (err) {
    const message = err instanceof Error ? err.message : "不明なエラー";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { path?: string; content?: string };
    if (!body.path) {
      return NextResponse.json(
        { error: "パスを指定してください" },
        { status: 400 },
      );
    }
    await createVaultFile(body.path, body.content);
    return NextResponse.json({ ok: true, path: body.path });
  } catch (err) {
    const message = err instanceof Error ? err.message : "不明なエラー";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
