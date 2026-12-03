import mongoose from "mongoose";
import { env } from "../config/env.js";
import { AppError } from "../middleware/error-handler.js";
import { ChatConversationModel } from "../models/ChatConversation.js";
import type { ICompany } from "../models/Company.js";
import {
  type AiProviderId,
  generateJsonWithAiProvider,
} from "./ai/providers.js";
import { retrieveRelevantMemory } from "./memory.service.js";

function inferRole(message: string, requestedRole: string): string {
  if (requestedRole && requestedRole !== "auto") return requestedRole.toLowerCase();
  const lower = message.toLowerCase();
  if (/(runway|burn|mrr|pricing|budget|cash|cfo)/.test(lower)) return "cfo";
  if (/(architecture|api|database|tech|engineering|cto)/.test(lower)) return "cto";
  if (/(product|onboarding|ux|retention|roadmap|cpo)/.test(lower)) return "cpo";
  if (/(marketing|campaign|instagram|gmail|poster|brand|cmo)/.test(lower))
    return "cmo";
  return "ceo";
}

export async function processCoFounderChat(params: {
  company: ICompany;
  userId: string;
  conversationId?: string;
  message: string;
  role: string;
  aiProvider?: AiProviderId;
}) {
  const roleUsed = inferRole(params.message, params.role);
  const retrieved = await retrieveRelevantMemory(
    params.company._id,
    params.message,
    4
  );

  const groundingStatus =
    retrieved.length >= 2
      ? "grounded"
      : retrieved.length === 1
      ? "partial"
      : "insufficient";

  const citations = retrieved.map(({ entry, score }) => ({
    memoryId: entry._id.toString(),
    title: entry.title,
    entryType: entry.entryType,
    modality: entry.modality,
    excerpt: entry.content.slice(0, 140),
    relevanceScore: score,
  }));

  let conversation =
    params.conversationId &&
    mongoose.Types.ObjectId.isValid(params.conversationId)
      ? await ChatConversationModel.findOne({
          _id: params.conversationId,
          companyId: params.company._id,
        })
      : null;

  if (!conversation) {
    conversation = await ChatConversationModel.create({
      companyId: params.company._id,
      userId: params.userId,
      title:
        params.message.slice(0, 56) + (params.message.length > 56 ? "..." : ""),
      defaultRole: roleUsed,
      messages: [],
    });
  }

  const now = new Date();
  const founderMsgId = `msg-f-${Date.now()}`;
  const assistantMsgId = `msg-a-${Date.now() + 1}`;

  const memoryContextBlock =
    retrieved.length > 0
      ? retrieved
          .map(
            ({ entry }, i) =>
              `[M${i + 1}] (${entry.entryType}/${entry.modality}) ${entry.title}: ${entry.content.slice(0, 320)}`
          )
          .join("\n")
      : "No matching memory entries stored yet.";

  let directAnswer =
    retrieved.length > 0
      ? `[${roleUsed.toUpperCase()}] Based on ${params.company.name}'s stored memory (${retrieved.length} matching source${retrieved.length === 1 ? "" : "s"}), prioritize actions anchored in "${retrieved[0].entry.title}".`
      : `I don't have enough verified company memory for ${params.company.name} on this topic yet. Add supporting facts, metrics, or documents first.`;

  let assistantStructured: {
    directAnswer: string;
    keyRecommendation?: string;
    reasoning: string[];
    risksAndTradeoffs: string[];
    suggestedNextSteps: string[];
    supportingContextSummary: string;
    missingContextPrompt?: string;
  } = {
    directAnswer,
    keyRecommendation:
      retrieved.length > 0
        ? `Validate next steps against "${retrieved[0].entry.title}" before committing budget or engineering scope.`
        : undefined,
    reasoning: retrieved.map(
      ({ entry }) => `Context from "${entry.title}": ${entry.content.slice(0, 180)}`
    ),
    risksAndTradeoffs: [
      "Deterministic fallback used when external AI provider is unreachable.",
    ],
    suggestedNextSteps:
      retrieved.length > 0
        ? [
            "Review cited company memory entries.",
            "Use Buddy if you want to delegate execution tasks to specialist agents.",
          ]
        : ["Upload a document or add a Company Memory entry with relevant data."],
    supportingContextSummary:
      retrieved.length > 0
        ? `Retrieved ${retrieved.length} memory entries from MongoDB.`
        : "No matching memory entries found.",
    missingContextPrompt:
      groundingStatus !== "grounded"
        ? "Provide additional company metrics, customer feedback, or files to strengthen grounding."
        : undefined,
  };

  let providerUsed: string = "deterministic-fallback";
  let modelUsed: string | undefined;

  const aiReply = await generateJsonWithAiProvider<{
    directAnswer?: string;
    keyRecommendation?: string;
    reasoning?: string[];
    risksAndTradeoffs?: string[];
    suggestedNextSteps?: string[];
    missingContextPrompt?: string;
  }>({
    provider: params.aiProvider,
    systemPrompt: `You are CofoundX's ${roleUsed.toUpperCase()} AI Co-Founder advisor for "${params.company.name}" (${params.company.sector}, stage: ${params.company.stage}).
Be concrete, concise, founder-oriented, and strictly grounded in the company facts and memory below. Never fabricate revenue, user counts, or metrics not provided.
Respond strictly as valid JSON.`,
    userPrompt: `Company Description: ${params.company.description}
Target Audience: ${params.company.targetAudience || "Not recorded"}
Recorded Metrics: ${JSON.stringify(params.company.metrics ?? {})}
Retrieved Company Memory:
${memoryContextBlock}

Founder Question: "${params.message}"

Return JSON:
{
  "directAnswer": string,
  "keyRecommendation": string,
  "reasoning": string[],
  "risksAndTradeoffs": string[],
  "suggestedNextSteps": string[],
  "missingContextPrompt": string | null
}`,
    temperature: 0.35,
  });

  if (aiReply && aiReply.data.directAnswer) {
    providerUsed = aiReply.providerUsed;
    modelUsed = aiReply.modelUsed;
    directAnswer = aiReply.data.directAnswer;
    assistantStructured = {
      directAnswer: aiReply.data.directAnswer,
      keyRecommendation: aiReply.data.keyRecommendation,
      reasoning: Array.isArray(aiReply.data.reasoning)
        ? aiReply.data.reasoning
        : assistantStructured.reasoning,
      risksAndTradeoffs: Array.isArray(aiReply.data.risksAndTradeoffs)
        ? aiReply.data.risksAndTradeoffs
        : [],
      suggestedNextSteps: Array.isArray(aiReply.data.suggestedNextSteps)
        ? aiReply.data.suggestedNextSteps
        : assistantStructured.suggestedNextSteps,
      supportingContextSummary: `${
        retrieved.length > 0
          ? `Retrieved ${retrieved.length} memory entries from MongoDB.`
          : "No matching memory entries."
      } Powered by ${aiReply.providerUsed.toUpperCase()} (${aiReply.modelUsed}).`,
      missingContextPrompt:
        aiReply.data.missingContextPrompt ||
        (groundingStatus !== "grounded"
          ? assistantStructured.missingContextPrompt
          : undefined),
    };
  } else if (env.NODE_ENV !== "test") {
    throw new AppError(
      502,
      "AI_GENERATION_FAILED",
      "Gemini, Groq and OpenAI all failed to generate a live Co-Founder response. Verify your API keys or switch providers."
    );
  }

  conversation.messages.push(
    {
      messageId: founderMsgId,
      sender: "founder",
      content: params.message,
      createdAt: now,
    },
    {
      messageId: assistantMsgId,
      sender: "assistant",
      roleUsed,
      content: directAnswer,
      structured: assistantStructured,
      groundingStatus,
      citations,
      createdAt: new Date(now.getTime() + 1),
    }
  );
  conversation.markModified("messages");
  await conversation.save();

  return {
    conversationId: conversation._id.toString(),
    messageId: assistantMsgId,
    roleUsed,
    content: directAnswer,
    structured: assistantStructured,
    groundingStatus,
    citations,
    providerUsed,
    modelUsed,
    createdAt: now.toISOString(),
  };
}
