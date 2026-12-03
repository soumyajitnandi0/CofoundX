import { AppError } from "../middleware/error-handler.js";
import {
  type AgentName,
  AgentRunModel,
  type IAgentRun,
  type IAgentTaskRecord,
} from "../models/AgentRun.js";
import {
  CampaignAssetModel,
  type ICampaignAsset,
  type IPosterAsset,
} from "../models/CampaignAsset.js";
import { CompanyModel, type ICompany } from "../models/Company.js";
import { MemoryEntryModel } from "../models/MemoryEntry.js";
import {
  type ActivepiecesDispatchResult,
  dispatchAutomationsForCampaign,
} from "../services/activepieces.service.js";
import { AGENT_REGISTRY } from "./registry.js";
import {
  type DepartmentAgentId,
  detectDepartmentAgent,
} from "./department-agents.js";
import type { AgentExecutionContext, AgentResult } from "./types.js";
import type { AiProviderId } from "../services/ai/providers.js";

function classifyBuddyIntent(utterance: string): {
  intent: string;
  primaryAgent: Exclude<AgentName, "buddy">;
} {
  const lower = utterance.toLowerCase();

  // Explicit creative requests keep the existing campaign → CMO → Designer pipeline,
  // which produces founder-approval assets. Everything else inside a department's
  // remit goes to that department agent, which does the work itself.
  const wantsCreativeBuild =
    /\b(make|create|build|generate|launch|draft|design|prepare)\b/.test(lower) &&
    /\b(campaign|posters?|banners?|flyers?|creative)\b/.test(lower);

  if (!wantsCreativeBuild) {
    const department = detectDepartmentAgent(lower);
    if (department) {
      const intentByAgent: Record<DepartmentAgentId, string> = {
        marketing: "marketing_strategy",
        sales: "sales_outreach",
        research: "market_research",
        operations: "operations_coordination",
      };
      return { intent: intentByAgent[department], primaryAgent: department };
    }
  }

  if (
    /(marketing|campaign|instagram|gmail|email|ads|poster|posters|promote|launch campaign|social)/.test(
      lower
    )
  ) {
    return { intent: "marketing_campaign", primaryAgent: "cmo" };
  }
  if (/(poster|design|banner|flyer|creative)/.test(lower)) {
    return { intent: "creative_posters", primaryAgent: "designer" };
  }
  if (/(budget|runway|burn|pricing|revenue|mrr|finance|cfo)/.test(lower)) {
    return { intent: "financial_review", primaryAgent: "cfo" };
  }
  if (/(product|onboarding|roadmap|feature|ux|cpo)/.test(lower)) {
    return { intent: "product_review", primaryAgent: "cpo" };
  }
  if (/(tech|architecture|api|tracking|engineering|cto)/.test(lower)) {
    return { intent: "technical_review", primaryAgent: "cto" };
  }

  return { intent: "executive_coordination", primaryAgent: "ceo" };
}

