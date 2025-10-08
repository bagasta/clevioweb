import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { backendCreateAgent } from "@/lib/backend";
import { getActiveApiKey } from "@/lib/db";
import { getSession } from "@/lib/session";

const createAgentSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().optional(),
  instructions: z.string().optional(),
  tools: z.array(z.string()).optional(),
});

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = await getActiveApiKey(session.userId);
  if (!apiKey) {
    return NextResponse.json(
      { error: "API key belum tersedia. Selesaikan pembayaran terlebih dahulu." },
      { status: 403 },
    );
  }

  const payload = await request.json().catch(() => ({}));
  const parsed = createAgentSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data agent tidak valid" }, { status: 400 });
  }

  try {
    const result = await backendCreateAgent(apiKey.access_token, parsed.data);
    return NextResponse.json({
      id: result.id,
      auth_link: result.auth_link,
      message: "Agent berhasil dibuat",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal membuat agent";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
