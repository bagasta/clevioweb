import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { backendLogin } from "@/lib/backend";
import { getUserByEmail, upsertUserCredentials } from "@/lib/db";
import { clearPendingCredentials, setSession } from "@/lib/session";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6, "Password minimal 6 karakter"),
});

export async function POST(request: NextRequest) {
  const url = new URL(request.url);
  const fromQuery = {
    email: url.searchParams.get("email"),
    password: url.searchParams.get("password"),
  };

  const body = await request
    .json()
    .catch(() => ({ email: fromQuery.email, password: fromQuery.password }));

  const parsed = loginSchema.safeParse({
    email: body?.email ?? fromQuery.email,
    password: body?.password ?? fromQuery.password,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Email atau password tidak valid" },
      { status: 400 },
    );
  }

  const { email, password } = parsed.data;

  let user = await getUserByEmail(email);

  try {
    const login = await backendLogin({ email, password });
    const sessionUserId = login.user_id ?? user?.id;
    if (!sessionUserId) {
      throw new Error("User ID tidak ditemukan");
    }

    await upsertUserCredentials({
      id: sessionUserId,
      email,
      passwordValue: password,
      isActive: login.is_active ?? true,
    });

    if (!user) {
      user = await getUserByEmail(email);
    }

    await setSession({
      token: login.access_token,
      email,
      userId: sessionUserId,
      isActive: login.is_active ?? true,
      activeUntil: login.active_until,
    });
    await clearPendingCredentials();

    return NextResponse.json({
      redirect: "/dashboard",
      message: "Login berhasil. Selamat datang kembali!",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Email atau password salah";
    const inactive = /Inactive user/i.test(message);

    if (!user) {
      return NextResponse.json(
        {
          error:
            "Akun belum terdaftar. Silakan registrasi terlebih dahulu.",
        },
        { status: 404 },
      );
    }

    await upsertUserCredentials({
      id: user.id,
      email,
      passwordValue: password,
      isActive: inactive ? false : user.is_active,
    });

    if (inactive) {
      await setSession({
        token: "",
        email,
        userId: user.id,
        isActive: false,
      });

      return NextResponse.json({
        redirect: "/onboarding/payment",
        message: "Akun belum aktif. Silakan selesaikan pembayaran.",
      });
    }

    return NextResponse.json({ error: message }, { status: 400 });
  }
}
