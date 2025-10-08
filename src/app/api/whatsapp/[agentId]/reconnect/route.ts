import { NextResponse } from "next/server";

import { getSession } from "@/lib/session";
import { reconnectWhatsappSession } from "@/lib/whatsapp";

interface Params {
  params: { agentId: string };
}

export async function POST(_: Request, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await reconnectWhatsappSession(params.agentId);
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal melakukan reconnect.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
