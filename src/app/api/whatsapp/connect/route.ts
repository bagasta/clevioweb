import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { getSession } from "@/lib/session";
import { createWhatsappSession } from "@/lib/whatsapp";

const connectSchema = z.object({
  agentId: z.string().min(1),
  agentName: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = await request.json().catch(() => ({}));
  const parsed = connectSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data agent tidak valid" }, { status: 400 });
  }

  try {
    const result = await createWhatsappSession({
      userId: session.userId,
      agent: parsed.data,
    });
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal membuat sesi WhatsApp.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
