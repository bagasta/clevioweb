import { NextResponse } from "next/server";

import { getSession } from "@/lib/session";
import { deleteWhatsappSession } from "@/lib/whatsapp";

interface Params {
  params: { agentId: string };
}

export async function DELETE(_: Request, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await deleteWhatsappSession(params.agentId);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memutuskan WhatsApp.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
