import { env } from "../config/env.js";
import {
  AutomationIntegrationModel,
  type AutomationTriggerEvent,
  type IAutomationIntegration,
} from "../models/AutomationIntegration.js";
import type { ICampaignAsset } from "../models/CampaignAsset.js";
import type { ICompany } from "../models/Company.js";

export interface ActivepiecesDispatchResult {
  integrationId: string;
  name: string;
  event: string;
  ok: boolean;
  statusCode?: number;
  message: string;
}

export function formatAutomationResponse(doc: IAutomationIntegration) {
  return {
    _id: doc._id.toString(),
    name: doc.name,
    provider: doc.provider,
    webhookUrl: doc.webhookUrl,
    triggerEvent: doc.triggerEvent,
    authHeaderName: doc.authHeaderName || "",
    hasAuthSecret: Boolean(doc.authHeaderValue),
    enabled: doc.enabled,
    autoTriggerOnApproval: doc.autoTriggerOnApproval,
    lastTriggeredAt: doc.lastTriggeredAt?.toISOString(),
    lastStatus: doc.lastStatus,
    lastMessage: doc.lastMessage,
    recentLogs: doc.recentLogs.slice(0, 10),
    createdAt: doc.createdAt?.toISOString(),
  };
}

export function buildCampaignAutomationPayload(
  company: ICompany,
  campaign: ICampaignAsset,
  event: AutomationTriggerEvent | "test_ping"
) {
  const posters = campaign.posters ?? [];
  const emailBanner =
    posters.find((p) => p.format === "email_banner_1200x628") ?? posters[0];

  return {
    source: "cofoundx-buddy",
    event,
    triggeredAt: new Date().toISOString(),
    company: {
      id: company._id.toString(),
      name: company.name,
      sector: company.sector,
      stage: company.stage,
      website: company.website ?? null,
      targetAudience: company.targetAudience ?? null,
    },
    campaign: {
      id: campaign._id.toString(),
      campaignName: campaign.campaignName,
      objective: campaign.objective,
      targetAudience: campaign.targetAudience,
      channels: campaign.channels,
      budgetGuardrailUsd: campaign.budgetGuardrailUsd,
      approvalStatus: campaign.approvalStatus,
      instagramDrafts: campaign.instagramDrafts.map((ig, idx) => ({
        index: idx + 1,
        postType: ig.postType,
        caption: ig.caption,
        hashtags: ig.hashtags,
        fullCaption: `${ig.caption}\n\n${ig.hashtags.join(" ")}`.trim(),
        postingWindow: ig.postingWindow,
        posterImageUrl: posters[idx]?.imageUrl ?? posters[0]?.imageUrl ?? null,
        posterHeadline: posters[idx]?.headline ?? null,
      })),
      gmailDrafts: campaign.gmailDrafts.map((gm, idx) => ({
        index: idx + 1,
        subject: gm.subject,
        preheader: gm.preheader,
        audienceSegment: gm.audienceSegment,
        bodyText: gm.bodyText,
        bannerImageUrl: emailBanner?.imageUrl ?? null,
      })),
      posters: posters.map((p) => ({
        posterId: p.posterId,
        title: p.title,
        format: p.format,
        headline: p.headline,
        subheadline: p.subheadline,
        ctaText: p.ctaText,
        imageUrl: p.imageUrl ?? null,
        imageProvider: p.imageProvider ?? "svg-layout",
      })),
    },
  };
}

