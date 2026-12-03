import {
  type DynamicPosterSpec,
  generateCampaignPosters,
} from "./poster-generator.js";
import type { AgentResult, SpecialistAgent } from "./types.js";
import {
  marketingDepartmentAgent,
  operationsDepartmentAgent,
  researchDepartmentAgent,
  salesDepartmentAgent,
} from "./department-agents.js";
import { env } from "../config/env.js";
import { AppError } from "../middleware/error-handler.js";
import type { AgentName } from "../models/AgentRun.js";
import {
  generateJsonWithAiProvider,
  generateWithAiProvider,
} from "../services/ai/providers.js";

function parseRequestedPostCount(instruction: string): number | null {
  const lower = instruction.toLowerCase();
  const numMatch = lower.match(/\b(\d{1,2})\s*(?:posts?|posters?|slides?|creatives?|emails?|drafts?)\b/);
  if (numMatch) {
    const n = Number(numMatch[1]);
    if (n >= 1 && n <= 10) return n;
  }
  const wordMap: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
  };
  for (const [word, val] of Object.entries(wordMap)) {
    const regex = new RegExp(`\\b${word}\\s+(?:posts?|posters?|slides?|creatives?|emails?|drafts?)\\b`);
    if (regex.test(lower)) return val;
  }
  return null;
}

const cfoAgent: SpecialistAgent = {
  id: "cfo",
  title: "CFO — Financial & Budget Guardrail Agent",
  async execute(instruction, ctx): Promise<AgentResult> {
    const mrr = ctx.company.metrics?.mrrUsd;
    const runway = ctx.company.metrics?.runwayMonths;
    const burn = ctx.company.metrics?.burnRateUsd;

    const aiCfo = await generateJsonWithAiProvider<{
      budgetGuardrailUsd?: number;
      targetCacUsd?: number;
      summary?: string;
    }>({
      provider: ctx.aiProvider,
      systemPrompt:
        "You are an AI CFO for a startup. Recommend a realistic, stage-appropriate campaign budget guardrail and target CAC based strictly on what is recorded (do not pretend missing metrics exist). Respond strictly in JSON.",
      userPrompt: `Startup: ${ctx.company.name} (${ctx.company.sector}, stage: ${ctx.company.stage})
Recorded metrics: MRR=${mrr ?? "not recorded"}, Runway=${runway ?? "not recorded"} months, Monthly Burn=${burn ?? "not recorded"}
Request: "${instruction}"

Return JSON:
{
  "budgetGuardrailUsd": number,
  "targetCacUsd": number,
  "summary": string (1-2 crisp sentences mentioning exact recorded figures or noting if financials weren't provided)
}`,
      temperature: 0.25,
    });

    const fallbackBudget = mrr && mrr > 0 ? Math.min(2500, Math.max(150, Math.round(mrr * 0.2))) : 250;
    const budgetGuardrailUsd =
      typeof aiCfo?.data.budgetGuardrailUsd === "number" &&
      aiCfo.data.budgetGuardrailUsd > 0
        ? Math.round(aiCfo.data.budgetGuardrailUsd)
        : fallbackBudget;
    const targetCacUsd =
      typeof aiCfo?.data.targetCacUsd === "number" && aiCfo.data.targetCacUsd > 0
        ? Math.round(aiCfo.data.targetCacUsd)
        : Math.max(15, Math.round(budgetGuardrailUsd * 0.15));

    const summary =
      aiCfo?.data.summary ||
      `Recommended a conservative test budget cap of $${budgetGuardrailUsd} (${
        mrr !== undefined ? `based on $${mrr} MRR` : "starter cap; monthly financials not yet recorded"
      }) targeting CAC under $${targetCacUsd}.`;

    return {
      outputSummary: summary,
      payload: {
        budgetGuardrailUsd,
        targetCacUsd,
        runwayMonths: runway,
        mrrUsd: mrr,
      },
    };
  },
};

