"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface CreateAgentDialogProps {
  onCreated?: () => void;
}

export function CreateAgentDialog({ onCreated }: CreateAgentDialogProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [tools, setTools] = useState("");
  const [authLink, setAuthLink] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/agents/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          description,
          instructions,
          tools: tools
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        toast.error(result.error ?? "Gagal membuat agent.");
        return;
      }

      toast.success("Agent berhasil dibuat.");
      setAuthLink(result.auth_link ?? null);
      setName("");
      setDescription("");
      setInstructions("");
      setTools("");

      onCreated?.();
      if (!result.auth_link) {
        setOpen(false);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Terjadi kesalahan.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">Buat Agent</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Buat agent baru</DialogTitle>
          <DialogDescription>
            Isi informasi agent Anda. Anda dapat menambahkan pengetahuan setelah
            agent dibuat.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="agent-name">Nama agent</Label>
            <Input
              id="agent-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Contoh: Agent Customer Support"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="agent-description">Deskripsi</Label>
            <Textarea
              id="agent-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Jelaskan tujuan agent ini."
              rows={3}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="agent-instructions">Instruksi</Label>
            <Textarea
              id="agent-instructions"
              value={instructions}
              onChange={(event) => setInstructions(event.target.value)}
              placeholder="Berikan arahan detail untuk agent."
              rows={4}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="agent-tools">Tools (opsional)</Label>
            <Input
              id="agent-tools"
              value={tools}
              onChange={(event) => setTools(event.target.value)}
              placeholder="Masukkan ID tools dipisahkan koma (contoh: gmail,calendar)"
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Menyimpan..." : "Simpan"}
            </Button>
          </DialogFooter>
        </form>
        {authLink ? (
          <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm text-muted-foreground">
            Perlu otorisasi tambahan untuk tools tertentu. Klik link berikut:{" "}
            <a
              className="font-semibold text-primary underline"
              href={authLink}
              target="_blank"
              rel="noopener noreferrer"
            >
              Selesaikan OAuth
            </a>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
