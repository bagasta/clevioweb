import "server-only";

import { env } from "@/lib/env";
import type { AgentDetail, AgentSummary } from "@/types/agents";
import type { PlanCode } from "@/types/midtrans";

interface BackendResponse<T> {
  data: T;
}

interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in?: number;
  user_id?: string;
  email?: string;
  active_until?: string;
  is_active?: boolean;
}

interface RegisterResponse {
  user_id?: string;
}

export interface ApiKeyResponse {
  access_token: string;
  expires_at?: string;
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = response.statusText;
    try {
      const errorJson = await response.json();
      message =
        (errorJson.detail as string) ||
        (errorJson.message as string) ||
        message;
      throw new Error(message);
    } catch (error) {
      if (error instanceof Error && error.message !== message) {
        throw error;
      }
      throw new Error(message);
    }
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json() as Promise<T>;
}

export async function backendRegister({
  email,
  password,
}: {
  email: string;
  password: string;
}): Promise<RegisterResponse> {
  const url = new URL("auth/register", env.BACKEND_BASE_URL);
  url.searchParams.set("email", email);
  url.searchParams.set("password", password);

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Accept: "application/json",
    },
  });

  return handleResponse<RegisterResponse>(response);
}

export async function backendLogin({
  email,
  password,
}: {
  email: string;
  password: string;
}): Promise<LoginResponse> {
  const url = new URL("auth/login", env.BACKEND_BASE_URL);
  url.searchParams.set("email", email);
  url.searchParams.set("password", password);

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Accept: "application/json",
    },
  });

  return handleResponse<LoginResponse>(response);
}

export async function backendCreateApiKey({
  email,
  password,
  planCode,
}: {
  email: string;
  password: string;
  planCode: PlanCode;
}): Promise<ApiKeyResponse> {
  const url = new URL("auth/api-key", env.BACKEND_BASE_URL);
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      username: email,
      password,
      plan_code: planCode,
    }),
  });

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    const message =
      errorJson.detail ??
      errorJson.message ??
      `Failed to create API key (${response.status})`;
    throw new Error(message);
  }

  const payload = (await response.json()) as ApiKeyResponse | BackendResponse<ApiKeyResponse>;
  if ("data" in payload && payload.data) {
    return payload.data;
  }
  return payload as ApiKeyResponse;
}

export async function backendListAgents(apiKey: string): Promise<AgentSummary[]> {
  const response = await fetch(new URL("agents/", env.BACKEND_BASE_URL), {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
    },
    cache: "no-store",
  });

  return handleResponse<AgentSummary[]>(response);
}

export async function backendCreateAgent(
  apiKey: string,
  payload: Record<string, unknown>,
): Promise<{ id: string; auth_link?: string }> {
  const response = await fetch(new URL("agents/", env.BACKEND_BASE_URL), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  return handleResponse<{ id: string; auth_link?: string }>(response);
}

export async function backendGetAgent(
  apiKey: string,
  agentId: string,
): Promise<AgentDetail> {
  const response = await fetch(
    new URL(`agents/${agentId}`, env.BACKEND_BASE_URL),
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
    },
  );

  return handleResponse<AgentDetail>(response);
}

export async function backendDeleteAgent(
  apiKey: string,
  agentId: string,
): Promise<void> {
  const response = await fetch(
    new URL(`agents/${agentId}`, env.BACKEND_BASE_URL),
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
    },
  );

  if (!response.ok) {
    const errorJson = await response.json().catch(() => ({}));
    const message =
      errorJson.detail ??
      errorJson.message ??
      `Failed to delete agent (${response.status})`;
    throw new Error(message);
  }
}

export async function backendExecuteAgent(
  apiKey: string,
  agentId: string,
  input: Record<string, unknown>,
): Promise<Response> {
  return fetch(
    new URL(`agents/${agentId}/execute`, env.BACKEND_BASE_URL),
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    },
  );
}

export async function backendUploadDocuments(
  apiKey: string,
  agentId: string,
  formData: FormData,
): Promise<Response> {
  return fetch(
    new URL(`agents/${agentId}/documents`, env.BACKEND_BASE_URL),
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: formData,
    },
  );
}
