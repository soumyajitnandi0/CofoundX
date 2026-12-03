import mongoose from "mongoose";
import { AppError } from "../middleware/error-handler.js";
import {
  type IMemoryEntry,
  MemoryEntryModel,
  type MemoryEntryType,
  type SourceModality,
} from "../models/MemoryEntry.js";

export interface CreateMemoryInput {
  companyId: mongoose.Types.ObjectId | string;
  createdBy: mongoose.Types.ObjectId | string;
  title: string;
  content: string;
  entryType: MemoryEntryType;
  modality: SourceModality;
  sourceReference?: string;
  conversationId?: string;
  tags?: string[];
}

export async function createMemoryEntry(
  input: CreateMemoryInput
): Promise<IMemoryEntry> {
  return MemoryEntryModel.create({
    companyId: input.companyId,
    createdBy: input.createdBy,
    title: input.title,
    content: input.content,
    entryType: input.entryType,
    modality: input.modality,
    sourceReference: input.sourceReference,
    conversationId: input.conversationId,
    tags: input.tags ?? [],
  });
}

export async function listMemoryEntries(
  companyId: mongoose.Types.ObjectId | string,
  filters: {
    search?: string;
    entryType?: string;
    modality?: string;
    days?: number;
  }
): Promise<IMemoryEntry[]> {
  const query: Record<string, unknown> = { companyId };

  if (filters.entryType && filters.entryType !== "all") {
    query.entryType = filters.entryType;
  }
  if (filters.modality && filters.modality !== "all") {
    query.modality = filters.modality;
  }
  if (filters.days && filters.days > 0) {
    query.createdAt = {
      $gte: new Date(Date.now() - filters.days * 24 * 60 * 60 * 1000),
    };
  }
  if (filters.search && filters.search.trim()) {
    const escaped = filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    query.$or = [{ title: regex }, { content: regex }, { tags: regex }];
  }

  return MemoryEntryModel.find(query).sort({ createdAt: -1 }).limit(100);
}

export async function updateMemoryEntry(
  companyId: mongoose.Types.ObjectId | string,
  memoryId: string,
  patch: { title?: string; content?: string; entryType?: MemoryEntryType; tags?: string[] }
): Promise<IMemoryEntry> {
  if (!mongoose.Types.ObjectId.isValid(memoryId)) {
    throw new AppError(404, "MEMORY_NOT_FOUND", "Memory entry not found.");
  }
  const updated = await MemoryEntryModel.findOneAndUpdate(
    { _id: memoryId, companyId },
    { $set: patch },
    { new: true }
  );
  if (!updated) {
    throw new AppError(404, "MEMORY_NOT_FOUND", "Memory entry not found.");
  }
  return updated;
}

export async function deleteMemoryEntry(
  companyId: mongoose.Types.ObjectId | string,
  memoryId: string
): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(memoryId)) {
    throw new AppError(404, "MEMORY_NOT_FOUND", "Memory entry not found.");
  }
  const deleted = await MemoryEntryModel.findOneAndDelete({
    _id: memoryId,
    companyId,
  });
  if (!deleted) {
    throw new AppError(404, "MEMORY_NOT_FOUND", "Memory entry not found.");
  }
}

export async function retrieveRelevantMemory(
  companyId: mongoose.Types.ObjectId | string,
  queryText: string,
  limit = 5
): Promise<{ entry: IMemoryEntry; score: number }[]> {
  const allEntries = await MemoryEntryModel.find({ companyId })
    .sort({ createdAt: -1 })
    .limit(100);

  const tokens = queryText
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);

  if (tokens.length === 0) {
    return allEntries.slice(0, limit).map((entry) => ({ entry, score: 0.7 }));
  }

  const scored = allEntries
    .map((entry) => {
      const haystack = `${entry.title} ${entry.content} ${entry.tags.join(" ")}`.toLowerCase();
      let hits = 0;
      for (const token of tokens) {
        if (haystack.includes(token)) hits += 1;
      }
      const score = hits > 0 ? Math.min(0.98, 0.55 + hits * 0.1) : 0;
      return { entry, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored;
}
