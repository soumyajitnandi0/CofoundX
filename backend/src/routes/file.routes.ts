import { Router } from "express";
import { z } from "zod";
import { type AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { getActiveCompanyForUser } from "../services/company.service.js";
import {
  confirmUploadToMemory,
  discardUpload,
  ingestFileForReview,
} from "../services/file.service.js";

export const fileRouter = Router();

const uploadSchema = z.object({
  fileName: z.string().trim().min(1).max(260),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().min(0).max(25 * 1024 * 1024),
  modality: z.enum(["text", "voice", "image", "document", "url"]),
  base64Content: z.string().optional(),
  sourceUrl: z.string().url().optional(),
});

const confirmSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  extractedText: z.string().trim().min(5).max(8000).optional(),
  entryType: z
    .enum(["fact", "decision", "experiment", "customer", "metric", "interaction"])
    .optional(),
});

fileRouter.use(requireAuth);

fileRouter.post(
  "/",
  validateBody(uploadSchema),
  async (req: AuthenticatedRequest, res) => {
    const company = await getActiveCompanyForUser(req.userId!);
    const upload = await ingestFileForReview({
      ...req.body,
      companyId: company._id,
      uploadedBy: req.userId!,
    });

    res.status(201).json({
      uploadId: upload._id.toString(),
      fileName: upload.fileName,
      modality: upload.modality,
      extractedText: upload.extractedText,
      summary: upload.summary,
      suggestedEntryType: upload.suggestedEntryType,
      suggestedTitle: upload.suggestedTitle,
      status: upload.status,
      processedAt: upload.createdAt.toISOString(),
    });
  }
);

fileRouter.post(
  "/:id/confirm",
  validateBody(confirmSchema),
  async (req: AuthenticatedRequest, res) => {
    const company = await getActiveCompanyForUser(req.userId!);
    const result = await confirmUploadToMemory(
      company._id,
      req.userId!,
      String(req.params.id),
      req.body
    );
    res.json(result);
  }
);

fileRouter.delete("/:id", async (req: AuthenticatedRequest, res) => {
  const company = await getActiveCompanyForUser(req.userId!);
  await discardUpload(company._id, String(req.params.id));
  res.json({ discarded: true });
});
