import { NextResponse } from "next/server";

import { backendListAgents } from "@/lib/backend";
import { getActiveApiKey } from "@/lib/db";
import { getSession } from "@/lib/session";

export async function GET() {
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
    const agents = await backendListAgents(apiKey.access_token);
    return NextResponse.json({ agents });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal mengambil data agent.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
