import mongoose, { type Document, Schema } from "mongoose";

export interface IPosterAsset {
  posterId: string;
  title: string;
  format: "instagram_square_1080" | "instagram_story_1080x1920" | "email_banner_1200x628";
  headline: string;
  subheadline: string;
  ctaText: string;
  palette: {
    background: string;
    accent: string;
    text: string;
  };
  imagePrompt: string;
  imageUrl?: string;
  imageProvider?: string;
  svgMarkup: string;
}

export interface ICampaignAsset extends Document {
  companyId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  agentRunId?: mongoose.Types.ObjectId;
  campaignName: string;
  objective: string;
  targetAudience: string;
  channels: ("instagram" | "gmail" | "linkedin")[];
  budgetGuardrailUsd: number;
  instagramDrafts: {
    postType: "carousel" | "reel_script" | "single_poster";
    caption: string;
    hashtags: string[];
    postingWindow: string;
  }[];
  gmailDrafts: {
    subject: string;
    preheader: string;
    bodyText: string;
    audienceSegment: string;
  }[];
  posters: IPosterAsset[];
  approvalStatus: "pending_founder_approval" | "approved" | "rejected";
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const campaignAssetSchema = new Schema<ICampaignAsset>(
  {
    companyId: {
      type: Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    agentRunId: { type: Schema.Types.ObjectId, ref: "AgentRun" },
    campaignName: { type: String, required: true },
    objective: { type: String, required: true },
    targetAudience: { type: String, required: true },
    channels: { type: [String], default: ["instagram", "gmail"] },
    budgetGuardrailUsd: { type: Number, default: 0 },
    instagramDrafts: { type: Schema.Types.Mixed, default: [] },
    gmailDrafts: { type: Schema.Types.Mixed, default: [] },
    posters: { type: Schema.Types.Mixed, default: [] },
    approvalStatus: {
      type: String,
      enum: ["pending_founder_approval", "approved", "rejected"],
      default: "pending_founder_approval",
    },
    approvedAt: { type: Date },
  },
  { timestamps: true }
);

export const CampaignAssetModel =
  (mongoose.models.CampaignAsset as mongoose.Model<ICampaignAsset>) ||
  mongoose.model<ICampaignAsset>("CampaignAsset", campaignAssetSchema);
