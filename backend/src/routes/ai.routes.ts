import { Router } from "express";
import { z } from "zod";
import { type AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/error-handler.js";
import { validateBody } from "../middleware/validate.js";
import { UserModel } from "../models/User.js";
import { isFluxSchnellConfigured } from "../services/ai/image-provider.js";
import {
  type AiProviderId,
  getAiProvidersMetadata,
} from "../services/ai/providers.js";

export const aiRouter = Router();

aiRouter.get("/providers", (_req, res) => {
  res.json({
    ...getAiProvidersMetadata(),
    imageGeneration: {
      model: "FLUX.1-schnell",
      configured: isFluxSchnellConfigured(),
    },
  });
});

aiRouter.patch(
  "/provider",
  requireAuth,
  validateBody(z.object({ provider: z.enum(["gemini", "groq", "openai"]) })),
  async (req: AuthenticatedRequest, res) => {
    const provider = req.body.provider as AiProviderId;
    const user = await UserModel.findByIdAndUpdate(
      req.userId!,
      { preferredAiProvider: provider },
      { new: true }
    );
    if (!user) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found.");
    }
    res.json({
      preferredAiProvider: user.preferredAiProvider,
      ...getAiProvidersMetadata(),
    });
  }
);
