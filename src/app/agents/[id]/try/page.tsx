import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";

import { AgentRunner } from "@/components/agents/agent-runner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireSession } from "@/lib/session";
import type { AgentDetail } from "@/types/agents";

interface TryPageProps {
  params: { id: string };
}

async function fetchAgentDetail(agentId: string): Promise<AgentDetail | null> {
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

  const response = await fetch(`${protocol}://${host}/api/agents/${agentId}`, {
    headers: {
      Cookie: cookieHeader,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    return null;
  }
  const payload = await response.json();
  return payload.agent as AgentDetail;
}

export default async function AgentTryPage({ params }: TryPageProps) {
  await requireSession();
  const agent = await fetchAgentDetail(params.id);
  if (!agent) {
    notFound();
  }

  return (
    <div className="bg-slate-50 py-10">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6">
        <Card>
          <CardHeader>
            <CardTitle>Coba Agent: {agent.name}</CardTitle>
          </CardHeader>
          <CardContent>
            <AgentRunner agentId={agent.id} agentName={agent.name} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
