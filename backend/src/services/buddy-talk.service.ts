import { detectDepartmentAgent } from "../agents/department-agents.js";
import { executeBuddyCommand } from "../agents/orchestrator.js";
import { env } from "../config/env.js";
import { AppError } from "../middleware/error-handler.js";
import type { ICompany } from "../models/Company.js";
import {
  type BuddyActionType,
  type BuddyDirectActionInput,
  dispatchDirectActionToActivepieces,
} from "./activepieces.service.js";
import {
  type AiProviderId,
  generateJsonWithAiProvider,
  generateWithAiProvider,
} from "./ai/providers.js";
import { retrieveRelevantMemory } from "./memory.service.js";

export interface BuddyConversationTurnInput {
  speaker: "user" | "buddy";
  text: string;
}

export function isAgentActionDirective(utterance: string): boolean {
  const lower = utterance.toLowerCase();

  // Explicit "charge/delegate/instruct <agent>" always wins.
  if (
    /(charge|delegate to|assign|instruct)\s+(the\s+)?(cmo|cfo|cto|cpo|ceo|designer|(marketing|sales|research|operations) agent)/i.test(
      lower
    )
  ) {
    return true;
  }

  // Campaign / creative creation keeps the existing creative pipeline.
  if (
    /\b(make|create|build|generate|launch|draft|design|prepare)\b.*\b(campaign|marketing|instagram|posters?|banners?|outreach sequence)\b/i.test(
      lower
    )
  ) {
    return true;
  }

  // An explicit calendar / to-do / email instruction stays on the direct-action
  // path — never route "email bob@x.com" to a department agent.
  if (detectDirectActionTypes(lower).length > 0) {
    return false;
  }

  // Anything else inside a department's remit is that department's work to do.
  return detectDepartmentAgent(lower) !== null;
}

export function detectBuddyDirectActions(
  utterance: string
): BuddyActionType[] {
  if (isAgentActionDirective(utterance)) {
    return [];
  }
  return detectDirectActionTypes(utterance.toLowerCase());
}

/** Raw calendar / to-do / email detection, with no routing policy applied. */
function detectDirectActionTypes(lower: string): BuddyActionType[] {
  const actions: BuddyActionType[] = [];

  if (
    /\bgoogle calendar\b/i.test(lower) ||
    /\b(add|schedule|book|create|set up|put|plan|have|got|there is|there's)\b.*\b(meeting|call|event|appointment|calendar|sync|demo|session|viva)\b/i.test(
      lower
    ) ||
    /\b(meeting|call|appointment|sync|viva)\b.*\b(today|tomorrow|\d{1,2}(?:st|nd|rd|th)|at \d{1,2})\b/i.test(
      lower
    )
  ) {
    actions.push("google_calendar");
  }

  if (
    /\b(to-?do list|to-?do|todo|todoist|google tasks?|checklist)\b/i.test(
      lower
    ) ||
    /\b(add|create|put|make|remember)\b.*\b(task|tasks|reminder)\b/i.test(
      lower
    ) ||
    /\b(?:list|check list)\s+to\b/i.test(lower) ||
    /\b(?:i have to|need to|got to|gotta|must)\s+(complete|finish|do|prepare|submit|work on|build|write|review)\b/i.test(
      lower
    )
  ) {
    actions.push("todo_task");
  }

  if (
    /\bgmail\b/i.test(lower) ||
    /\b(send|draft|compose|write|show|so)?\s*(an?\s+)?(e-?mail|mail)\s+(to|my|for|[a-z0-9._%+-]+@)/i.test(
      lower
    ) ||
    /\b(send|draft|compose|write)\b.*\b(e-?mail|mail)\b/i.test(lower) ||
    /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(lower)
  ) {
    actions.push("gmail_send");
  }

  return actions;
}

