import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import {
  GENERATED_POSTERS_DIR,
  generateFluxSchnellImage,
} from "../services/ai/image-provider.js";
import { generateCampaignPosters } from "../agents/poster-generator.js";
import {
  approveOrRejectAgentRun,
  executeBuddyCommand,
} from "../agents/orchestrator.js";
import { env } from "../config/env.js";
import { signAuthToken } from "../middleware/auth.js";
import { AutomationIntegrationModel } from "../models/AutomationIntegration.js";
import { AgentRunModel } from "../models/AgentRun.js";
import { CampaignAssetModel, type ICampaignAsset } from "../models/CampaignAsset.js";
import { ChatConversationModel } from "../models/ChatConversation.js";
import type { ICompany } from "../models/Company.js";
import { MemoryEntryModel } from "../models/MemoryEntry.js";
import { UserModel } from "../models/User.js";
import {
  buildCampaignAutomationPayload,
  dispatchAutomationsForCampaign,
} from "../services/activepieces.service.js";
import {
  authenticateWithGoogleIdToken,
  loginUser,
  verifyGoogleOAuthState,
} from "../services/auth.service.js";
import { processCoFounderChat } from "../services/chat.service.js";
import {
  detectBuddyDirectActions,
  detectBuddyDirectActionType,
  isAgentActionDirective,
  reconcileSchedule,
  talkWithBuddy,
} from "../services/buddy-talk.service.js";
import {
  extractJsonFromText,
  getAiProvidersMetadata,
  resolveProviderOrder,
} from "../services/ai/providers.js";

test("Poster generator produces valid SVG posters for Instagram and Gmail", async () => {
  const fakeCompany = {
    name: "Fieldline Ops",
    sector: "B2B HVAC SaaS",
    description: "AI dispatch and pre-visit briefing workspace.",
    targetAudience: "25-150 tech HVAC contractors",
    brandColors: ["#000000", "#f67adf", "#e0ef4a", "#504bef", "#fff4c4"],
  } as unknown as ICompany;

  const posters = await generateCampaignPosters({
    company: fakeCompany,
    headline: "Cut Repeat Truck Rolls",
    valueHook: "Equip techs with site history before arrival.",
    ctaText: "Book a 15-Min Pilot",
  });

  assert.equal(posters.length, 3);
  assert.equal(posters[0].format, "instagram_square_1080");
  assert.equal(posters[1].format, "instagram_story_1080x1920");
  assert.equal(posters[2].format, "email_banner_1200x628");
  for (const poster of posters) {
    assert.ok(poster.svgMarkup.startsWith("<svg"));
    assert.ok(poster.svgMarkup.includes("FIELDLINE OPS"));
  }
});

