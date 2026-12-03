import type { AgentName, IAgentTaskRecord } from "../models/AgentRun.js";
import type { ICompany } from "../models/Company.js";
import type { IMemoryEntry } from "../models/MemoryEntry.js";
import type { AiProviderId } from "../services/ai/providers.js";

export interface AgentResult {
  outputSummary: string;
  payload: Record<string, unknown>;
}

export interface AgentExecutionContext {
  company: ICompany;
  /** Founder on whose behalf this run happens — department agents persist memory against it. */
  userId?: string;
  memories: IMemoryEntry[];
  tasksLog: IAgentTaskRecord[];
  aiProvider?: AiProviderId;
  providerUsed?: string;
  modelUsed?: string;
  depth: number;
  maxDepth: number;
  chargeAgent: (params: {
    fromAgent: AgentName;
    toAgent: AgentName;
    instruction: string;
    rationale: string;
    inputPayload?: Record<string, unknown>;
  }) => Promise<AgentResult>;
}

export interface SpecialistAgent {
  id: AgentName;
  title: string;
  execute: (
    instruction: string,
    ctx: AgentExecutionContext,
    inputPayload?: Record<string, unknown>
  ) => Promise<AgentResult>;
}
