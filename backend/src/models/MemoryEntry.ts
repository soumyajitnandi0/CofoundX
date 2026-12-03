import mongoose, { type Document, Schema } from "mongoose";

export type MemoryEntryType =
  | "fact"
  | "decision"
  | "experiment"
  | "customer"
  | "metric"
  | "interaction";

export type SourceModality = "text" | "voice" | "image" | "document" | "url";

export interface IMemoryEntry extends Document {
  companyId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  title: string;
  content: string;
  entryType: MemoryEntryType;
  modality: SourceModality;
  sourceReference?: string;
  conversationId?: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

const memoryEntrySchema = new Schema<IMemoryEntry>(
  {
    companyId: {
      type: Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    entryType: {
      type: String,
      enum: ["fact", "decision", "experiment", "customer", "metric", "interaction"],
      required: true,
      index: true,
    },
    modality: {
      type: String,
      enum: ["text", "voice", "image", "document", "url"],
      required: true,
      index: true,
    },
    sourceReference: { type: String, trim: true },
    conversationId: { type: String },
    tags: { type: [String], default: [] },
  },
  { timestamps: true }
);

memoryEntrySchema.index({ title: "text", content: "text", tags: "text" });

export const MemoryEntryModel =
  (mongoose.models.MemoryEntry as mongoose.Model<IMemoryEntry>) ||
  mongoose.model<IMemoryEntry>("MemoryEntry", memoryEntrySchema);
