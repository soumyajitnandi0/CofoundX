import mongoose, { type Document, Schema } from "mongoose";

export type AgentName =
  | "buddy"
  | "ceo"
  | "cfo"
  | "cto"
  | "cpo"
  | "cmo"
  | "designer"
  // Department agents — the operators that actually do the work.
  | "marketing"
  | "sales"
  | "research"
  | "operations";

export interface IAgentTaskRecord {
  taskId: string;
  fromAgent: AgentName;
  toAgent: AgentName;
  instruction: string;
  rationale: string;
  status: "queued" | "running" | "completed" | "failed";
  outputSummary: string;
  payload?: Record<string, unknown>;
  startedAt: Date;
  completedAt?: Date;
}

export interface IAgentRun extends Document {
  companyId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  userUtterance: string;
  sourceModality: "voice" | "text";
  detectedIntent: string;
  primaryAgent: AgentName;
  status:
    | "running"
    | "pending_founder_approval"
    | "approved"
    | "rejected"
    | "completed"
    | "failed";
  buddySpeechReply: string;
  aiProvider?: string;
  modelUsed?: string;
  delegatedTasks: IAgentTaskRecord[];
  campaignId?: mongoose.Types.ObjectId;
  founderNotes?: string;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const agentTaskSchema = new Schema<IAgentTaskRecord>(
  {
    taskId: { type: String, required: true },
    fromAgent: { type: String, required: true },
    toAgent: { type: String, required: true },
    instruction: { type: String, required: true },
    rationale: { type: String, required: true },
    status: {
      type: String,
      enum: ["queued", "running", "completed", "failed"],
      required: true,
    },
    outputSummary: { type: String, default: "" },
    payload: { type: Schema.Types.Mixed },
    startedAt: { type: Date, required: true },
    completedAt: { type: Date },
  },
  { _id: false }
);

const agentRunSchema = new Schema<IAgentRun>(
  {
    companyId: {
      type: Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    userUtterance: { type: String, required: true },
    sourceModality: { type: String, enum: ["voice", "text"], default: "text" },
    detectedIntent: { type: String, required: true },
    primaryAgent: { type: String, required: true },
    status: {
      type: String,
      enum: [
        "running",
        "pending_founder_approval",
        "approved",
        "rejected",
        "completed",
        "failed",
      ],
      default: "running",
    },
    buddySpeechReply: { type: String, required: true },
    aiProvider: { type: String },
    modelUsed: { type: String },
    delegatedTasks: { type: [agentTaskSchema], default: [] },
    campaignId: { type: Schema.Types.ObjectId, ref: "CampaignAsset" },
    founderNotes: { type: String },
    approvedAt: { type: Date },
  },
  { timestamps: true }
);

export const AgentRunModel =
  (mongoose.models.AgentRun as mongoose.Model<IAgentRun>) ||
  mongoose.model<IAgentRun>("AgentRun", agentRunSchema);