export function detectBuddyDirectActionType(
  utterance: string
): BuddyActionType | null {
  return detectBuddyDirectActions(utterance)[0] ?? null;
}

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function parseSimpleTimeAndDate(utterance: string, referenceDate = new Date()) {
  const base = new Date(referenceDate);
  if (/\btomorrow\b/i.test(utterance)) {
    base.setDate(base.getDate() + 1);
  } else {
    const dayMonth = utterance.match(
      /\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i
    );
    const monthDay = utterance.match(
      /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?\b/i
    );
    if (dayMonth) {
      const m = MONTH_INDEX[dayMonth[2].toLowerCase()];
      if (m !== undefined) {
        base.setMonth(m, Number(dayMonth[1]));
      }
    } else if (monthDay) {
      const m = MONTH_INDEX[monthDay[1].toLowerCase()];
      if (m !== undefined) {
        base.setMonth(m, Number(monthDay[2]));
      }
    }
  }

  let hours = 9;
  let minutes = 0;
  const timeMatch = utterance.match(
    /\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\b/i
  );
  // Ensure matched number is near "at " or has ":mm" / "am/pm" so "2nd December" isn't read as 2:00
  const explicitTimeMatch =
    utterance.match(
      /\bat\s+(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?/i
    ) ||
    utterance.match(/\b(\d{1,2}):(\d{2})\s*(a\.?m\.?|p\.?m\.?)?/i) ||
    utterance.match(/\b(\d{1,2})\s*(a\.?m\.?|p\.?m\.?)\b/i);

  const chosen = explicitTimeMatch ?? (timeMatch && timeMatch[3] ? timeMatch : null);
  if (chosen) {
    let h = Number(chosen[1]);
    const mins = chosen[2] ? Number(chosen[2]) : 0;
    const mer = chosen[3]?.replace(/\./g, "").toLowerCase();
    if (mer === "pm" && h < 12) h += 12;
    if (mer === "am" && h === 12) h = 0;
    if (h >= 0 && h <= 23 && mins >= 0 && mins <= 59) {
      hours = h;
      minutes = mins;
    }
  }

  base.setHours(hours, minutes, 0, 0);
  const end = new Date(base.getTime() + 30 * 60 * 1000);
  return { start: base, end };
}

function toValidIso(candidate: string | undefined, fallbackIso: string): string {
  if (!candidate) return fallbackIso;
  const ms = Date.parse(candidate);
  return Number.isNaN(ms) ? fallbackIso : new Date(ms).toISOString();
}

function buildFallbackDirectAction(
  actionTypes: BuddyActionType[],
  utterance: string,
  company: ICompany,
  resolvedEmails: string[]
): BuddyDirectActionInput {
  const inlineEmails =
    utterance.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) ?? [];
  const emails = Array.from(new Set([...inlineEmails, ...resolvedEmails]));
  const { start, end } = parseSimpleTimeAndDate(utterance);
  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
  const cleanSummary = utterance
    .replace(/^(hey|hi|ok|please)\s+(buddy\s+)?/i, "")
    .trim();

  const primaryType = actionTypes[0] ?? "google_calendar";
  const result: BuddyDirectActionInput = {
    type: primaryType,
    types: actionTypes,
    summary: cleanSummary.slice(0, 80) || `${company.name} Automation`,
    userPrompt: utterance,
  };

  if (actionTypes.includes("google_calendar")) {
    result.calendarEvent = {
      title: `${company.name} Business Meeting`,
      description: `Scheduled by CofoundX Buddy: "${utterance}"`,
      startTimeIso: start.toISOString(),
      endTimeIso: end.toISOString(),
      timezone: localTz,
      location: "Google Meet",
      attendees: emails,
    };
  }

  if (actionTypes.includes("todo_task")) {
    result.todoTask = {
      title: cleanSummary.slice(0, 100) || `Follow up for ${company.name}`,
      description: `Added by CofoundX Buddy from request: "${utterance}"`,
      dueDateIso: start.toISOString(),
      priority: 2,
    };
  }

  if (actionTypes.includes("gmail_send")) {
    result.emailMessage = {
      to: emails,
      toPrimary: emails[0] ?? "",
      subject: `${company.name}: Meeting & Follow-up`,
      bodyText: cleanSummary || `Hello from ${company.name} via CofoundX Buddy.`,
    };
  }

  return result;
}

async function resolveEmailsFromCompanyMemory(
  company: ICompany,
  utterance: string
): Promise<string[]> {
  try {
    const memories = await retrieveRelevantMemory(company._id, utterance, 5);
    const matches = memories.flatMap(
      ({ entry }) =>
        entry.content.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) ?? []
    );
    const notesMatches =
      company.operatingNotes?.match(
        /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi
      ) ?? [];
    return Array.from(new Set([...matches, ...notesMatches]));
  } catch {
    return [];
  }
}

interface WhenWords {
  dayOffset: number | null;
  hour: number | null;
  minute: number | null;
  meridiem: "am" | "pm" | null;
}

/**
 * Deterministic read of "today / tomorrow / 8:00 PM / at 8" straight from the
 * founder's words — the LLM's answer is reconciled against this afterwards.
 */
