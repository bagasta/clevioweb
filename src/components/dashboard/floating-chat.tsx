"use client";

import { FormEvent, useMemo, useState } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";

interface FloatingChatProps {
  name?: string | null;
  email: string;
}

type ChatMessage = {
  id: string;
  sender: "user" | "assistant";
  content: string;
};

export function FloatingChat({ name, email }: FloatingChatProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const displayName = useMemo(
    () => name || email.split("@")[0] || "Pengguna",
    [email, name],
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!message.trim()) {
      return;
    }

    const newMessage: ChatMessage = {
      id: crypto.randomUUID(),
      sender: "user",
      content: message.trim(),
    };

    setMessages((prev) => [...prev, newMessage]);
    setMessage("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/support/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: displayName,
          email,
          message: newMessage.content,
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Gagal mengirim pesan.");
      }

      const reply: ChatMessage = {
        id: crypto.randomUUID(),
        sender: "assistant",
        content: result.message ?? "Terima kasih! Kami akan segera menghubungi Anda.",
      };

      setMessages((prev) => [...prev, reply]);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Gagal mengirim pesan.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen((state) => !state)}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition hover:scale-105"
      >
        {isOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        <span className="sr-only">Buka chat dukungan</span>
      </button>

      {isOpen ? (
        <div className="fixed bottom-24 right-6 z-50 w-80 rounded-3xl border border-border bg-background shadow-xl shadow-slate-300/40">
          <div className="flex items-center justify-between rounded-t-3xl bg-primary px-4 py-3 text-sm font-medium text-primary-foreground">
            <span>Chat dengan ClevioPro</span>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-full text-primary-foreground hover:bg-primary/30"
              onClick={() => setIsOpen(false)}
            >
              <X className="h-4 w-4" />
              <span className="sr-only">Tutup chat</span>
            </Button>
          </div>
          <div className="px-4 py-3">
            <ScrollArea className="h-64 w-full rounded-xl border border-muted p-3">
              <div className="space-y-3">
                {messages.length === 0 ? (
                  <div className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
                    Mulai percakapan dengan tim kami kapan saja. Balasan akan
                    muncul di sini.
                  </div>
                ) : null}
                {messages.map((item) => (
                  <div
                    key={item.id}
                    className={`flex ${item.sender === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-3 py-2 text-xs shadow-sm ${
                        item.sender === "user"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-foreground"
                      }`}
                    >
                      {item.content}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <form className="mt-3 space-y-2" onSubmit={handleSubmit}>
              <Textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Tulis pesan Anda..."
                rows={3}
                className="resize-none"
              />
              <Button
                type="submit"
                className="w-full"
                size="sm"
                disabled={isSubmitting || !message.trim()}
              >
                {isSubmitting ? (
                  "Mengirim..."
                ) : (
                  <>
                    Kirim <Send className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
