import mongoose, { type Document, Schema } from "mongoose";

export type AutomationTriggerEvent =
  | "campaign_approved"
  | "instagram_publish"
  | "gmail_send"
  | "google_calendar"
  | "todo_task"
  | "custom";

export interface IAutomationExecutionLog {
  executedAt: Date;
  event: string;
  campaignId?: string;
  ok: boolean;
  statusCode?: number;
  message: string;
}

export interface IAutomationIntegration extends Document {
  companyId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  name: string;
  provider: "activepieces";
  webhookUrl: string;
  triggerEvent: AutomationTriggerEvent;
  authHeaderName?: string;
  authHeaderValue?: string;
  enabled: boolean;
  autoTriggerOnApproval: boolean;
  lastTriggeredAt?: Date;
  lastStatus?: "success" | "failed";
  lastMessage?: string;
  recentLogs: IAutomationExecutionLog[];
  createdAt: Date;
  updatedAt: Date;
}

const executionLogSchema = new Schema<IAutomationExecutionLog>(
  {
    executedAt: { type: Date, required: true },
    event: { type: String, required: true },
    campaignId: { type: String },
    ok: { type: Boolean, required: true },
    statusCode: { type: Number },
    message: { type: String, required: true },
  },
  { _id: false }
);

const automationIntegrationSchema = new Schema<IAutomationIntegration>(
  {
    companyId: {
      type: Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true },
    provider: { type: String, enum: ["activepieces"], default: "activepieces" },
    webhookUrl: { type: String, required: true, trim: true },
    triggerEvent: {
      type: String,
      enum: [
        "campaign_approved",
        "instagram_publish",
        "gmail_send",
        "google_calendar",
        "todo_task",
        "custom",
      ],
      default: "campaign_approved",
    },
    authHeaderName: { type: String, trim: true },
    authHeaderValue: { type: String },
    enabled: { type: Boolean, default: true },
    autoTriggerOnApproval: { type: Boolean, default: true },
    lastTriggeredAt: { type: Date },
    lastStatus: { type: String, enum: ["success", "failed"] },
    lastMessage: { type: String },
    recentLogs: { type: [executionLogSchema], default: [] },
  },
  { timestamps: true }
);

export const AutomationIntegrationModel =
  (mongoose.models
    .AutomationIntegration as mongoose.Model<IAutomationIntegration>) ||
  mongoose.model<IAutomationIntegration>(
    "AutomationIntegration",
    automationIntegrationSchema
  );
