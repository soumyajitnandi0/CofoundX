import assert from "node:assert/strict";
import test from "node:test";
import {
  detectDepartmentAgent,
  listDepartmentAgentDefinitions,
  runDepartmentAgent,
} from "../agents/department-agents.js";
import { executeBuddyCommand } from "../agents/orchestrator.js";
import {
  detectBuddyDirectActions,
  isAgentActionDirective,
} from "../services/buddy-talk.service.js";
import { AgentRunModel } from "../models/AgentRun.js";
import { AutomationIntegrationModel } from "../models/AutomationIntegration.js";
import { CampaignAssetModel } from "../models/CampaignAsset.js";
import { MemoryEntryModel } from "../models/MemoryEntry.js";
import type { ICompany } from "../models/Company.js";
import { env } from "../config/env.js";

const DDG_HTML = `<!DOCTYPE html><html><body>
<div class="result results_links">
  <a rel="nofollow" class="result__a" href="https://duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fmarket-size&amp;rut=abc123">HVAC Dispatch Market Size 2026</a>
  <a class="result__snippet" href="https://duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fmarket-size&amp;rut=abc123">The market is worth roughly $1.2B and growing 14% year over year.</a>
</div>
<div class="result results_links">
  <a rel="nofollow" class="result__a" href="https://duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fcompetitors&amp;rut=def456">Top 10 Field Service Platforms</a>
  <a class="result__snippet" href="https://duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fcompetitors&amp;rut=def456">Incumbents price per seat between $49 and $129 per user per month.</a>
</div>
</body></html>`;

interface StubOptions {
  agentOutput: Record<string, unknown>;
  searchHtml?: string;
  onPost?: (url: string, body: Record<string, unknown>) => void;
}

/**
 * Stubs global fetch across every service the agents touch: DuckDuckGo for web
 * search, the LLM providers, and the Activepieces webhook sinks.
 */
function stubFetch(opts: StubOptions) {
  return async (url: unknown, init?: RequestInit): Promise<Response> => {
    const u = String(url);

    if (u.includes("duckduckgo.com")) {
      return new Response(opts.searchHtml ?? DDG_HTML, {
        status: 200,
        headers: { "content-type": "text/html" },
      });
    }

    if (u.includes("activepieces.com")) {
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      opts.onPost?.(u, body);
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }

    if (
      u.includes("googleapis.com") ||
      u.includes("groq.com") ||
      u.includes("openai.com")
    ) {
      return new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ text: JSON.stringify(opts.agentOutput) }] } },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }

    throw new Error("offline test fetch");
  };
}

const fakeCompany = {
  _id: "comp-dept-1",
  name: "Fieldline Ops",
  sector: "B2B Industrial HVAC SaaS",
  stage: "early_users",
  website: "https://fieldlineops.example.com",
  problemStatement: "Technicians waste hours on repeat truck rolls.",
  targetAudience: "25-150 tech HVAC contractors",
  valueProposition: "Cuts repeat visits with instant pre-visit job briefs.",
  metrics: { mrrUsd: 4500, runwayMonths: 11, burnRateUsd: 16500 },
} as unknown as ICompany;

const memoryRow = {
  _id: "mem-dept-1",
  title: "Apex Climate Repeat Visit Reduction",
  content: "Apex Climate cut repeat rooftop visits from 22% to 13% over 4 weeks.",
  entryType: "customer",
  modality: "text",
  tags: ["customer"],
};

