import { Metadata } from "next";

import { PaymentPlanForm } from "@/components/onboarding/payment-plan-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActiveApiKey, getUserById } from "@/lib/db";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Pembayaran | ClevioPro",
};

export default async function PaymentPage() {
  const session = await requireSession();
  const [user, apiKey] = await Promise.all([
    getUserById(session.userId),
    getActiveApiKey(session.userId),
  ]);

  const isActive = user?.is_active ?? false;

  return (
    <div className="bg-slate-50 py-12">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4">
        <header className="space-y-2 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">
            {isActive ? "Akun Anda sudah aktif" : "Aktifkan akun Anda"}
          </h1>
          <p className="text-muted-foreground">
            {user?.email
              ? `Hai ${user.email}, ${isActive ? "Anda dapat langsung menuju dashboard." : "pilih paket berlangganan untuk mengaktifkan dashboard Anda."}`
              : "Pilih paket berlangganan untuk mengaktifkan dashboard Anda."}
          </p>
        </header>
        <Card className="mx-auto w-full max-w-3xl">
          <CardHeader className="text-center">
            <CardTitle>{isActive ? "Pembayaran Selesai" : "Pilih paket ClevioPro"}</CardTitle>
            <CardDescription>
              {isActive
                ? "Akun dan API key Anda telah aktif. Lanjutkan ke dashboard."
                : "Pembayaran diproses dengan aman melalui Midtrans Snap."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PaymentPlanForm
              initialPlan={apiKey?.plan_code ?? null}
              isActive={isActive}
              userEmail={user?.email}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
