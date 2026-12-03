import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { signAuthToken } from "../middleware/auth.js";
import { AppError } from "../middleware/error-handler.js";
import { type IUser, UserModel } from "../models/User.js";

export interface SignupInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface VerifiedGoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture?: string;
}

function formatUserResponse(user: IUser) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    authProvider: user.authProvider,
    avatarUrl: user.avatarUrl ?? null,
    emailVerified: user.emailVerified,
    onboardingCompleted: user.onboardingCompleted,
    preferredAiProvider: user.preferredAiProvider ?? "gemini",
    activeCompanyId: user.activeCompanyId?.toString() ?? null,
  };
}

function createGoogleOAuthClient(): OAuth2Client {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AppError(
      503,
      "GOOGLE_AUTH_NOT_CONFIGURED",
      "Google OAuth is not configured on the server. Set GOOGLE_CLIENT_ID in backend/.env."
    );
  }
  return new OAuth2Client(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_CALLBACK_URL
  );
}

export async function verifyGoogleIdTokenWithGoogle(
  idToken: string
): Promise<VerifiedGoogleProfile> {
  const client = createGoogleOAuthClient();
  let ticket;
  try {
    ticket = await client.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
  } catch {
    throw new AppError(
      401,
      "INVALID_GOOGLE_TOKEN",
      "Could not verify Google ID token."
    );
  }

  const payload = ticket.getPayload();
  if (!payload || !payload.sub || !payload.email) {
    throw new AppError(
      401,
      "INVALID_GOOGLE_PAYLOAD",
      "Google ID token payload is missing required identity fields."
    );
  }

  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    emailVerified: Boolean(payload.email_verified),
    name: payload.name || payload.email.split("@")[0],
    picture: payload.picture,
  };
}

export async function signupUser(input: SignupInput) {
  const email = input.email.toLowerCase().trim();
  const existing = await UserModel.findOne({ email });
  if (existing) {
    throw new AppError(
      409,
      "EMAIL_ALREADY_EXISTS",
      "An account with this email already exists."
    );
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const user = await UserModel.create({
    name: input.name.trim(),
    email,
    passwordHash,
    authProvider: "local",
    emailVerified: false,
    onboardingCompleted: false,
  });

  const token = signAuthToken(user._id.toString(), user.email);
  return {
    token,
    user: formatUserResponse(user),
  };
}

export async function loginUser(input: LoginInput) {
  const email = input.email.toLowerCase().trim();
  const user = await UserModel.findOne({ email });
  if (!user) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }

  if (!user.passwordHash) {
    throw new AppError(
      400,
      "USE_GOOGLE_LOGIN",
      "This account was created with Google Sign-In. Please continue with Google."
    );
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }

  const token = signAuthToken(user._id.toString(), user.email);
  return {
    token,
    user: formatUserResponse(user),
  };
}

export async function authenticateWithGoogleIdToken(
  idToken: string,
  verifier: (token: string) => Promise<VerifiedGoogleProfile> = verifyGoogleIdTokenWithGoogle
) {
  const profile = await verifier(idToken);
  if (!profile.emailVerified) {
    throw new AppError(
      403,
      "GOOGLE_EMAIL_UNVERIFIED",
      "Your Google account email must be verified before signing in."
    );
  }

  const email = profile.email.toLowerCase().trim();

  let user = await UserModel.findOne({
    $or: [{ googleId: profile.sub }, { email }],
  });

  if (!user) {
    user = await UserModel.create({
      name: profile.name.trim(),
      email,
      authProvider: "google",
      googleId: profile.sub,
      avatarUrl: profile.picture,
      emailVerified: true,
      onboardingCompleted: false,
    });
  } else {
    let changed = false;
    if (!user.googleId) {
      user.googleId = profile.sub;
      changed = true;
    }
    if (profile.picture && user.avatarUrl !== profile.picture) {
      user.avatarUrl = profile.picture;
      changed = true;
    }
    if (!user.emailVerified) {
      user.emailVerified = true;
      changed = true;
    }
    if (changed) {
      await user.save();
    }
  }

  const token = signAuthToken(user._id.toString(), user.email);
  return {
    token,
    user: formatUserResponse(user),
  };
}

export function getGoogleAuthUrl(): { url: string; state: string } {
  const client = createGoogleOAuthClient();
  if (!env.GOOGLE_CLIENT_SECRET) {
    throw new AppError(
      503,
      "GOOGLE_AUTH_NOT_CONFIGURED",
      "GOOGLE_CLIENT_SECRET is required for the OAuth redirect flow."
    );
  }

  const state = jwt.sign({ purpose: "google_oauth_state" }, env.JWT_SECRET, {
    expiresIn: "10m",
  });

  const url = client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: ["openid", "email", "profile"],
    state,
  });

  return { url, state };
}

export function verifyGoogleOAuthState(state: string): void {
  try {
    const decoded = jwt.verify(state, env.JWT_SECRET) as { purpose?: string };
    if (decoded.purpose !== "google_oauth_state") {
      throw new Error("Invalid purpose");
    }
  } catch {
    throw new AppError(
      400,
      "INVALID_OAUTH_STATE",
      "Google OAuth state parameter is invalid or expired."
    );
  }
}

export async function handleGoogleOAuthCallback(code: string, state: string) {
  verifyGoogleOAuthState(state);

  const client = createGoogleOAuthClient();
  if (!env.GOOGLE_CLIENT_SECRET) {
    throw new AppError(
      503,
      "GOOGLE_AUTH_NOT_CONFIGURED",
      "GOOGLE_CLIENT_SECRET is required for the OAuth callback."
    );
  }

  const { tokens } = await client.getToken(code);
  if (!tokens.id_token) {
    throw new AppError(
      401,
      "GOOGLE_ID_TOKEN_MISSING",
      "Google OAuth response did not include an id_token."
    );
  }

  return authenticateWithGoogleIdToken(tokens.id_token);
}

export async function getUserProfile(userId: string) {
  const user = await UserModel.findById(userId).select("-passwordHash");
  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "User account not found.");
  }
  return formatUserResponse(user);
}