test("department routing assigns work to the owning agent without swallowing automations", () => {
  assert.equal(
    detectDepartmentAgent("research the competitor landscape in our market"),
    "research"
  );
  assert.equal(
    detectDepartmentAgent("who are our top competitors and how are they priced"),
    "research"
  );
  assert.equal(
    detectDepartmentAgent("write a cold outreach sequence for HVAC contractors"),
    "sales"
  );
  assert.equal(
    detectDepartmentAgent("give me instagram content ideas for next week"),
    "marketing"
  );
  assert.equal(
    detectDepartmentAgent("write an SOP for onboarding new hires"),
    "operations"
  );
  assert.equal(detectDepartmentAgent("how is our runway looking right now?"), null);

  // Department work reaches the agents...
  assert.equal(isAgentActionDirective("research our competitors' pricing"), true);
  assert.equal(isAgentActionDirective("draft a sales outreach sequence"), true);
  assert.equal(isAgentActionDirective("plan our hiring process"), true);

  // ...explicit automations never get swallowed by them...
  assert.equal(isAgentActionDirective("schedule a meeting at 8:00 PM"), false);
  assert.equal(isAgentActionDirective("email bob@acme.com about the pilot"), false);
  assert.equal(isAgentActionDirective("add a task to finish the ppt"), false);

  // ...and neither does plain conversation.
  assert.equal(isAgentActionDirective("how is our runway looking right now?"), false);

  assert.deepEqual(detectBuddyDirectActions("schedule a meeting at 8:00 PM"), [
    "google_calendar",
  ]);

  const agents = listDepartmentAgentDefinitions();
  assert.deepEqual(
    agents.map((a) => a.id),
    ["marketing", "sales", "research", "operations"]
  );
  assert.ok(agents.every((a) => a.mission.length > 20 && a.expertise.length > 0));
});

test("Research agent searches the live web, reasons over memory, and persists its run", async () => {
  const origMemFind = MemoryEntryModel.find;
  const origMemCreate = MemoryEntryModel.create;
  const origRunCreate = AgentRunModel.create;
  const origIntFind = AutomationIntegrationModel.find;
  const origFetch = globalThis.fetch;

  const savedMemories: Record<string, unknown>[] = [];
  const savedRuns: Record<string, unknown>[] = [];

  try {
    (globalThis as { fetch: typeof fetch }).fetch = stubFetch({
      agentOutput: {
        summary:
          "The HVAC dispatch market is about $1.2B and growing 14% YoY; incumbents price per seat while nobody ships pre-visit job briefs.",
        findings: [
          "Market size ~$1.2B, growing 14% YoY (source S1).",
          "Top competitors price per seat between $49 and $129 (source S2).",
          "No incumbent offers pre-visit job briefs — that is our gap.",
        ],
        recommendations: [
          "Price per technician outcome instead of per seat.",
          "Run a two-week pricing page test before the next raise.",
        ],
        memoryNote:
          "Competitor pricing is per-seat; we differentiate on outcomes, not seats.",
      },
    });

    (MemoryEntryModel as unknown as { find: unknown }).find = () => ({
      sort: () => ({ limit: async () => [memoryRow] }),
    });
    (MemoryEntryModel as unknown as { create: unknown }).create = async (
      doc: Record<string, unknown>
    ) => {
      savedMemories.push(doc);
      return { ...doc, _id: `mem-saved-${savedMemories.length}` };
    };
    (AgentRunModel as unknown as { create: unknown }).create = async (
      doc: Record<string, unknown>
    ) => {
      savedRuns.push(doc);
      return { ...doc, _id: `run-saved-${savedRuns.length}` };
    };
    (AutomationIntegrationModel as unknown as { find: unknown }).find =
      async () => [];

    const result = await runDepartmentAgent({
      agentId: "research",
      company: fakeCompany,
      userId: "user-1",
      instruction: "research the competitor landscape and market size for HVAC dispatch",
      sourceModality: "text",
      persistRun: true,
    });

    // Live web search actually ran and parsed real sources.
    assert.equal(result.search?.ok, true);
    assert.ok((result.search?.resultCount ?? 0) >= 2);
    assert.equal(result.search?.results[0].url, "https://example.com/market-size");
    assert.ok(result.search?.results[0].title.includes("HVAC Dispatch Market"));

    // LLM reasoning produced structured output on the requested provider.
    assert.equal(result.providerUsed, "gemini");
    assert.equal(result.findings.length, 3);
    assert.equal(result.recommendations.length, 2);
    assert.ok(result.summary.includes("$1.2B"));

    // Result was written back to memory so the next run compounds on it.
    assert.equal(savedMemories.length, 1);
    const memory = savedMemories[0];
    assert.equal(memory.sourceReference, "DepartmentAgent:research");
    assert.equal(memory.entryType, "fact");
    assert.equal(memory.createdBy, "user-1");
    assert.ok(String(memory.title).startsWith("Research Agent:"));
    assert.ok(String(memory.content).includes("Recommendations:"));
    assert.equal(result.savedMemory?.id, "mem-saved-1");

    // And the run itself was persisted for history.
    assert.equal(savedRuns.length, 1);
    const run = savedRuns[0];
    assert.equal(run.primaryAgent, "research");
    assert.equal(run.detectedIntent, "department_research");
    assert.equal(run.status, "completed");
    assert.equal(run.buddySpeechReply, result.summary);
    assert.equal(result.run !== null, true);

    // No automation was proposed, so nothing was dispatched.
    assert.equal(result.actionDispatched, false);
    assert.deepEqual(result.actionResults, []);
  } finally {
    globalThis.fetch = origFetch;
    MemoryEntryModel.find = origMemFind;
    MemoryEntryModel.create = origMemCreate;
    AgentRunModel.create = origRunCreate;
    AutomationIntegrationModel.find = origIntFind;
  }
});

