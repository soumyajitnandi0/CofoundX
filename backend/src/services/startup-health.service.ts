import { AppError } from "../middleware/error-handler.js";
import { MemoryEntryModel } from "../models/MemoryEntry.js";
import { StartupHealthAssessmentModel } from "../models/StartupHealthAssessment.js";
import { UserModel } from "../models/User.js";
import { generateJsonWithAiProvider, type AiProviderId } from "./ai/providers.js";
import { webSearch } from "./ai/web-search.js";
import { getActiveCompanyForUser } from "./company.service.js";

let historyIndexesReady: Promise<void> | null = null;

function ensureHistoryIndexes() {
  if (!historyIndexesReady) {
    historyIndexesReady = (async () => {
      const indexes = await StartupHealthAssessmentModel.collection.indexes().catch((err: unknown) => {
        if ((err as { code?: number }).code === 26) return [];
        throw err;
      });
      const oldUniqueCompanyIndex = indexes.find(
        (index) => index.unique && index.key.companyId
      );
      if (oldUniqueCompanyIndex?.name) {
        await StartupHealthAssessmentModel.collection.dropIndex(oldUniqueCompanyIndex.name);
      }
      await StartupHealthAssessmentModel.collection.createIndex(
        { companyId: 1, createdAt: -1 },
        { name: "companyId_1_createdAt_-1" }
      );
    })();
  }
  return historyIndexesReady;
}

const DIMENSIONS = [
  { id: "problem_validation", label: "Problem & Validation", weight: 20 },
  { id: "market_demand", label: "Market Demand", weight: 20 },
  { id: "differentiation", label: "Differentiation & Competition", weight: 15 },
  { id: "business_model", label: "Business Model & Economics", weight: 15 },
  { id: "traction", label: "Traction & Retention", weight: 15 },
  { id: "scalability", label: "Scalability & Execution", weight: 15 },
] as const;

function safeText(value: unknown, fallback = "", max = 1200): string {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, max)
    : fallback;
}

function safeList(value: unknown, max = 8): string[] {
  return Array.isArray(value)
    ? value.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
        .map((x) => x.trim().slice(0, 500)).slice(0, max)
    : [];
}

function safeScore(value: unknown): number {
  const score = Number(value);
  return Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 0;
}

export async function getStartupHealthAssessment(userId: string) {
  const company = await getActiveCompanyForUser(userId);
  await ensureHistoryIndexes();
  const [assessment, latestMemory] = await Promise.all([
    StartupHealthAssessmentModel.find({ companyId: company._id }).sort({ createdAt: -1 }),
    MemoryEntryModel.findOne({ companyId: company._id })
      .sort({ updatedAt: -1, createdAt: -1 }).select("updatedAt createdAt"),
  ]);
  const latestMemoryAt = latestMemory?.updatedAt ?? latestMemory?.createdAt;
  const history = assessment.map((item) => {
    const scoredCompanyAt = item.basedOnCompanyUpdatedAt?.getTime?.();
    const companyStale = !scoredCompanyAt || company.updatedAt.getTime() > scoredCompanyAt;
    const memoryStale = Boolean(latestMemoryAt && (!item.basedOnMemoryUpdatedAt ||
      latestMemoryAt.getTime() > item.basedOnMemoryUpdatedAt.getTime()));
    return { ...item.toObject(), isStale: companyStale || memoryStale };
  });
  return { assessment: history[0] ?? null, history };
}

