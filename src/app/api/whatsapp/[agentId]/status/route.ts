import { NextResponse } from "next/server";

import { getSession } from "@/lib/session";
import { getWhatsappStatus } from "@/lib/whatsapp";

interface Params {
  params: { agentId: string };
}

export async function GET(_: Request, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const status = await getWhatsappStatus(params.agentId);
    return NextResponse.json(status);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal mengambil status WhatsApp.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