test("Sales agent fires its proposed automation, and refuses an email with no recipient", async () => {
  const origMemFind = MemoryEntryModel.find;
  const origMemCreate = MemoryEntryModel.create;
  const origIntFind = AutomationIntegrationModel.find;
  const origFetch = globalThis.fetch;
  const origTodoWebhook = env.ACTIVEPIECES_TODO_WEBHOOK_URL;
  const origGmailWebhook = env.ACTIVEPIECES_GMAIL_WEBHOOK_URL;
  const origCatchAll = env.ACTIVEPIECES_WEBHOOK_URL;

  const posts: { url: string; body: Record<string, unknown> }[] = [];

  try {
    env.ACTIVEPIECES_TODO_WEBHOOK_URL =
      "https://cloud.activepieces.com/api/v1/webhooks/test-dept-todo";
    env.ACTIVEPIECES_GMAIL_WEBHOOK_URL =
      "https://cloud.activepieces.com/api/v1/webhooks/test-dept-gmail";
    env.ACTIVEPIECES_WEBHOOK_URL = undefined;

    (globalThis as { fetch: typeof fetch }).fetch = stubFetch({
      agentOutput: {
        summary: "Pilot recap is ready to send and the follow-up task is queued.",
        findings: ["Apex Climate opened the recap twice."],
        recommendations: ["Send the recap today, book the renewal call Friday."],
        memoryNote: "",
      },
      onPost: (url, body) => posts.push({ url, body }),
    });

    (MemoryEntryModel as unknown as { find: unknown }).find = () => ({
      sort: () => ({ limit: async () => [memoryRow] }),
    });
    (MemoryEntryModel as unknown as { create: unknown }).create = async (
      doc: Record<string, unknown>
    ) => ({ ...doc, _id: "mem-action" });
    (AutomationIntegrationModel as unknown as { find: unknown }).find =
      async () => [];

    // 1. A proposed to-do with shouldDispatch goes to the Todoist flow only.
    (globalThis as { fetch: typeof fetch }).fetch = stubFetch({
      agentOutput: {
        summary: "Queued the pilot recap follow-up.",
        findings: [],
        recommendations: ["Close the loop before Friday."],
        memoryNote: "",
        proposedAction: {
          type: "todo_task",
          shouldDispatch: true,
          title: "Send Apex Climate pilot recap",
          description: "Recap the 22% → 13% repeat-visit result.",
          dueDateIso: "2026-12-05",
          priority: 1,
        },
      },
      onPost: (url, body) => posts.push({ url, body }),
    });

    const todoResult = await runDepartmentAgent({
      agentId: "sales",
      company: fakeCompany,
      userId: "user-1",
      instruction: "add a task to send the Apex Climate pilot recap",
      persistRun: false,
    });

    assert.equal(todoResult.actionDispatched, true);
    assert.equal(posts.length, 1);
    assert.equal(posts[0].url, env.ACTIVEPIECES_TODO_WEBHOOK_URL);
    assert.equal(posts[0].body.event, "todo_task");
    assert.deepEqual(posts[0].body.events, ["todo_task"]);
    assert.equal(todoResult.actionSkippedReason, undefined);

    // 2. A Gmail action with no recipient is refused, not silently dropped.
    (globalThis as { fetch: typeof fetch }).fetch = stubFetch({
      agentOutput: {
        summary: "Drafted the recap email.",
        findings: [],
        recommendations: ["Confirm the recipient before sending."],
        memoryNote: "",
        proposedAction: {
          type: "gmail_send",
          shouldDispatch: true,
          title: "Pilot recap",
          subject: "Your repeat-visit results",
          bodyText: "Hi — here is the recap.",
        },
      },
      onPost: (url, body) => posts.push({ url, body }),
    });

    const gmailResult = await runDepartmentAgent({
      agentId: "sales",
      company: fakeCompany,
      userId: "user-1",
      instruction: "email the Apex Climate pilot recap",
      persistRun: false,
    });

    assert.equal(gmailResult.actionDispatched, false);
    assert.match(gmailResult.actionSkippedReason ?? "", /recipient/i);
    assert.equal(posts.length, 1, "no email may be sent without a recipient");
  } finally {
    globalThis.fetch = origFetch;
    MemoryEntryModel.find = origMemFind;
    MemoryEntryModel.create = origMemCreate;
    AutomationIntegrationModel.find = origIntFind;
    env.ACTIVEPIECES_TODO_WEBHOOK_URL = origTodoWebhook;
    env.ACTIVEPIECES_GMAIL_WEBHOOK_URL = origGmailWebhook;
    env.ACTIVEPIECES_WEBHOOK_URL = origCatchAll;
  }
});

