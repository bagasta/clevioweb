export type AgentStatus = "active" | "inactive" | "deleted";

export interface AgentTool {
  id: string;
  name: string;
}

export interface AgentSummary {
  id: string;
  name: string;
  status: AgentStatus;
  tools: AgentTool[];
  created_at?: string;
  updated_at?: string;
}

export interface AgentDetail extends AgentSummary {
  description?: string;
  instructions?: string;
}
