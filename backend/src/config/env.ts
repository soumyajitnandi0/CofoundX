import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const emptyToUndefined = (val: unknown) =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/cofoundx"),
  JWT_SECRET: z.string().min(8).default("cofoundx-dev-local-jwt-secret-change-in-prod"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  USE_IN_MEMORY_DB: z
    .string()
    .optional()
    .transform((v) => v === "true"),
  GOOGLE_CLIENT_ID: z.preprocess(emptyToUndefined, z.string().optional()),
  GOOGLE_CLIENT_SECRET: z.preprocess(emptyToUndefined, z.string().optional()),
  GOOGLE_CALLBACK_URL: z
    .string()
    .default("http://localhost:8000/api/auth/google/callback"),
  FRONTEND_AUTH_CALLBACK_URL: z
    .string()
    .default("http://localhost:3000/auth/callback"),
  DEFAULT_AI_PROVIDER: z.enum(["gemini", "groq", "openai"]).default("gemini"),
  GEMINI_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  GEMINI_MODEL: z.string().default("gemini-3-flash-preview"),
  GROQ_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  GROQ_MODEL: z.string().default("openai/gpt-oss-120b"),
  OPENAI_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),
  PUBLIC_BACKEND_URL: z.string().default("http://localhost:8000"),
  CLOUDFLARE_ACCOUNT_ID: z.preprocess(emptyToUndefined, z.string().optional()),
  CLOUDFLARE_API_TOKEN: z.preprocess(emptyToUndefined, z.string().optional()),
  HUGGINGFACE_API_TOKEN: z.preprocess(emptyToUndefined, z.string().optional()),
  GEMINI_IMAGE_MODEL: z.string().default("gemini-3.1-flash-image-preview"),
  ACTIVEPIECES_BASE_URL: z.preprocess(emptyToUndefined, z.string().optional()),
  ACTIVEPIECES_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  ACTIVEPIECES_WEBHOOK_URL: z.preprocess(emptyToUndefined, z.string().optional()),
  ACTIVEPIECES_CALENDAR_WEBHOOK_URL: z.preprocess(emptyToUndefined, z.string().optional()),
  ACTIVEPIECES_TODO_WEBHOOK_URL: z.preprocess(emptyToUndefined, z.string().optional()),
  ACTIVEPIECES_GMAIL_WEBHOOK_URL: z.preprocess(emptyToUndefined, z.string().optional()),
});

export const env = envSchema.parse(process.env);