test("Buddy charges Marketing Agent which delegates to CFO, CPO, CTO, and Designer", async () => {
  const savedRuns: Record<string, unknown>[] = [];
  const savedCampaigns: Record<string, unknown>[] = [];
  const savedMemories: Record<string, unknown>[] = [];

  const origMemFind = MemoryEntryModel.find;
  const origMemCreate = MemoryEntryModel.create;
  const origCampCreate = CampaignAssetModel.create;
  const origCampFindUpdate = CampaignAssetModel.findOneAndUpdate;
  const origRunCreate = AgentRunModel.create;
  const origRunFindOne = AgentRunModel.findOne;
  const origFetch = globalThis.fetch;

  try {
    (globalThis as { fetch: typeof fetch }).fetch = async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      budgetGuardrailUsd: 650,
                      targetCacUsd: 95,
                      summary: "Allocated $650 test budget based on $4,500 MRR.",
                      valueHook: "Instant pre-visit HVAC job briefs cut repeat truck rolls.",
                      proofPoint: "Apex Climate cut repeat visits from 22% to 13%.",
                      ctaText: "Book Pilot",
                      instagramUtmUrl: "https://fieldlineops.example.com?utm_source=instagram",
                      gmailUtmUrl: "https://fieldlineops.example.com?utm_source=gmail",
                      campaignName: "Fieldline Ops Launch Campaign",
                      objective: "Drive qualified HVAC pilot demos.",
                      headline: "Stop Repeat Truck Rolls",
                      speechReply: "Created your Fieldline Ops campaign with Instagram, Gmail, and 3 posters.",
                      instagramDrafts: [
                        {
                          postType: "single_poster",
                          caption: "Cut repeat truck rolls with instant job briefs.",
                          hashtags: ["#HVAC", "#FieldService"],
                          postingWindow: "Tuesday 9 AM",
                        },
                      ],
                      gmailDrafts: [
                        {
                          subject: "Cut repeat HVAC visits by 40%",
                          preheader: "Pre-visit briefs for dispatch teams",
                          audienceSegment: "25-150 tech HVAC contractors",
                          bodyText: "Hi {{first_name}}, see how Fieldline Ops works.",
                        },
                      ],
                      postersSpec: [
                        {
                          title: "Instagram Hero Poster",
                          format: "instagram_square_1080",
                          headline: "Stop Repeat Visits",
                          subheadline: "Instant tech briefings",
                          ctaText: "Book Pilot",
                        },
                        {
                          title: "Instagram Story Poster",
                          format: "instagram_story_1080x1920",
                          headline: "Faster HVAC Dispatch",
                          subheadline: "Cut truck rolls",
                          ctaText: "Book Pilot",
                        },
                        {
                          title: "Gmail Header Banner",
                          format: "email_banner_1200x628",
                          headline: "Fieldline Ops Briefs",
                          subheadline: "Save technician hours",
                          ctaText: "Book Pilot",
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    (MemoryEntryModel as unknown as { find: unknown }).find = () => ({
      sort: () => ({
        limit: async () => [
          {
            _id: "mem-1",
            title: "Apex Climate Repeat Visit Reduction",
            content:
              "Apex Climate cut repeat rooftop visits from 22% to 13% over 4 weeks.",
            entryType: "customer",
            modality: "text",
          },
        ],
      }),
    });

    (MemoryEntryModel as unknown as { create: unknown }).create = async (
      doc: Record<string, unknown>
    ) => {
      savedMemories.push(doc);
      return { ...doc, _id: `mem-${savedMemories.length}` };
    };

    (CampaignAssetModel as unknown as { create: unknown }).create = async (
      doc: Record<string, unknown>
    ) => {
      const record = {
        ...doc,
        _id: "camp-1",
        save: async () => record,
      };
      savedCampaigns.push(record);
      return record;
    };

    (CampaignAssetModel as unknown as { findOneAndUpdate: unknown }).findOneAndUpdate =
      async (_q: unknown, update: { $set: Record<string, unknown> }) => {
        Object.assign(savedCampaigns[0], update.$set);
        return savedCampaigns[0];
      };

    (AgentRunModel as unknown as { create: unknown }).create = async (
      doc: Record<string, unknown>
    ) => {
      const record = {
        ...doc,
        _id: "run-1",
        save: async () => record,
      };
      savedRuns.push(record);
      return record;
    };

    (AgentRunModel as unknown as { findOne: unknown }).findOne = async () =>
      savedRuns[0];

    const fakeCompany = {
      _id: "comp-1",
      name: "Fieldline Ops",
      sector: "B2B Industrial HVAC SaaS",
      website: "https://fieldlineops.example.com",
      description: "AI dispatch copilot for commercial HVAC teams.",
      stage: "early_users",
      problemStatement: "Technicians waste hours on repeat truck rolls.",
      targetAudience: "25-150 tech HVAC contractors",
      valueProposition: "Cuts repeat visits with instant pre-visit job briefs.",
      brandColors: ["#000000", "#f67adf", "#e0ef4a", "#504bef", "#fff4c4"],
      metrics: { mrrUsd: 4500, runwayMonths: 11, burnRateUsd: 16500 },
    } as unknown as ICompany;

    const result = await executeBuddyCommand({
      company: fakeCompany,
      userId: "user-1",
      utterance:
        "Make a marketing campaign for my company on Instagram and Gmail and make some posters",
      sourceModality: "voice",
    });

    assert.equal(result.run.detectedIntent, "marketing_campaign");
    assert.equal(result.run.primaryAgent, "cmo");
    assert.equal(result.run.status, "pending_founder_approval");

    const edges = result.run.delegatedTasks.map(
      (t) => `${t.fromAgent}->${t.toAgent}:${t.status}`
    );
    assert.deepEqual(edges, [
      "buddy->cmo:completed",
      "cmo->cfo:completed",
      "cmo->cpo:completed",
      "cmo->cto:completed",
      "cmo->designer:completed",
    ]);

    assert.ok(result.campaign);
    assert.equal(result.campaign.posters.length, 3);
    assert.ok(result.campaign.instagramDrafts.length >= 1);
    assert.ok(result.campaign.gmailDrafts.length >= 1);
    assert.equal(result.campaign.approvalStatus, "pending_founder_approval");

    const approved = await approveOrRejectAgentRun({
      companyId: "comp-1",
      userId: "user-1",
      runId: "run-1",
      decision: "approved",
      founderNotes: "Ship Instagram + Gmail campaign.",
    });

    assert.equal(approved.run.status, "approved");
    assert.equal(
      (approved.campaign as unknown as { approvalStatus: string }).approvalStatus,
      "approved"
    );
    assert.equal(savedMemories.length, 1);
  } finally {
    globalThis.fetch = origFetch;
    MemoryEntryModel.find = origMemFind;
    MemoryEntryModel.create = origMemCreate;
    CampaignAssetModel.create = origCampCreate;
    CampaignAssetModel.findOneAndUpdate = origCampFindUpdate;
    AgentRunModel.create = origRunCreate;
    AgentRunModel.findOne = origRunFindOne;
  }
});

test("JWT token helper signs non-empty token", () => {
  const token = signAuthToken("user-123", "founder@example.com");
  assert.equal(token.split(".").length, 3);
});

test("Google Auth creates/links user, rejects unverified email, and guards password login", async () => {
  const origFindOne = UserModel.findOne;
  const origCreate = UserModel.create;

  let storedGoogleUser: Record<string, unknown> | null = null;

  try {
    (UserModel as unknown as { findOne: unknown }).findOne = async () =>
      storedGoogleUser;

    (UserModel as unknown as { create: unknown }).create = async (
      doc: Record<string, unknown>
    ) => {
      storedGoogleUser = {
        ...doc,
        _id: "usr-google-1",
        save: async () => storedGoogleUser,
      };
      return storedGoogleUser;
    };

    // Unverified Google email must be rejected
    await assert.rejects(
      () =>
        authenticateWithGoogleIdToken("fake-token", async () => ({
          sub: "g-sub-1",
          email: "unverified@example.com",
          emailVerified: false,
          name: "Test User",
        })),
      (err: { code?: string }) => err.code === "GOOGLE_EMAIL_UNVERIFIED"
    );

    // Verified Google token creates user & returns JWT
    const res = await authenticateWithGoogleIdToken("valid-google-token", async () => ({
      sub: "g-sub-1",
      email: "founder@fieldlineops.example.com",
      emailVerified: true,
      name: "Alex Founder",
      picture: "https://example.com/avatar.png",
    }));

    assert.equal(res.user.email, "founder@fieldlineops.example.com");
    assert.equal(res.user.authProvider, "google");
    assert.equal(res.user.emailVerified, true);
    assert.equal(res.token.split(".").length, 3);

    // Google-only user attempting password login gets clear USE_GOOGLE_LOGIN error
    await assert.rejects(
      () =>
        loginUser({
          email: "founder@fieldlineops.example.com",
          password: "anything",
        }),
      (err: { code?: string }) => err.code === "USE_GOOGLE_LOGIN"
    );

    // Tampered OAuth state rejected
    assert.throws(
      () => verifyGoogleOAuthState("invalid.state.jwt"),
      (err: { code?: string }) => err.code === "INVALID_OAUTH_STATE"
    );
  } finally {
    UserModel.findOne = origFindOne;
    UserModel.create = origCreate;
  }
});

test("AI provider selector prioritizes user choice between Gemini, Groq and OpenAI", () => {
  const meta = getAiProvidersMetadata();
  assert.equal(meta.providers.length, 3);
  assert.deepEqual(
    meta.providers.map((p) => p.id),
    ["gemini", "groq", "openai"]
  );

  const geminiFirst = resolveProviderOrder("gemini");
  const groqFirst = resolveProviderOrder("groq");
  const openaiFirst = resolveProviderOrder("openai");
  if (geminiFirst.length > 0) {
    assert.equal(geminiFirst[0].id, "gemini");
  }
  if (groqFirst.length > 0) {
    assert.equal(groqFirst[0].id, "groq");
  }
  if (openaiFirst.length > 0) {
    assert.equal(openaiFirst[0].id, "openai");
  }
});

test("Buddy reconciles spoken schedule words so 8 PM never lands at 8 AM", () => {
  const ref = new Date(2026, 11, 2, 10, 0, 0); // Dec 2 2026, 10:00 local

  // Model guessed 08:00; founder clearly said 8:00 PM today
  const pm = reconcileSchedule({
    utterance: "Schedule a meeting today at 8:00 PM",
    reference: ref,
    proposedStartIso: new Date(2026, 11, 2, 8, 0, 0).toISOString(),
    proposedEndIso: new Date(2026, 11, 2, 8, 30, 0).toISOString(),
  });
  assert.equal(pm.startIso, new Date(2026, 11, 2, 20, 0, 0).toISOString());
  assert.equal(pm.endIso, new Date(2026, 11, 2, 20, 30, 0).toISOString());

  // Model kept it on Dec 2; founder said tomorrow at 8:00 AM
  const am = reconcileSchedule({
    utterance: "Meeting tomorrow at 8:00 AM",
    reference: ref,
    proposedStartIso: new Date(2026, 11, 2, 8, 0, 0).toISOString(),
    proposedEndIso: new Date(2026, 11, 2, 8, 30, 0).toISOString(),
  });
  assert.equal(am.startIso, new Date(2026, 11, 3, 8, 0, 0).toISOString());

  // Model rolled to tomorrow; founder said today
  const today = reconcileSchedule({
    utterance: "Call the investor today at 4 PM",
    reference: ref,
    proposedStartIso: new Date(2026, 11, 3, 16, 0, 0).toISOString(),
    proposedEndIso: new Date(2026, 11, 3, 16, 30, 0).toISOString(),
  });
  assert.equal(today.startIso, new Date(2026, 11, 2, 16, 0, 0).toISOString());

  // Bare "at 8" keeps the model's AM/PM choice (8 PM stays 20:00)
  const bare = reconcileSchedule({
    utterance: "Block the slot at 8",
    reference: ref,
    proposedStartIso: new Date(2026, 11, 2, 20, 0, 0).toISOString(),
    proposedEndIso: new Date(2026, 11, 2, 20, 45, 0).toISOString(),
  });
  assert.equal(bare.startIso, new Date(2026, 11, 2, 20, 0, 0).toISOString());

  // No schedule words at all -> the model's timestamps are left alone
  const untouched = reconcileSchedule({
    utterance: "Block time for the pitch deck",
    reference: ref,
    proposedStartIso: new Date(2026, 11, 4, 11, 0, 0).toISOString(),
    proposedEndIso: new Date(2026, 11, 4, 12, 0, 0).toISOString(),
  });
  assert.equal(untouched.startIso, new Date(2026, 11, 4, 11, 0, 0).toISOString());
  assert.equal(untouched.endIso, new Date(2026, 11, 4, 12, 0, 0).toISOString());
});

test("processCoFounderChat ignores non-ObjectId temporary client conversationId", async () => {
  const origMemFind = MemoryEntryModel.find;
  const origConvFindOne = ChatConversationModel.findOne;
  const origConvCreate = ChatConversationModel.create;
  const origFetch = globalThis.fetch;

  let findOneCalled = false;
  let createdConvId = "";
  let markedMessagesModified = false;

  try {
    (globalThis as { fetch: typeof fetch }).fetch = async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      directAnswer: "Prioritize week-3 onboarding retention.",
                      keyRecommendation: "Audit drop-off cohort.",
                      reasoning: ["Grounded in company stage."],
                      risksAndTradeoffs: ["Requires onboarding focus."],
                      suggestedNextSteps: ["Review activation metrics."],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    (MemoryEntryModel as unknown as { find: unknown }).find = () => ({
      sort: () => ({ limit: async () => [] }),
    });
    (ChatConversationModel as unknown as { findOne: unknown }).findOne = async () => {
      findOneCalled = true;
      return null;
    };
    (ChatConversationModel as unknown as { create: unknown }).create = async (
      doc: Record<string, unknown>
    ) => {
      createdConvId = "674b1234567890abcdef1234";
      return {
        ...doc,
        _id: createdConvId,
        messages: [],
        markModified: (path: string) => {
          if (path === "messages") markedMessagesModified = true;
        },
        save: async () => undefined,
      };
    };

    const fakeCompany = {
      _id: "674b1234567890abcdef0001",
      name: "Fieldline Ops",
      sector: "B2B SaaS",
      description: "Dispatch copilot.",
      stage: "early_users",
    } as unknown as ICompany;

    const result = await processCoFounderChat({
      company: fakeCompany,
      userId: "674b1234567890abcdef0002",
      conversationId: "conv-1796148434884",
      message: "What should we prioritize first?",
      role: "auto",
    });

    assert.equal(findOneCalled, false);
    assert.equal(markedMessagesModified, true);
    assert.equal(result.conversationId, createdConvId);
  } finally {
    globalThis.fetch = origFetch;
    MemoryEntryModel.find = origMemFind;
    ChatConversationModel.findOne = origConvFindOne;
    ChatConversationModel.create = origConvCreate;
  }
});

test("talkWithBuddy handles conversational Q&A separately from campaign execution directives", async () => {
  assert.equal(
    isAgentActionDirective(
      "Make an Instagram and Gmail marketing campaign with posters"
    ),
    true
  );
  assert.equal(
    isAgentActionDirective("How is our runway looking and what should we focus on?"),
    false
  );

  const origMemFind = MemoryEntryModel.find;
  const origFetch = globalThis.fetch;
  try {
    (globalThis as { fetch: typeof fetch }).fetch = async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      speechReply: "You have 11 months of runway with 4,500 dollars MRR. Focus on converting active HVAC pilots.",
                      textReply: "You have 11 months of runway with $4,500 MRR across 6 HVAC pilots.",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    (MemoryEntryModel as unknown as { find: unknown }).find = () => ({
      sort: () => ({
        limit: async () => [
          {
            _id: "mem-talk-1",
            title: "Runway & Burn Update",
            content: "11 months runway with $4,500 MRR across 6 HVAC pilots.",
            entryType: "metric",
            modality: "text",
            tags: ["runway"],
          },
        ],
      }),
    });

    const fakeCompany = {
      _id: "674b1234567890abcdef0001",
      name: "Fieldline Ops",
      sector: "B2B HVAC SaaS",
      description: "Dispatch copilot.",
      stage: "early_users",
      metrics: { mrrUsd: 4500, runwayMonths: 11 },
    } as unknown as ICompany;

    const reply = await talkWithBuddy({
      company: fakeCompany,
      userId: "674b1234567890abcdef0002",
      utterance: "Hey Buddy, how is our runway looking right now?",
      history: [{ speaker: "user", text: "Good morning Buddy" }],
      sourceModality: "voice",
    });

    assert.equal(reply.mode, "conversation");
    assert.ok(reply.speechReply.length > 10);
    assert.equal(reply.run, null);
    assert.equal(reply.citations.length, 1);

    const parsed = JSON.parse(
      extractJsonFromText(
        'Here is your response:\n```json\n{"speechReply": "Dynamic answer"}\n```'
      )
    ) as { speechReply: string };
    assert.equal(parsed.speechReply, "Dynamic answer");
  } finally {
    globalThis.fetch = origFetch;
    MemoryEntryModel.find = origMemFind;
  }
});

test("FLUX.1-schnell image generator stores raster poster and returns static URL", async () => {
  const origFetch = globalThis.fetch;
  const posterId = `pst-test-flux-${Date.now()}`;
  const outPath = path.join(GENERATED_POSTERS_DIR, `${posterId}.png`);

  try {
    const fakePngBytes = Buffer.alloc(160, 1);
    (globalThis as { fetch: typeof fetch }).fetch = async () =>
      new Response(fakePngBytes, {
        status: 200,
        headers: { "content-type": "image/png" },
      });

    const result = await generateFluxSchnellImage({
      posterId,
      prompt: "Festive Christmas waffle poster editorial photography",
      width: 1080,
      height: 1080,
      overrideConfig: { huggingFaceToken: "hf_test_token" },
    });

    assert.ok(result);
    assert.equal(result.imageProvider, "flux-1-schnell (huggingface)");
    assert.ok(result.imageUrl.endsWith(`/generated-posters/${posterId}.png`));
    const written = await fs.readFile(outPath);
    assert.equal(written.length, 160);
  } finally {
    globalThis.fetch = origFetch;
    await fs.rm(outPath, { force: true });
  }
});

test("Image generator falls back to Gemini Image only when FLUX fails", async () => {
  const origFetch = globalThis.fetch;
  const posterId = `pst-test-gem-fb-${Date.now()}`;
  const outPath = path.join(GENERATED_POSTERS_DIR, `${posterId}.png`);
  const fakePngB64 = Buffer.alloc(120, 2).toString("base64");

  try {
    (globalThis as { fetch: typeof fetch }).fetch = async (url) => {
      const urlStr = String(url);
      if (urlStr.includes("cloudflare.com") || urlStr.includes("huggingface.co")) {
        return new Response("flux unavailable", { status: 503 });
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      mimeType: "image/png",
                      data: fakePngB64,
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const result = await generateFluxSchnellImage({
      posterId,
      prompt: "Warm waffle poster",
      width: 1080,
      height: 1080,
      overrideConfig: {
        huggingFaceToken: "hf_test",
        geminiApiKey: "AQ.test_gemini_key",
      },
    });

    assert.ok(result);
    assert.equal(result.imageProvider, "gemini-image-fallback");
    assert.ok(result.imageUrl.endsWith(`/generated-posters/${posterId}.png`));
  } finally {
    globalThis.fetch = origFetch;
    await fs.rm(outPath, { force: true });
  }
});

test("Activepieces automation builds campaign payload and dispatches webhooks", async () => {
  const origFind = AutomationIntegrationModel.find;
  const origFetch = globalThis.fetch;
  const origEnvWebhook = env.ACTIVEPIECES_WEBHOOK_URL;
  env.ACTIVEPIECES_WEBHOOK_URL = undefined;
  let postedUrl = "";
  let postedBody: Record<string, unknown> | null = null;

  try {
    const fakeCompany = {
      _id: "674b1234567890abcdef0001",
      name: "Waffle Circle",
      sector: "Food & Beverage",
      stage: "early_users",
    } as unknown as ICompany;

    const fakeCampaign = {
      _id: "674b1234567890abcdef0099",
      campaignName: "Christmas Waffle Blitz",
      objective: "Drive holiday orders",
      targetAudience: "Bangalore dessert lovers",
      channels: ["instagram", "gmail"],
      budgetGuardrailUsd: 300,
      approvalStatus: "approved",
      instagramDrafts: [
        {
          postType: "single_poster",
          caption: "Warm holiday waffles!",
          hashtags: ["#WaffleCircle"],
          postingWindow: "Friday 6 PM",
        },
      ],
      gmailDrafts: [],
      posters: [
        {
          posterId: "pst-1",
          title: "Christmas Hero",
          format: "instagram_square_1080",
          headline: "Warm Holiday Waffles",
          subheadline: "Freshly baked",
          ctaText: "Order Now",
          palette: { background: "#000000", accent: "#f67adf", text: "#ffffff" },
          imagePrompt: "Holiday waffle poster",
          imageUrl: "http://localhost:8000/generated-posters/pst-1.jpg",
          svgMarkup: "<svg></svg>",
        },
      ],
    } as unknown as ICampaignAsset;

    const payload = buildCampaignAutomationPayload(
      fakeCompany,
      fakeCampaign,
      "campaign_approved"
    );
    assert.equal(payload.campaign.instagramDrafts[0].posterImageUrl, "http://localhost:8000/generated-posters/pst-1.jpg");

    const fakeIntegration = {
      _id: { toString: () => "auto-1" },
      name: "Instagram Auto-Poster",
      webhookUrl: "https://cloud.activepieces.com/api/v1/webhooks/demo-hook",
      triggerEvent: "instagram_publish",
      enabled: true,
      autoTriggerOnApproval: true,
      recentLogs: [],
      save: async () => fakeIntegration,
    };

    (AutomationIntegrationModel as unknown as { find: unknown }).find = async () => [
      fakeIntegration,
    ];
    (globalThis as { fetch: typeof fetch }).fetch = async (url, init) => {
      postedUrl = String(url);
      postedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(JSON.stringify({ accepted: true }), { status: 200 });
    };

    const results = await dispatchAutomationsForCampaign({
      company: fakeCompany,
      campaign: fakeCampaign,
      onlyAutoOnApproval: true,
    });

    assert.equal(results.length, 1);
    assert.equal(results[0].ok, true);
    assert.equal(
      postedUrl,
      "https://cloud.activepieces.com/api/v1/webhooks/demo-hook"
    );
    assert.equal(
      (postedBody as unknown as { company?: { name?: string } } | null)?.company
        ?.name,
      "Waffle Circle"
    );
  } finally {
    AutomationIntegrationModel.find = origFind;
    globalThis.fetch = origFetch;
    env.ACTIVEPIECES_WEBHOOK_URL = origEnvWebhook;
  }
});

test("talkWithBuddy extracts combined calendar, email, and todo actions from natural voice speech", async () => {
  const combinedUtterance =
    "hey buddy i have a meeting today about my business at 8:00 p.m. show mail my co-founder Rajdeep and i have to complete the PPT before the work";
  const detected = detectBuddyDirectActions(combinedUtterance);
  assert.deepEqual(detected, ["google_calendar", "todo_task", "gmail_send"]);

  const origFind = AutomationIntegrationModel.find;
  const origMemFind = MemoryEntryModel.find;
  const origFetch = globalThis.fetch;
  const origEnvWebhook = env.ACTIVEPIECES_WEBHOOK_URL;
  let capturedBody: Record<string, unknown> | null = null;

  try {
    env.ACTIVEPIECES_WEBHOOK_URL =
      "https://cloud.activepieces.com/api/v1/webhooks/test-multi";
    (AutomationIntegrationModel as unknown as { find: unknown }).find = async () =>
      [];
    (MemoryEntryModel as unknown as { find: unknown }).find = () => ({
      sort: () => ({
        limit: async () => [
          {
            _id: "mem-rajdeep",
            title: "Co-founder Contact",
            content: "Rajdeep email: rajdeep@wafflecircle.com",
            entryType: "note",
            modality: "text",
            tags: ["team"],
          },
        ],
      }),
    });

    (globalThis as { fetch: typeof fetch }).fetch = async (url, init) => {
      if (String(url).includes("activepieces.com")) {
        capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      throw new Error("offline test fetch");
    };

    const fakeCompany = {
      _id: "674b1234567890abcdef0001",
      name: "Waffle Circle",
      sector: "Food & Beverage",
      stage: "early_users",
    } as unknown as ICompany;

    const reply = await talkWithBuddy({
      company: fakeCompany,
      userId: "674b1234567890abcdef0002",
      utterance: combinedUtterance,
      sourceModality: "voice",
    });

    assert.equal(reply.mode, "activepieces_action");
    const parsed = capturedBody as unknown as {
      events?: string[];
      calendarEvent?: { startTimeIso?: string; title?: string };
      todoTask?: { title?: string };
      emailMessage?: { toPrimary?: string };
    } | null;
    assert.deepEqual(parsed?.events, [
      "google_calendar",
      "todo_task",
      "gmail_send",
    ]);
    assert.ok(parsed?.calendarEvent?.startTimeIso);
    const startDt = new Date(parsed!.calendarEvent!.startTimeIso!);
    assert.equal(startDt.getHours(), 20);
    assert.equal(startDt.getMinutes(), 0);
    assert.ok(parsed?.todoTask?.title);
    assert.equal(parsed?.emailMessage?.toPrimary, "rajdeep@wafflecircle.com");
  } finally {
    AutomationIntegrationModel.find = origFind;
    MemoryEntryModel.find = origMemFind;
    globalThis.fetch = origFetch;
    env.ACTIVEPIECES_WEBHOOK_URL = origEnvWebhook;
  }
});

test("talkWithBuddy detects Google Calendar, Todoist, and Gmail actions and dispatches Activepieces webhook", async () => {
  assert.equal(
    detectBuddyDirectActionType(
      "hey buddy add a meeting at 8:00 a.m. to my Google calendar on 2nd December"
    ),
    "google_calendar"
  );
  assert.equal(
    detectBuddyDirectActionType("add finish pitch deck to my Todoist to-do list"),
    "todo_task"
  );
  assert.equal(
    detectBuddyDirectActionType("send an email to founder@example.com about launch"),
    "gmail_send"
  );

  const origFind = AutomationIntegrationModel.find;
  const origFetch = globalThis.fetch;
  const origEnvWebhook = env.ACTIVEPIECES_WEBHOOK_URL;
  let capturedBody: Record<string, unknown> | null = null;
  let capturedUrl = "";

  try {
    env.ACTIVEPIECES_WEBHOOK_URL =
      "https://cloud.activepieces.com/api/v1/webhooks/test-cal";
    (AutomationIntegrationModel as unknown as { find: unknown }).find = async () =>
      [];

    (globalThis as { fetch: typeof fetch }).fetch = async (url, init) => {
      const target = String(url);
      if (target.includes("activepieces.com")) {
        capturedUrl = target;
        capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      // Simulate offline/unavailable LLM so deterministic parser handles the calendar extraction
      throw new Error("offline test fetch");
    };

    const fakeCompany = {
      _id: "674b1234567890abcdef0001",
      name: "Waffle Circle",
      sector: "Food & Beverage",
      stage: "early_users",
    } as unknown as ICompany;

    const reply = await talkWithBuddy({
      company: fakeCompany,
      userId: "674b1234567890abcdef0002",
      utterance:
        "hey buddy add a meeting at 8:00 a.m. to my Google calendar on 2nd December",
      sourceModality: "text",
    });

    assert.equal(reply.mode, "activepieces_action");
    assert.equal(
      capturedUrl,
      "https://cloud.activepieces.com/api/v1/webhooks/test-cal"
    );
    const bodyTyped = capturedBody as unknown as {
      event?: string;
      calendarEvent?: { startTimeIso?: string };
    } | null;
    assert.equal(bodyTyped?.event, "google_calendar");
    assert.ok(bodyTyped?.calendarEvent?.startTimeIso);
    const parsedStart = new Date(bodyTyped!.calendarEvent!.startTimeIso!);
    assert.equal(parsedStart.getHours(), 8);
    assert.equal(parsedStart.getMinutes(), 0);
    assert.equal(parsedStart.getMonth(), 11);
    assert.equal(parsedStart.getDate(), 2);
  } finally {
    AutomationIntegrationModel.find = origFind;
    globalThis.fetch = origFetch;
    env.ACTIVEPIECES_WEBHOOK_URL = origEnvWebhook;
  }
});
