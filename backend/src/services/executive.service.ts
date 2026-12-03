import { env } from "../config/env.js";
import { AppError } from "../middleware/error-handler.js";
import type { ICompany } from "../models/Company.js";
import {
  type AiProviderId,
  generateJsonWithAiProvider,
} from "./ai/providers.js";
import { retrieveRelevantMemory } from "./memory.service.js";

export type ExecutiveRoleId = "ceo" | "cfo" | "cto" | "cpo" | "cmo";

export async function generateExecutiveSynthesis(
  company: ICompany,
  role: ExecutiveRoleId,
  focusPrompt?: string,
  aiProvider?: AiProviderId
) {
  const queryMap: Record<ExecutiveRoleId, string> = {
    ceo: "strategy positioning priorities bottleneck growth",
    cfo: "revenue mrr runway burn pricing costs",
    cto: "engineering architecture product build technical",
    cpo: "product user onboarding retention roadmap",
    cmo: "marketing growth channels instagram gmail customers",
  };

  const retrieved = await retrieveRelevantMemory(
    company._id,
    focusPrompt || queryMap[role],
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

  const headlines: Record<ExecutiveRoleId, string> = {
    ceo: `Align ${company.name} around highest-leverage ${company.stage} milestone`,
    cfo: `Protect runway while scaling ${company.name}'s commercial conversion`,
    cto: `Prioritize reliable execution over speculative infrastructure scope`,
    cpo: `Tighten user activation and core workflow feedback loops`,
    cmo: `Focus acquisition around ${company.targetAudience || "your core ICP"}`,
  };

  const memoryContextBlock =
    retrieved.length > 0
      ? retrieved
          .map(
            ({ entry }, idx) =>
              `[M${idx + 1}] (${entry.entryType}) ${entry.title}: ${entry.content.slice(0, 260)}`
          )
          .join("\n")
      : "No matching memory entries stored yet.";

  const aiAnalysis = await generateJsonWithAiProvider<{
    headline?: string;
    summary?: string;
    strategicFocus?: string[];
    keyRecommendations?: {
      title?: string;
      detail?: string;
      priority?: "high" | "medium" | "low";
    }[];
    risks?: string[];
    nextSteps?: string[];
  }>({
    provider: aiProvider,
    systemPrompt: `You are the ${role.toUpperCase()} executive perspective for "${company.name}" (${company.sector}, stage: ${company.stage}).
Base every point strictly on the company profile and MongoDB memory provided. Respond with valid JSON.`,
    userPrompt: `Description: ${company.description}
Metrics: ${JSON.stringify(company.metrics ?? {})}
Focus Prompt: ${focusPrompt || "General quarterly perspective"}
Memory Context:
${memoryContextBlock}

Return JSON:
{
  "headline": string,
  "summary": string,
  "strategicFocus": string[],
  "keyRecommendations": [{ "title": string, "detail": string, "priority": "high"|"medium"|"low" }],
  "risks": string[],
  "nextSteps": string[]
}`,
    temperature: 0.35,
  });

  if (aiAnalysis?.data.headline && aiAnalysis.data.summary) {
    return {
      role,
      headline: aiAnalysis.data.headline,
      summary: aiAnalysis.data.summary,
      strategicFocus: Array.isArray(aiAnalysis.data.strategicFocus)
        ? aiAnalysis.data.strategicFocus
        : [`Stage focus: ${company.stage}`, `Sector: ${company.sector}`],
      companyContextUsed: [
        `Startup: ${company.name} (${company.sector})`,
        `Engine: ${aiAnalysis.providerUsed.toUpperCase()} (${aiAnalysis.modelUsed})`,
        `Retrieved memory items: ${retrieved.length}`,
      ],
      keyRecommendations:
        Array.isArray(aiAnalysis.data.keyRecommendations) &&
        aiAnalysis.data.keyRecommendations.length > 0
          ? aiAnalysis.data.keyRecommendations.map((r) => ({
              title: r.title || `${role.toUpperCase()} priority`,
              detail: r.detail || aiAnalysis.data.summary || "",
              priority: r.priority || ("high" as const),
            }))
          : [
              {
                title: `Prioritize ${role.toUpperCase()} milestone`,
                detail: aiAnalysis.data.summary,
                priority: "high" as const,
              },
            ],
      risks: Array.isArray(aiAnalysis.data.risks) ? aiAnalysis.data.risks : [],
      nextSteps: Array.isArray(aiAnalysis.data.nextSteps)
        ? aiAnalysis.data.nextSteps
        : ["Review cited memory entries before execution."],
      citations,
      groundingStatus,
      providerUsed: aiAnalysis.providerUsed,
      modelUsed: aiAnalysis.modelUsed,
      generatedAt: new Date().toISOString(),
    };
  }

  if (!aiAnalysis?.data.headline || !aiAnalysis?.data.summary) {
    if (env.NODE_ENV !== "test") {
      throw new AppError(
        502,
        "AI_GENERATION_FAILED",
        `Gemini, Groq and OpenAI all failed to synthesize the ${role.toUpperCase()} perspective.`
      );
    }
  }

  return {
    role,
    headline: headlines[role],
    summary:
      retrieved.length > 0
        ? `Synthesized ${role.toUpperCase()} perspective for ${company.name} (${company.stage}) using ${retrieved.length} verified MongoDB memory entries.`
        : `Insufficient company memory for a confident ${role.toUpperCase()} analysis. Add metrics, customer notes, or documents first.`,
    strategicFocus: [
      `Stage focus: ${company.stage}`,
      `Target audience: ${company.targetAudience || "Not yet defined"}`,
      `Sector: ${company.sector}`,
    ],
    companyContextUsed: [
      `Startup: ${company.name} (${company.sector})`,
      `MRR: ${company.metrics?.mrrUsd ?? "Not recorded"}`,
      `Retrieved memory items: ${retrieved.length}`,
    ],
    keyRecommendations:
      retrieved.length > 0
        ? [
            {
              title: `Execute focused ${role.toUpperCase()} priority based on "${retrieved[0].entry.title}"`,
              detail: retrieved[0].entry.content.slice(0, 220),
              priority: "high" as const,
            },
          ]
        : [
            {
              title: "Add verified company context to memory",
              detail:
                "Upload customer feedback, financial metrics, or product docs so recommendations stay evidence-backed.",
              priority: "high" as const,
            },
          ],
    risks: [
      "Decisions generated from deterministic synthesis until external LLM provider is attached in the next phase.",
    ],
    nextSteps: [
      "Review cited memory sources before approving any consequential action.",
    ],
    citations,
    groundingStatus,
    generatedAt: new Date().toISOString(),
  };
}