const cpoAgent: SpecialistAgent = {
  id: "cpo",
  title: "CPO — Product Positioning & Hook Agent",
  async execute(instruction, ctx): Promise<AgentResult> {
    const relevantMemories = ctx.memories
      .slice(0, 6)
      .map((m) => `${m.title}: ${m.content.slice(0, 180)}`)
      .join("\n");

    const aiCpo = await generateJsonWithAiProvider<{
      valueHook?: string;
      proofPoint?: string;
      ctaText?: string;
      summary?: string;
    }>({
      provider: ctx.aiProvider,
      systemPrompt:
        "You are an AI Chief Product Officer crafting a sharp positioning hook, proof point, and conversion CTA tailored specifically to the startup and campaign request. Respond strictly in JSON.",
      userPrompt: `Startup: ${ctx.company.name} (${ctx.company.sector}, stage: ${ctx.company.stage})
Description: ${ctx.company.description}
Target Audience: ${ctx.company.targetAudience || "Not specified"}
Value Proposition: ${ctx.company.valueProposition || "Not specified"}
Memory context:
${relevantMemories || "None stored"}
Campaign instruction: "${instruction}"

Return JSON:
{
  "valueHook": string,
  "proofPoint": string,
  "ctaText": string (2-4 words tailored to the exact business & offer, e.g. "Order Holiday Box" or "Book Demo"),
  "summary": string
}`,
      temperature: 0.4,
    });

    const valueHook =
      aiCpo?.data.valueHook ||
      ctx.company.valueProposition ||
      ctx.company.description;
    const proofPoint =
      aiCpo?.data.proofPoint ||
      `Tailored for ${ctx.company.targetAudience || ctx.company.sector}.`;
    const ctaText = aiCpo?.data.ctaText || "Explore Offer";

    return {
      outputSummary:
        aiCpo?.data.summary ||
        `Crafted product angle "${valueHook.slice(0, 85)}" with CTA "${ctaText}".`,
      payload: {
        valueHook,
        proofPoint,
        coreProduct: ctx.company.coreProduct || ctx.company.description,
        ctaText,
      },
    };
  },
};

const ctoAgent: SpecialistAgent = {
  id: "cto",
  title: "CTO — Campaign Tracking & Channel Readiness Agent",
  async execute(instruction, ctx): Promise<AgentResult> {
    const companySlug =
      ctx.company.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "brand";
    const campaignSlug =
      instruction
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 3 && !["make", "create", "campaign", "marketing", "buddy"].includes(w))
        .slice(0, 3)
        .join("-") || "launch";
    const baseUrl =
      ctx.company.website || `https://${companySlug}.example.com`;

    const aiCto = await generateJsonWithAiProvider<{
      instagramUtmUrl?: string;
      gmailUtmUrl?: string;
      trackingChecklist?: string[];
      summary?: string;
    }>({
      provider: ctx.aiProvider,
      systemPrompt:
        "You are an AI CTO configuring attribution links and analytics tracking for a marketing campaign. Respond strictly in JSON.",
      userPrompt: `Startup: ${ctx.company.name} (website: ${baseUrl})
Campaign request: "${instruction}"
Suggested campaign slug: "${campaignSlug}"

Return JSON:
{
  "instagramUtmUrl": string,
  "gmailUtmUrl": string,
  "trackingChecklist": string[],
  "summary": string
}`,
      temperature: 0.2,
    });

    const instagramUtmUrl =
      aiCto?.data.instagramUtmUrl ||
      `${baseUrl}?utm_source=instagram&utm_medium=social&utm_campaign=${campaignSlug}`;
    const gmailUtmUrl =
      aiCto?.data.gmailUtmUrl ||
      `${baseUrl}?utm_source=gmail&utm_medium=email&utm_campaign=${campaignSlug}`;

    return {
      outputSummary:
        aiCto?.data.summary ||
        `Configured UTM attribution (${campaignSlug}) and channel tracking hooks.`,
      payload: {
        instagramUtmUrl,
        gmailUtmUrl,
        trackingChecklist: aiCto?.data.trackingChecklist ?? [
          `Route campaign links with utm_campaign=${campaignSlug}`,
        ],
      },
    };
  },
};

