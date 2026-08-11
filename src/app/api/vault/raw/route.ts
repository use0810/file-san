import { NextRequest, NextResponse } from "next/server";
import { getFileKind } from "@/lib/file-types";
import { readVaultBuffer } from "@/lib/vault";

export const runtime = "nodejs";

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export async function GET(req: NextRequest) {
  const path = req.nextUrl.searchParams.get("path");
  if (!path) {
    return NextResponse.json({ error: "パスを指定してください" }, { status: 400 });
  }
  const kind = getFileKind(path);
  if (kind !== "pdf" && kind !== "xlsx" && kind !== "docx") {
    return NextResponse.json(
      { error: "この形式の直接表示には対応していません" },
      { status: 400 },
    );
  }
  try {
    const buf = await readVaultBuffer(path);
    const filename = path.split("/").pop() || `file.${kind}`;
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": MIME[kind],
        "Content-Disposition": `inline; filename="${encodeURIComponent(filename)}"`,
        "Cache-Control": "private, max-age=60",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "不明なエラー";
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
