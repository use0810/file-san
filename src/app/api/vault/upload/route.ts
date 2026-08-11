import { NextRequest, NextResponse } from "next/server";
import { getFileKind, isSupportedPath } from "@/lib/file-types";
import { writeVaultBinary, writeVaultFile } from "@/lib/vault";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    const dest = (form.get("path") as string | null)?.trim();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "ファイルを選んでください" }, { status: 400 });
    }

    const name = dest || file.name;
    const rel = name.replace(/\\/g, "/").replace(/^\/+/, "");
    if (!isSupportedPath(rel)) {
      return NextResponse.json(
        { error: "対応形式: .md .txt .csv .json .pdf .xlsx .docx" },
        { status: 400 },
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const kind = getFileKind(rel);

    if (kind === "pdf" || kind === "xlsx" || kind === "docx") {
      await writeVaultBinary(rel, bytes);
    } else {
      await writeVaultFile(rel, bytes.toString("utf-8"));
    }

    return NextResponse.json({ ok: true, path: rel });
  } catch (err) {
    const message = err instanceof Error ? err.message : "不明なエラー";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