const designerAgent: SpecialistAgent = {
  id: "designer",
  title: "Designer — Campaign Poster & Creative Asset Agent",
  async execute(instruction, ctx, inputPayload): Promise<AgentResult> {
    const headline =
      (typeof inputPayload?.headline === "string" && inputPayload.headline) ||
      ctx.company.name;
    const valueHook =
      (typeof inputPayload?.valueHook === "string" && inputPayload.valueHook) ||
      ctx.company.valueProposition ||
      ctx.company.description;
    const ctaText =
      (typeof inputPayload?.ctaText === "string" && inputPayload.ctaText) ||
      "Learn More";

    let postersSpec = Array.isArray(inputPayload?.postersSpec)
      ? (inputPayload.postersSpec as DynamicPosterSpec[])
      : undefined;

    if (!postersSpec || postersSpec.length === 0) {
      const requestedCount = parseRequestedPostCount(instruction) ?? 3;
      const aiDesign = await generateJsonWithAiProvider<{
        posters?: DynamicPosterSpec[];
      }>({
        provider: ctx.aiProvider,
        systemPrompt:
          "You are a Creative Director designing SVG campaign poster specifications. Match the exact requested quantity, seasonal theme colors (hex codes), punchy headlines, and CTAs. Respond strictly in JSON.",
        userPrompt: `Startup: ${ctx.company.name} (${ctx.company.sector})
Instruction: "${instruction}"
Generate ${requestedCount} distinct poster specifications.
Return JSON:
{
  "posters": [
    {
      "title": string,
      "format": "instagram_square_1080" | "instagram_story_1080x1920" | "email_banner_1200x628",
      "headline": string,
      "subheadline": string,
      "ctaText": string,
      "backgroundColor": "#rrggbb",
      "accentColor": "#rrggbb",
      "textColor": "#rrggbb",
      "imagePrompt": string
    }
  ]
}`,
        temperature: 0.5,
      });
      if (aiDesign?.data.posters && aiDesign.data.posters.length > 0) {
        postersSpec = aiDesign.data.posters;
      }
    }

    const posters = await generateCampaignPosters({
      company: ctx.company,
      headline,
      valueHook,
      ctaText,
      postersSpec,
    });

    const fluxCount = posters.filter(
      (p) => p.imageProvider?.startsWith("flux-1-schnell")
    ).length;
    const geminiFallbackCount = posters.filter(
      (p) => p.imageProvider === "gemini-image-fallback"
    ).length;

    const engineSummary =
      fluxCount > 0
        ? ` (${fluxCount} generated via FLUX.1-schnell)`
        : geminiFallbackCount > 0
        ? ` (${geminiFallbackCount} generated via Gemini Image fallback)`
        : "";

    return {
      outputSummary: `Designed ${posters.length} bespoke campaign poster${posters.length === 1 ? "" : "s"}${engineSummary} tailored to "${instruction.slice(0, 70)}".`,
      payload: { posters },
    };
  },
};

