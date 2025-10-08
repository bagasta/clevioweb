import { NextResponse } from "next/server";

import { getActiveApiKey, getUserById } from "@/lib/db";
import { getSession } from "@/lib/session";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [user, apiKey] = await Promise.all([
    getUserById(session.userId),
    getActiveApiKey(session.userId),
  ]);

  if (!user) {
    return NextResponse.json({ error: "User tidak ditemukan" }, { status: 404 });
  }

  return NextResponse.json({
    isActive: user.is_active ?? false,
    plan: apiKey?.plan_code ?? null,
    expiresAt: apiKey?.expires_at ?? null,
  });
}
