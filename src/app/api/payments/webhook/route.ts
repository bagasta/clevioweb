import { NextResponse, type NextRequest } from "next/server";
import { DateTime } from "luxon";

import { backendCreateApiKey } from "@/lib/backend";
import { getUserById, insertApiKey, markUserActive } from "@/lib/db";
import { env } from "@/lib/env";
import { resolvePlanCodeFromAmount, verifyMidtransSignature } from "@/lib/midtrans";
import type { MidtransNotification } from "@/types/midtrans";

const SUCCESS_STATUSES = new Set(["capture", "settlement"]);
const UUID_EXTRACT_REGEX =
  /[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/;

const REQUIRED_FIELDS: Array<keyof MidtransNotification> = [
  "order_id",
  "transaction_id",
  "transaction_status",
  "gross_amount",
  "status_code",
  "signature_key",
];

function isMidtransNotificationRecord(
  value: unknown,
): value is MidtransNotification {
  if (!value || typeof value !== "object") {
    return false;
  }

  const record = value as Record<string, unknown>;
  return REQUIRED_FIELDS.every((field) => {
    const current = record[field];
    return typeof current === "string" && current.length > 0;
  });
}

function parseUrlEncodedPayload(body: string): MidtransNotification | null {
  const params = new URLSearchParams(body);
  const result: Record<string, string> = {};
  params.forEach((value, key) => {
    result[key] = value;
  });

  return isMidtransNotificationRecord(result) ? result : null;
}

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") ?? "";
  const rawBody = await request.text();

  let payload: MidtransNotification | null = null;

  if (rawBody) {
    if (contentType.includes("application/json")) {
      try {
        const parsed = JSON.parse(rawBody);
        if (isMidtransNotificationRecord(parsed)) {
          payload = parsed;
        }
      } catch (error) {
        console.error("Failed to parse Midtrans JSON payload", error);
      }
    } else if (contentType.includes("application/x-www-form-urlencoded")) {
      payload = parseUrlEncodedPayload(rawBody);
    }
  }

  if (!payload && request.nextUrl.searchParams.has("body")) {
    try {
      const parsed = JSON.parse(request.nextUrl.searchParams.get("body") ?? "{}");
      if (isMidtransNotificationRecord(parsed)) {
        payload = parsed;
      }
    } catch (error) {
      console.error("Failed to parse Midtrans payload from query string", error);
    }
  }

  if (!payload || !payload.order_id) {
    console.error("[midtrans:webhook] Missing order_id in payload", {
      contentType,
      rawBody,
    });
    return NextResponse.json({ error: "Payload tidak valid" }, { status: 400 });
  }

  const isValid = verifyMidtransSignature(payload);
  if (!isValid) {
    console.error("[midtrans:webhook] Signature verification failed", payload);
    return NextResponse.json({ error: "Signature tidak valid" }, { status: 400 });
  }

  if (!SUCCESS_STATUSES.has(payload.transaction_status)) {
    console.info("[midtrans:webhook] Ignored status", {
      orderId: payload.order_id,
      status: payload.transaction_status,
    });
    return NextResponse.json({ ignored: true });
  }

  const uuidMatch = payload.order_id.match(UUID_EXTRACT_REGEX);
  if (!uuidMatch) {
    console.error("[midtrans:webhook] Unable to extract userId from order_id", {
      orderId: payload.order_id,
    });
    return NextResponse.json(
      { error: "User ID pada order_id tidak valid" },
      { status: 400 },
    );
  }

  const userId = uuidMatch[0];
  const user = await getUserById(userId);

  if (!user) {
    console.error("[midtrans:webhook] User not found for order", {
      orderId: payload.order_id,
      userId,
    });
    return NextResponse.json({ error: "User tidak ditemukan" }, { status: 404 });
  }

  if (user.is_active) {
    console.info("[midtrans:webhook] User already active", {
      orderId: payload.order_id,
      userId,
    });
    return NextResponse.json({ success: true, message: "User sudah aktif" });
  }

  if (!user.password_hash) {
    console.error("[midtrans:webhook] Missing password hash for user", {
      userId,
    });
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

  const computedExpiresAt = apiKey.expires_at
    ? DateTime.fromISO(apiKey.expires_at, { zone: env.SITE_TZ })
    : DateTime.now()
        .setZone(env.SITE_TZ)
        .plus(planCode === "PRO_M" ? { days: 30 } : { days: 365 });
  const expiresAtIso = computedExpiresAt.toISO();

  if (!expiresAtIso) {
    console.error("[midtrans:webhook] Failed to compute expiry", {
      orderId: payload.order_id,
      userId,
      apiKeyExpiresAt: apiKey.expires_at,
    });
    return NextResponse.json(
      { error: "Gagal menentukan tanggal kedaluwarsa API key" },
      { status: 500 },
    );
  }

  await insertApiKey({
    userId: user.id,
    accessToken: apiKey.access_token,
    plan: planCode,
    expiresAt: new Date(expiresAtIso),
  });

  await markUserActive(user.id);

  console.info("[midtrans:webhook] Payment processed successfully", {
    orderId: payload.order_id,
    userId,
    planCode,
    expiresAt: expiresAtIso,
  });

  return NextResponse.json({
    success: true,
    message: "Pembayaran berhasil diproses dan pengguna telah diaktifkan.",
  });
}
