import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../middleware/error-handler.js";
import { type AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { AutomationIntegrationModel } from "../models/AutomationIntegration.js";
import { CampaignAssetModel } from "../models/CampaignAsset.js";
import {
  dispatchAutomationsForCampaign,
  formatAutomationResponse,
  triggerEnvActivepiecesWebhook,
  triggerSingleIntegration,
} from "../services/activepieces.service.js";
import { getActiveCompanyForUser } from "../services/company.service.js";

export const automationRouter = Router();

const createAutomationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  webhookUrl: z
    .string()
    .trim()
    .url("Must be a valid http/https Activepieces webhook URL")
    .refine(
      (u) => u.startsWith("http://") || u.startsWith("https://"),
      "Webhook URL must start with http:// or https://"
    ),
  triggerEvent: z
    .enum([
      "campaign_approved",
      "instagram_publish",
      "gmail_send",
      "google_calendar",
      "todo_task",
      "custom",
    ])
    .default("campaign_approved"),
  authHeaderName: z.string().trim().max(80).optional(),
  authHeaderValue: z.string().max(500).optional(),
  enabled: z.boolean().default(true),
  autoTriggerOnApproval: z.boolean().default(true),
});

const patchAutomationSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  webhookUrl: z
    .string()
    .trim()
    .url()
    .refine((u) => u.startsWith("http://") || u.startsWith("https://"))
    .optional(),
  triggerEvent: z
    .enum([
      "campaign_approved",
      "instagram_publish",
      "gmail_send",
      "google_calendar",
      "todo_task",
      "custom",
    ])
    .optional(),
  authHeaderName: z.string().trim().max(80).optional(),
  authHeaderValue: z.string().max(500).optional(),
  enabled: z.boolean().optional(),
  autoTriggerOnApproval: z.boolean().optional(),
});

const dispatchSchema = z.object({
  campaignId: z.string().min(1),
  integrationId: z.string().optional(),
});

automationRouter.use(requireAuth);

automationRouter.get("/", async (req: AuthenticatedRequest, res) => {
  const company = await getActiveCompanyForUser(req.userId!);
  const docs = await AutomationIntegrationModel.find({
    companyId: company._id,
  }).sort({ createdAt: -1 });
  res.json({
    automations: docs.map(formatAutomationResponse),
    envWebhook: {
      configured: Boolean(env.ACTIVEPIECES_WEBHOOK_URL),
      webhookUrl: env.ACTIVEPIECES_WEBHOOK_URL ?? null,
    },
  });
});

automationRouter.post("/test-env", async (req: AuthenticatedRequest, res) => {
  const company = await getActiveCompanyForUser(req.userId!);
  const latestCampaign = await CampaignAssetModel.findOne({
    companyId: company._id,
  }).sort({ createdAt: -1 });

  const result = await triggerEnvActivepiecesWebhook({
    company,
    campaign: latestCampaign,
    event: "test_ping",
  });

  res.json({ result });
});

automationRouter.post(
  "/",
  validateBody(createAutomationSchema),
  async (req: AuthenticatedRequest, res) => {
    const company = await getActiveCompanyForUser(req.userId!);
    const doc = await AutomationIntegrationModel.create({
      companyId: company._id,
      createdBy: req.userId!,
      ...req.body,
    });
    res.status(201).json({ automation: formatAutomationResponse(doc) });
  }
);

automationRouter.patch(
  "/:id",
  validateBody(patchAutomationSchema),
  async (req: AuthenticatedRequest, res) => {
    const company = await getActiveCompanyForUser(req.userId!);
    const id = String(req.params.id);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(404, "AUTOMATION_NOT_FOUND", "Automation not found.");
    }
    const updated = await AutomationIntegrationModel.findOneAndUpdate(
      { _id: id, companyId: company._id },
      { $set: req.body },
      { new: true }
    );
    if (!updated) {
      throw new AppError(404, "AUTOMATION_NOT_FOUND", "Automation not found.");
    }
    res.json({ automation: formatAutomationResponse(updated) });
  }
);

automationRouter.delete("/:id", async (req: AuthenticatedRequest, res) => {
  const company = await getActiveCompanyForUser(req.userId!);
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(404, "AUTOMATION_NOT_FOUND", "Automation not found.");
  }
  const deleted = await AutomationIntegrationModel.findOneAndDelete({
    _id: id,
    companyId: company._id,
  });
  if (!deleted) {
    throw new AppError(404, "AUTOMATION_NOT_FOUND", "Automation not found.");
  }
  res.json({ deleted: true });
});

automationRouter.post("/:id/test", async (req: AuthenticatedRequest, res) => {
  const company = await getActiveCompanyForUser(req.userId!);
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(404, "AUTOMATION_NOT_FOUND", "Automation not found.");
  }
  const integration = await AutomationIntegrationModel.findOne({
    _id: id,
    companyId: company._id,
  });
  if (!integration) {
    throw new AppError(404, "AUTOMATION_NOT_FOUND", "Automation not found.");
  }

  const latestCampaign = await CampaignAssetModel.findOne({
    companyId: company._id,
  }).sort({ createdAt: -1 });

  const result = await triggerSingleIntegration({
    integration,
    company,
    campaign: latestCampaign,
    event: "test_ping",
  });

  res.json({
    result,
    automation: formatAutomationResponse(integration),
  });
});

automationRouter.post(
  "/dispatch",
  validateBody(dispatchSchema),
  async (req: AuthenticatedRequest, res) => {
    const company = await getActiveCompanyForUser(req.userId!);
    const { campaignId, integrationId } = req.body;
    if (!mongoose.Types.ObjectId.isValid(campaignId)) {
      throw new AppError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found.");
    }
    const campaign = await CampaignAssetModel.findOne({
      _id: campaignId,
      companyId: company._id,
    });
    if (!campaign) {
      throw new AppError(404, "CAMPAIGN_NOT_FOUND", "Campaign not found.");
    }

    const results = await dispatchAutomationsForCampaign({
      company,
      campaign,
      integrationId,
    });
    const docs = await AutomationIntegrationModel.find({
      companyId: company._id,
    }).sort({ createdAt: -1 });

    res.json({
      results,
      automations: docs.map(formatAutomationResponse),
    });
  }
);
