import mongoose, { type Document, Schema } from "mongoose";

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash?: string;
  authProvider: "local" | "google";
  googleId?: string;
  avatarUrl?: string;
  emailVerified: boolean;
  onboardingCompleted: boolean;
  preferredAiProvider: "gemini" | "groq" | "openai";
  activeCompanyId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String },
    authProvider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },
    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },
    avatarUrl: { type: String },
    emailVerified: { type: Boolean, default: false },
    onboardingCompleted: { type: Boolean, default: false },
    preferredAiProvider: {
      type: String,
      enum: ["gemini", "groq", "openai"],
      default: "gemini",
    },
    activeCompanyId: { type: Schema.Types.ObjectId, ref: "Company" },
  },
  { timestamps: true }
);

export const UserModel =
  (mongoose.models.User as mongoose.Model<IUser>) ||
  mongoose.model<IUser>("User", userSchema);
