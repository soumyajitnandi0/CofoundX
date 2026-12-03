import { Router } from "express";
import { z } from "zod";
import { type AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { ChatConversationModel } from "../models/ChatConversation.js";
import { UserModel } from "../models/User.js";
import type { AiProviderId } from "../services/ai/providers.js";
import { processCoFounderChat } from "../services/chat.service.js";
import { getActiveCompanyForUser } from "../services/company.service.js";

export const chatRouter = Router();

const chatSchema = z.object({
  conversationId: z.string().optional(),
  message: z.string().trim().min(1).max(4000),
  role: z.enum(["auto", "ceo", "cfo", "cto", "cpo", "cmo"]).default("auto"),
  aiProvider: z.enum(["gemini", "groq", "openai"]).optional(),
});

chatRouter.use(requireAuth);

chatRouter.get("/conversations", async (req: AuthenticatedRequest, res) => {
  const company = await getActiveCompanyForUser(req.userId!);
  const conversations = await ChatConversationModel.find({
    companyId: company._id,
  })
    .sort({ updatedAt: -1 })
    .limit(30);
  res.json({ conversations });
});

chatRouter.post(
  "/",
  validateBody(chatSchema),
  async (req: AuthenticatedRequest, res) => {
    const company = await getActiveCompanyForUser(req.userId!);
    let aiProvider = req.body.aiProvider as AiProviderId | undefined;
    if (!aiProvider) {
      const user = await UserModel.findById(req.userId!).select(
        "preferredAiProvider"
      );
      aiProvider = user?.preferredAiProvider;
    }
    const result = await processCoFounderChat({
      company,
      userId: req.userId!,
      conversationId: req.body.conversationId,
      message: req.body.message,
      role: req.body.role,
      aiProvider,
    });
    res.json(result);
  }
);