export function parseWhenWords(utterance: string): WhenWords {
  const lower = utterance.toLowerCase();

  let dayOffset: number | null = null;
  if (/\b(today|tonight|this morning|this afternoon|this evening)\b/.test(lower)) {
    dayOffset = 0;
  } else if (/\btomorrow\b/.test(lower)) {
    dayOffset = 1;
  } else if (/\byesterday\b/.test(lower)) {
    dayOffset = -1;
  }

  let hour: number | null = null;
  let minute: number | null = null;
  let meridiem: "am" | "pm" | null = null;

  const clock =
    utterance.match(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)\b/i) ??
    utterance.match(/\b(?:at|by|around|near)\s+(\d{1,2})(?::(\d{2}))?\b/i) ??
    utterance.match(/\b(\d{1,2}):(\d{2})\b/i);

  if (clock) {
    const h = Number(clock[1]);
    const mins = clock[2] ? Number(clock[2]) : 0;
    if (Number.isInteger(h) && h >= 0 && h <= 23 && mins >= 0 && mins <= 59) {
      hour = h;
      minute = mins;
      const mer = clock[3]?.replace(/\./g, "").toLowerCase();
      if (mer?.startsWith("p")) meridiem = "pm";
      else if (mer?.startsWith("a")) meridiem = "am";
    }
  }

  return { dayOffset, hour, minute, meridiem };
}

/**
 * Overrule the model's ISO timestamps with what the founder actually said.
 * - "today" / "tomorrow" / "yesterday" decide the date.
 * - "8:00 PM" decides the clock time (never 08:00); if no AM/PM was spoken,
 *   the model's AM/PM choice is kept so bare "at 8" still works.
 * - The gap between start and end is preserved.
 */
export function reconcileSchedule(params: {
  utterance: string;
  reference: Date;
  proposedStartIso?: string | null;
  proposedEndIso?: string | null;
}): { startIso: string; endIso: string } {
  const { utterance, reference, proposedStartIso, proposedEndIso } = params;
  const words = parseWhenWords(utterance);

  const proposedMs = Date.parse(proposedStartIso ?? "");
  const proposedStart = new Date(
    Number.isNaN(proposedMs) ? reference.getTime() : proposedMs
  );

  const endMs = Date.parse(proposedEndIso ?? "");
  const durationMs =
    !Number.isNaN(endMs) && endMs > proposedStart.getTime()
      ? endMs - proposedStart.getTime()
      : 30 * 60 * 1000;

  const next = new Date(proposedStart);

  if (words.dayOffset !== null) {
    const target = new Date(reference);
    target.setHours(next.getHours(), next.getMinutes(), 0, 0);
    target.setDate(reference.getDate() + words.dayOffset);
    next.setTime(target.getTime());
  }

  if (words.hour !== null) {
    let hour = words.hour % 12;
    if (words.meridiem === "pm") hour += 12;
    else if (words.meridiem === null && proposedStart.getHours() >= 12) hour += 12;
    next.setHours(hour, words.minute ?? next.getMinutes(), 0, 0);
  }

  return {
    startIso: next.toISOString(),
    endIso: new Date(next.getTime() + durationMs).toISOString(),
  };
}

