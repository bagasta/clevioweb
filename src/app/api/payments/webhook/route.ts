import { NextResponse, type NextRequest } from "next/server";
import { DateTime } from "luxon";

import { backendCreateApiKey } from "@/lib/backend";
import { getUserById, insertApiKey, markUserActive } from "@/lib/db";
import { env } from "@/lib/env";
import { resolvePlanCodeFromAmount, verifyMidtransSignature } from "@/lib/midtrans";
import type { MidtransNotification } from "@/types/midtrans";

const SUCCESS_STATUSES = new Set(["capture", "settlement"]);

export async function POST(request: NextRequest) {
  const payload = (await request.json().catch(() => ({}))) as MidtransNotification;

  if (!payload.order_id) {
    return NextResponse.json({ error: "Payload tidak valid" }, { status: 400 });
  }

  const isValid = verifyMidtransSignature(payload);
  if (!isValid) {
    return NextResponse.json({ error: "Signature tidak valid" }, { status: 400 });
  }

  if (!SUCCESS_STATUSES.has(payload.transaction_status)) {
    return NextResponse.json({ ignored: true });
  }

  const orderParts = payload.order_id.split("-");
  if (orderParts.length < 3) {
    return NextResponse.json({ error: "Format order_id tidak valid" }, { status: 400 });
  }

  const userId = orderParts[1];
  const user = await getUserById(userId);

  if (!user) {
    return NextResponse.json({ error: "User tidak ditemukan" }, { status: 404 });
  }

  if (user.is_active) {
    return NextResponse.json({ success: true, message: "User sudah aktif" });
  }

  if (!user.password_hash) {
    return NextResponse.json(
      { error: "Password user tidak tersedia" },
      { status: 500 },
    );
  }

  const planCode = resolvePlanCodeFromAmount(payload.gross_amount);
  const apiKey = await backendCreateApiKey({
    email: user.email,
    password: user.password_hash,
    planCode,
  });

  const expiresAt =
    apiKey.expires_at ??
    DateTime.now()
      .setZone(env.SITE_TZ)
      .plus(planCode === "PRO_M" ? { days: 30 } : { days: 365 })
      .toISO();

  await insertApiKey({
    userId: user.id,
    accessToken: apiKey.access_token,
    plan: planCode,
    expiresAt: new Date(expiresAt),
  });

  await markUserActive(user.id);

  return NextResponse.json({
    success: true,
    message: "Pembayaran berhasil diproses dan pengguna telah diaktifkan.",
  });
}
