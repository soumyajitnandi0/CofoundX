import { DEMO_EXECUTIVE_ANALYSES } from "@/data/demo-data";
import type {
  ChatRequest,
  ChatResponse,
  ExecutiveAnalysisRequest,
  ExecutiveAnalysisResponse,
  FileUploadRequest,
  FileUploadResponse,
  HealthResponse,
} from "@/lib/api/contracts";
import type {
  ActiveExecutiveRole,
  Citation,
  ExecutiveRole,
  MemoryEntry,
  Startup,
} from "@/types/cofoundx";

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true }
    );
  });
}

function detectRoleFromPrompt(message: string, requestedRole: ExecutiveRole): ActiveExecutiveRole {
  if (requestedRole !== "auto") return requestedRole;
  const lower = message.toLowerCase();
  if (/(runway|burn|cash|pricing|margin|revenue|mrr|arr|cost|budget|cfo)/.test(lower)) {
    return "cfo";
  }
  if (/(tech|api|architecture|offline|pwa|sync|database|engineering|build|cto)/.test(lower)) {
    return "cto";
  }
  if (/(product|onboarding|retention|ux|feature|roadmap|user|activation|cpo)/.test(lower)) {
    return "cpo";
  }
  if (/(marketing|channel|growth|webinar|positioning|competitor|brand|acquisition|cmo)/.test(lower)) {
    return "cmo";
  }
  return "ceo";
}

