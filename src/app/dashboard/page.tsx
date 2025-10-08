import { cookies, headers } from "next/headers";
import { Metadata } from "next";

import { LogoutButton } from "@/components/auth/logout-button";
import { AgentsTable } from "@/components/dashboard/agents-table";
import { FloatingChat } from "@/components/dashboard/floating-chat";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getActiveApiKey, getUserById } from "@/lib/db";
import { requireSession } from "@/lib/session";
import type { AgentSummary } from "@/types/agents";

export const metadata: Metadata = {
  title: "Dashboard | ClevioPro",
};

async function fetchAgents(): Promise<AgentSummary[]> {
  await requireSession();
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");

  const headerStore = await headers();
  const host = headerStore.get("host") ?? "localhost:3000";
  const protocol =
    process.env.NODE_ENV === "production" ||
    host.includes("cleviopro") ||
    host.includes("vercel.app")
      ? "https"
      : "http";

  const response = await fetch(`${protocol}://${host}/api/agents/list`, {
    headers: {
      Cookie: cookieHeader,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Gagal memuat data agent.");
  }

  const payload = await response.json();
  return (payload.agents as AgentSummary[]) ?? [];
}

export default async function DashboardPage() {
  const session = await requireSession();
  const [user, apiKeyRecord, agents] = await Promise.all([
    getUserById(session.userId),
    getActiveApiKey(session.userId),
    fetchAgents().catch(() => [] as AgentSummary[]),
  ]);

  const accountActive = (user?.is_active ?? undefined) ?? session.isActive;

  return (
    <div className="bg-slate-50 pb-24">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
        <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-medium text-primary">
              Selamat datang, {user?.email ?? session.email}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
              Kelola agent Anda dengan mudah
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Buat agent baru, tambahkan pengetahuan, dan sambungkan ke WhatsApp
              dalam beberapa klik.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant={accountActive ? "success" : "warning"}>
              {accountActive ? "Akun aktif" : "Menunggu pembayaran"}
            </Badge>
            <LogoutButton />
          </div>
        </header>

        <section className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Status Langganan</CardTitle>
              <CardDescription>
                Informasi paket ClevioPro Anda saat ini.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-lg font-semibold">
                {apiKeyRecord?.plan_code ?? "Belum aktif"}
              </p>
              {apiKeyRecord?.expires_at ? (
                <p className="text-sm text-muted-foreground">
                  Berlaku hingga {apiKeyRecord.expires_at.toLocaleDateString("id-ID", { dateStyle: "medium" })}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Selesaikan pembayaran untuk mendapatkan API key otomatis.
                </p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Jumlah Agent</CardTitle>
              <CardDescription>Total agent aktif di akun Anda.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-semibold text-slate-900">
                {agents.length}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Kelola agent yang sudah ada atau buat yang baru sesuai kebutuhan.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">API Key</CardTitle>
              <CardDescription>Akses backend LangChain Anda.</CardDescription>
            </CardHeader>
            <CardContent>
              {apiKeyRecord ? (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-900">
                    Tersimpan aman di server.
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Digunakan otomatis untuk semua permintaan agent.
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Tidak ada API key aktif saat ini.
                </p>
              )}
            </CardContent>
          </Card>
        </section>

        <section>
          <AgentsTable agents={agents} />
        </section>
      </div>

      <FloatingChat email={user?.email ?? session.email} name={user?.email} />
    </div>
  );
}