const cmoAgent: SpecialistAgent = {
  id: "cmo",
  title: "CMO — Marketing Campaign & Channel Agent",
  async execute(instruction, ctx, inputPayload): Promise<AgentResult> {
    const lower = instruction.toLowerCase();
    const channels: ("instagram" | "gmail" | "linkedin")[] = [];
    if (lower.includes("instagram") || lower.includes("ig") || lower.includes("social")) {
      channels.push("instagram");
    }
    if (lower.includes("gmail") || lower.includes("email") || lower.includes("mail")) {
      channels.push("gmail");
    }
    if (lower.includes("linkedin")) {
      channels.push("linkedin");
    }
    if (channels.length === 0) {
      channels.push("instagram", "gmail");
    }

    const requestedCount = parseRequestedPostCount(instruction);
    const igCount = channels.includes("instagram") ? requestedCount ?? 3 : 0;
    const gmailCount = channels.includes("gmail")
      ? requestedCount && !channels.includes("instagram")
        ? requestedCount
        : 2
      : 0;
    const posterCount =
      inputPayload?.includePosters === true ||
      /(poster|posters|creative|banner|visual|design|graphic|post|posts|instagram)/.test(lower)
        ? Math.max(1, igCount || requestedCount || 3)
        : 0;

    // 1. Marketing Agent charges CFO for budget & CAC guardrails
    const cfoRes = await ctx.chargeAgent({
      fromAgent: "cmo",
      toAgent: "cfo",
      instruction: `Determine safe campaign budget & CAC target for ${ctx.company.name}: ${instruction}`,
      rationale: "Ensure campaign spend aligns with financial reality.",
    });

    // 2. Marketing Agent charges CPO for tailored value hook & CTA
    const cpoRes = await ctx.chargeAgent({
      fromAgent: "cmo",
      toAgent: "cpo",
      instruction: `Craft positioning hook, proof point, and CTA for: ${instruction}`,
      rationale: "Anchor campaign copy in the startup's offer and customer context.",
    });

    const valueHook = String(cpoRes.payload.valueHook ?? ctx.company.description);
    const ctaText = String(cpoRes.payload.ctaText ?? "Explore Now");
    const budgetGuardrailUsd = Number(cfoRes.payload.budgetGuardrailUsd ?? 250);

    // 3. Marketing Agent charges CTO for UTM tracking & analytics links
    const ctoRes = await ctx.chargeAgent({
      fromAgent: "cmo",
      toAgent: "cto",
      instruction: `Generate UTM links & channel tracking for ${channels.join(", ")} (${instruction})`,
      rationale: "Track attribution cleanly across channels.",
    });

    const targetAudience =
      ctx.company.idealCustomerProfile ||
      ctx.company.targetAudience ||
      ctx.company.sector;

    const aiCampaign = await generateJsonWithAiProvider<{
      campaignName?: string;
      objective?: string;
      headline?: string;
      speechReply?: string;
      instagramDrafts?: {
        postType?: string;
        caption?: string;
        hashtags?: string[];
        postingWindow?: string;
      }[];
      gmailDrafts?: {
        subject?: string;
        preheader?: string;
        audienceSegment?: string;
        bodyText?: string;
      }[];
      postersSpec?: DynamicPosterSpec[];
    }>({
      provider: ctx.aiProvider,
      systemPrompt: `You are an AI Chief Marketing Officer executing a real multi-channel marketing campaign for "${ctx.company.name}" (${ctx.company.sector}).
You MUST follow the founder's exact instructions (theme, holiday, tone, city/location, and EXACT requested post count).
Also design custom poster specifications (including rich thematic hex colors matching the theme/occasion — e.g., warm festive reds/greens/golds for Christmas, bright vibrant colors for summer, etc.) and write a natural 2-sentence spoken Buddy summary ("speechReply").
Respond strictly with valid JSON.`,
      userPrompt: `Startup: ${ctx.company.name} (${ctx.company.sector}, stage: ${ctx.company.stage})
Description: ${ctx.company.description}
Target Audience: ${targetAudience}
CPO Value Hook: ${valueHook}
CPO CTA: ${ctaText}
CFO Budget Guardrail: $${budgetGuardrailUsd}
Instagram UTM: ${String(ctoRes.payload.instagramUtmUrl ?? "")}
Gmail UTM: ${String(ctoRes.payload.gmailUtmUrl ?? "")}

Founder Request: "${instruction}"
Channels requested: ${channels.join(", ")}
EXACT instagramDrafts count required: ${igCount}
EXACT gmailDrafts count required: ${gmailCount}
EXACT postersSpec count required: ${posterCount}

Return valid JSON:
{
  "campaignName": string,
  "objective": string,
  "headline": string,
  "speechReply": string (2 natural conversational sentences describing what was built specifically for this campaign),
  "instagramDrafts": [
    { "postType": "single_poster"|"carousel"|"reel_script", "caption": string, "hashtags": string[], "postingWindow": string }
  ],
  "gmailDrafts": [
    { "subject": string, "preheader": string, "audienceSegment": string, "bodyText": string }
  ],
  "postersSpec": [
    {
      "title": string,
      "format": "instagram_square_1080"|"instagram_story_1080x1920"|"email_banner_1200x628",
      "headline": string,
      "subheadline": string,
      "ctaText": string,
      "backgroundColor": "#rrggbb",
      "accentColor": "#rrggbb",
      "textColor": "#rrggbb",
      "imagePrompt": string
    }
  ]
}`,
      temperature: 0.55,
    });

    if (!aiCampaign) {
      if (env.NODE_ENV !== "test") {
        throw new AppError(
          502,
          "AI_GENERATION_FAILED",
          "Live AI campaign generation failed across configured providers (Gemini, Groq & OpenAI). Verify API keys or retry."
        );
      }
      // Minimal structural fallback exclusively for offline unit tests (NODE_ENV === "test")
      const postersRes = await ctx.chargeAgent({
        fromAgent: "cmo",
        toAgent: "designer",
        instruction: `Design ${posterCount || 3} test posters`,
        rationale: "Offline unit test structural verification.",
        inputPayload: { headline: ctx.company.name, valueHook, ctaText },
      });
      return {
        outputSummary: "Test mode campaign created.",
        payload: {
          campaignName: `${ctx.company.name} Campaign`,
          objective: instruction,
          targetAudience,
          channels,
          budgetGuardrailUsd,
          instagramDrafts: channels.includes("instagram")
            ? [{ postType: "single_poster" as const, caption: valueHook, hashtags: ["#Test"], postingWindow: "Peak" }]
            : [],
          gmailDrafts: channels.includes("gmail")
            ? [{ subject: ctx.company.name, preheader: ctaText, audienceSegment: targetAudience, bodyText: valueHook }]
            : [],
          posters: Array.isArray(postersRes.payload.posters) ? postersRes.payload.posters : [],
        },
      };
    }

    const headline =
      aiCampaign.data.headline || `${ctx.company.name}: ${valueHook.slice(0, 48)}`;
    const campaignName =
      aiCampaign?.data.campaignName || `${ctx.company.name} Custom Campaign`;
    const objective =
      aiCampaign?.data.objective ||
      `Execute "${instruction.slice(0, 90)}" within $${budgetGuardrailUsd} guardrail.`;

    const instagramDrafts =
      channels.includes("instagram") &&
      Array.isArray(aiCampaign?.data.instagramDrafts) &&
      aiCampaign.data.instagramDrafts.length > 0
        ? aiCampaign.data.instagramDrafts.map((d) => ({
            postType:
              d.postType === "carousel" || d.postType === "reel_script"
                ? (d.postType as "carousel" | "reel_script")
                : ("single_poster" as const),
            caption: d.caption || headline,
            hashtags: Array.isArray(d.hashtags) ? d.hashtags : [`#${ctx.company.name.replace(/\s+/g, "")}`],
            postingWindow: d.postingWindow || "Peak engagement window",
          }))
        : [];

    const gmailDrafts =
      channels.includes("gmail") &&
      Array.isArray(aiCampaign?.data.gmailDrafts) &&
      aiCampaign.data.gmailDrafts.length > 0
        ? aiCampaign.data.gmailDrafts.map((d) => ({
            subject: d.subject || `${ctx.company.name} — Special Update`,
            preheader: d.preheader || valueHook.slice(0, 80),
            audienceSegment: d.audienceSegment || targetAudience,
            bodyText: d.bodyText || valueHook,
          }))
        : [];

    // 4. Marketing Agent charges Designer Agent to build bespoke SVG posters from AI spec
    let posters: unknown[] = [];
    if (posterCount > 0) {
      const designerRes = await ctx.chargeAgent({
        fromAgent: "cmo",
        toAgent: "designer",
        instruction: `Design ${posterCount} campaign posters for: ${instruction}`,
        rationale: "Generate bespoke visual poster creatives matching campaign theme and posts.",
        inputPayload: {
          headline,
          valueHook,
          ctaText,
          postersSpec: aiCampaign?.data.postersSpec,
        },
      });
      posters = Array.isArray(designerRes.payload.posters)
        ? designerRes.payload.posters
        : [];
    }

    const aiMeta = aiCampaign
      ? {
          providerUsed: aiCampaign.providerUsed,
          modelUsed: aiCampaign.modelUsed,
        }
      : {};

    const speechReply =
      aiCampaign?.data.speechReply ||
      `I coordinated your CFO, CPO, CTO, and Designer to create "${campaignName}" with ${instagramDrafts.length} Instagram posts, ${gmailDrafts.length} email drafts, and ${posters.length} custom posters.`;

    return {
      outputSummary: speechReply,
      payload: {
        campaignName,
        objective,
        targetAudience,
        channels,
        budgetGuardrailUsd,
        instagramDrafts,
        gmailDrafts,
        posters,
        speechReply,
        ...aiMeta,
      },
    };
  },
};

