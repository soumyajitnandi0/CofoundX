import { Router } from "express";
import { z } from "zod";
import { type AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { AgentRunModel } from "../models/AgentRun.js";
import { UserModel } from "../models/User.js";
import {
  DEPARTMENT_AGENT_IDS,
  listDepartmentAgentDefinitions,
  runDepartmentAgent,
} from "../agents/department-agents.js";
import type { AiProviderId } from "../services/ai/providers.js";
import { getActiveCompanyForUser } from "../services/company.service.js";

export const agentsRouter = Router();

const runSchema = z.object({
  agentId: z.enum(["marketing", "sales", "research", "operations"]),
  instruction: z
    .string()
    .trim()
    .min(3, "Tell the agent what to do")
    .max(4000, "Instruction is too long"),
  aiProvider: z.enum(["gemini", "groq", "openai"]).optional(),
  autoDispatch: z.boolean().optional(),
  sourceModality: z.enum(["voice", "text"]).default("text"),
});

agentsRouter.use(requireAuth);

async function resolveAiProvider(
  req: AuthenticatedRequest
): Promise<AiProviderId | undefined> {
  const requested = req.body?.aiProvider as AiProviderId | undefined;
  if (requested) return requested;
  const user = await UserModel.findById(req.userId!).select(
    "preferredAiProvider"
  );
  return user?.preferredAiProvider;
}

/** Catalogue of the four department agents and what each one owns. */
agentsRouter.get("/", (_req, res) => {
  res.json({ agents: listDepartmentAgentDefinitions() });
});

/**
 * Run one department agent end to end: memory recall → live web search → LLM
 * reasoning → optional Activepieces dispatch → memory write-back. The AgentRun
 * is persisted so the founder can review it in history.
 */
agentsRouter.post(
  "/run",
  validateBody(runSchema),
  async (req: AuthenticatedRequest, res) => {
    const company = await getActiveCompanyForUser(req.userId!);
    const aiProvider = await resolveAiProvider(req);

    const result = await runDepartmentAgent({
      agentId: req.body.agentId,
      company,
      userId: req.userId!,
      instruction: req.body.instruction,
      aiProvider,
      autoDispatch: req.body.autoDispatch,
      sourceModality: req.body.sourceModality,
      persistRun: true,
    });

    res.status(201).json(result);
  }
);

/** Recent department-agent runs for this company (newest first). */
agentsRouter.get("/runs", async (req: AuthenticatedRequest, res) => {
  const company = await getActiveCompanyForUser(req.userId!);
  const runs = await AgentRunModel.find({
    companyId: company._id,
    primaryAgent: { $in: [...DEPARTMENT_AGENT_IDS] },
  })
    .sort({ createdAt: -1 })
    .limit(30);
  res.json({ runs });
});