export async function executeBuddyCommand(params: {
  company: ICompany;
  userId: string;
  utterance: string;
  sourceModality?: "voice" | "text";
  aiProvider?: AiProviderId;
}): Promise<{
  run: IAgentRun;
  campaign: ICampaignAsset | null;
}> {
  const {
    company,
    userId,
    utterance,
    sourceModality = "text",
    aiProvider,
  } = params;
  const memories = await MemoryEntryModel.find({ companyId: company._id })
    .sort({ createdAt: -1 })
    .limit(40);

  const { intent, primaryAgent } = classifyBuddyIntent(utterance);
  const tasksLog: IAgentTaskRecord[] = [];
  const activeCallStack = new Set<AgentName>(["buddy"]);

  const chargeAgent: AgentExecutionContext["chargeAgent"] = async ({
    fromAgent,
    toAgent,
    instruction,
    rationale,
    inputPayload,
  }): Promise<AgentResult> => {
    if (toAgent === "buddy") {
      throw new AppError(400, "INVALID_AGENT_DELEGATION", "Agents cannot delegate back to Buddy.");
    }
    if (activeCallStack.has(toAgent)) {
      throw new AppError(
        409,
        "AGENT_CYCLE_DETECTED",
        `Prevented circular agent delegation to ${toAgent}.`
      );
    }
    if (activeCallStack.size >= 6) {
      throw new AppError(
        409,
        "AGENT_DEPTH_EXCEEDED",
        "Maximum inter-agent delegation depth reached."
      );
    }

    const agent = AGENT_REGISTRY[toAgent];
    const taskId = `tsk-${tasksLog.length + 1}-${toAgent}`;
    const startedAt = new Date();

    const record: IAgentTaskRecord = {
      taskId,
      fromAgent,
      toAgent,
      instruction,
      rationale,
      status: "running",
      outputSummary: "",
      startedAt,
    };
    tasksLog.push(record);

    activeCallStack.add(toAgent);
    try {
      const childCtx: AgentExecutionContext = {
        company,
        userId,
        memories,
        tasksLog,
        aiProvider,
        depth: activeCallStack.size,
        maxDepth: 6,
        chargeAgent,
      };
      const result = await agent.execute(instruction, childCtx, inputPayload);
      record.status = "completed";
      record.outputSummary = result.outputSummary;
      record.payload = result.payload;
      record.completedAt = new Date();
      return result;
    } catch (err) {
      record.status = "failed";
      record.outputSummary =
        err instanceof Error ? err.message : "Agent execution failed";
      record.completedAt = new Date();
      throw err;
    } finally {
      activeCallStack.delete(toAgent);
    }
  };

  // Buddy initiates the root delegation to the primary specialist agent
  const rootResult = await chargeAgent({
    fromAgent: "buddy",
    toAgent: primaryAgent,
    instruction: utterance,
    rationale: `Buddy detected intent "${intent}" and charged ${primaryAgent.toUpperCase()} agent.`,
    inputPayload: { includePosters: true },
  });

  // Persist CampaignAsset if Marketing Agent (or Designer) created campaign/posters
  let createdCampaign = null;
  if (intent === "marketing_campaign" || intent === "creative_posters") {
    const p = rootResult.payload;
    const posters = Array.isArray(p.posters) ? (p.posters as IPosterAsset[]) : [];
    const channels = Array.isArray(p.channels)
      ? (p.channels as ("instagram" | "gmail" | "linkedin")[])
      : (["instagram", "gmail"] as ("instagram" | "gmail" | "linkedin")[]);

    createdCampaign = await CampaignAssetModel.create({
      companyId: company._id,
      createdBy: userId,
      campaignName:
        (typeof p.campaignName === "string" && p.campaignName) ||
        `${company.name} Campaign`,
      objective:
        (typeof p.objective === "string" && p.objective) ||
        `Execute "${utterance.slice(0, 80)}"`,
      targetAudience:
        (typeof p.targetAudience === "string" && p.targetAudience) ||
        company.targetAudience ||
        company.sector,
      channels,
      budgetGuardrailUsd: Number(p.budgetGuardrailUsd ?? 0),
      instagramDrafts: Array.isArray(p.instagramDrafts) ? p.instagramDrafts : [],
      gmailDrafts: Array.isArray(p.gmailDrafts) ? p.gmailDrafts : [],
      posters,
      approvalStatus: "pending_founder_approval",
    });
  }

  const delegatedAgentsList = Array.from(
    new Set(tasksLog.map((t) => t.toAgent.toUpperCase()))
  );

  const providerUsed =
    typeof rootResult.payload.providerUsed === "string"
      ? rootResult.payload.providerUsed
      : aiProvider ?? "deterministic-fallback";
  const modelUsed =
    typeof rootResult.payload.modelUsed === "string"
      ? rootResult.payload.modelUsed
      : undefined;

  const customSpeechReply =
    typeof rootResult.payload.speechReply === "string"
      ? rootResult.payload.speechReply
      : undefined;

  const buddySpeechReply =
    customSpeechReply ||
    (createdCampaign
      ? `Created "${createdCampaign.campaignName}" (${delegatedAgentsList.join(", ")}) with ${createdCampaign.instagramDrafts.length} social drafts, ${createdCampaign.gmailDrafts.length} email drafts, and ${createdCampaign.posters.length} posters.`
      : rootResult.outputSummary);

  const run = await AgentRunModel.create({
    companyId: company._id,
    userId,
    userUtterance: utterance,
    sourceModality,
    detectedIntent: intent,
    primaryAgent,
    status: createdCampaign ? "pending_founder_approval" : "completed",
    buddySpeechReply,
    aiProvider: providerUsed,
    modelUsed,
    delegatedTasks: tasksLog,
    campaignId: createdCampaign?._id,
  });

  if (createdCampaign) {
    createdCampaign.agentRunId = run._id;
    await createdCampaign.save();
  }

  return {
    run,
    campaign: createdCampaign,
  };
}

export async function approveOrRejectAgentRun(params: {
  companyId: string;
  userId: string;
  runId: string;
  decision: "approved" | "rejected";
  founderNotes?: string;
}) {
  const run = await AgentRunModel.findOne({
    _id: params.runId,
    companyId: params.companyId,
  });
  if (!run) {
    throw new AppError(404, "AGENT_RUN_NOT_FOUND", "Buddy agent run not found.");
  }

  run.status = params.decision;
  run.founderNotes = params.founderNotes;
  if (params.decision === "approved") {
    run.approvedAt = new Date();
  }
  await run.save();

  let campaign = null;
  if (run.campaignId) {
    campaign = await CampaignAssetModel.findOneAndUpdate(
      { _id: run.campaignId, companyId: params.companyId },
      {
        $set: {
          approvalStatus: params.decision,
          approvedAt: params.decision === "approved" ? new Date() : undefined,
        },
      },
      { new: true }
    );
  }

  await MemoryEntryModel.create({
    companyId: params.companyId,
    createdBy: params.userId,
    title: `Founder ${params.decision} Buddy run (${run.detectedIntent})`,
    content: `Request: "${run.userUtterance}". Decision: ${params.decision}.${params.founderNotes ? ` Notes: ${params.founderNotes}` : ""}`,
    entryType: "decision",
    modality: "text",
    sourceReference: `AgentRun:${run._id.toString()}`,
    tags: ["buddy", "approval", params.decision],
  });

  let automationResults: ActivepiecesDispatchResult[] = [];
  if (params.decision === "approved" && campaign) {
    try {
      const company = await CompanyModel.findById(params.companyId);
      if (company) {
        automationResults = await dispatchAutomationsForCampaign({
          company,
          campaign,
          onlyAutoOnApproval: true,
        });
      }
    } catch (err) {
      console.warn(
        "[Activepieces] auto-dispatch error:",
        err instanceof Error ? err.message : err
      );
    }
  }

  return { run, campaign, automationResults };
}
