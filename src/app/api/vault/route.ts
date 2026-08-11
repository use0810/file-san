import { NextResponse } from "next/server";
import { listVaultTree } from "@/lib/vault";

export const runtime = "nodejs";

export async function GET() {
  try {
    const tree = await listVaultTree();
    return NextResponse.json({ tree });
  } catch (err) {
    const message = err instanceof Error ? err.message : "不明なエラー";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
