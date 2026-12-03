import { Router } from "express";
import mongoose from "mongoose";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  const dbStateMap: Record<number, string> = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  res.json({
    status: "ok",
    service: "cofoundx-nodejs-backend",
    version: "0.1.0",
    database: dbStateMap[mongoose.connection.readyState] ?? "unknown",
    timestamp: new Date().toISOString(),
  });
});
