import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

const CHAT_WEBHOOK_URL =
  "https://n8n-new.chiefaiofficer.id/webhook/chatLangchain";

const chatSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  message: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const payload = await request.json().catch(() => ({}));
  const parsed = chatSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Nama, email, dan pesan wajib diisi." },
      { status: 400 },
    );
  }

  try {
    const response = await fetch(CHAT_WEBHOOK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(parsed.data),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      const message =
        error.message ??
        error.detail ??
        "Gagal mengirim pesan. Silakan coba lagi.";
      return NextResponse.json({ error: message }, { status: 500 });
    }

    const result = await response.json();
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal mengirim pesan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
