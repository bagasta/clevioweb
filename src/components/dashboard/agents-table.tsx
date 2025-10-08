"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Calculator, FileText, Mail, Puzzle, Trash2, Wand2 } from "lucide-react";
import { toast } from "sonner";

import { AddKnowledgeDialog } from "@/components/dashboard/add-knowledge-dialog";
import { CreateAgentDialog } from "@/components/dashboard/create-agent-dialog";
import { WhatsappConnectButton } from "@/components/dashboard/whatsapp-connect-button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AgentSummary } from "@/types/agents";

interface AgentsTableProps {
  agents: AgentSummary[];
}

const ICON_MAPPING: Record<string, React.ComponentType<{ className?: string }>> =
  {
    gmail: Mail,
    calendar: Calendar,
    docs: FileText,
    calc: Calculator,
  };

function resolveStatusBadge(status: AgentSummary["status"]) {
  switch (status) {
    case "active":
      return <Badge variant="success">Active</Badge>;
    case "inactive":
      return <Badge variant="warning">Inactive</Badge>;
    case "deleted":
    default:
      return <Badge variant="destructive">Deleted</Badge>;
  }
}

export function AgentsTable({ agents }: AgentsTableProps) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  const sortedAgents = useMemo(
    () =>
      [...agents].sort((a, b) => a.name.localeCompare(b.name, "id-ID")),
    [agents],
  );

  async function handleDelete(agentId: string) {
    const confirmed = window.confirm(
      "Hapus agent ini? Tindakan ini tidak dapat dibatalkan.",
    );
    if (!confirmed) {
      return;
    }

    setIsDeleting(agentId);
    try {
      const response = await fetch(`/api/agents/${agentId}`, {
        method: "DELETE",
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Gagal menghapus agent.");
      }
      toast.success("Agent berhasil dihapus.");
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Gagal menghapus agent.";
      toast.error(message);
    } finally {
      setIsDeleting(null);
    }
  }

  function handleEdit() {
    toast.info("Fitur edit agent akan segera hadir.");
  }

  if (sortedAgents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-primary/30 bg-primary/5 p-10 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Wand2 className="h-6 w-6" />
        </div>
        <h3 className="text-xl font-semibold">Belum ada agent</h3>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          Mulai dengan membuat agent pertama Anda, tambahkan pengetahuan, dan
          sambungkan ke WhatsApp untuk melayani pelanggan secara otomatis.
        </p>
        <div className="mt-6">
          <CreateAgentDialog onCreated={() => router.refresh()} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Daftar agent</h2>
        <CreateAgentDialog onCreated={() => router.refresh()} />
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Agent</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Tools</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedAgents.map((agent) => (
            <TableRow key={agent.id}>
              <TableCell className="font-medium">
                <div className="flex flex-col">
                  <span>{agent.name}</span>
                  {agent.updated_at ? (
                    <span className="text-xs text-muted-foreground">
                      Diperbarui {new Date(agent.updated_at).toLocaleString()}
                    </span>
                  ) : null}
                </div>
              </TableCell>
              <TableCell>{resolveStatusBadge(agent.status)}</TableCell>
              <TableCell>
                <div className="flex flex-wrap items-center gap-2">
                  {agent.tools && agent.tools.length > 0 ? (
                    agent.tools.map((tool) => {
                      const Icon = ICON_MAPPING[tool.id] ?? Puzzle;
                      return (
                        <div
                          key={tool.id}
                          className="flex items-center gap-1 rounded-full border border-border bg-muted px-3 py-1 text-xs text-muted-foreground"
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span className="capitalize">{tool.name ?? tool.id}</span>
                        </div>
                      );
                    })
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Tidak ada tools
                    </span>
                  )}
                </div>
              </TableCell>
              <TableCell className="text-right">
                <div className="flex flex-wrap justify-end gap-2">
                  <Button variant="ghost" size="sm" onClick={handleEdit}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => router.push(`/agents/${agent.id}/try`)}
                  >
                    Try
                  </Button>
                  <AddKnowledgeDialog
                    agentId={agent.id}
                    onUploaded={() => router.refresh()}
                    triggerLabel="Add knowledge"
                    triggerVariant="ghost"
                    triggerSize="sm"
                    triggerClassName="px-3"
                  />
                  <WhatsappConnectButton
                    agentId={agent.id}
                    agentName={agent.name}
                    buttonVariant="ghost"
                    buttonSize="sm"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => handleDelete(agent.id)}
                    disabled={isDeleting === agent.id}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    {isDeleting === agent.id ? "Deleting..." : "Delete"}
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
