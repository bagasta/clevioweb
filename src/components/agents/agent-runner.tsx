"use client";

import { FormEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { Loader2, Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";

interface AgentRunnerProps {
  agentId: string;
  agentName: string;
}

interface ChatChunk {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export function AgentRunner({ agentId, agentName }: AgentRunnerProps) {
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<ChatChunk[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!prompt.trim()) {
      return;
    }

    const userMessage: ChatChunk = {
      id: crypto.randomUUID(),
      role: "user",
      content: prompt.trim(),
    };

    const assistantMessage: ChatChunk = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: "",
    };

    setMessages((prev) => [...prev, userMessage, assistantMessage]);
    setPrompt("");
    setIsStreaming(true);

    try {
      const response = await fetch(`/api/agents/${agentId}/execute`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ input: prompt }),
      });

      if (!response.ok || !response.body) {
        const result = await response.json().catch(() => ({}));
        throw new Error(
          result.error ?? "Agent gagal merespons. Silakan coba lagi.",
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      let streamingContent = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        streamingContent += decoder.decode(value, { stream: true });
        updateAssistantMessage(assistantMessage.id, streamingContent);
        scrollToBottom();
      }

      updateAssistantMessage(assistantMessage.id, streamingContent);
      scrollToBottom();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Terjadi kesalahan.";
      toast.error(message);
      updateAssistantMessage(
        assistantMessage.id,
        "Terjadi kesalahan saat memanggil agent.",
      );
    } finally {
      setIsStreaming(false);
    }
  }

  function updateAssistantMessage(id: string, content: string) {
    setMessages((prev) =>
      prev.map((message) =>
        message.id === id ? { ...message, content } : message,
      ),
    );
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
        Uji coba agent <span className="font-semibold text-foreground">{agentName}</span> dan lihat responnya secara real-time.
      </div>
      <ScrollArea className="h-80 rounded-2xl border border-border bg-background p-4">
        <div className="space-y-4" ref={scrollRef}>
          {messages.length === 0 ? (
            <div className="rounded-xl border border-dashed border-muted bg-muted/40 p-6 text-center text-sm text-muted-foreground">
              Kirim pertanyaan pertama Anda untuk mulai menguji agent.
            </div>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${
                    message.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground"
                  }`}
                >
                  {message.content || (
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Agent sedang merespons...
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>
      <form className="space-y-3" onSubmit={handleSubmit}>
        <Textarea
          placeholder="Tulis pertanyaan Anda..."
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          rows={4}
          required
        />
        <div className="flex justify-end">
          <Button type="submit" disabled={isStreaming}>
            {isStreaming ? (
              <>
                Mengirim...
                <Loader2 className="ml-2 h-4 w-4 animate-spin" />
              </>
            ) : (
              <>
                Kirim <Send className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
