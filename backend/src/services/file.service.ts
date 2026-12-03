import mongoose from "mongoose";
import { AppError } from "../middleware/error-handler.js";
import { FileUploadModel, type IFileUpload } from "../models/FileUpload.js";
import type { MemoryEntryType, SourceModality } from "../models/MemoryEntry.js";
import { aiProviders } from "./ai/providers.js";
import { createMemoryEntry } from "./memory.service.js";

export interface UploadIntakeInput {
  companyId: mongoose.Types.ObjectId | string;
  uploadedBy: mongoose.Types.ObjectId | string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  modality: SourceModality;
  base64Content?: string;
  sourceUrl?: string;
}

export async function ingestFileForReview(
  input: UploadIntakeInput
): Promise<IFileUpload> {
  let extractedText = "";
  let summary = "";
  let suggestedEntryType: MemoryEntryType = "fact";

  if (input.modality === "voice" && input.base64Content) {
    extractedText = await aiProviders.stt.transcribeAudio(
      input.base64Content,
      input.mimeType
    );
    summary = `Voice debrief received (${input.fileName}). Review transcription before adding to Company Memory.`;
    suggestedEntryType = "customer";
  } else if (input.modality === "url") {
    const url = input.sourceUrl || input.fileName;
    extractedText = `Source URL captured: ${url}\n\n[Review & summarize key competitive or market takeaways before confirming into Company Memory.]`;
    summary = `URL reference queued for founder review (${url}).`;
    suggestedEntryType = "fact";
  } else if (
    input.base64Content &&
    /^(text\/|application\/(json|csv))|\.(txt|md|csv|json)$/i.test(
      `${input.mimeType} ${input.fileName}`
    )
  ) {
    const decoded = Buffer.from(input.base64Content, "base64")
      .toString("utf-8")
      .trim();
    extractedText = decoded.slice(0, 8000) || `Uploaded ${input.fileName}`;
    summary = `Decoded text content from ${input.fileName} (${extractedText.length} chars). Review before saving.`;
    suggestedEntryType = input.fileName.toLowerCase().includes("metric")
      ? "metric"
      : "fact";
  } else {
    extractedText = `Uploaded ${input.modality} asset: ${input.fileName} (${input.sizeBytes} bytes).\n\n[Connect OCR/PDF parser in the next AI setup phase for automatic full-text extraction, or edit notes manually before confirming.]`;
    summary = `${input.fileName} stored as draft awaiting founder confirmation.`;
  }

  return FileUploadModel.create({
    companyId: input.companyId,
    uploadedBy: input.uploadedBy,
    fileName: input.fileName,
    mimeType: input.mimeType,
    sizeBytes: input.sizeBytes,
    modality: input.modality,
    sourceUrl: input.sourceUrl,
    extractedText,
    summary,
    suggestedTitle: input.fileName.replace(/\.[^.]+$/, ""),
    suggestedEntryType,
    status: "ready_for_review",
  });
}

export async function confirmUploadToMemory(
  companyId: mongoose.Types.ObjectId | string,
  userId: mongoose.Types.ObjectId | string,
  uploadId: string,
  edits: {
    title?: string;
    extractedText?: string;
    entryType?: MemoryEntryType;
  }
) {
  if (!mongoose.Types.ObjectId.isValid(uploadId)) {
    throw new AppError(404, "UPLOAD_NOT_FOUND", "File upload draft not found.");
  }
  const upload = await FileUploadModel.findOne({ _id: uploadId, companyId });
  if (!upload) {
    throw new AppError(404, "UPLOAD_NOT_FOUND", "File upload draft not found.");
  }

  const memory = await createMemoryEntry({
    companyId,
    createdBy: userId,
    title: edits.title?.trim() || upload.suggestedTitle,
    content: edits.extractedText?.trim() || upload.extractedText,
    entryType: edits.entryType ?? upload.suggestedEntryType,
    modality: upload.modality,
    sourceReference: upload.sourceUrl || upload.fileName,
    tags: ["confirmed-upload", upload.modality],
  });

  upload.status = "confirmed";
  upload.confirmedMemoryId = memory._id;
  await upload.save();

  return { upload, memory };
}

export async function discardUpload(
  companyId: mongoose.Types.ObjectId | string,
  uploadId: string
): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(uploadId)) {
    throw new AppError(404, "UPLOAD_NOT_FOUND", "File upload draft not found.");
  }
  const deleted = await FileUploadModel.findOneAndUpdate(
    { _id: uploadId, companyId },
    { $set: { status: "discarded" } },
    { new: true }
  );
  if (!deleted) {
    throw new AppError(404, "UPLOAD_NOT_FOUND", "File upload draft not found.");
  }
}
