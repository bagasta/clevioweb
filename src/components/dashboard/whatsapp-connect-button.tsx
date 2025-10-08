"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import Image from "next/image";
import { cn } from "@/lib/utils";

type WhatsappStatus = "qr" | "connected" | "expired" | "disconnected";

interface WhatsappConnectButtonProps {
  agentId: string;
  agentName: string;
  buttonVariant?: ButtonProps["variant"];
  buttonSize?: ButtonProps["size"];
  className?: string;
}

export function WhatsappConnectButton({
  agentId,
  agentName,
  buttonVariant = "outline",
  buttonSize = "sm",
  className,
}: WhatsappConnectButtonProps) {
  const [status, setStatus] = useState<WhatsappStatus>("disconnected");
  const [qr, setQr] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showDialog, setShowDialog] = useState(false);

  const pollingEnabled = useMemo(
    () => status === "qr" || status === "connected" || status === "expired",
    [status],
  );

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (pollingEnabled) {
      const poll = async () => {
        try {
          const response = await fetch(`/api/whatsapp/${agentId}/status`);
          const result = await response.json();
          if (!response.ok) {
            throw new Error(result.error ?? "Gagal memuat status");
          }
          setStatus(result.status);
          setQr(result.qr ?? null);
          setExpiresAt(result.expiresAt ?? null);
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "Gagal memuat status";
          toast.error(message);
        }
      };

      poll();
      timer = setInterval(poll, 4000);
    }

    return () => {
      if (timer) {
        clearInterval(timer);
      }
    };
  }, [agentId, pollingEnabled]);

  async function handleConnect() {
    setIsLoading(true);
    try {
      const response = await fetch("/api/whatsapp/connect", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ agentId, agentName }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? "Gagal membuat sesi.");
      }

      setQr(result.qr ?? null);
      setExpiresAt(result.expiresAt ?? null);
      setStatus(result.qr ? "qr" : "connected");
      setShowDialog(true);
      toast.success("Sesi WhatsApp dibuat.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Gagal membuat sesi.";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleReconnect() {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/whatsapp/${agentId}/reconnect`, {
        method: "POST",
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Gagal melakukan reconnect.");
      }
      setStatus("qr");
      setShowDialog(true);
      toast.success("Silakan scan ulang QR untuk menyambungkan WhatsApp.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Gagal melakukan reconnect.";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleDisconnect() {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/whatsapp/${agentId}`, {
        method: "DELETE",
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Gagal memutuskan sesi.");
      }
      setStatus("disconnected");
      setQr(null);
      setExpiresAt(null);
      toast.success("Sesi WhatsApp diputus.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Gagal memutuskan sesi.";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }

  const buttonLabel = (() => {
    switch (status) {
      case "connected":
        return "Disconnect";
      case "qr":
        return "Lihat QR";
      case "expired":
        return "Reconnect";
      default:
        return "Connect";
    }
  })();

  const buttonAction = (() => {
    switch (status) {
      case "connected":
        return handleDisconnect;
      case "qr":
        return () => setShowDialog(true);
      case "expired":
        return handleReconnect;
      default:
        return handleConnect;
    }
  })();

  return (
    <>
      <Button
        variant={buttonVariant}
        size={buttonSize}
        className={cn(className)}
        onClick={buttonAction}
        disabled={isLoading}
      >
        {isLoading ? "Memproses..." : buttonLabel}
      </Button>
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Koneksikan WhatsApp</DialogTitle>
            <DialogDescription>
              Scan QR code di bawah ini melalui aplikasi WhatsApp dalam waktu 5
              menit untuk menyambungkan.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4">
            {status === "connected" ? (
              <Badge variant="success">Terhubung</Badge>
            ) : status === "expired" ? (
              <Badge variant="warning">QR kedaluwarsa</Badge>
            ) : null}
            {qr ? (
              <div className="rounded-xl border border-dashed border-primary/40 bg-primary/5 p-4">
                <Image
                  src={qr}
                  alt="WhatsApp QR"
                  width={240}
                  height={240}
                  className="h-60 w-60"
                />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                QR belum tersedia. Tekan tombol connect untuk menghasilkan QR.
              </p>
            )}
            {expiresAt ? (
              <p className="text-xs text-muted-foreground">
                Berlaku sampai: {new Date(expiresAt).toLocaleString()}
              </p>
            ) : null}
            <Separator />
            <div className="flex w-full gap-3">
              <Button
                variant="outline"
                className="w-full"
                onClick={handleReconnect}
                disabled={isLoading}
              >
                Refresh QR
              </Button>
              <Button
                variant="destructive"
                className="w-full"
                onClick={handleDisconnect}
                disabled={isLoading}
              >
                Putuskan
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