async function executeBuddyDirectAction(params: {
  actionTypes: BuddyActionType[];
  company: ICompany;
  utterance: string;
  aiProvider?: AiProviderId;
}) {
  const { actionTypes, company, utterance, aiProvider } = params;
  const resolvedEmails = actionTypes.includes("gmail_send")
    ? await resolveEmailsFromCompanyMemory(company, utterance)
    : [];
  const fallback = buildFallbackDirectAction(
    actionTypes,
    utterance,
    company,
    resolvedEmails
  );
  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
  const now = new Date();
  const localStamp = new Intl.DateTimeFormat("en-CA", {
    timeZone: localTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZoneName: "longOffset",
  }).format(now);

  const extracted = await generateJsonWithAiProvider<{
    summary?: string;
    calendarEvent?: {
      title?: string;
      description?: string;
      startTimeIso?: string;
      endTimeIso?: string;
      location?: string;
      attendees?: string[];
    };
    todoTask?: {
      title?: string;
      description?: string;
      dueDateIso?: string;
      priority?: number;
    };
    emailMessage?: {
      to?: string[];
      subject?: string;
      bodyText?: string;
    };
  }>({
    provider: aiProvider,
    systemPrompt: `Extract clean structured fields for Activepieces actions [${actionTypes.join(", ")}] from the founder's request.
Current date & time in the founder's timezone (${localTz}): ${localStamp}   (UTC now: ${now.toISOString()}).
Date/time rules:
- "8:00 PM" / "8 p.m." means hour 20 — NEVER hour 08. "8:00 AM" means hour 08.
- "today" keeps today's date in ${localTz}; "tomorrow" adds exactly one day; "yesterday" subtracts one day.
- Return full ISO-8601 strings with an explicit UTC offset for ${localTz} (e.g. 2026-12-02T20:00:00+05:30).
Respond strictly in JSON matching the requested schema.`,
    userPrompt: `Company: ${company.name} (${company.sector})
Known team/contact emails from memory: ${resolvedEmails.join(", ") || "None"}
Request: "${utterance}"
Requested action types: ${JSON.stringify(actionTypes)}
Return JSON:
{
  "summary": string,
  "calendarEvent": ${
    actionTypes.includes("google_calendar")
      ? `{ "title": string, "description": string, "startTimeIso": string, "endTimeIso": string, "location": string, "attendees": string[] }`
      : "null"
  },
  "todoTask": ${
    actionTypes.includes("todo_task")
      ? `{ "title": string, "description": string, "dueDateIso": string, "priority": number }`
      : "null"
  },
  "emailMessage": ${
    actionTypes.includes("gmail_send")
      ? `{ "to": string[], "subject": string, "bodyText": string }`
      : "null"
  }
}`,
    temperature: 0.1,
  });

  const action: BuddyDirectActionInput = { ...fallback };
  const data = extracted?.data;
  if (data) {
    if (data.summary?.trim()) {
      action.summary = data.summary.trim();
    }
    if (actionTypes.includes("google_calendar") && fallback.calendarEvent) {
      const cal = data.calendarEvent;
      const startIso = toValidIso(
        cal?.startTimeIso,
        fallback.calendarEvent.startTimeIso
      );
      const defaultEndIso = new Date(
        Date.parse(startIso) + 30 * 60 * 1000
      ).toISOString();
      const endIso = toValidIso(cal?.endTimeIso, defaultEndIso);
      action.calendarEvent = {
        title: cal?.title?.trim() || fallback.calendarEvent.title,
        description:
          cal?.description?.trim() || fallback.calendarEvent.description,
        startTimeIso: startIso,
        endTimeIso: endIso,
        timezone: localTz,
        location: cal?.location?.trim() || fallback.calendarEvent.location,
        attendees: Array.isArray(cal?.attendees)
          ? cal.attendees
          : fallback.calendarEvent.attendees,
      };
    }
    if (actionTypes.includes("todo_task") && fallback.todoTask) {
      const todo = data.todoTask;
      const prio =
        typeof todo?.priority === "number" &&
        todo.priority >= 1 &&
        todo.priority <= 4
          ? (Math.round(todo.priority) as 1 | 2 | 3 | 4)
          : fallback.todoTask.priority;
      action.todoTask = {
        title: todo?.title?.trim() || fallback.todoTask.title,
        description:
          todo?.description?.trim() || fallback.todoTask.description,
        dueDateIso: toValidIso(
          todo?.dueDateIso,
          fallback.todoTask.dueDateIso ?? new Date().toISOString()
        ),
        priority: prio,
      };
    }
    if (actionTypes.includes("gmail_send") && fallback.emailMessage) {
      const em = data.emailMessage;
      const recipients =
        Array.isArray(em?.to) && em.to.length > 0
          ? em.to
          : fallback.emailMessage.to;
      action.emailMessage = {
        to: recipients,
        toPrimary: recipients[0] ?? "",
        subject: em?.subject?.trim() || fallback.emailMessage.subject,
        bodyText: em?.bodyText?.trim() || fallback.emailMessage.bodyText,
      };
    }
  }

  // Final gate: the founder's spoken words win over whatever the model inferred.
  if (action.calendarEvent) {
    const schedule = reconcileSchedule({
      utterance,
      reference: now,
      proposedStartIso: action.calendarEvent.startTimeIso,
      proposedEndIso: action.calendarEvent.endTimeIso,
    });
    action.calendarEvent.startTimeIso = schedule.startIso;
    action.calendarEvent.endTimeIso = schedule.endIso;
  }
  if (action.todoTask?.dueDateIso) {
    const schedule = reconcileSchedule({
      utterance,
      reference: now,
      proposedStartIso: action.todoTask.dueDateIso,
    });
    action.todoTask.dueDateIso = schedule.startIso;
  }

  const automationResults = await dispatchDirectActionToActivepieces({
    company,
    action,
  });

  const okResults = automationResults.filter((r) => r.ok);
  const completedLabels: string[] = [];
  if (action.calendarEvent) {
    completedLabels.push(`Google Calendar ("${action.calendarEvent.title}")`);
  }
  if (action.todoTask) {
    completedLabels.push(`To-Do ("${action.todoTask.title}")`);
  }
  if (action.emailMessage) {
    completedLabels.push(`Gmail ("${action.emailMessage.subject}")`);
  }

  const missingEmailHint =
    action.emailMessage && !action.emailMessage.toPrimary
      ? " Note: no recipient email address was provided or found in Company Memory for the Gmail step."
      : "";

  // One canonical reply so the spoken output and the on-screen output match exactly.
  let reply: string;

  if (automationResults.length === 0) {
    reply =
      "I prepared those automations, but no Activepieces webhook is enabled yet. Add one in the Activepieces tab or backend env file.";
  } else if (okResults.length > 0) {
    reply = `Done! I triggered ${okResults.length} of ${automationResults.length} Activepieces webhook(s) for ${completedLabels.join(", ")}.${missingEmailHint}`;
  } else {
    const firstErr = automationResults[0]?.message || "Webhook request failed.";
    reply = `I tried to trigger Activepieces for ${completedLabels.join(", ")}, but it returned an error: ${firstErr}`;
  }

  return {
    mode: "activepieces_action" as const,
    speechReply: reply,
    textReply: reply,
    actionSummary: action.summary,
    automationResults,
    providerUsed:
      extracted?.providerUsed ?? aiProvider ?? "deterministic-fallback",
    modelUsed: extracted?.modelUsed,
    citations: [],
    run: null,
    campaign: null,
  };
}

