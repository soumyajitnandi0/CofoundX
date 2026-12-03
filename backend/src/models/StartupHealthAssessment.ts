import mongoose, { type Document, Schema } from "mongoose";

export interface IStartupHealthDimension {
  id: string;
  label: string;
  weight: number;
  score: number;
  rationale: string;
  evidenceRefs: string[];
}

export interface IStartupHealthSource {
  id: string;
  title: string;
  url: string;
  snippet: string;
  query: string;
}

export interface IStartupHealthMemoryEvidence {
  id: string;
  title: string;
  excerpt: string;
  entryType: string;
  createdAt: Date;
}

export interface IStartupHealthAssessment extends Document {
  companyId: mongoose.Types.ObjectId;
  score: number;
  status: "strong" | "moderate" | "attention";
  summary: string;
  marketFit: string;
  marketSize: string;
  scalability: string;
  profileSnapshot: Record<string, unknown>;
  confidence: number;
  dimensions: IStartupHealthDimension[];
  risks: string[];
  recommendations: string[];
  missingInformation: string[];
  sources: IStartupHealthSource[];
  memoryEvidence: IStartupHealthMemoryEvidence[];
  research: {
    completedAt: Date;
    queries: string[];
    available: boolean;
    error?: string;
  };
  providerUsed: string;
  modelUsed?: string;
  basedOnCompanyUpdatedAt: Date;
  basedOnMemoryUpdatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const dimensionSchema = new Schema<IStartupHealthDimension>(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    weight: { type: Number, required: true },
    score: { type: Number, required: true, min: 0, max: 100 },
    rationale: { type: String, required: true },
    evidenceRefs: { type: [String], default: [] },
  },
  { _id: false }
);

const sourceSchema = new Schema<IStartupHealthSource>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    url: { type: String, required: true },
    snippet: { type: String, default: "" },
    query: { type: String, default: "" },
  },
  { _id: false }
);

const memoryEvidenceSchema = new Schema<IStartupHealthMemoryEvidence>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    excerpt: { type: String, required: true },
    entryType: { type: String, required: true },
    createdAt: { type: Date, required: true },
  },
  { _id: false }
);

const assessmentSchema = new Schema<IStartupHealthAssessment>(
  {
    companyId: {
      type: Schema.Types.ObjectId,
      ref: "Company",
      required: true,
    },
    score: { type: Number, required: true, min: 0, max: 100 },
    status: { type: String, enum: ["strong", "moderate", "attention"], required: true },
    summary: { type: String, required: true },
    marketFit: { type: String, required: true },
    marketSize: { type: String, required: true },
    scalability: { type: String, required: true },
    profileSnapshot: { type: Schema.Types.Mixed, required: true },
    confidence: { type: Number, required: true, min: 0, max: 100 },
    dimensions: { type: [dimensionSchema], default: [] },
    risks: { type: [String], default: [] },
    recommendations: { type: [String], default: [] },
    missingInformation: { type: [String], default: [] },
    sources: { type: [sourceSchema], default: [] },
    memoryEvidence: { type: [memoryEvidenceSchema], default: [] },
    research: {
      completedAt: { type: Date, required: true },
      queries: { type: [String], default: [] },
      available: { type: Boolean, default: false },
      error: { type: String },
    },
    providerUsed: { type: String, required: true },
    modelUsed: { type: String },
    basedOnCompanyUpdatedAt: { type: Date, required: true },
    basedOnMemoryUpdatedAt: { type: Date },
  },
  { timestamps: true, autoIndex: false }
);

assessmentSchema.index({ companyId: 1, createdAt: -1 });

export const StartupHealthAssessmentModel =
  (mongoose.models.StartupHealthAssessment as mongoose.Model<IStartupHealthAssessment>) ||
  mongoose.model<IStartupHealthAssessment>("StartupHealthAssessment", assessmentSchema);
