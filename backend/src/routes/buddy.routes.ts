import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import {
  approveOrRejectAgentRun,
  executeBuddyCommand,
} from "../agents/orchestrator.js";
import { AppError } from "../middleware/error-handler.js";
import { type AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { AgentRunModel } from "../models/AgentRun.js";
import { CampaignAssetModel } from "../models/CampaignAsset.js";
import { UserModel } from "../models/User.js";
import {
  aiProviders,
  type AiProviderId,
} from "../services/ai/providers.js";
import { talkWithBuddy } from "../services/buddy-talk.service.js";
import { getActiveCompanyForUser } from "../services/company.service.js";

export const buddyRouter = Router();

const commandSchema = z.object({
  utterance: z.string().trim().min(2, "Command cannot be empty").max(2000),
  sourceModality: z.enum(["voice", "text"]).default("text"),
  aiProvider: z.enum(["gemini", "groq", "openai"]).optional(),
});

const talkSchema = z.object({
  utterance: z.string().trim().min(1, "Utterance cannot be empty").max(2000),
  sourceModality: z.enum(["voice", "text"]).default("voice"),
  aiProvider: z.enum(["gemini", "groq", "openai"]).optional(),
  history: z
    .array(
      z.object({
        speaker: z.enum(["user", "buddy"]),
        text: z.string().max(2000),
      })
    )
    .max(20)
    .default([]),
});

const transcribeSchema = z.object({
  audioBase64: z.string().min(10, "Audio payload is required"),
  mimeType: z.string().default("audio/webm"),
});

const approvalSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  founderNotes: z.string().trim().max(1000).optional(),
});

buddyRouter.use(requireAuth);

buddyRouter.post(
  "/talk",
  validateBody(talkSchema),
  async (req: AuthenticatedRequest, res) => {
    const company = await getActiveCompanyForUser(req.userId!);
    let aiProvider = req.body.aiProvider as AiProviderId | undefined;
    if (!aiProvider) {
      const user = await UserModel.findById(req.userId!).select(
        "preferredAiProvider"
      );
      aiProvider = user?.preferredAiProvider;
    }
    const result = await talkWithBuddy({
      company,
      userId: req.userId!,
      utterance: req.body.utterance,
      history: req.body.history,
      sourceModality: req.body.sourceModality,
      aiProvider,
    });
    res.json(result);
  }
);

buddyRouter.post(
  "/transcribe",
  validateBody(transcribeSchema),
  async (req: AuthenticatedRequest, res) => {
    const transcript = await aiProviders.stt.transcribeAudio(
      req.body.audioBase64,
      req.body.mimeType
    );
    res.json({ transcript });
  }
);

buddyRouter.post(
  "/command",
  validateBody(commandSchema),
  async (req: AuthenticatedRequest, res) => {
    const company = await getActiveCompanyForUser(req.userId!);
    let aiProvider = req.body.aiProvider as AiProviderId | undefined;
    if (!aiProvider) {
      const user = await UserModel.findById(req.userId!).select(
        "preferredAiProvider"
      );
      aiProvider = user?.preferredAiProvider;
    }
    const result = await executeBuddyCommand({
      company,
      userId: req.userId!,
      utterance: req.body.utterance,
      sourceModality: req.body.sourceModality,
      aiProvider,
    });
    res.status(201).json(result);
  }
);

buddyRouter.get("/runs", async (req: AuthenticatedRequest, res) => {
  const company = await getActiveCompanyForUser(req.userId!);
  const runs = await AgentRunModel.find({ companyId: company._id })
    .sort({ createdAt: -1 })
    .limit(25);
  res.json({ runs });
});

buddyRouter.get("/runs/:id", async (req: AuthenticatedRequest, res) => {
  const company = await getActiveCompanyForUser(req.userId!);
  const runId = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(runId)) {
    throw new AppError(404, "AGENT_RUN_NOT_FOUND", "Buddy agent run not found.");
  }
  const run = await AgentRunModel.findOne({
    _id: runId,
    companyId: company._id,
  });
  if (!run) {
    throw new AppError(404, "AGENT_RUN_NOT_FOUND", "Buddy agent run not found.");
  }
  const campaign = run.campaignId
    ? await CampaignAssetModel.findById(run.campaignId)
    : null;
  res.json({ run, campaign });
});

buddyRouter.post(
  "/runs/:id/approve",
  validateBody(approvalSchema),
  async (req: AuthenticatedRequest, res) => {
    const company = await getActiveCompanyForUser(req.userId!);
    const result = await approveOrRejectAgentRun({
      companyId: company._id.toString(),
      userId: req.userId!,
      runId: String(req.params.id),
      decision: req.body.decision,
      founderNotes: req.body.founderNotes,
    });
    res.json(result);
  }
);

buddyRouter.get("/campaigns", async (req: AuthenticatedRequest, res) => {
  const company = await getActiveCompanyForUser(req.userId!);
  const campaigns = await CampaignAssetModel.find({ companyId: company._id })
    .sort({ createdAt: -1 })
    .limit(20);
  res.json({ campaigns });
});