export async function triggerActivepiecesWebhook(params: {
  webhookUrl: string;
  payload: Record<string, unknown>;
  authHeaderName?: string;
  authHeaderValue?: string;
}): Promise<{ ok: boolean; statusCode?: number; message: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (params.authHeaderValue) {
      headers[params.authHeaderName?.trim() || "Authorization"] =
        params.authHeaderValue;
    }

    const res = await fetch(params.webhookUrl, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify(params.payload),
    });

    const text = await res.text().catch(() => res.statusText);
    if (!res.ok) {
      return {
        ok: false,
        statusCode: res.status,
        message: `HTTP ${res.status}: ${text.slice(0, 180)}`,
      };
    }

    return {
      ok: true,
      statusCode: res.status,
      message: `Delivered (HTTP ${res.status})${text ? ` — ${text.slice(0, 120)}` : ""}`,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error ? err.message : "Failed to reach Activepieces webhook.",
    };
  } finally {
    clearTimeout(timer);
  }
}

export function buildAutomationEventPayload(params: {
  company: ICompany;
  campaign?: ICampaignAsset | null;
  event: AutomationTriggerEvent | "test_ping";
}) {
  const { company, campaign, event } = params;
  const now = new Date();
  const sampleEnd = new Date(now.getTime() + 30 * 60 * 1000);
  const sampleActions = {
    action: {
      type: event === "test_ping" ? "google_calendar" : event,
      summary: `${company.name} Activepieces Schema Sample`,
      userPrompt: "Test ping from CofoundX",
    },
    calendarEvent: {
      title: `${company.name} Strategy Sync`,
      description: `Scheduled via CofoundX Buddy for ${company.name}.`,
      startTimeIso: now.toISOString(),
      endTimeIso: sampleEnd.toISOString(),
      timezone: "Asia/Kolkata",
      location: "Google Meet",
      attendees: [],
    },
    todoTask: {
      title: `Review ${company.name} campaign launch`,
      description: `Auto-created task from CofoundX Buddy.`,
      dueDateIso: sampleEnd.toISOString(),
      priority: 2,
    },
    emailMessage: {
      to: [],
      toPrimary: "",
      subject: `${company.name} — Activepieces Test Email`,
      bodyText: `Hello from ${company.name} via CofoundX + Activepieces.`,
    },
  };

  if (campaign) {
    return {
      ...buildCampaignAutomationPayload(company, campaign, event),
      ...(event === "test_ping" ? sampleActions : {}),
    };
  }
  return {
    source: "cofoundx-buddy",
    event,
    triggeredAt: now.toISOString(),
    company: {
      id: company._id.toString(),
      name: company.name,
      sector: company.sector,
      stage: company.stage,
      website: company.website ?? null,
      targetAudience: company.targetAudience ?? null,
    },
    campaign: {
      campaignName: `${company.name} Activepieces Test Ping`,
      objective: "Verify Activepieces webhook schema and connectivity",
      channels: ["instagram", "gmail"],
      instagramDrafts: [
        {
          index: 1,
          postType: "single_poster",
          caption: `Test post caption for ${company.name}`,
          hashtags: [`#${company.name.replace(/\s+/g, "")}`],
          fullCaption: `Test post caption for ${company.name}`,
          postingWindow: "Immediate test",
          posterImageUrl: null,
        },
      ],
      gmailDrafts: [
        {
          index: 1,
          subject: `${company.name} — Activepieces Test Email`,
          preheader: "Activepieces connection verified",
          audienceSegment: company.targetAudience ?? company.sector,
          bodyText: `Hello from ${company.name} via CofoundX + Activepieces.`,
          bannerImageUrl: null,
        },
      ],
      posters: [],
    },
    ...sampleActions,
  };
}

export type BuddyActionType = "google_calendar" | "todo_task" | "gmail_send";

export interface BuddyDirectActionInput {
  type: BuddyActionType;
  types?: BuddyActionType[];
  summary: string;
  userPrompt: string;
  calendarEvent?: {
    title: string;
    description: string;
    startTimeIso: string;
    endTimeIso: string;
    timezone: string;
    location?: string | null;
    attendees: string[];
  };
  todoTask?: {
    title: string;
    description: string;
    dueDateIso?: string | null;
    priority: 1 | 2 | 3 | 4;
  };
  emailMessage?: {
    to: string[];
    toPrimary: string;
    subject: string;
    bodyText: string;
  };
}

