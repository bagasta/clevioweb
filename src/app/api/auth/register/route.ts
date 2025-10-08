import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { backendLogin, backendRegister } from "@/lib/backend";
import { clearPendingCredentials, setPendingCredentials, setSession } from "@/lib/session";

const registerSchema = z.object({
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

  const parsed = registerSchema.safeParse({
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

  try {
    const registerResponse = await backendRegister({ email, password });
    const userId = registerResponse.user_id;
    if (!userId) {
      throw new Error("User ID tidak ditemukan setelah registrasi");
    }

    await setPendingCredentials({
      userId,
      email,
      password,
    });

    try {
      const login = await backendLogin({ email, password });

      await setSession({
        token: login.access_token,
        email,
        userId: login.user_id ?? userId,
        isActive: login.is_active ?? false,
        activeUntil: login.active_until,
      });

      if (login.is_active) {
        await clearPendingCredentials();
      }

      return NextResponse.json({
        redirect: login.is_active ? "/dashboard" : "/onboarding/payment",
        message: login.is_active
          ? "Registrasi berhasil! Anda sudah masuk."
          : "Registrasi berhasil! Selesaikan pembayaran untuk mengaktifkan akun.",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      const inactive = /Inactive user/i.test(message);

      if (inactive) {
        await setSession({
          token: "",
          email,
          userId,
          isActive: false,
        });

        return NextResponse.json({
          redirect: "/onboarding/payment",
          message: "Registrasi berhasil! Lanjutkan ke pembayaran.",
        });
      }

      throw error;
    }
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Registrasi gagal. Silakan coba lagi.";

    return NextResponse.json({ error: message }, { status: 400 });
  }
}
