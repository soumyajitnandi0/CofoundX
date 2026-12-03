import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { type AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/error-handler.js";
import { validateBody } from "../middleware/validate.js";
import {
  authenticateWithGoogleIdToken,
  getGoogleAuthUrl,
  getUserProfile,
  handleGoogleOAuthCallback,
  loginUser,
  signupUser,
} from "../services/auth.service.js";

export const authRouter = Router();

const signupSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

const googleTokenSchema = z.object({
  idToken: z.string().min(10, "Google idToken is required"),
});

authRouter.post("/signup", validateBody(signupSchema), async (req, res) => {
  const result = await signupUser(req.body);
  res.status(201).json(result);
});

authRouter.post("/login", validateBody(loginSchema), async (req, res) => {
  const result = await loginUser(req.body);
  res.json(result);
});

// Flow A: Frontend passes Google Sign-In ID token directly
authRouter.post(
  "/google",
  validateBody(googleTokenSchema),
  async (req, res) => {
    const result = await authenticateWithGoogleIdToken(req.body.idToken);
    res.json(result);
  }
);

// Flow B: Server-side Google OAuth 2.0 Authorization Code URL & Callback
authRouter.get("/google/url", (_req, res) => {
  const { url } = getGoogleAuthUrl();
  res.json({ url });
});

authRouter.get("/google/callback", async (req, res) => {
  const code = typeof req.query.code === "string" ? req.query.code : "";
  const state = typeof req.query.state === "string" ? req.query.state : "";
  if (!code || !state) {
    throw new AppError(
      400,
      "MISSING_OAUTH_PARAMS",
      "Both code and state query parameters are required."
    );
  }

  const result = await handleGoogleOAuthCallback(code, state);

  if (
    req.query.format === "json" ||
    req.headers.accept?.includes("application/json")
  ) {
    res.json(result);
    return;
  }

  const redirectUrl = new URL(env.FRONTEND_AUTH_CALLBACK_URL);
  redirectUrl.searchParams.set("token", result.token);
  redirectUrl.searchParams.set(
    "onboardingCompleted",
    String(result.user.onboardingCompleted)
  );
  res.redirect(redirectUrl.toString());
});

authRouter.get("/me", requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = await getUserProfile(req.userId!);
  res.json({ user });
});