test("Buddy charges the Marketing Agent directly instead of routing through the executive layer", async () => {
  const origMemFind = MemoryEntryModel.find;
  const origMemCreate = MemoryEntryModel.create;
  const origRunCreate = AgentRunModel.create;
  const origCampCreate = CampaignAssetModel.create;
  const origIntFind = AutomationIntegrationModel.find;
  const origFetch = globalThis.fetch;

  try {
    (globalThis as { fetch: typeof fetch }).fetch = stubFetch({
      agentOutput: {
        summary:
          "Lead with the 22% → 13% repeat-visit result: one carousel, one founder-led email, three short clips.",
        findings: [
          "Your best proof point is the Apex Climate repeat-visit drop.",
          "Instagram carousel + founder email is the cheapest test this stage.",
        ],
        recommendations: [
          "Ship one carousel this week.",
          "Send the founder email to the 40 contractor list.",
        ],
        memoryNote: "Repeat-visit reduction is our strongest marketing proof point.",
      },
    });

    (MemoryEntryModel as unknown as { find: unknown }).find = () => ({
      sort: () => ({ limit: async () => [memoryRow] }),
    });
    (MemoryEntryModel as unknown as { create: unknown }).create = async (
      doc: Record<string, unknown>
    ) => ({ ...doc, _id: "mem-mkt" });
    (AgentRunModel as unknown as { create: unknown }).create = async (
      doc: Record<string, unknown>
    ) => ({ ...doc, _id: "run-mkt" });
    (CampaignAssetModel as unknown as { create: unknown }).create = async (
      doc: Record<string, unknown>
    ) => {
      const record = { ...doc, _id: "camp-mkt", save: async () => record };
      return record;
    };
    (AutomationIntegrationModel as unknown as { find: unknown }).find =
      async () => [];

    const result = await executeBuddyCommand({
      company: fakeCompany,
      userId: "user-1",
      utterance: "Give me instagram content ideas for next week",
      sourceModality: "text",
    });

    assert.equal(result.run.detectedIntent, "marketing_strategy");
    assert.equal(result.run.primaryAgent, "marketing");
    assert.equal(result.run.status, "completed");

    // The Marketing Agent does the work itself — no CFO/CPO/CTO/Designer chain.
    const edges = result.run.delegatedTasks.map(
      (t) => `${t.fromAgent}->${t.toAgent}:${t.status}`
    );
    assert.deepEqual(edges, ["buddy->marketing:completed"]);

    // Explicit creative builds still take the existing campaign pipeline.
    const creative = await executeBuddyCommand({
      company: fakeCompany,
      userId: "user-1",
      utterance:
        "Make a marketing campaign for my company on Instagram and Gmail and make some posters",
      sourceModality: "text",
    });
    assert.equal(creative.run.primaryAgent, "cmo");
    assert.equal(creative.run.detectedIntent, "marketing_campaign");
  } finally {
    globalThis.fetch = origFetch;
    MemoryEntryModel.find = origMemFind;
    MemoryEntryModel.create = origMemCreate;
    AgentRunModel.create = origRunCreate;
    CampaignAssetModel.create = origCampCreate;
    AutomationIntegrationModel.find = origIntFind;
  }
});
