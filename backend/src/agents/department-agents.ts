/**
 * Department agents — Marketing, Sales, Research, Operations.
 *
 * These are the operators that actually do the work. Unlike the executive layer
 * (CEO/CFO/CTO/CPO/CMO) they never delegate: each one runs the same four-step loop
 *
 *   1. recall   — pull the company memory relevant to this specific request
 *   2. search   — go to the live web when the question needs current facts
 *   3. reason   — one LLM pass that produces findings + recommendations
 *   4. act      — optionally dispatch an Activepieces automation, then write the
 *                 result back to memory so the next run compounds on this one
 *
 * Everything is grounded: the prompt only allows claims backed by the memory and
 * search blocks it is handed, and the agent is told to say "not covered by current
 * memory" rather than invent a number.
 */

import type { AiProviderId } from "../services/ai/providers.js";
import { generateJsonWithAiProvider } from "../services/ai/providers.js";
import {
  type ActivepiecesDispatchResult,
  type BuddyActionType,
  type BuddyDirectActionInput,
  dispatchDirectActionToActivepieces,
} from "../services/activepieces.service.js";
import {
  type MemoryEntryType,
  type IMemoryEntry,
} from "../models/MemoryEntry.js";
import {
  type AgentName,
  AgentRunModel,
  type IAgentRun,
  type IAgentTaskRecord,
} from "../models/AgentRun.js";
import type { ICompany } from "../models/Company.js";
import {
  createMemoryEntry,
  retrieveRelevantMemory,
} from "../services/memory.service.js";
import {
  formatWebSearchEvidence,
  webResearch,
  webSearch,
  type WebSearchResponse,
} from "../services/ai/web-search.js";
import type { AgentResult, SpecialistAgent } from "./types.js";

export const DEPARTMENT_AGENT_IDS = [
  "marketing",
  "sales",
  "research",
  "operations",
] as const;

export type DepartmentAgentId = Extract<AgentName, (typeof DEPARTMENT_AGENT_IDS)[number]>;

export function isDepartmentAgentId(value: unknown): value is DepartmentAgentId {
  return (
    typeof value === "string" &&
    (DEPARTMENT_AGENT_IDS as readonly string[]).includes(value)
  );
}

export interface DepartmentAgentSpec {
  id: DepartmentAgentId;
  title: string;
  mission: string;
  expertise: string[];
  /** "always" runs a live search; "whenAsked" searches only for current-fact questions. */
  searchPolicy: "always" | "whenAsked";
  memoryEntryType: MemoryEntryType;
  memoryTags: string[];
}

export const DEPARTMENT_AGENT_SPECS: Record<
  DepartmentAgentId,
  DepartmentAgentSpec
> = {
  marketing: {
    id: "marketing",
    title: "Marketing Agent",
    mission:
      "Own positioning, messaging, channel strategy, content and campaign planning — and turn them into copy the founder can ship.",
    expertise: [
      "positioning & messaging",
      "channel strategy (instagram, gmail, linkedin, paid)",
      "content & campaign calendars",
      "social and email copy",
      "growth experiments",
      "brand voice",
    ],
    searchPolicy: "whenAsked",
    memoryEntryType: "experiment",
    memoryTags: ["marketing", "growth", "content"],
  },
  sales: {
    id: "sales",
    title: "Sales Agent",
    mission:
      "Own pipeline: refine the ICP, write outreach, prepare discovery and demo material, handle objections, and keep deals moving.",
    expertise: [
      "ICP & segmentation",
      "outreach sequences",
      "discovery questions & demo prep",
      "objection handling",
      "pricing & packaging feedback",
      "pipeline hygiene",
    ],
    searchPolicy: "whenAsked",
    memoryEntryType: "experiment",
    memoryTags: ["sales", "pipeline", "outreach"],
  },
  research: {
    id: "research",
    title: "Research Agent",
    mission:
      "Own market, competitor and industry research. Always search the live web, cite sources, and separate verified facts from assumptions.",
    expertise: [
      "market sizing (TAM/SAM/SOM)",
      "competitor landscape & pricing",
      "industry trends & news",
      "customer & regulatory research",
      "source-cited briefing notes",
    ],
    searchPolicy: "always",
    memoryEntryType: "fact",
    memoryTags: ["research", "market", "competitors"],
  },
  operations: {
    id: "operations",
    title: "Operations Agent",
    mission:
      "Own the internal machine: processes, SOPs, hiring and onboarding plans, vendor and tooling decisions, logistics and compliance checklists.",
    expertise: [
      "process design & SOPs",
      "hiring & onboarding plans",
      "vendor / tooling evaluation",
      "checklists & runbooks",
      "logistics & compliance",
    ],
    searchPolicy: "whenAsked",
    memoryEntryType: "decision",
    memoryTags: ["operations", "process", "internal"],
  },
};

