import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/error-handler.js";
import { agentsRouter } from "./routes/agents.routes.js";
import { authRouter } from "./routes/auth.routes.js";
import { aiRouter } from "./routes/ai.routes.js";
import { automationRouter } from "./routes/automation.routes.js";
import { buddyRouter } from "./routes/buddy.routes.js";
import { chatRouter } from "./routes/chat.routes.js";
import { companyRouter } from "./routes/company.routes.js";
import { executiveRouter } from "./routes/executive.routes.js";
import { fileRouter } from "./routes/file.routes.js";
import { healthRouter } from "./routes/health.routes.js";
import { memoryRouter } from "./routes/memory.routes.js";
import { GENERATED_POSTERS_DIR } from "./services/ai/image-provider.js";

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );
  app.use("/generated-posters", express.static(GENERATED_POSTERS_DIR));
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: "25mb" }));

  // Health & PRD-compatible root aliases
  app.use("/health", healthRouter);
  app.use("/api/health", healthRouter);

  app.use("/api/auth", authRouter);
  app.use("/api/ai", aiRouter);
  app.use("/api/automations", automationRouter);
  app.use("/api/companies", companyRouter);
  app.use("/api/memory", memoryRouter);
  app.use("/api/files", fileRouter);
  app.use("/api/chat", chatRouter);
  app.use("/api/executives", executiveRouter);
  app.use("/api/buddy", buddyRouter);
  app.use("/api/agents", agentsRouter);

  // Dashboard shortcut
  app.use("/api/dashboard", (req, res, next) => {
    req.url = "/dashboard";
    companyRouter(req, res, next);
  });

  // PRD-aligned root route aliases (/chat, /files, /executives/:role)
  app.use("/chat", chatRouter);
  app.use("/files", fileRouter);
  app.use("/executives", executiveRouter);

  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: "Endpoint not found.",
      },
    });
  });

  app.use(errorHandler);
  return app;
}
