import { NextResponse, type NextRequest } from "next/server";

import { backendDeleteAgent, backendGetAgent } from "@/lib/backend";
import { getActiveApiKey } from "@/lib/db";
import { getSession } from "@/lib/session";

interface Params {
  params: { id: string };
}

export async function GET(_: NextRequest, { params }: Params) {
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

  try {
    const agent = await backendGetAgent(apiKey.access_token, params.id);
    return NextResponse.json({ agent });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal mengambil detail agent.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_: NextRequest, { params }: Params) {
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

  try {
    await backendDeleteAgent(apiKey.access_token, params.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menghapus agent.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