/** Questions that need current market facts → always worth a live search. */
const CURRENT_FACT_QUESTION =
  /\b(research|competitor|competition|market size|market trend|industry|trends?|latest|current|news|benchmark|what's new|how big|statistics|stats|data on|versus|\bvs\.?|landscape|regulation|pricing of)\b/i;

/**
 * Which department owns an utterance. Order matters: Research is matched first so
 * "research competitors' pricing" is not captured by Sales or Marketing.
 *
 * Deliberately narrow — these patterns must not swallow explicit automation
 * instructions (schedule / to-do / send email), which stay on the direct-action path.
 */
export const DEPARTMENT_DIRECTIVE_PATTERNS: Record<DepartmentAgentId, RegExp> = {
  research:
    /\b(research|competitors?|competition|market (size|trend|analysis|landscape)|industry (trends?|news|report)|latest (news|trends?|data)|benchmark|how big (is|are)|statistics|stats on|trends? in|what'?s happening in|regulations?)\b/i,
  sales:
    /\b(sales?|prospects?|leads?|pipeline|outreach|demo|discovery (call|questions)|close (a |the )?deal|quotes?|proposals?|negotiat\w*|objections?|buyers?|conversion rate|churn|upsell)\b/i,
  marketing:
    /\b(marketing|instagram|social media|content|branding|brand voice|seo|ad copy|ads?|promote|positioning|messaging|newsletter|email campaign|copywriting|hashtags?|engagement|growth channel)\b/i,
  operations:
    /\b(operations|ops|hiring|recruit\w*|onboarding|vendors?|suppliers?|inventory|logistics|sops?|workflows?|internal process\w*|tooling|compliance|runbook)\b/i,
};

export const DEPARTMENT_AGENT_ORDER: DepartmentAgentId[] = [
  "research",
  "sales",
  "marketing",
  "operations",
];

/** Returns the department that owns `utterance`, or null if none does. */
export function detectDepartmentAgent(
  utterance: string
): DepartmentAgentId | null {
  const lower = utterance.toLowerCase();
  for (const id of DEPARTMENT_AGENT_ORDER) {
    if (DEPARTMENT_DIRECTIVE_PATTERNS[id].test(lower)) return id;
  }
  return null;
}

export interface DepartmentAgentAction {
  type: BuddyActionType;
  shouldDispatch: boolean;
  title: string;
  description?: string;
  startTimeIso?: string;
  endTimeIso?: string;
  dueDateIso?: string;
  priority?: 1 | 2 | 3 | 4;
  to?: string;
  subject?: string;
  bodyText?: string;
}

export interface DepartmentAgentOutput {
  summary: string;
  findings: string[];
  companyImplications: string[];
  recommendations: string[];
  memoryNote?: string;
  proposedAction?: DepartmentAgentAction;
}

export interface DepartmentAgentRunResult {
  agentId: DepartmentAgentId;
  agentTitle: string;
  summary: string;
  findings: string[];
  companyImplications: string[];
  recommendations: string[];
  memoryNote: string;
  /** The memory entry written by this run (so the founder can see it compounded). */
  savedMemory: { id: string; title: string } | null;
  search: WebSearchResponse | null;
  actionDispatched: boolean;
  actionResults: ActivepiecesDispatchResult[];
  actionSkippedReason?: string;
  providerUsed: string;
  modelUsed?: string;
  /** The AgentRun record, when the caller asked for persistence. */
  run: IAgentRun | null;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    .filter((v) => v.length > 0)
    .slice(0, 8);
}

function firstString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function localTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** Next half-hour slot one hour out — a sane default when the LLM omits a time. */
function defaultStartTimeIso(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(d.getMinutes() >= 30 ? 60 : 30, 0, 0);
  return d.toISOString();
}

/**
 * Turn the LLM's proposed action into the shape Activepieces expects.
 * Returns null when the proposal is unusable (bad type, email without recipient).
 */
function buildDirectAction(params: {
  output: DepartmentAgentOutput;
  instruction: string;
  company: ICompany;
}): { action: BuddyDirectActionInput | null; skipped?: string } {
  const proposal = params.output.proposedAction;
  if (!proposal || !proposal.shouldDispatch) {
    return { action: null, skipped: "The agent did not propose a dispatchable action." };
  }

  const type = proposal.type;
  const title = firstString(proposal.title) ?? `${params.company.name} follow-up`;
  const description =
    firstString(proposal.description) ??
    `Created by the department agent: ${params.instruction.slice(0, 200)}`;
  const base = {
    summary: title,
    userPrompt: params.instruction,
  };

  if (type === "google_calendar") {
    const startTimeIso = firstString(proposal.startTimeIso) ?? defaultStartTimeIso();
    const endTimeIso =
      firstString(proposal.endTimeIso) ??
      new Date(new Date(startTimeIso).getTime() + 30 * 60 * 1000).toISOString();
    return {
      action: {
        ...base,
        type: "google_calendar",
        calendarEvent: {
          title,
          description,
          startTimeIso,
          endTimeIso,
          timezone: localTimezone(),
          location: null,
          attendees: [],
        },
      },
    };
  }

  if (type === "todo_task") {
    const priority = proposal.priority;
    return {
      action: {
        ...base,
        type: "todo_task",
        todoTask: {
          title,
          description,
          dueDateIso: firstString(proposal.dueDateIso) ?? null,
          priority:
            priority === 1 || priority === 2 || priority === 3 || priority === 4
              ? priority
              : 2,
        },
      },
    };
  }

  if (type === "gmail_send") {
    const recipient = firstString(proposal.to) ?? "";
    if (!EMAIL_RE.test(recipient)) {
      return {
        action: null,
        skipped:
          "Gmail action needs a recipient email address and none was supplied — nothing was sent.",
      };
    }
    return {
      action: {
        ...base,
        type: "gmail_send",
        emailMessage: {
          to: [recipient],
          toPrimary: recipient,
          subject: firstString(proposal.subject) ?? title,
          bodyText:
            firstString(proposal.bodyText) ?? description,
        },
      },
    };
  }

  return { action: null, skipped: `Unsupported action type "${String(type)}".` };
}

function buildSystemPrompt(spec: DepartmentAgentSpec, company: ICompany): string {
  const researchInstructions = spec.id === "research"
    ? `
Research report requirements:
- Treat the founder's geography as a hard scope. Search the named city/region and use India-wide evidence only when it helps explain the local market.
- If the founder says "my competitor" but does not name one, discover plausible competitors from the evidence. Label them as likely competitors, and say their direct relationship to this company is unconfirmed.
- Use [S1], [S2], etc. in every finding that makes a web-based factual claim. These IDs map to the supplied source list; never invent an ID.
- Give a useful report: market context, likely competitor profiles and positioning, evidence-backed comparison, implications for this company, and concrete next steps. State gaps where public evidence is missing.
- Keep sourced findings separate from company implications, which should explain what the evidence means for this startup. State gaps where public evidence is missing.
- Do not present assumptions or snippets as confirmed facts.
`
    : "";

  return `You are the ${spec.title} inside CofoundX, an AI operating system for startups.
Company: ${company.name} — ${company.sector ?? "unknown sector"}, stage "${company.stage ?? "unknown"}".

Your mandate: ${spec.mission}
Core competencies: ${spec.expertise.join("; ")}.

You are a department operator, not an executive. Do the work yourself — analyse, decide and write the deliverable. Never suggest delegating to a CEO, CFO, CTO, CPO or CMO.

Grounding rules:
- Use ONLY the Company Memory and Web Search Evidence below for facts about this company or the market, and attribute figures to their source.
- If the evidence does not cover something, write "Not covered by current memory" instead of inventing a number or a citation.
- Be specific to this company. No generic startup advice, no filler.
${researchInstructions}

Respond with JSON ONLY, matching exactly this shape:
{
  "summary": "3-5 sentences the founder can act on immediately",
  "findings": ["4-6 short evidence-backed bullet points"],
  "companyImplications": ["2-4 specific interpretations for this company, citing evidence where relevant"],
  "recommendations": ["2-5 concrete next steps doable this week"],
  "memoryNote": "one durable sentence worth remembering for future runs, or an empty string",
  "proposedAction": {
    "type": "google_calendar | todo_task | gmail_send",
    "shouldDispatch": true,
    "title": "...",
    "description": "...",
    "startTimeIso": "ISO-8601, google_calendar only",
    "endTimeIso": "ISO-8601, google_calendar only",
    "dueDateIso": "ISO-8601 date, todo_task only",
    "priority": 2,
    "to": "recipient@example.com, gmail_send only",
    "subject": "gmail_send only",
    "bodyText": "gmail_send only"
  }
}

Include "proposedAction" ONLY when the founder explicitly asked you to schedule something, create a task, or send an email — and set shouldDispatch to true only in that case. If they asked for analysis, advice or research, omit "proposedAction" entirely. For gmail_send the founder must have given you a recipient address.`;
}

function buildUserPrompt(params: {
  spec: DepartmentAgentSpec;
  company: ICompany;
  instruction: string;
  memories: { entry: IMemoryEntry }[];
  search: WebSearchResponse | null;
}): string {
  const { spec, company, instruction, memories, search } = params;

  const memoryBlock =
    memories.length > 0
      ? memories
          .map(
            ({ entry }, i) =>
              `[M${i + 1}] (${entry.entryType}) ${entry.title}: ${String(
                entry.content
              ).slice(0, 300)}`
          )
          .join("\n")
      : "(no relevant company memory yet — this appears to be new territory)";

  const metrics = company.metrics
    ? ` | MRR $${company.metrics.mrrUsd ?? 0}, runway ${
        company.metrics.runwayMonths ?? 0
      }mo, burn $${company.metrics.burnRateUsd ?? 0}/mo`
    : "";

  return `COMPANY PROFILE
Name: ${company.name}
Sector: ${company.sector ?? "unknown"}
Stage: ${company.stage ?? "unknown"}
Website: ${company.website ?? "not set"}
Problem: ${company.problemStatement ?? "not set"}
Target audience: ${company.targetAudience ?? "not set"}
Value proposition: ${company.valueProposition ?? "not set"}${metrics}
${spec.id === "research" ? `Research run date: ${new Date().toISOString().slice(0, 10)}\n` : ""}

COMPANY MEMORY (most relevant to this request)
${memoryBlock}

WEB SEARCH EVIDENCE (query: ${search?.query ?? "not run"})
${formatWebSearchEvidence(search)}
${search?.queries?.length ? `\nSEARCH QUERIES RUN\n${search.queries.map((query, i) => `[Q${i + 1}] ${query}`).join("\n")}` : ""}

FOUNDER'S REQUEST
${instruction}

Respond with JSON only.`;
}

/** Deterministic answer used when no AI provider is reachable. */
function fallbackOutput(params: {
  spec: DepartmentAgentSpec;
  company: ICompany;
  instruction: string;
  memories: { entry: IMemoryEntry }[];
  search: WebSearchResponse | null;
}): DepartmentAgentOutput {
  const { spec, company, instruction, memories, search } = params;
  const memoryTitles = memories.slice(0, 4).map(({ entry }) => entry.title);
  const sources = search?.results.slice(0, 3) ?? [];

  return {
    summary:
      memories.length > 0 || sources.length > 0
        ? `${spec.title} could not reach an AI provider, so this is assembled from what is already on hand for ${
            company.name
          }. Relevant memory: ${
            memoryTitles.join(", ") || "none yet"
          }. ${
            sources.length
              ? `Live sources found: ${sources.map((s) => s.title).join("; ")}.`
              : "No live sources were reachable."
          } Ask again once a provider is available for the full analysis of: ${instruction.slice(
            0, 160
          )}`
        : `${spec.title} could not reach an AI provider and there is no stored memory for "${instruction.slice(
            0,
            160
          )}" yet. Try again shortly, or add context from the Company Profile page.`,
    findings: [
      ...memoryTitles.map((t) => `Memory: ${t}`),
      ...sources.map((s, i) => `Source: ${s.title} [S${i + 1}]`),
    ],
    companyImplications: sources.length
      ? [
          "Treat these results as likely market leads until you confirm each company's presence in the requested region, product overlap and target customers.",
        ]
      : ["There is not enough live evidence to draw a company-specific market conclusion yet."],
    recommendations: [
      "Retry once an AI provider is reachable for the full analysis.",
      "Add the missing context to Company Profile or Company Memory so future runs start warmer.",
    ],
    memoryNote: "",
  };
}

export async function runDepartmentAgent(params: {
  agentId: DepartmentAgentId;
  company: ICompany;
  userId: string;
  instruction: string;
  aiProvider?: AiProviderId;
  /** Set false to have the agent propose but never fire an automation. */
  autoDispatch?: boolean;
  /** Persist an AgentRun record — the buddy orchestrator does this itself, so it passes false. */
  persistRun?: boolean;
  sourceModality?: "voice" | "text";
}): Promise<DepartmentAgentRunResult> {
  const {
    agentId,
    company,
    userId,
    instruction,
    aiProvider,
    autoDispatch = true,
    persistRun = false,
    sourceModality = "text",
  } = params;

  const spec = DEPARTMENT_AGENT_SPECS[agentId];
  const trimmedInstruction = instruction.trim();

  // 1. Recall — memory relevant to this request, not just the latest N entries.
  const memories = await retrieveRelevantMemory(company._id, trimmedInstruction, 6);

  // 2. Search — always for Research, otherwise when the question needs current facts.
  const wantsSearch =
    spec.searchPolicy === "always" ||
    CURRENT_FACT_QUESTION.test(trimmedInstruction);
  const search = wantsSearch
    ? spec.id === "research"
      ? await webResearch(trimmedInstruction, {
          companyName: company.name,
          sector: company.sector,
          audience: company.targetAudience,
        })
      : await webSearch(trimmedInstruction)
    : null;

  // 3. Reason — one grounded LLM pass.
  const generated = await generateJsonWithAiProvider<DepartmentAgentOutput>({
    provider: aiProvider,
    systemPrompt: buildSystemPrompt(spec, company),
    userPrompt: buildUserPrompt({
      spec,
      company,
      instruction: trimmedInstruction,
      memories,
      search,
    }),
    temperature: 0.4,
  });

  const raw = generated?.data;
  const output: DepartmentAgentOutput = {
    summary:
      firstString(raw?.summary) ??
      fallbackOutput({ spec, company, instruction: trimmedInstruction, memories, search })
        .summary,
    findings: asStringArray(raw?.findings),
    companyImplications: asStringArray(raw?.companyImplications),
    recommendations: asStringArray(raw?.recommendations),
    memoryNote: firstString(raw?.memoryNote) ?? "",
    proposedAction: raw?.proposedAction,
  };

  if (output.findings.length === 0 && output.recommendations.length === 0) {
    const fallback = fallbackOutput({
      spec,
      company,
      instruction: trimmedInstruction,
      memories,
      search,
    });
    output.findings = fallback.findings;
    output.recommendations = fallback.recommendations;
  }

  // 4a. Act — dispatch the proposed automation through Activepieces.
  let actionResults: ActivepiecesDispatchResult[] = [];
  let actionDispatched = false;
  let actionSkippedReason: string | undefined;

  if (output.proposedAction) {
    const built = buildDirectAction({
      output,
      instruction: trimmedInstruction,
      company,
    });

    if (!built.action) {
      actionSkippedReason = built.skipped;
    } else if (!autoDispatch) {
      actionSkippedReason =
        "Automation dispatch is disabled for this run — the action was proposed but not fired.";
    } else {
      try {
        actionResults = await dispatchDirectActionToActivepieces({
          company,
          action: built.action,
        });
        actionDispatched = actionResults.some((r) => r.ok);
        if (!actionDispatched) {
          actionSkippedReason = `Activepieces accepted the request but every delivery failed: ${actionResults
            .map((r) => `${r.event} (${r.statusCode ?? "n/a"}: ${r.message})`)
            .join("; ")}`;
        }
      } catch (err) {
        actionSkippedReason = `Activepieces dispatch failed: ${
          err instanceof Error ? err.message : String(err)
        }`;
      }
    }
  }

  // 4b. Remember — write the result back so the next run compounds on this one.
  let savedMemory: { id: string; title: string } | null = null;
  try {
    const title = `${spec.title}: ${trimmedInstruction.slice(0, 70)}`;
    const content = [
      output.summary,
      output.memoryNote ? `\nWorth remembering: ${output.memoryNote}` : "",
      output.findings.length ? `\nFindings:\n${output.findings.map((f) => `- ${f}`).join("\n")}` : "",
      output.companyImplications.length
        ? `\nImplications for this company:\n${output.companyImplications.map((item) => `- ${item}`).join("\n")}`
        : "",
      output.recommendations.length
        ? `\nRecommendations:\n${output.recommendations.map((r) => `- ${r}`).join("\n")}`
        : "",
      search?.results.length
        ? `\nResearch sources:\n${search.results.map((source, i) => `[S${i + 1}] ${source.title} — ${source.url}`).join("\n")}`
        : "",
      actionDispatched
        ? `\nAutomation dispatched: ${actionResults
            .filter((r) => r.ok)
            .map((r) => r.event)
            .join(", ")}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const memory = await createMemoryEntry({
      companyId: company._id,
      createdBy: userId,
      title,
      content,
      entryType: spec.memoryEntryType,
      modality: "text",
      sourceReference: `DepartmentAgent:${agentId}`,
      tags: [...spec.memoryTags, "department-agent"],
    });

    savedMemory = {
      id: String(memory._id),
      title: memory.title,
    };
  } catch (err) {
    // Memory write-back must never fail the run itself.
    if (process.env.NODE_ENV !== "test") {
      console.warn(
        `[DepartmentAgent] memory write-back failed:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  const providerUsed = generated?.providerUsed ?? "deterministic-fallback";
  const modelUsed = generated?.modelUsed;

  const result: DepartmentAgentRunResult = {
    agentId,
    agentTitle: spec.title,
    summary: output.summary,
    findings: output.findings,
    companyImplications: output.companyImplications,
    recommendations: output.recommendations,
    memoryNote: output.memoryNote ?? "",
    savedMemory,
    search,
    actionDispatched,
    actionResults,
    actionSkippedReason,
    providerUsed,
    modelUsed,
    run: null,
  };

  if (persistRun) {
    const now = new Date();
    const task: IAgentTaskRecord = {
      taskId: `dept-${Date.now()}-${agentId}`,
      fromAgent: "buddy",
      toAgent: agentId,
      instruction: trimmedInstruction,
      rationale: `${spec.title} executed the request directly (no executive delegation).`,
      status: "completed",
      outputSummary: output.summary,
      payload: {
        findings: output.findings,
        companyImplications: output.companyImplications,
        recommendations: output.recommendations,
        searchResults: search?.resultCount ?? 0,
        actionDispatched,
      },
      startedAt: now,
      completedAt: new Date(),
    };

    result.run = await AgentRunModel.create({
      companyId: company._id,
      userId,
      userUtterance: trimmedInstruction,
      sourceModality,
      detectedIntent: `department_${agentId}`,
      primaryAgent: agentId,
      status: "completed",
      buddySpeechReply: output.summary,
      aiProvider: providerUsed,
      modelUsed,
      delegatedTasks: [task],
    });
  }

  return result;
}

/** Wrapper turning the shared runner into a registry-compatible specialist. */
function departmentAgent(spec: DepartmentAgentSpec): SpecialistAgent {
  return {
    id: spec.id,
    title: spec.title,
    async execute(instruction, ctx, inputPayload) {
      const result = await runDepartmentAgent({
        agentId: spec.id,
        company: ctx.company,
        userId: ctx.userId ?? String(inputPayload?.userId ?? ""),
        instruction,
        aiProvider: ctx.aiProvider,
        autoDispatch: inputPayload?.autoDispatch !== false,
        persistRun: false,
      });

      const payload: Record<string, unknown> = {
        speechReply: result.summary,
        summary: result.summary,
        findings: result.findings,
        companyImplications: result.companyImplications,
        recommendations: result.recommendations,
        memoryNote: result.memoryNote,
        savedMemory: result.savedMemory,
        searchResults: result.search?.results ?? [],
        searchOk: result.search?.ok ?? false,
        actionDispatched: result.actionDispatched,
        actionResults: result.actionResults,
        actionSkippedReason: result.actionSkippedReason,
        providerUsed: result.providerUsed,
        modelUsed: result.modelUsed,
      };

      const agentResult: AgentResult = {
        outputSummary: result.summary,
        payload,
      };
      return agentResult;
    },
  };
}

export const marketingDepartmentAgent = departmentAgent(
  DEPARTMENT_AGENT_SPECS.marketing
);
export const salesDepartmentAgent = departmentAgent(DEPARTMENT_AGENT_SPECS.sales);
export const researchDepartmentAgent = departmentAgent(
  DEPARTMENT_AGENT_SPECS.research
);
export const operationsDepartmentAgent = departmentAgent(
  DEPARTMENT_AGENT_SPECS.operations
);

/** Public catalogue for the /api/agents listing endpoint. */
export function listDepartmentAgentDefinitions() {
  return DEPARTMENT_AGENT_IDS.map((id) => {
    const spec = DEPARTMENT_AGENT_SPECS[id];
    return {
      id: spec.id,
      title: spec.title,
      mission: spec.mission,
      expertise: spec.expertise,
      searchPolicy: spec.searchPolicy,
      automations: ["google_calendar", "todo_task", "gmail_send"] satisfies BuddyActionType[],
    };
  });
}
