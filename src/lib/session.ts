import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { PENDING_CREDENTIALS_COOKIE, SESSION_COOKIE_NAME } from "@/lib/constants";

export interface SessionData {
  token: string;
  email: string;
  userId: string;
  isActive: boolean;
  activeUntil?: string;
}

export interface PendingCredentials {
  userId?: string;
  email: string;
  password: string;
}

function parseSession(value: string | undefined | null): SessionData | null {
  if (!value) {
    return null;
  }

  try {
    const decoded = Buffer.from(value, "base64").toString("utf-8");
    return JSON.parse(decoded) as SessionData;
  } catch {
    return null;
  }
}

function serializeSession(session: SessionData): string {
  const payload = JSON.stringify(session);
  return Buffer.from(payload).toString("base64");
}

function serializePending(data: PendingCredentials): string {
  return Buffer.from(JSON.stringify(data)).toString("base64");
}

function parsePending(
  value: string | undefined | null,
): PendingCredentials | null {
  if (!value) {
    return null;
  }
  try {
    const decoded = Buffer.from(value, "base64").toString("utf-8");
    return JSON.parse(decoded) as PendingCredentials;
  } catch {
    return null;
  }
}

type CookieStore = Awaited<ReturnType<typeof cookies>>;

export function getSessionFromStore(store: CookieStore): SessionData | null {
  const cookie = store.get(SESSION_COOKIE_NAME)?.value;
  return parseSession(cookie);
}

export async function getSession(): Promise<SessionData | null> {
  const store = await cookies();
  return getSessionFromStore(store);
}

export async function requireSession(): Promise<SessionData> {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function setSession(session: SessionData): Promise<void> {
  const store = await cookies();
  await store.set({
    name: SESSION_COOKIE_NAME,
    value: serializeSession(session),
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}

export async function clearSession(): Promise<void> {
  const store = await cookies();
  await store.delete(SESSION_COOKIE_NAME);
}

export async function setPendingCredentials(
  data: PendingCredentials,
): Promise<void> {
  const store = await cookies();
  await store.set({
    name: PENDING_CREDENTIALS_COOKIE,
    value: serializePending(data),
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24, // 1 day
  });
}

export async function getPendingCredentials(): Promise<
  PendingCredentials | null
> {
  const store = await cookies();
  const value = store.get(PENDING_CREDENTIALS_COOKIE)?.value;
  return parsePending(value);
}

export async function clearPendingCredentials(): Promise<void> {
  const store = await cookies();
  await store.delete(PENDING_CREDENTIALS_COOKIE);
}