const ceoAgent: SpecialistAgent = {
  id: "ceo",
  title: "CEO — Executive Coordinator Agent",
  async execute(instruction, ctx): Promise<AgentResult> {
    const cfoRes = await ctx.chargeAgent({
      fromAgent: "ceo",
      toAgent: "cfo",
      instruction: `Review financial constraints for: ${instruction}`,
      rationale: "Keep priorities aligned with startup financials.",
    });
    const cpoRes = await ctx.chargeAgent({
      fromAgent: "ceo",
      toAgent: "cpo",
      instruction: `Review product & customer positioning for: ${instruction}`,
      rationale: "Align execution around customer value.",
    });

    const aiBrief = await generateWithAiProvider({
      provider: ctx.aiProvider,
      systemPrompt:
        "You are an AI CEO coordinating CFO and CPO findings for a startup founder. Reply concisely in 2-3 natural conversational sentences.",
      userPrompt: `Startup: ${ctx.company.name} (${ctx.company.sector}, stage: ${ctx.company.stage})\nDirective: ${instruction}\nCFO note: ${cfoRes.outputSummary}\nCPO note: ${cpoRes.outputSummary}`,
      temperature: 0.4,
    });

    const text =
      aiBrief?.text || `${cfoRes.outputSummary} ${cpoRes.outputSummary}`;

    return {
      outputSummary: text,
      payload: {
        financialBrief: cfoRes.payload,
        productBrief: cpoRes.payload,
        speechReply: text,
        ...(aiBrief
          ? { providerUsed: aiBrief.providerUsed, modelUsed: aiBrief.modelUsed }
          : {}),
      },
    };
  },
};

export const AGENT_REGISTRY: Record<Exclude<AgentName, "buddy">, SpecialistAgent> = {
  ceo: ceoAgent,
  cfo: cfoAgent,
  cto: ctoAgent,
  cpo: cpoAgent,
  cmo: cmoAgent,
  designer: designerAgent,
  // Department agents — these do the work themselves, no executive delegation.
  marketing: marketingDepartmentAgent,
  sales: salesDepartmentAgent,
  research: researchDepartmentAgent,
  operations: operationsDepartmentAgent,
};