function findRelevantCitations(message: string, memories: MemoryEntry[]): Citation[] {
  const words = message
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3);

  const scored = memories
    .map((entry) => {
      const haystack = `${entry.title} ${entry.content} ${(entry.tags ?? []).join(" ")}`.toLowerCase();
      let score = 0;
      for (const word of words) {
        if (haystack.includes(word)) score += 1;
      }
      return { entry, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return scored.map(({ entry, score }) => ({
    memoryId: entry.id,
    title: entry.title,
    entryType: entry.entryType,
    modality: entry.modality,
    excerpt:
      entry.content.length > 130
        ? `${entry.content.slice(0, 127).trim()}...`
        : entry.content,
    relevanceScore: Math.min(0.95, 0.72 + score * 0.06),
  }));
}

export const mockApiAdapter = {
  async health(signal?: AbortSignal): Promise<HealthResponse> {
    await sleep(250, signal);
    return {
      status: "demo_mode",
      version: "frontend-demo-1.0",
      timestamp: new Date().toISOString(),
    };
  },

  async chat(
    req: ChatRequest,
    context: { startup: Startup | null; memories: MemoryEntry[] },
    signal?: AbortSignal
  ): Promise<ChatResponse> {
    await sleep(750, signal);

    const roleUsed = detectRoleFromPrompt(req.message, req.role);
    const citations = findRelevantCitations(req.message, context.memories);
    const startupName = context.startup?.name || "your startup";
    const stageLabel = context.startup?.stage || "current stage";

    // Handle missing/empty company memory or out-of-context queries honestly
    const isUnrelatedOrMissing =
      context.memories.length === 0 ||
      /(series [b-d]|ipo|100m arr|stock split|patent litigation|tax shelter)/i.test(req.message) ||
      citations.length === 0;

    if (context.memories.length === 0) {
      return {
        conversationId: req.conversationId || `conv-${Date.now()}`,
        messageId: `msg-${Date.now()}`,
        roleUsed,
        groundingStatus: "insufficient",
        isDemoResponse: true,
        createdAt: new Date().toISOString(),
        content:
          "Demo Mode Notice: There are currently no entries in Company Memory, so CofoundX cannot ground a strategic recommendation in verified startup evidence yet.",
        structured: {
          directAnswer:
            "I don't have enough verified company memory to give a reliable recommendation yet. CofoundX requires context before advice.",
          missingContextPrompt:
            "Add your core metrics, recent customer feedback, or upload a document/voice note to Company Memory, then ask again.",
          suggestedNextSteps: [
            "Open Company Memory and add 2–3 key facts or current metrics.",
            "Upload a customer call transcript, deck, or screenshot for review.",
          ],
        },
        citations: [],
      };
    }

    if (isUnrelatedOrMissing) {
      return {
        conversationId: req.conversationId || `conv-${Date.now()}`,
        messageId: `msg-${Date.now()}`,
        roleUsed,
        groundingStatus: "insufficient",
        isDemoResponse: true,
        createdAt: new Date().toISOString(),
        content:
          `Demo simulated response (${roleUsed.toUpperCase()}): Current company memory for ${startupName} does not contain verified evidence covering "${req.message.slice(0, 70)}".`,
        structured: {
          directAnswer:
            `I couldn't find verified evidence in ${startupName}'s Company Memory to answer this confidently without guessing.`,
          reasoning: [
            `Retrieved 0 directly matching memory entries for this topic in ${startupName}'s ${stageLabel} workspace.`,
            "To uphold evidence-before-recommendations, CofoundX avoids fabricating projections or benchmarks not present in your workspace.",
          ],
          missingContextPrompt:
            "Please share the specific numbers, customer notes, or documents related to this question (or attach a file for review) so I can analyze it with citations.",
          suggestedNextSteps: [
            "Upload supporting data or type key constraints in a quick note.",
            "Try asking about onboarding retention, runway, pilot pricing, or QuickBooks/CSV architecture.",
          ],
        },
        citations: [],
      };
    }

    const roleSummaries: Record<ActiveExecutiveRole, string> = {
      ceo: `From a CEO strategic lens for ${startupName} (${stageLabel}), keep founder bandwidth tightly concentrated on resolving the highest-leverage bottleneck proven in your memory before expanding scope.`,
      cfo: `From a CFO financial lens for ${startupName}, every roadmap choice should be weighed against protecting runway and accelerating pilot-to-annual recurring conversions.`,
      cto: `From a CTO engineering lens for ${startupName}, favor pragmatic reliability improvements in core ingestion and field workflows over speculative multi-month rewrites.`,
      cpo: `From a CPO product lens for ${startupName}, anchor priorities around eliminating the user activation drop-off surfaced in your customer and funnel memory.`,
      cmo: `From a CMO growth lens for ${startupName}, lead positioning with verified customer ROI outcomes and repeatable low-CAC channels already tested in your workspace.`,
    };

    const groundingStatus = citations.length >= 2 ? "grounded" : "partial";

    return {
      conversationId: req.conversationId || `conv-${Date.now()}`,
      messageId: `msg-${Date.now()}`,
      roleUsed,
      groundingStatus,
      isDemoResponse: true,
      createdAt: new Date().toISOString(),
      content: roleSummaries[roleUsed],
      structured: {
        directAnswer: `${roleSummaries[roleUsed]} Based on ${citations.length} retrieved memory ${citations.length === 1 ? "entry" : "entries"}, the clearest path is to act directly on the evidence below before committing additional resources.`,
        keyRecommendation: `Review the ${citations[0].title} signal and validate a concrete 2-week execution milestone with measurable success criteria.`,
        reasoning: citations.map(
          (c) => `Context from "${c.title}" (${c.entryType}): ${c.excerpt}`
        ),
        risksAndTradeoffs: [
          "This is a simulated Demo Mode response generated client-side from local workspace memory, not a live LLM/RAG backend inference.",
          "Consequential decisions remain subject to founder verification before execution.",
        ],
        suggestedNextSteps: [
          "Inspect the cited memory entries in the Context Panel to verify underlying assumptions.",
          "Log your final decision in Company Memory once reviewed.",
        ],
        supportingContextSummary:
          groundingStatus === "grounded"
            ? `Demo Mode · Grounded in ${citations.length} workspace memory entries.`
            : "Demo Mode · Partial context (1 matching entry found); add more data for deeper coverage.",
        missingContextPrompt:
          groundingStatus === "partial"
            ? "Add another metric, customer quote, or constraint on this topic to move from partial to full grounding."
            : undefined,
      },
      citations,
    };
  },

  async uploadFile(
    req: FileUploadRequest,
    signal?: AbortSignal
  ): Promise<FileUploadResponse> {
    await sleep(950, signal);

    if (req.modality === "url") {
      const targetUrl = req.sourceUrl || req.fileName;
      return {
        uploadId: `upl-${Date.now()}`,
        fileName: targetUrl,
        modality: "url",
        suggestedEntryType: "fact",
        suggestedTitle: `Web Source Summary: ${targetUrl.replace(/^https?:\/\//, "").slice(0, 48)}`,
        summary: `Simulated Demo Mode extraction for URL (${targetUrl}). Review and edit before saving to Company Memory.`,
        extractedText: `[Demo Mode Simulated Extraction — Not live web scraping]\nSource URL: ${targetUrl}\n\nKey extracted positioning & market takeaways:\n- Target segment highlights workflow friction in multi-step field operations.\n- Emphasizes measurable time-to-value and integration readiness over broad suite complexity.\n\nPlease edit this draft with the exact facts you want persisted in Company Memory.`,
        processedAt: new Date().toISOString(),
        isDemoExtraction: true,
      };
    }

    if (req.modality === "voice") {
      return {
        uploadId: `upl-${Date.now()}`,
        fileName: req.fileName,
        modality: "voice",
        suggestedEntryType: "customer",
        suggestedTitle: `Voice Note Draft: ${req.fileName.replace(/\.[^.]+$/, "")}`,
        summary:
          "Simulated Demo Mode speech-to-text preview. Connect the FastAPI Whisper backend for real transcription.",
        extractedText: `[Demo Mode Simulated Transcript — Not real Whisper STT]\nAudio File: ${req.fileName}\n\n"Quick debrief after talking with the operations lead: dispatchers love the morning prep summary, but we need cleaner import validation before rolling out to the remaining field technicians next week."\n\nEdit this transcript before confirming it into Company Memory.`,
        processedAt: new Date().toISOString(),
        isDemoExtraction: true,
      };
    }

    if (req.modality === "image") {
      return {
        uploadId: `upl-${Date.now()}`,
        fileName: req.fileName,
        modality: "image",
        suggestedEntryType: "fact",
        suggestedTitle: `Screenshot OCR Draft: ${req.fileName.replace(/\.[^.]+$/, "")}`,
        summary:
          "Simulated Demo Mode screenshot OCR preview. Connect the FastAPI OCR backend for real extraction.",
        extractedText: `[Demo Mode Simulated OCR — Not real OCR extraction]\nImage File: ${req.fileName}\n\nObserved metrics / UI snapshot summary:\n- Step 1 Workspace Created: 88%\n- Step 2 Initial Data Uploaded: 71%\n- Step 3 Field Rollout Active (Day 21): 38%\n\nReview and refine these extracted notes before adding them to Company Memory.`,
        processedAt: new Date().toISOString(),
        isDemoExtraction: true,
      };
    }

    // Document: if plain text/md/csv was uploaded, try reading actual decoded text from base64 if small!
    let decodedPreview: string | null = null;
    if (
      req.base64Content &&
      /\.(txt|md|csv)$/i.test(req.fileName) &&
      req.sizeBytes < 100_000
    ) {
      try {
        const binary = atob(req.base64Content);
        const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
        const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes).trim();
        if (text.length > 0) {
          decodedPreview = text.slice(0, 2500);
        }
      } catch {
        decodedPreview = null;
      }
    }

    return {
      uploadId: `upl-${Date.now()}`,
      fileName: req.fileName,
      modality: "document",
      suggestedEntryType: "document" === req.modality ? "fact" : "metric",
      suggestedTitle: `Document Extract: ${req.fileName.replace(/\.[^.]+$/, "")}`,
      summary: decodedPreview
        ? `Client-side text preview read from ${req.fileName} (Demo Mode — not processed by backend RAG chunker).`
        : `Simulated Demo Mode extraction for ${req.fileName}. Connect the FastAPI document pipeline for real parsing.`,
      extractedText:
        decodedPreview ||
        `[Demo Mode Simulated Document Extract — Not real PDF/DOCX parsing]\nDocument: ${req.fileName}\n\nSummary points extracted for founder review:\n- Key operational metrics and customer assumptions captured from uploaded brief.\n- Pending verification of dates, owner, and quantitative targets.\n\nEdit this content before confirming addition to Company Memory.`,
      processedAt: new Date().toISOString(),
      isDemoExtraction: true,
    };
  },

  async runExecutiveAnalysis(
    req: ExecutiveAnalysisRequest,
    context: { startup: Startup | null; memories: MemoryEntry[] },
    signal?: AbortSignal
  ): Promise<ExecutiveAnalysisResponse> {
    await sleep(700, signal);

    const base = DEMO_EXECUTIVE_ANALYSES[req.role];
    const hasMemory = context.memories.length > 0;

    if (!hasMemory) {
      return {
        ...base,
        headline: "Insufficient Company Memory for grounded executive analysis",
        summary:
          "Demo Mode: Company Memory is currently empty. Add company facts, metrics, or customer notes so this executive perspective can ground its recommendations in real evidence.",
        companyContextUsed: ["No company memory entries currently stored."],
        keyRecommendations: [
          {
            title: "Seed Company Memory before running strategic analysis",
            detail:
              "Upload a document, record a founder voice note, or add key metrics on the Company Profile / Memory pages.",
            priority: "high",
          },
        ],
        risks: ["Running without company context would produce generic ungrounded advice."],
        nextSteps: ["Add at least 3 verified facts or metrics to Company Memory and re-run."],
        citations: [],
        groundingStatus: "insufficient",
        generatedAt: new Date().toISOString(),
        isDemoData: true,
      };
    }

    return {
      ...base,
      generatedAt: new Date().toISOString(),
      isDemoData: true,
    };
  },
};
