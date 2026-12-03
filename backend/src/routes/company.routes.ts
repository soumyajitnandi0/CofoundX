import { Router } from "express";
import { z } from "zod";
import { type AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import {
  getStartupHealthAssessment,
  runStartupHealthAssessment,
} from "../services/startup-health.service.js";
import {
  completeOnboarding,
  createStartupWorkspace,
  getActiveCompanyForUser,
  getDashboardSummary,
  listStartupWorkspaces,
  switchActiveStartupWorkspace,
  updateActiveCompany,
  updateCompanyStage,
} from "../services/company.service.js";

export const companyRouter = Router();

const stageSchema = z.enum([
  "idea",
  "validation",
  "mvp",
  "early_users",
  "revenue",
  "pmf",
  "fundraising",
  "growth",
]);

const onboardingSchema = z.object({
  name: z.string().trim().min(2).max(120),
  sector: z.string().trim().min(2).max(100),
  website: z.string().trim().optional(),
  description: z.string().trim().min(5).max(1000),
  businessModel: z.string().trim().max(500).optional(),
  stage: stageSchema.default("idea"),
  problemStatement: z.string().trim().max(1000).optional(),
  coreProduct: z.string().trim().max(1000).optional(),
  targetAudience: z.string().trim().max(500).optional(),
  idealCustomerProfile: z.string().trim().max(500).optional(),
  valueProposition: z.string().trim().max(500).optional(),
  operatingNotes: z.string().trim().max(2000).optional(),
  brandTone: z.string().trim().max(200).optional(),
  brandColors: z.array(z.string()).optional(),
  metrics: z
    .object({
      mrrUsd: z.number().min(0).optional(),
      payingCustomers: z.number().min(0).optional(),
      activeUsers: z.number().min(0).optional(),
      monthlyGrowthPercent: z.number().min(0).optional(),
      runwayMonths: z.number().min(0).optional(),
      burnRateUsd: z.number().min(0).optional(),
    })
    .optional(),
  connectedChannels: z
    .object({
      instagramHandle: z.string().optional(),
      gmailAddress: z.string().optional(),
      linkedinUrl: z.string().optional(),
    })
    .optional(),
  initialBottleneck: z.string().trim().max(1000).optional(),
});

companyRouter.use(requireAuth);

companyRouter.post(
  "/onboarding",
  validateBody(onboardingSchema),
  async (req: AuthenticatedRequest, res) => {
    const result = await completeOnboarding(req.userId!, req.body);
    res.status(201).json(result);
  }
);

companyRouter.get("/workspaces", async (req: AuthenticatedRequest, res) => {
  res.json(await listStartupWorkspaces(req.userId!));
});

companyRouter.post(
  "/workspaces",
  validateBody(onboardingSchema),
  async (req: AuthenticatedRequest, res) => {
    const result = await createStartupWorkspace(req.userId!, req.body);
    res.status(201).json(result);
  }
);

companyRouter.patch(
  "/active-workspace",
  validateBody(z.object({ companyId: z.string().min(1) })),
  async (req: AuthenticatedRequest, res) => {
    const company = await switchActiveStartupWorkspace(
      req.userId!,
      req.body.companyId
    );
    res.json({ company });
  }
);

companyRouter.get("/current", async (req: AuthenticatedRequest, res) => {
  const company = await getActiveCompanyForUser(req.userId!);
  res.json({ company });
});

companyRouter.put(
  "/current",
  validateBody(onboardingSchema.partial()),
  async (req: AuthenticatedRequest, res) => {
    const company = await updateActiveCompany(req.userId!, req.body);
    res.json({ company });
  }
);

companyRouter.patch(
  "/current/stage",
  validateBody(z.object({ stage: stageSchema })),
  async (req: AuthenticatedRequest, res) => {
    const company = await updateCompanyStage(req.userId!, req.body.stage);
    res.json({ company });
  }
);

companyRouter.get("/health-assessment", async (req: AuthenticatedRequest, res) => {
  res.json(await getStartupHealthAssessment(req.userId!));
});

companyRouter.post(
  "/health-assessment",
  validateBody(z.object({ aiProvider: z.enum(["gemini", "groq", "openai"]).optional() })),
  async (req: AuthenticatedRequest, res) => {
    const result = await runStartupHealthAssessment(req.userId!, req.body.aiProvider);
    res.status(201).json(result);
  }
);

companyRouter.get("/dashboard", async (req: AuthenticatedRequest, res) => {
  const summary = await getDashboardSummary(req.userId!);
  res.json(summary);
});