export async function talkWithBuddy(params: {
  company: ICompany;
  userId: string;
  utterance: string;
  history?: BuddyConversationTurnInput[];
  sourceModality?: "voice" | "text";
  aiProvider?: AiProviderId;
}) {
  const {
    company,
    userId,
    utterance,
    history = [],
    sourceModality = "voice",
    aiProvider,
  } = params;

  if (isAgentActionDirective(utterance)) {
    const result = await executeBuddyCommand({
      company,
      userId,
      utterance,
      sourceModality,
      aiProvider,
    });
    return {
      mode: "agent_delegation" as const,
      speechReply: result.run.buddySpeechReply,
      textReply: result.run.buddySpeechReply,
      providerUsed: result.run.aiProvider ?? aiProvider ?? "deterministic-fallback",
      modelUsed: result.run.modelUsed,
      citations: [],
      run: result.run,
      campaign: result.campaign,
    };
  }

  const directActionTypes = detectBuddyDirectActions(utterance);
  if (directActionTypes.length > 0) {
    return executeBuddyDirectAction({
      actionTypes: directActionTypes,
      company,
      utterance,
      aiProvider,
    });
  }

  const retrieved = await retrieveRelevantMemory(company._id, utterance, 5);
  const citations = retrieved.map(({ entry, score }) => ({
    memoryId: entry._id.toString(),
    title: entry.title,
    entryType: entry.entryType,
    modality: entry.modality,
    excerpt: entry.content.slice(0, 140),
    relevanceScore: score,
  }));

  const memoryBlock =
    retrieved.length > 0
      ? retrieved
          .map(
            ({ entry }, i) =>
              `[M${i + 1}] (${entry.entryType}) ${entry.title}: ${entry.content.slice(0, 280)}`
          )
          .join("\n")
      : "No matching stored company memory entries for this exact query.";

  const recentHistoryBlock =
    history.length > 0
      ? history
          .slice(-8)
          .map((t) => `${t.speaker === "user" ? "Founder" : "Buddy"}: ${t.text}`)
          .join("\n")
      : "New real-time voice/text session.";

  const fallbackReply =
    retrieved.length > 0
      ? `Looking at ${company.name}'s ${company.stage} stage and your note "${retrieved[0].entry.title}", ${retrieved[0].entry.content.slice(0, 150)}. Want to dig deeper or spin up an agent campaign?`
      : `I'm tuned into ${company.name} in ${company.sector} at the ${company.stage} stage. Ask me about runway, growth, customer traction, or say "make a marketing campaign" to charge the CMO agent.`;

  const aiResult = await generateJsonWithAiProvider<{
    reply?: string;
    speechReply?: string;
    textReply?: string;
    suggestedFollowUp?: string | null;
    suggestedAgentCommand?: string | null;
  }>({
    provider: aiProvider,
    systemPrompt: `You are Buddy, an Alexa-style real-time AI voice co-founder inside the ${company.name} dashboard.
Speak warmly, smartly, and directly like a seasoned startup co-founder on a live voice call.
Rules:
1. Use BOTH the founder's Company Profile / MongoDB Memory AND your broader real-world business, market, competitor, and local geography knowledge (e.g. if asked about competitors in Bangalore, pricing ideas, customer acquisition, or industry trends, answer thoughtfully with real examples and strategy!).
2. Never invent the user's private internal revenue, burn, or metrics if not recorded — distinguish clearly between their recorded startup facts and your market/strategic advice.
3. Return ONE "reply" string only. It is what Buddy both SPEAKS aloud and shows on screen, so it must be identical for both: 2 to 4 crisp conversational sentences, plain words, NO markdown symbols, NO asterisks, NO URLs, NO line breaks.
4. "reply" must answer their exact question directly and stand on its own when read aloud.
5. If spinning up the Marketing/CPO/CFO agent pipeline would help next, optionally set "suggestedAgentCommand"; otherwise null.
6. Never claim you created a Google Calendar event, sent a Gmail email, or added a to-do task in plain conversation when no automation ran.
7. Respond strictly in JSON.`,
    userPrompt: `Company Profile:
Name: ${company.name}
Sector: ${company.sector}
Stage: ${company.stage}
Description: ${company.description}
Target Audience / ICP: ${company.idealCustomerProfile || company.targetAudience || "Not specified"}
Value Proposition: ${company.valueProposition || "Not specified"}
Metrics: ${JSON.stringify(company.metrics ?? {})}

Relevant MongoDB Memory:
${memoryBlock}

Recent Conversation Turns:
${recentHistoryBlock}

Founder just said (${sourceModality}): "${utterance}"

Return JSON:
{
  "reply": string,
  "suggestedFollowUp": string | null,
  "suggestedAgentCommand": string | null
}`,
    temperature: 0.45,
  });

  const rawReply =
    aiResult?.data.reply ||
    aiResult?.data.speechReply ||
    aiResult?.data.textReply;

  if (rawReply) {
    // Single canonical reply: the spoken output and the on-screen output are the same string.
    const reply = rawReply.replace(/[*_`#]/g, "").trim() || fallbackReply;
    return {
      mode: "conversation" as const,
      speechReply: reply,
      textReply: reply,
      suggestedFollowUp: aiResult?.data.suggestedFollowUp ?? undefined,
      suggestedAgentCommand: aiResult?.data.suggestedAgentCommand ?? undefined,
      providerUsed: aiResult?.providerUsed,
      modelUsed: aiResult?.modelUsed,
      citations,
      run: null,
      campaign: null,
    };
  }

  // Fallback to plain conversational LLM call if JSON formatting failed
  const plainResult = await generateWithAiProvider({
    provider: aiProvider,
    systemPrompt: `You are Buddy, a friendly real-time voice co-founder for ${company.name} (${company.sector}, stage: ${company.stage}). Reply naturally in 2-4 plain sentences (no markdown).`,
    userPrompt: `Company: ${company.description}\nMemories:\n${memoryBlock}\nHistory:\n${recentHistoryBlock}\nFounder said: "${utterance}"`,
    temperature: 0.5,
  });

  if (plainResult?.text) {
    const cleanReply = plainResult.text.replace(/[*_`#]/g, "").trim();
    return {
      mode: "conversation" as const,
      speechReply: cleanReply,
      textReply: cleanReply,
      suggestedFollowUp: undefined,
      suggestedAgentCommand: undefined,
      providerUsed: plainResult.providerUsed,
      modelUsed: plainResult.modelUsed,
      citations,
      run: null,
      campaign: null,
    };
  }

  if (env.NODE_ENV !== "test") {
    throw new AppError(
      502,
      "AI_GENERATION_FAILED",
      "Gemini, Groq and OpenAI all failed to generate a live response. Check API quota or switch AI provider."
    );
  }

  return {
    mode: "conversation" as const,
    speechReply: fallbackReply,
    textReply: fallbackReply,
    suggestedFollowUp: undefined,
    suggestedAgentCommand: undefined,
    providerUsed: "deterministic-fallback",
    modelUsed: undefined,
    citations,
    run: null,
    campaign: null,
  };
}
