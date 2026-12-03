import { z } from "zod";
import { UPLOAD_LIMITS } from "@/lib/api/config";
import type { SourceModality } from "@/types/cofoundx";

export const startupStageSchema = z.enum([
  "idea",
  "validation",
  "mvp",
  "early_users",
  "revenue",
  "pmf",
  "fundraising",
  "growth",
]);

const optionalPositiveNumber = z
  .union([z.number(), z.string()])
  .optional()
  .transform((val) => {
    if (val === undefined || val === null || val === "") return undefined;
    const num = typeof val === "number" ? val : Number(val);
    return Number.isNaN(num) ? NaN : num;
  })
  .refine((val) => val === undefined || (!Number.isNaN(val) && val >= 0), {
    message: "Must be a valid non-negative number",
  });

export const companyProfileSchema = z.object({
  name: z.string().trim().min(2, "Startup name must be at least 2 characters").max(100),
  sector: z.string().trim().min(2, "Sector or industry is required").max(80),
  website: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || /^https?:\/\/.+\..+/.test(val),
      "Enter a valid URL starting with http:// or https://"
    ),
  description: z.string().trim().min(10, "Provide a brief product description").max(600),
  businessModel: z.string().trim().max(300).optional().default(""),
  stage: startupStageSchema,
  problemStatement: z.string().trim().max(600).optional().default(""),
  coreProduct: z.string().trim().max(600).optional().default(""),
  targetAudience: z.string().trim().max(400).optional().default(""),
  idealCustomerProfile: z.string().trim().max(500).optional().default(""),
  valueProposition: z.string().trim().max(500).optional().default(""),
  operatingNotes: z.string().trim().max(1000).optional().default(""),
  mrrUsd: optionalPositiveNumber,
  payingCustomers: optionalPositiveNumber,
  activeUsers: optionalPositiveNumber,
  monthlyGrowthPercent: optionalPositiveNumber,
  runwayMonths: optionalPositiveNumber,
});

export type CompanyProfileFormValues = z.input<typeof companyProfileSchema>;

export const memoryEntrySchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(140),
  content: z.string().trim().min(10, "Memory content must be at least 10 characters").max(4000),
  entryType: z.enum(["fact", "decision", "experiment", "customer", "metric", "interaction"]),
  modality: z.enum(["text", "voice", "image", "document", "url"]),
  sourceReference: z.string().trim().max(240).optional(),
});

export type MemoryEntryFormValues = z.input<typeof memoryEntrySchema>;

export const urlAttachmentSchema = z.object({
  url: z
    .string()
    .trim()
    .url("Please enter a valid URL (including https://)"),
});

export function detectFileModality(file: File): SourceModality | null {
  const lowerName = file.name.toLowerCase();
  const mime = file.type.toLowerCase();

  if (mime.startsWith("image/") || /\.(png|jpe?g|webp)$/.test(lowerName)) {
    return "image";
  }
  if (mime.startsWith("audio/") || /\.(mp3|wav|m4a|webm|ogg)$/.test(lowerName)) {
    return "voice";
  }
  if (
    UPLOAD_LIMITS.allowedExactMimeTypes.includes(
      mime as (typeof UPLOAD_LIMITS.allowedExactMimeTypes)[number]
    ) ||
    /\.(pdf|txt|md|csv|docx)$/.test(lowerName)
  ) {
    return "document";
  }
  return null;
}

export function validateAttachmentFile(file: File): {
  valid: boolean;
  modality?: SourceModality;
  error?: string;
} {
  if (file.size === 0) {
    return { valid: false, error: `${file.name} is empty (0 bytes).` };
  }
  if (file.size > UPLOAD_LIMITS.maxFileSizeBytes) {
    const limitMb = Math.round(UPLOAD_LIMITS.maxFileSizeBytes / (1024 * 1024));
    return {
      valid: false,
      error: `${file.name} exceeds the configurable ${limitMb} MB upload limit.`,
    };
  }
  const modality = detectFileModality(file);
  if (!modality) {
    return {
      valid: false,
      error: `${file.name} has an unsupported format. Allowed: PDF, DOCX, TXT, MD, CSV, PNG/JPG/WEBP, or MP3/WAV/M4A/WEBM.`,
    };
  }
  return { valid: true, modality };
}
