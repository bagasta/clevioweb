import "server-only";

import type { AgentSummary } from "@/types/agents";

const WHATSAPP_BASE_URL = "https://wapi-cleviopro.chiefaiofficer.id/";

async function whatsappRequest<T>(
  path: string,
  init: RequestInit,
): Promise<T> {
  const response = await fetch(new URL(path, WHATSAPP_BASE_URL), {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(init.headers ?? {}),
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    const message =
      error.detail ??
      error.message ??
      `WhatsApp request failed (${response.status})`;
    throw new Error(message);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return (await response.json()) as T;
}

export function createWhatsappSession(payload: {
  userId: string;
  agent: Pick<AgentSummary, "id" | "name">;
}) {
  return whatsappRequest<{ qr: string; expiresAt?: string }>("session", {
    method: "POST",
    body: JSON.stringify({
      userId: payload.userId,
      agentId: payload.agent.id,
      agentName: payload.agent.name,
    }),
  });
}

export function reconnectWhatsappSession(agentId: string) {
  return whatsappRequest<{ status: string }>(`sessions/${agentId}/reconnect`, {
    method: "POST",
  });
}

export function deleteWhatsappSession(agentId: string) {
  return whatsappRequest<void>(`sessions/${agentId}`, {
    method: "DELETE",
  });
}

export function getWhatsappStatus(agentId: string) {
  return whatsappRequest<{
    status: "qr" | "connected" | "expired" | "disconnected";
    qr?: string;
    expiresAt?: string;
  }>(`sessions/${agentId}/status`, {
    method: "GET",
  });
}