export async function runStartupHealthAssessment(userId: string, requestedProvider?: AiProviderId) {
  const company = await getActiveCompanyForUser(userId);
  await ensureHistoryIndexes();
  const [memories, user] = await Promise.all([
    MemoryEntryModel.find({ companyId: company._id }).sort({ updatedAt: -1, createdAt: -1 }).limit(100),
    UserModel.findById(userId).select("preferredAiProvider"),
  ]);
  const memoryEvidence = memories.map((entry, i) => ({
    id: `M${i + 1}`,
    title: entry.title,
    excerpt: entry.content.slice(0, 360),
    entryType: entry.entryType,
    createdAt: entry.updatedAt ?? entry.createdAt,
  }));
  const audience = company.targetAudience || company.idealCustomerProfile || "target customers";
  const problem = company.problemStatement || company.coreProduct || company.description;
  const queries = [
    `${company.sector} market demand growth trends ${audience}`,
    `${company.sector} competitors alternatives pricing ${audience}`,
    `${problem} ${company.sector} adoption scalability barriers ${company.operatingNotes ?? ""}`,
  ];
  const searches = await Promise.all(queries.map((query) => webSearch(query, { maxResults: 5 })));
  const seen = new Set<string>();
  const sources = searches.flatMap((result) => result.results).filter((source) => {
    const key = source.url.toLowerCase().replace(/\/$/, "");
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 12).map((source, i) => ({
    id: `S${i + 1}`,
    title: source.title.slice(0, 240),
    url: source.url,
    snippet: source.snippet.slice(0, 700),
    query: source.query ?? "",
  }));

  const profile = {
    reference: "P1",
    name: company.name,
    sector: company.sector,
    website: company.website,
    description: company.description,
    businessModel: company.businessModel,
    stage: company.stage,
    problemStatement: company.problemStatement,
    coreProduct: company.coreProduct,
    targetAudience: company.targetAudience,
    idealCustomerProfile: company.idealCustomerProfile,
    valueProposition: company.valueProposition,
    operatingNotes: company.operatingNotes,
    metrics: company.metrics,
  };
  const allowedRefs = new Set(["P1", ...memoryEvidence.map((m) => m.id), ...sources.map((s) => s.id)]);
  const searchBlock = sources.length
    ? sources.map((s) => `[${s.id}] ${s.title}\n${s.url}\nQuery: ${s.query}\n${s.snippet}`).join("\n\n")
    : "No live search results were returned.";
  const memoryBlock = memoryEvidence.length
    ? memoryEvidence.map((m) => `[${m.id}] ${m.title} (${m.entryType})\n${m.excerpt}`).join("\n\n")
    : "No company memory entries exist.";

  const generated = await generateJsonWithAiProvider<Record<string, unknown>>({
    provider: requestedProvider ?? user?.preferredAiProvider,
    temperature: 0.2,
    systemPrompt: `You are CofoundX Startup Health, a rigorous startup evaluator. Judge the idea's market suitability and scalability using only the supplied company profile, memory and live-search snippets. Never invent market size, customers, revenue, competitors or citations. Search snippets are preliminary evidence, not verified facts. Market attractiveness alone is not product-market fit; missing validation or metrics must reduce scores and confidence. Return JSON only: summary (2-4 sentences), marketFit (short verdict), marketSize (TAM/SAM/SOM only if the sources support defensible estimates; otherwise say not established), scalability (short verdict), confidence (0-100), dimensions (one object per requested dimension: id, score 0-100, rationale, evidenceRefs), risks (up to 6), recommendations (up to 6 testable actions), missingInformation (up to 6). Evidence refs may only use P1, supplied M# memory refs, or S# search refs. ${sources.length ? "Cite current market and competition claims with S# refs." : "No live sources are available: say that market research could not be verified and lower confidence."}`,
    userPrompt: `Assessment date: ${new Date().toISOString().slice(0, 10)}\n\nSCORE DIMENSIONS (weights total 100):\n${DIMENSIONS.map((d) => `${d.id} (${d.weight}%): ${d.label}`).join("\n")}\n\nCOMPANY PROFILE [P1]:\n${JSON.stringify(profile, null, 2)}\n\nCOMPANY MEMORY:\n${memoryBlock}\n\nLIVE MARKET SEARCH:\n${searchBlock}\n\nGive a candid, stage-aware score and explain what evidence would change it.`,
  });
  if (!generated) {
    throw new AppError(503, "HEALTH_ASSESSMENT_UNAVAILABLE", "No AI provider is available to score this startup. Configure an AI provider and try again.");
  }

  const rawDimensions = Array.isArray(generated.data.dimensions) ? generated.data.dimensions as Record<string, unknown>[] : [];
  const dimensions = DIMENSIONS.map((definition) => {
    const raw = rawDimensions.find((item) => item?.id === definition.id);
    const evidenceRefs = safeList(raw?.evidenceRefs, 12).filter((ref) => allowedRefs.has(ref));
    return {
      ...definition,
      score: safeScore(raw?.score),
      rationale: safeText(raw?.rationale, "No grounded explanation was provided."),
      evidenceRefs,
    };
  });
  const score = Math.round(dimensions.reduce((sum, d) => sum + d.score * d.weight / 100, 0));
  const status = score >= 75 ? "strong" : score >= 55 ? "moderate" : "attention";
  const searchAvailable = sources.length > 0;
  const profileCompleteness = [company.problemStatement, company.coreProduct, company.targetAudience,
    company.idealCustomerProfile, company.valueProposition].filter((x) => Boolean(x?.trim())).length;
  const confidence = Math.min(safeScore(generated.data.confidence), searchAvailable ? 100 : 40,
    profileCompleteness < 2 ? 50 : 100);
  const latestMemoryAt = memories.reduce<Date | undefined>((latest, entry) => {
    const date = entry.updatedAt ?? entry.createdAt;
    return !latest || date > latest ? date : latest;
  }, undefined);
  const assessment = await StartupHealthAssessmentModel.create({
      companyId: company._id,
      score,
      status,
      summary: safeText(generated.data.summary, "Assessment completed with limited detail."),
      marketFit: safeText(generated.data.marketFit, "Unclear from current evidence."),
      marketSize: safeText(generated.data.marketSize, "Market size was not established from the available sources."),
      scalability: safeText(generated.data.scalability, "Unclear from current evidence."),
      profileSnapshot: profile,
      confidence,
      dimensions,
      risks: safeList(generated.data.risks),
      recommendations: safeList(generated.data.recommendations),
      missingInformation: safeList(generated.data.missingInformation),
      sources,
      memoryEvidence,
      research: { completedAt: new Date(), queries, available: searchAvailable,
        error: searches.find((result) => result.error)?.error },
      providerUsed: generated.providerUsed,
      modelUsed: generated.modelUsed,
      basedOnCompanyUpdatedAt: company.updatedAt,
      basedOnMemoryUpdatedAt: latestMemoryAt,
    });
  return { assessment };
}
