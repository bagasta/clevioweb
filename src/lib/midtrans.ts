import "server-only";

import crypto from "node:crypto";

import { env } from "@/lib/env";
import type { MidtransNotification, PlanCode } from "@/types/midtrans";

export function buildMidtransSignature({
  orderId,
  statusCode,
  grossAmount,
}: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
}): string {
  const payload = `${orderId}${statusCode}${grossAmount}${env.MIDTRANS_SERVER_KEY}`;
  return crypto.createHash("sha512").update(payload).digest("hex");
}

export function verifyMidtransSignature(payload: MidtransNotification): boolean {
  const orderId = payload.order_id?.trim();
  const statusCode = payload.status_code?.trim();
  const grossAmount = payload.gross_amount?.trim();
  const signatureKey = payload.signature_key?.trim().toLowerCase();

  if (!orderId || !statusCode || !grossAmount || !signatureKey) {
    return false;
  }

  const signature = buildMidtransSignature({
    orderId,
    statusCode,
    grossAmount,
  });
  return signature === signatureKey;
}

export function resolvePlanCodeFromAmount(amount: string): PlanCode {
  const numeric = Number.parseInt(amount, 10);
  if (numeric >= 1_000_000) {
    return "PRO_Y";
  }
  return "PRO_M";
}
