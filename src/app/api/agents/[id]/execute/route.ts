import { NextResponse, type NextRequest } from "next/server";

import { backendExecuteAgent } from "@/lib/backend";
import { getActiveApiKey } from "@/lib/db";
import { getSession } from "@/lib/session";

interface Params {
  params: { id: string };
}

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

  const payload = await request.json().catch(() => ({}));

  const response = await backendExecuteAgent(
    apiKey.access_token,
    params.id,
    payload,
  );

  if (!response.ok || !response.body) {
    const errorPayload = await response.json().catch(() => ({}));
    const message =
      errorPayload.detail ??
      errorPayload.message ??
      "Gagal menjalankan agent.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  const contentType =
    response.headers.get("content-type") ?? "text/event-stream; charset=utf-8";

  return new Response(response.body, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    },
  });
}
