import mongoose, { type Document, Schema } from "mongoose";

export type StartupStage =
  | "idea"
  | "validation"
  | "mvp"
  | "early_users"
  | "revenue"
  | "pmf"
  | "fundraising"
  | "growth";

export interface ICompany extends Document {
  ownerId: mongoose.Types.ObjectId;
  name: string;
  sector: string;
  website?: string;
  description: string;
  businessModel?: string;
  stage: StartupStage;
  problemStatement?: string;
  coreProduct?: string;
  targetAudience?: string;
  idealCustomerProfile?: string;
  valueProposition?: string;
  operatingNotes?: string;
  brandTone?: string;
  brandColors?: string[];
  metrics: {
    mrrUsd?: number;
    arrUsd?: number;
    payingCustomers?: number;
    activeUsers?: number;
    monthlyGrowthPercent?: number;
    runwayMonths?: number;
    burnRateUsd?: number;
  };
  connectedChannels: {
    instagramHandle?: string;
    gmailAddress?: string;
    linkedinUrl?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const companySchema = new Schema<ICompany>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    sector: { type: String, required: true, trim: true },
    website: { type: String, trim: true },
    description: { type: String, required: true, trim: true },
    businessModel: { type: String, default: "" },
    stage: {
      type: String,
      enum: [
        "idea",
        "validation",
        "mvp",
        "early_users",
        "revenue",
        "pmf",
        "fundraising",
        "growth",
      ],
      default: "idea",
    },
    problemStatement: { type: String, default: "" },
    coreProduct: { type: String, default: "" },
    targetAudience: { type: String, default: "" },
    idealCustomerProfile: { type: String, default: "" },
    valueProposition: { type: String, default: "" },
    operatingNotes: { type: String, default: "" },
    brandTone: { type: String, default: "Confident, direct, founder-led" },
    brandColors: {
      type: [String],
      default: ["#000000", "#f67adf", "#e0ef4a", "#504bef", "#fff4c4"],
    },
    metrics: {
      mrrUsd: { type: Number, min: 0 },
      arrUsd: { type: Number, min: 0 },
      payingCustomers: { type: Number, min: 0 },
      activeUsers: { type: Number, min: 0 },
      monthlyGrowthPercent: { type: Number, min: 0 },
      runwayMonths: { type: Number, min: 0 },
      burnRateUsd: { type: Number, min: 0 },
    },
    connectedChannels: {
      instagramHandle: { type: String, trim: true },
      gmailAddress: { type: String, trim: true },
      linkedinUrl: { type: String, trim: true },
    },
  },
  { timestamps: true }
);

export const CompanyModel =
  (mongoose.models.Company as mongoose.Model<ICompany>) ||
  mongoose.model<ICompany>("Company", companySchema);
