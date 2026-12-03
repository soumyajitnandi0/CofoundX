export const API_CONFIG = {
  baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000",
  defaultDemoMode: process.env.NEXT_PUBLIC_DEMO_MODE === "true",
  requestTimeoutMs: 45000,
  healthCheckTimeoutMs: 5000,
} as const;

/**
 * Frontend pre-submission attachment constraints.
 * These are configurable frontend defaults so oversized or unsupported
 * files are rejected cleanly before upload; adjust to match backend limits.
 */
export const UPLOAD_LIMITS = {
  maxFileSizeBytes: 15 * 1024 * 1024, // 15 MB configurable frontend default
  maxFilesPerMessage: 4,
  allowedExtensions: [
    ".pdf",
    ".txt",
    ".md",
    ".csv",
    ".docx",
    ".png",
    ".jpg",
    ".jpeg",
    ".webp",
    ".mp3",
    ".wav",
    ".m4a",
    ".webm",
    ".ogg",
  ],
  allowedMimePrefixes: ["image/", "audio/"],
  allowedExactMimeTypes: [
    "application/pdf",
    "text/plain",
    "text/markdown",
    "text/csv",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
} as const;
