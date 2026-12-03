import { Router } from "express";
import { z } from "zod";
import { AppError } from "../middleware/error-handler.js";
import { type AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { UserModel } from "../models/User.js";
import type { AiProviderId } from "../services/ai/providers.js";
import { getActiveCompanyForUser } from "../services/company.service.js";
import {
  type ExecutiveRoleId,
  generateExecutiveSynthesis,
} from "../services/executive.service.js";

export const executiveRouter = Router();

const VALID_ROLES: ExecutiveRoleId[] = ["ceo", "cfo", "cto", "cpo", "cmo"];

executiveRouter.use(requireAuth);

executiveRouter.get("/", async (req: AuthenticatedRequest, res) => {
  const company = await getActiveCompanyForUser(req.userId!);
  const user = await UserModel.findById(req.userId!).select("preferredAiProvider");
  const analyses = await Promise.all(
    VALID_ROLES.map((role) =>
      generateExecutiveSynthesis(company, role, undefined, user?.preferredAiProvider)
    )
  );
  res.json({ analyses });
});

executiveRouter.post(
  "/:role",
  validateBody(
    z
      .object({
        focusPrompt: z.string().max(1000).optional(),
        aiProvider: z.enum(["gemini", "groq", "openai"]).optional(),
      })
      .default({})
  ),
  async (req: AuthenticatedRequest, res) => {
    const role = String(req.params.role).toLowerCase() as ExecutiveRoleId;
    if (!VALID_ROLES.includes(role)) {
      throw new AppError(
        400,
        "INVALID_EXECUTIVE_ROLE",
        `Role "${req.params.role}" is not one of ceo, cfo, cto, cpo, cmo.`
      );
    }
    const company = await getActiveCompanyForUser(req.userId!);
    let aiProvider = req.body.aiProvider as AiProviderId | undefined;
    if (!aiProvider) {
      const user = await UserModel.findById(req.userId!).select(
        "preferredAiProvider"
      );
      aiProvider = user?.preferredAiProvider;
    }
    const analysis = await generateExecutiveSynthesis(
      company,
      role,
      req.body.focusPrompt,
      aiProvider
    );
    res.json(analysis);
  }
);
