import { Router } from "express";
import { z } from "zod";
import { type AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { getActiveCompanyForUser } from "../services/company.service.js";
import {
  createMemoryEntry,
  deleteMemoryEntry,
  listMemoryEntries,
  updateMemoryEntry,
} from "../services/memory.service.js";

export const memoryRouter = Router();

const memoryCreateSchema = z.object({
  title: z.string().trim().min(3).max(160),
  content: z.string().trim().min(5).max(8000),
  entryType: z.enum([
    "fact",
    "decision",
    "experiment",
    "customer",
    "metric",
    "interaction",
  ]),
  modality: z.enum(["text", "voice", "image", "document", "url"]).default("text"),
  sourceReference: z.string().trim().max(300).optional(),
  tags: z.array(z.string()).optional(),
});

memoryRouter.use(requireAuth);

memoryRouter.get("/", async (req: AuthenticatedRequest, res) => {
  const company = await getActiveCompanyForUser(req.userId!);
  const entries = await listMemoryEntries(company._id, {
    search: typeof req.query.search === "string" ? req.query.search : undefined,
    entryType:
      typeof req.query.entryType === "string" ? req.query.entryType : undefined,
    modality:
      typeof req.query.modality === "string" ? req.query.modality : undefined,
    days:
      typeof req.query.days === "string" ? Number(req.query.days) : undefined,
  });
  res.json({ entries });
});

memoryRouter.post(
  "/",
  validateBody(memoryCreateSchema),
  async (req: AuthenticatedRequest, res) => {
    const company = await getActiveCompanyForUser(req.userId!);
    const entry = await createMemoryEntry({
      ...req.body,
      companyId: company._id,
      createdBy: req.userId!,
    });
    res.status(201).json({ entry });
  }
);

memoryRouter.patch(
  "/:id",
  validateBody(memoryCreateSchema.partial()),
  async (req: AuthenticatedRequest, res) => {
    const company = await getActiveCompanyForUser(req.userId!);
    const entry = await updateMemoryEntry(
      company._id,
      String(req.params.id),
      req.body
    );
    res.json({ entry });
  }
);

memoryRouter.delete("/:id", async (req: AuthenticatedRequest, res) => {
  const company = await getActiveCompanyForUser(req.userId!);
  await deleteMemoryEntry(company._id, String(req.params.id));
  res.json({ deleted: true });
});
