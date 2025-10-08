import "server-only";

import { z } from "zod";

const envSchema = z.object({
  BACKEND_BASE_URL: z
    .string()
    .url()
    .transform((url) => (url.endsWith("/") ? url : `${url}/`)),
  MIDTRANS_SNAP_URL: z.string().url(),
  MIDTRANS_BASIC_AUTH: z.string().min(1),
  MIDTRANS_SERVER_KEY: z.string().min(1),
  DATABASE_URL: z.string().min(1),
  SITE_TZ: z.string().default("Asia/Jakarta"),
});

const parsed = envSchema.safeParse({
  BACKEND_BASE_URL: process.env.BACKEND_BASE_URL,
  MIDTRANS_SNAP_URL: process.env.MIDTRANS_SNAP_URL,
  MIDTRANS_BASIC_AUTH: process.env.MIDTRANS_BASIC_AUTH,
  MIDTRANS_SERVER_KEY: process.env.MIDTRANS_SERVER_KEY,
  DATABASE_URL: process.env.DATABASE_URL,
  SITE_TZ: process.env.SITE_TZ,
});

if (!parsed.success) {
  throw new Error(
    `Invalid environment configuration: ${parsed.error.message}`,
  );
}

export const env = parsed.data;
