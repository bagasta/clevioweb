"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type PlanCode = "PRO_M" | "PRO_Y";

const PLAN_DETAILS: Record<
  PlanCode,
  { title: string; price: string; description: string }
> = {
  PRO_M: {
    title: "PRO Bulanan",
    price: "Rp100.000 / bulan",
    description: "Ideal untuk eksperimen dan tim kecil.",
  },
  PRO_Y: {
    title: "PRO Tahunan",
    price: "Rp1.000.000 / tahun",
    description: "Hemat 2 bulan dengan paket tahunan.",
  },
};

type Stage = "selection" | "waiting" | "success";

interface PaymentPlanFormProps {
  initialPlan?: PlanCode | null;
  isActive: boolean;
  userEmail?: string | null;
}

export function PaymentPlanForm({
  initialPlan = "PRO_M",
  isActive,
  userEmail,
}: PaymentPlanFormProps) {
  const [selectedPlan, setSelectedPlan] = useState<PlanCode>(initialPlan ?? "PRO_M");
  const [stage, setStage] = useState<Stage>(isActive ? "success" : "selection");
  const [isProcessing, setIsProcessing] = useState(false);
  const [snapUrl, setSnapUrl] = useState<string | null>(null);
  const [isPolling, setIsPolling] = useState(false);
  const [hasShownSuccessToast, setHasShownSuccessToast] = useState(isActive);

  const selectedPlanDetail = useMemo(
    () => PLAN_DETAILS[selectedPlan],
    [selectedPlan],
  );

  useEffect(() => {
    if (initialPlan && (initialPlan === "PRO_M" || initialPlan === "PRO_Y")) {
      setSelectedPlan(initialPlan);
    }
  }, [initialPlan]);

  useEffect(() => {
    if (isActive) {
      setStage("success");
      setHasShownSuccessToast(true);
    }
  }, [isActive]);

  useEffect(() => {
    if (stage === "waiting") {
      setIsPolling(true);
    } else {
      setIsPolling(false);
    }
  }, [stage]);

  useEffect(() => {
    if (!isPolling) {
      return;
    }

    let cancelled = false;

    const poll = async () => {
      try {
        const response = await fetch("/api/payments/status");
        if (!response.ok) {
          return;
        }

        const result = (await response.json()) as {
          isActive: boolean;
          plan?: PlanCode | null;
        };
        if (!cancelled && result.isActive) {
          if (result.plan && (result.plan === "PRO_M" || result.plan === "PRO_Y")) {
            setSelectedPlan(result.plan);
          }
          setStage("success");
          setIsPolling(false);
          if (!hasShownSuccessToast) {
            toast.success("Pembayaran berhasil! Akun Anda sudah aktif.");
            setHasShownSuccessToast(true);
          }
        }
      } catch {
        // ignore polling errors silently
      }
    };

    poll();
    const interval = setInterval(poll, 4000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [isPolling, hasShownSuccessToast]);

  async function handleCreateSnap() {
    setIsProcessing(true);
    try {
      const response = await fetch("/api/payments/create-snap", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ plan: selectedPlan }),
      });

      const result = await response.json();

      if (!response.ok) {
        toast.error(result.error ?? "Gagal membuat transaksi.");
        return;
      }

      setSnapUrl(result.redirect_url ?? null);
      setStage("waiting");
      toast.success("Transaksi dibuat. Lengkapi pembayaran di Midtrans.");

      if (result.redirect_url) {
        window.open(result.redirect_url, "_blank", "noopener,noreferrer");
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Terjadi kesalahan.";
      toast.error(message);
    } finally {
      setIsProcessing(false);
    }
  }

  function reopenPaymentWindow() {
    if (snapUrl) {
      window.open(snapUrl, "_blank", "noopener,noreferrer");
    }
  }

  const disablePlanSelection = stage === "waiting";

  return (
    <div className="space-y-8">
      <div className="grid gap-4 md:grid-cols-2">
        {(Object.keys(PLAN_DETAILS) as PlanCode[]).map((plan) => {
          const detail = PLAN_DETAILS[plan];
          const isSelected = selectedPlan === plan;
          return (
            <button
              key={plan}
              type="button"
              onClick={() => setSelectedPlan(plan)}
              disabled={disablePlanSelection}
              className={cn(
                "group relative text-left transition",
                disablePlanSelection && "cursor-not-allowed opacity-70",
                isSelected ? "brightness-100" : "opacity-80 hover:opacity-100",
              )}
            >
              <Card
                className={cn(
                  "border-2 transition-all",
                  isSelected
                    ? "border-primary shadow-lg shadow-primary/10"
                    : "border-border",
                )}
              >
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xl">{detail.title}</CardTitle>
                    {isSelected ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Dipilih
                      </span>
                    ) : null}
                  </div>
                  <CardDescription>{detail.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-lg font-semibold text-primary">
                    {detail.price}
                  </p>
                </CardContent>
              </Card>
            </button>
          );
        })}
      </div>

      {stage === "selection" ? (
        <div className="space-y-4 rounded-xl border border-dashed border-primary/40 bg-primary/5 p-6 text-center">
          <p className="text-sm text-muted-foreground">
            {userEmail
              ? `Anda login sebagai ${userEmail}. Pilih paket langganan lalu klik tombol bayar.`
              : "Pilih paket yang sesuai, lalu klik tombol di bawah ini untuk melanjutkan ke Midtrans Snap."}
          </p>
          <div className="rounded-lg bg-white px-4 py-3 text-sm shadow-sm">
            <span className="font-semibold text-primary">
              Paket dipilih: {selectedPlanDetail.title}
            </span>
            <p className="mt-1 text-muted-foreground">{selectedPlanDetail.price}</p>
          </div>
          <Button
            size="lg"
            onClick={handleCreateSnap}
            disabled={isProcessing}
            className="w-full md:w-auto"
          >
            {isProcessing ? "Menyiapkan pembayaran..." : "Bayar Sekarang"}
          </Button>
        </div>
      ) : null}

      {stage === "waiting" ? (
        <div className="space-y-4 rounded-xl border border-dashed border-amber-300 bg-amber-50 p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-200/70">
            <Loader2 className="h-6 w-6 animate-spin text-amber-600" />
          </div>
          <div className="space-y-1">
            <p className="text-base font-semibold text-amber-800">
              Menunggu konfirmasi pembayaran...
            </p>
            <p className="text-sm text-amber-700">
              Setelah pembayaran {selectedPlanDetail.title.toLowerCase()} berhasil, halaman ini
              akan otomatis diperbarui. Jangan tutup tab ini.
            </p>
          </div>
          <div className="rounded-lg bg-white px-4 py-3 text-sm shadow-sm">
            <p className="font-semibold text-slate-900">
              Paket: {selectedPlanDetail.title}
            </p>
            <p className="text-muted-foreground">{selectedPlanDetail.price}</p>
          </div>
          {snapUrl ? (
            <Button variant="outline" onClick={reopenPaymentWindow}>
              Buka kembali halaman Midtrans
            </Button>
          ) : null}
          <p className="text-xs text-amber-600">
            Tidak ada aktivitas? Klik tombol di atas untuk membuka ulang Midtrans Snap.
          </p>
        </div>
      ) : null}

      {stage === "success" ? (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-6 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-200/70">
            <CheckCircle2 className="h-7 w-7 text-emerald-600" />
          </div>
          <h2 className="mt-4 text-xl font-semibold text-emerald-900">
            Pembayaran berhasil!
          </h2>
          <p className="mt-2 text-sm text-emerald-800">
            Akun Anda sudah aktif. Silakan lanjut ke dashboard untuk mulai mengelola agent.
          </p>
          <div className="mt-4 rounded-lg bg-white px-4 py-3 text-sm shadow-sm">
            <p className="font-semibold text-emerald-900">
              Paket aktif: {selectedPlanDetail.title}
            </p>
            <p className="text-emerald-700">{selectedPlanDetail.price}</p>
          </div>
          <div className="mt-6 flex justify-center">
            <Button size="lg" asChild>
              <Link href="/dashboard">Masuk ke Dashboard</Link>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
