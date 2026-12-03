import mongoose, { type Document, Schema } from "mongoose";
import type { MemoryEntryType, SourceModality } from "./MemoryEntry.js";

export interface IFileUpload extends Document {
  companyId: mongoose.Types.ObjectId;
  uploadedBy: mongoose.Types.ObjectId;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  modality: SourceModality;
  sourceUrl?: string;
  extractedText: string;
  summary: string;
  suggestedTitle: string;
  suggestedEntryType: MemoryEntryType;
  status: "ready_for_review" | "confirmed" | "discarded";
  confirmedMemoryId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const fileUploadSchema = new Schema<IFileUpload>(
  {
    companyId: {
      type: Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },
    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    fileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 0 },
    modality: {
      type: String,
      enum: ["text", "voice", "image", "document", "url"],
      required: true,
    },
    sourceUrl: { type: String },
    extractedText: { type: String, required: true },
    summary: { type: String, required: true },
    suggestedTitle: { type: String, required: true },
    suggestedEntryType: {
      type: String,
      enum: ["fact", "decision", "experiment", "customer", "metric", "interaction"],
      default: "fact",
    },
    status: {
      type: String,
      enum: ["ready_for_review", "confirmed", "discarded"],
      default: "ready_for_review",
    },
    confirmedMemoryId: { type: Schema.Types.ObjectId, ref: "MemoryEntry" },
  },
  { timestamps: true }
);

export const FileUploadModel =
  (mongoose.models.FileUpload as mongoose.Model<IFileUpload>) ||
  mongoose.model<IFileUpload>("FileUpload", fileUploadSchema);
