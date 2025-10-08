import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="relative isolate flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-slate-50 via-white to-slate-100 px-6 py-24">
      <span className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[440px] bg-[radial-gradient(circle_at_top,_rgba(59,130,246,0.25),_transparent_60%)]" />
      <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
        <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-1 text-sm font-medium text-primary">
          ClevioPro Agents
        </span>
        <h1 className="text-balance text-4xl font-semibold tracking-tight text-slate-900 md:text-5xl">
          Build, train, and deploy your LangChain agents without touching code.
        </h1>
        <p className="mt-6 max-w-2xl text-balance text-lg text-slate-600">
          Create custom knowledge bases, test responses with live streaming, and
          connect each agent to WhatsApp in minutes—all from a simple dashboard.
        </p>
        <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row">
          <Button asChild size="lg">
            <Link href="/register">Mulai Sekarang</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/login">Sudah punya akun? Masuk</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
