import { NextResponse, type NextRequest } from "next/server";
import { DateTime } from "luxon";
import { z } from "zod";

import { getUserById, upsertUserCredentials } from "@/lib/db";
import { env } from "@/lib/env";
import { getPendingCredentials, getSession } from "@/lib/session";

const planSchema = z.object({
  plan: z.enum(["PRO_M", "PRO_Y"]),
});

const PLAN_PRICING: Record<"PRO_M" | "PRO_Y", number> = {
  PRO_M: 100_000,
  PRO_Y: 1_000_000,
};

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }

  const payload = await request.json().catch(() => ({}));
  const parsed = planSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Plan tidak valid" },
      { status: 400 },
    );
  }

  const { plan } = parsed.data;
  const pending = await getPendingCredentials();
  const effectiveUserId = pending?.userId ?? session.userId;

  if (!effectiveUserId) {
    return NextResponse.json(
      { error: "User ID tidak ditemukan. Silakan ulangi proses registrasi." },
      { status: 400 },
    );
  }

  const existingUser = await getUserById(effectiveUserId);

  if (!existingUser && !pending) {
    return NextResponse.json(
      { error: "User tidak ditemukan" },
      { status: 404 },
    );
  }

  if (pending) {
    await upsertUserCredentials({
      id: effectiveUserId,
      email: pending.email,
      passwordValue: pending.password,
      isActive: existingUser?.is_active ?? false,
    });
  }

  const customerEmail =
    pending?.email ?? existingUser?.email ?? session.email;

  const grossAmount = PLAN_PRICING[plan];
  const orderId = `SUB-${effectiveUserId}-${DateTime.now()
    .setZone(env.SITE_TZ)
    .toFormat("ddLLyyyy")}`;

  const midtransPayload = {
    transaction_details: {
      order_id: orderId,
      gross_amount: grossAmount,
    },
    item_details: [
      {
        id: plan,
        name: plan === "PRO_M" ? "ClevioPro PRO Bulanan" : "ClevioPro PRO Tahunan",
        price: grossAmount,
        quantity: 1,
      },
    ],
    customer_details: {
      email: customerEmail,
    },
  };

  const response = await fetch(env.MIDTRANS_SNAP_URL, {
    method: "POST",
    headers: {
      Authorization: env.MIDTRANS_BASIC_AUTH,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(midtransPayload),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    return NextResponse.json(
      {
        error:
          error.message ??
          error.status_message ??
          "Gagal membuat transaksi Midtrans",
      },
      { status: 500 },
    );
  }

  const data = await response.json();

  return NextResponse.json({
    token: data.token,
    redirect_url: data.redirect_url,
    order_id: orderId,
  });
}
