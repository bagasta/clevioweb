import { NextResponse, type NextRequest } from "next/server";

import { backendUploadDocuments } from "@/lib/backend";
import { getActiveApiKey } from "@/lib/db";
import { getSession } from "@/lib/session";

interface Params {
  params: { id: string };
}

const MAX_FILES = 10;
const MAX_SIZE = 20 * 1024 * 1024;

export async function POST(request: NextRequest, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = await getActiveApiKey(session.userId);
  if (!apiKey) {
    return NextResponse.json(
      { error: "API key belum tersedia untuk akun ini." },
      { status: 404 },
    );
  }

  const formData = await request.formData();
  const files = formData.getAll("file").filter((item) => item instanceof File) as File[];

  if (files.length === 0) {
    return NextResponse.json({ error: "Pilih minimal satu file." }, { status: 400 });
  }

  if (files.length > MAX_FILES) {
    return NextResponse.json(
      { error: `Maksimal ${MAX_FILES} file per unggahan.` },
      { status: 400 },
    );
  }

  for (const file of files) {
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: `Ukuran file ${file.name} melebihi 20MB.` },
        { status: 400 },
      );
    }
  }

  const upstream = new FormData();
  upstream.set("chunk_size", "400");
  upstream.set("chunk_overlap", "80");
  upstream.set("batch_size", "50");

  for (const file of files) {
    upstream.append("file", file);
  }

  try {
    const response = await backendUploadDocuments(
      apiKey.access_token,
      params.id,
      upstream,
    );

    if (!response.ok) {
      const errorPayload = await response.json().catch(() => ({}));
      const message =
        errorPayload.message ??
        errorPayload.detail ??
        "Gagal mengunggah dokumen.";
      return NextResponse.json({ error: message }, { status: 500 });
    }

    const result = await response.json().catch(() => ({}));
    return NextResponse.json({
      success: true,
      result,
      message: "Dokumen berhasil diunggah.",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal mengunggah dokumen.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