export function buildDirectActionAutomationPayload(
  company: ICompany,
  action: BuddyDirectActionInput
) {
  const actionTypes = action.types?.length ? action.types : [action.type];
  return {
    source: "cofoundx-buddy",
    event: action.type,
    events: actionTypes,
    hasCalendar: Boolean(action.calendarEvent),
    hasTodo: Boolean(action.todoTask),
    hasEmail: Boolean(action.emailMessage),
    triggeredAt: new Date().toISOString(),
    company: {
      id: company._id.toString(),
      name: company.name,
      sector: company.sector,
      stage: company.stage,
      website: company.website ?? null,
      targetAudience: company.targetAudience ?? null,
    },
    action: {
      type: action.type,
      types: actionTypes,
      summary: action.summary,
      userPrompt: action.userPrompt,
    },
    calendarEvent: action.calendarEvent ?? null,
    todoTask: action.todoTask ?? null,
    emailMessage: action.emailMessage ?? null,
  };
}

async function deliverAndRecordIntegration(params: {
  integration: IAutomationIntegration;
  event: AutomationTriggerEvent | "test_ping";
  campaignId?: string;
  payload: Record<string, unknown>;
}): Promise<ActivepiecesDispatchResult> {
  const { integration, event, campaignId, payload } = params;
  const delivery = await triggerActivepiecesWebhook({
    webhookUrl: integration.webhookUrl,
    authHeaderName: integration.authHeaderName,
    authHeaderValue: integration.authHeaderValue,
    payload,
  });

  integration.lastTriggeredAt = new Date();
  integration.lastStatus = delivery.ok ? "success" : "failed";
  integration.lastMessage = delivery.message;
  integration.recentLogs.unshift({
    executedAt: new Date(),
    event,
    campaignId,
    ok: delivery.ok,
    statusCode: delivery.statusCode,
    message: delivery.message,
  });
  integration.recentLogs = integration.recentLogs.slice(0, 15);
  await integration.save();

  return {
    integrationId: integration._id.toString(),
    name: integration.name,
    event,
    ok: delivery.ok,
    statusCode: delivery.statusCode,
    message: delivery.message,
  };
}

export async function triggerEnvActivepiecesWebhook(params: {
  company: ICompany;
  campaign?: ICampaignAsset | null;
  event: AutomationTriggerEvent | "test_ping";
  customPayload?: Record<string, unknown>;
}): Promise<ActivepiecesDispatchResult> {
  if (!env.ACTIVEPIECES_WEBHOOK_URL) {
    return {
      integrationId: "env-activepieces-webhook",
      name: "Default Server Activepieces (.env)",
      event: params.event,
      ok: false,
      message: "ACTIVEPIECES_WEBHOOK_URL is not configured in backend/.env.",
    };
  }
  const payload = params.customPayload ?? buildAutomationEventPayload(params);
  const envRes = await triggerActivepiecesWebhook({
    webhookUrl: env.ACTIVEPIECES_WEBHOOK_URL,
    authHeaderValue: env.ACTIVEPIECES_API_KEY
      ? `Bearer ${env.ACTIVEPIECES_API_KEY}`
      : undefined,
    payload,
  });
  return {
    integrationId: "env-activepieces-webhook",
    name: "Default Server Activepieces (.env)",
    event: params.event,
    ok: envRes.ok,
    statusCode: envRes.statusCode,
    message: envRes.message,
  };
}

export async function triggerSingleIntegration(params: {
  integration: IAutomationIntegration;
  company: ICompany;
  campaign?: ICampaignAsset | null;
  event: AutomationTriggerEvent | "test_ping";
}): Promise<ActivepiecesDispatchResult> {
  const { integration, company, campaign, event } = params;
  const payload = buildAutomationEventPayload({ company, campaign, event });
  return deliverAndRecordIntegration({
    integration,
    event,
    campaignId: campaign?._id.toString(),
    payload,
  });
}

