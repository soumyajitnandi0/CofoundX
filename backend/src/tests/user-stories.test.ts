import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../app.js";
import { connectDatabase, disconnectDatabase } from "../db/connect.js";

let mongod: MongoMemoryServer;
let baseUrl = "";
let server: ReturnType<ReturnType<typeof createApp>["listen"]>;

async function api<T>(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
): Promise<{ status: number; data: T }> {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = (await res.json()) as T;
  return { status: res.status, data };
}

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await disconnectDatabase();
  await mongod.stop();
});

test("Full CofoundX & Buddy multi-agent user stories flow", async () => {
  // 1. Auth guard blocks unauthenticated access
  const unauth = await api<{ error: { code: string } }>("/api/auth/me");
  assert.equal(unauth.status, 401);

  // 2. User Signs Up
  const signup = await api<{
    token: string;
    user: { id: string; email: string; onboardingCompleted: boolean };
  }>("/api/auth/signup", {
    method: "POST",
    body: {
      name: "Alex Founder",
      email: "alex@fieldlineops.example.com",
      password: "StrongPassword123!",
    },
  });
  assert.equal(signup.status, 201);
  assert.equal(signup.data.user.onboardingCompleted, false);
  assert.ok(signup.data.token.length > 20);

  // 3. User Logs In
  const login = await api<{ token: string }>("/api/auth/login", {
    method: "POST",
    body: {
      email: "alex@fieldlineops.example.com",
      password: "StrongPassword123!",
    },
  });
  assert.equal(login.status, 200);
  const token = login.data.token;

  // 4. Onboarding: Founder starts up company in system
  const onboarding = await api<{
    onboardingCompleted: boolean;
    company: { _id: string; name: string; stage: string };
  }>("/api/companies/onboarding", {
    method: "POST",
    token,
    body: {
      name: "Fieldline Ops",
      sector: "B2B Industrial Field Service SaaS",
      website: "https://fieldlineops.example.com",
      description:
        "AI-assisted dispatch and pre-visit job briefing platform for commercial HVAC teams.",
      stage: "early_users",
      problemStatement: "Contractors lose 20% of hours to repeat truck rolls.",
      targetAudience: "Operations directors at 25-150 tech HVAC firms",
      valueProposition: "Cuts repeat truck rolls with instant job-packet intelligence.",
      metrics: {
        mrrUsd: 4500,
        payingCustomers: 6,
        activeUsers: 184,
        runwayMonths: 11,
        burnRateUsd: 16500,
      },
      connectedChannels: {
        instagramHandle: "@fieldlineops",
        gmailAddress: "founders@fieldlineops.example.com",
      },
      initialBottleneck:
        "Week-3 technician drop-off during QuickBooks CSV equipment mapping.",
    },
  });
  assert.equal(onboarding.status, 201);
  assert.equal(onboarding.data.onboardingCompleted, true);
  assert.equal(onboarding.data.company.name, "Fieldline Ops");

  // 5. File Upload Draft -> Founder Confirmation -> Memory Entry
  const upload = await api<{ uploadId: string; status: string }>("/api/files", {
    method: "POST",
    token,
    body: {
      fileName: "apex_climate_roi.txt",
      mimeType: "text/plain",
      sizeBytes: 120,
      modality: "document",
      base64Content: Buffer.from(
        "Apex Climate reduced repeat rooftop diagnostics from 22% to 13% over 4 weeks.",
        "utf-8"
      ).toString("base64"),
    },
  });
  assert.equal(upload.status, 201);
  assert.equal(upload.data.status, "ready_for_review");

  const confirm = await api<{
    upload: { status: string };
    memory: { _id: string; title: string };
  }>(`/api/files/${upload.data.uploadId}/confirm`, {
    method: "POST",
    token,
    body: {
      title: "Apex Climate Repeat Truck-Roll Reduction",
      entryType: "customer",
    },
  });
  assert.equal(confirm.status, 200);
  assert.equal(confirm.data.upload.status, "confirmed");

  // 6. Grounded Co-Founder Chat & Executive Synthesis
  const chat = await api<{
    groundingStatus: string;
    citations: { title: string }[];
  }>("/api/chat", {
    method: "POST",
    token,
    body: {
      message: "How are repeat truck rolls performing for Apex Climate?",
      role: "cpo",
    },
  });
  assert.equal(chat.status, 200);
  assert.ok(chat.data.citations.length >= 1);

  const cfoExec = await api<{ role: string; groundingStatus: string }>(
    "/api/executives/cfo",
    { method: "POST", token, body: {} }
  );
  assert.equal(cfoExec.status, 200);
  assert.equal(cfoExec.data.role, "cfo");

  // 7. MAIN FLOW: Speak/Command Buddy -> Marketing Agent -> Delegates to CFO, CPO, CTO, Designer (Posters!)
  const buddyCmd = await api<{
    run: {
      _id: string;
      status: string;
      detectedIntent: string;
      primaryAgent: string;
      buddySpeechReply: string;
      delegatedTasks: {
        fromAgent: string;
        toAgent: string;
        status: string;
      }[];
    };
    campaign: {
      _id: string;
      channels: string[];
      budgetGuardrailUsd: number;
      instagramDrafts: { caption: string }[];
      gmailDrafts: { subject: string }[];
      posters: { format: string; svgMarkup: string }[];
      approvalStatus: string;
    };
  }>("/api/buddy/command", {
    method: "POST",
    token,
    body: {
      utterance:
        "Hey Buddy, make a marketing campaign for my company on Instagram and Gmail and make some posters",
      sourceModality: "voice",
    },
  });

  assert.equal(buddyCmd.status, 201);
  assert.equal(buddyCmd.data.run.detectedIntent, "marketing_campaign");
  assert.equal(buddyCmd.data.run.primaryAgent, "cmo");
  assert.equal(buddyCmd.data.run.status, "pending_founder_approval");

  const edges = buddyCmd.data.run.delegatedTasks.map(
    (t) => `${t.fromAgent}->${t.toAgent}:${t.status}`
  );
  assert.ok(edges.includes("buddy->cmo:completed"));
  assert.ok(edges.includes("cmo->cfo:completed"));
  assert.ok(edges.includes("cmo->cpo:completed"));
  assert.ok(edges.includes("cmo->cto:completed"));
  assert.ok(edges.includes("cmo->designer:completed"));

  assert.ok(buddyCmd.data.campaign.channels.includes("instagram"));
  assert.ok(buddyCmd.data.campaign.channels.includes("gmail"));
  assert.ok(buddyCmd.data.campaign.instagramDrafts.length >= 1);
  assert.ok(buddyCmd.data.campaign.gmailDrafts.length >= 1);
  assert.equal(buddyCmd.data.campaign.posters.length, 3);
  assert.ok(buddyCmd.data.campaign.posters[0].svgMarkup.startsWith("<svg"));
  assert.equal(
    buddyCmd.data.campaign.approvalStatus,
    "pending_founder_approval"
  );

  // 8. Founder approves Buddy campaign run -> persisted to MongoDB + MemoryEntry
  const approve = await api<{
    run: { status: string };
    campaign: { approvalStatus: string };
  }>(`/api/buddy/runs/${buddyCmd.data.run._id}/approve`, {
    method: "POST",
    token,
    body: {
      decision: "approved",
      founderNotes: "Approved Instagram and Gmail drafts for Tuesday launch.",
    },
  });
  assert.equal(approve.status, 200);
  assert.equal(approve.data.run.status, "approved");
  assert.equal(approve.data.campaign.approvalStatus, "approved");

  // 9. Dashboard reflects all persisted MongoDB records
  const dashboard = await api<{
    company: { name: string };
    memoryCount: number;
    recentAgentRuns: unknown[];
    recentCampaigns: unknown[];
  }>("/api/dashboard", { token });
  assert.equal(dashboard.status, 200);
  assert.equal(dashboard.data.company.name, "Fieldline Ops");
  assert.ok(dashboard.data.memoryCount >= 4);
  assert.equal(dashboard.data.recentAgentRuns.length, 1);
  assert.equal(dashboard.data.recentCampaigns.length, 1);
});
