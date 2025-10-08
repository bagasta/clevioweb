import "server-only";

import { Pool, type PoolClient } from "pg";

import { env } from "@/lib/env";

export type PlanCode = "PRO_M" | "PRO_Y";

export interface UserRecord {
  id: string;
  email: string;
  password_hash: string | null;
  is_active: boolean;
  created_at: Date | null;
  updated_at: Date | null;
}

export interface ApiKeyRecord {
  id: string;
  user_id: string;
  access_token: string;
  plan_code: PlanCode;
  expires_at: Date;
  is_active: boolean;
  created_at: Date | null;
  updated_at: Date | null;
}

declare global {
  var __cleviopro_pool: Pool | undefined;
}

const pool =
  globalThis.__cleviopro_pool ??
  new Pool({
    connectionString: env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 10_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.__cleviopro_pool = pool;
}

async function withClient<T>(
  callback: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    return await callback(client);
  } finally {
    client.release();
  }
}

export async function getUserByEmail(email: string): Promise<UserRecord | null> {
  return withClient(async (client) => {
    const result = await client.query<UserRecord>(
      `
        SELECT id, email, password_hash, is_active, created_at, updated_at
        FROM public.users
        WHERE LOWER(email) = LOWER($1)
        LIMIT 1
      `,
      [email],
    );
    return result.rows[0] ?? null;
  });
}

export async function getUserById(userId: string): Promise<UserRecord | null> {
  return withClient(async (client) => {
    const result = await client.query<UserRecord>(
      `
        SELECT id, email, password_hash, is_active, created_at, updated_at
        FROM public.users
        WHERE id = $1
        LIMIT 1
      `,
      [userId],
    );
    return result.rows[0] ?? null;
  });
}

export async function upsertUserCredentials(params: {
  id: string;
  email: string;
  passwordValue: string;
  isActive: boolean;
}): Promise<void> {
  const { id, email, passwordValue, isActive } = params;
  await withClient(async (client) => {
    await client.query(
      `
        INSERT INTO public.users (id, email, password_hash, is_active, created_at, updated_at)
        VALUES ($1, $2, $3, $4, NOW(), NOW())
        ON CONFLICT (email)
        DO UPDATE SET
          password_hash = EXCLUDED.password_hash,
          is_active = EXCLUDED.is_active,
          updated_at = NOW()
      `,
      [id, email, passwordValue, isActive],
    );
  });
}

export async function markUserActive(userId: string): Promise<void> {
  await withClient(async (client) => {
    await client.query(
      `
        UPDATE public.users
        SET is_active = true, updated_at = NOW()
        WHERE id = $1
      `,
      [userId],
    );
  });
}

export async function insertApiKey(params: {
  userId: string;
  accessToken: string;
  plan: PlanCode;
  expiresAt: Date;
}): Promise<void> {
  const { userId, accessToken, plan, expiresAt } = params;
  await withClient(async (client) => {
    await client.query(
      `
        INSERT INTO public.api_keys (user_id, access_token, plan_code, expires_at, is_active, created_at, updated_at)
        VALUES ($1, $2, $3, $4, true, NOW(), NOW())
        ON CONFLICT (user_id)
        DO UPDATE SET
          access_token = EXCLUDED.access_token,
          plan_code = EXCLUDED.plan_code,
          expires_at = EXCLUDED.expires_at,
          is_active = EXCLUDED.is_active,
          updated_at = NOW()
      `,
      [userId, accessToken, plan, expiresAt.toISOString()],
    );
  });
}

export async function getActiveApiKey(userId: string): Promise<{
  access_token: string;
  plan_code: PlanCode;
  expires_at: Date;
} | null> {
  return withClient(async (client) => {
    const result = await client.query<ApiKeyRecord>(
      `
        SELECT id, user_id, access_token, plan_code, expires_at, is_active,
               created_at, updated_at
        FROM public.api_keys
        WHERE user_id = $1
          AND is_active = true
          AND expires_at > NOW()
        ORDER BY expires_at DESC
        LIMIT 1
      `,
      [userId],
    );

    const record = result.rows[0];
    if (!record) {
      return null;
    }

    return {
      access_token: record.access_token,
      plan_code: record.plan_code,
      expires_at: new Date(record.expires_at),
    };
  });
}