export async function dispatchDirectActionToActivepieces(params: {
  company: ICompany;
  action: BuddyDirectActionInput;
}): Promise<ActivepiecesDispatchResult[]> {
  const { company, action } = params;
  const payload = buildDirectActionAutomationPayload(company, action);
  const integrations = await AutomationIntegrationModel.find({
    companyId: company._id,
    enabled: true,
  });

  const actionTypes = action.types?.length ? action.types : [action.type];
  const matching = integrations.filter(
    (i) =>
      actionTypes.includes(i.triggerEvent as BuddyActionType) ||
      i.triggerEvent === "custom" ||
      i.triggerEvent === "campaign_approved"
  );

  const results = await Promise.all(
    matching.map((integration) =>
      deliverAndRecordIntegration({
        integration,
        event: action.type,
        payload,
      })
    )
  );

  // Per-action env webhooks: one flow per action type, so a calendar request
  // never lands on the Gmail flow (and vice versa).
  const typedEnvWebhooks: { type: BuddyActionType; url: string }[] = [
    { type: "google_calendar", url: env.ACTIVEPIECES_CALENDAR_WEBHOOK_URL ?? "" },
    { type: "todo_task", url: env.ACTIVEPIECES_TODO_WEBHOOK_URL ?? "" },
    { type: "gmail_send", url: env.ACTIVEPIECES_GMAIL_WEBHOOK_URL ?? "" },
  ];
  for (const { type, url } of typedEnvWebhooks) {
    const target = url.trim();
    if (!target || !actionTypes.includes(type)) continue;
    const delivery = await triggerActivepiecesWebhook({
      webhookUrl: target,
      payload: { ...payload, event: type, events: [type] },
    });
    results.push({
      integrationId: `env-${type}`,
      name: `Env ${type} webhook (.env)`,
      event: type,
      ok: delivery.ok,
      statusCode: delivery.statusCode,
      message: delivery.message,
    });
  }

  // Legacy catch-all webhook (optional) — always last.
  if (env.ACTIVEPIECES_WEBHOOK_URL) {
    results.push(
      await triggerEnvActivepiecesWebhook({
        company,
        event: action.type,
        customPayload: payload,
      })
    );
  }

  return results;
}

export async function dispatchAutomationsForCampaign(params: {
  company: ICompany;
  campaign: ICampaignAsset;
  onlyAutoOnApproval?: boolean;
  integrationId?: string;
}): Promise<ActivepiecesDispatchResult[]> {
  const { company, campaign, onlyAutoOnApproval, integrationId } = params;

  const query: Record<string, unknown> = {
    companyId: company._id,
    enabled: true,
  };
  if (integrationId) {
    query._id = integrationId;
  } else if (onlyAutoOnApproval) {
    query.autoTriggerOnApproval = true;
  }

  const integrations = await AutomationIntegrationModel.find(query);
  const matching = integrationId
    ? integrations
    : integrations.filter((i) => {
        if (i.triggerEvent === "campaign_approved" || i.triggerEvent === "custom") {
          return true;
        }
        if (
          i.triggerEvent === "instagram_publish" &&
          campaign.channels.includes("instagram")
        ) {
          return true;
        }
        if (
          i.triggerEvent === "gmail_send" &&
          campaign.channels.includes("gmail")
        ) {
          return true;
        }
        return false;
      });

  const results = await Promise.all(
    matching.map((integration) =>
      triggerSingleIntegration({
        integration,
        company,
        campaign,
        event: integration.triggerEvent,
      })
    )
  );

  // Also trigger optional global env webhook if set and not targeting a single integration ID
  if (!integrationId && env.ACTIVEPIECES_WEBHOOK_URL) {
    results.push(
      await triggerEnvActivepiecesWebhook({
        company,
        campaign,
        event: "campaign_approved",
      })
    );
  }

  return results;
}
