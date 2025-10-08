import { NextResponse } from "next/server";

import { clearPendingCredentials, clearSession } from "@/lib/session";

export async function POST() {
  await clearSession();
  await clearPendingCredentials();
  return NextResponse.json({ success: true });
}
