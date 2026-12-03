import mongoose, { type Document, Schema } from "mongoose";

export interface IChatMessageItem {
  messageId: string;
  sender: "founder" | "assistant";
  roleUsed?: string;
  content: string;
  structured?: {
    directAnswer: string;
    keyRecommendation?: string;
    reasoning?: string[];
    risksAndTradeoffs?: string[];
    suggestedNextSteps?: string[];
    supportingContextSummary?: string;
    missingContextPrompt?: string;
  };
  groundingStatus?: "grounded" | "partial" | "insufficient" | "processing" | "failed";
  citations?: {
    memoryId: string;
    title: string;
    entryType: string;
    modality: string;
    excerpt: string;
    relevanceScore?: number;
  }[];
  createdAt: Date;
}

export interface IChatConversation extends Document {
  companyId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  title: string;
  defaultRole: string;
  messages: IChatMessageItem[];
  createdAt: Date;
  updatedAt: Date;
}

const citationSchema = new Schema(
  {
    memoryId: { type: String, required: true },
    title: { type: String, required: true },
    entryType: { type: String, required: true },
    modality: { type: String, required: true },
    excerpt: { type: String, required: true },
    relevanceScore: { type: Number },
  },
  { _id: false }
);

const chatMessageSchema = new Schema<IChatMessageItem>(
  {
    messageId: { type: String, required: true },
    sender: { type: String, enum: ["founder", "assistant"], required: true },
    roleUsed: { type: String },
    content: { type: String, required: true },
    structured: { type: Schema.Types.Mixed },
    groundingStatus: { type: String },
    citations: { type: [citationSchema], default: undefined },
    createdAt: { type: Date, required: true },
  },
  { _id: false }
);

const chatConversationSchema = new Schema<IChatConversation>(
  {
    companyId: {
      type: Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true },
    defaultRole: { type: String, default: "auto" },
    messages: { type: [chatMessageSchema], default: [] },
  },
  { timestamps: true }
);

export const ChatConversationModel =
  (mongoose.models.ChatConversation as mongoose.Model<IChatConversation>) ||
  mongoose.model<IChatConversation>("ChatConversation", chatConversationSchema);
