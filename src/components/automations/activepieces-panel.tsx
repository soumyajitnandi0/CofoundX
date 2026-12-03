"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  FlaskConical,
  Plus,
  Send,
  Trash2,
  Workflow,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useWorkspace } from "@/hooks/use-workspace";
import type { AutomationTriggerEvent } from "@/lib/api/contracts";

const EVENT_LABELS: Record<AutomationTriggerEvent, string> = {
  campaign_approved: "All Approved Campaigns & Actions",
  instagram_publish: "Instagram Campaigns & Posters",
  gmail_send: "Gmail Outreach & Direct Emails",
  google_calendar: "Google Calendar Meetings",
  todo_task: "To-Do Tasks (Todoist / Tasks)",
  custom: "Custom / Always Trigger",
};

export function ActivepiecesPanel() {
  const {
    authToken,
    demoMode,
    automations,
    envAutomationWebhook,
    createAutomationFlow,
    toggleAutomationFlow,
    deleteAutomationFlow,
    testAutomationFlow,
    testEnvAutomationFlow,
    addToast,
  } = useWorkspace();

  const [name, setName] = React.useState("");
  const [webhookUrl, setWebhookUrl] = React.useState("");
  const [triggerEvent, setTriggerEvent] =
    React.useState<AutomationTriggerEvent>("campaign_approved");
  const [authHeaderName, setAuthHeaderName] = React.useState("");
  const [authHeaderValue, setAuthHeaderValue] = React.useState("");
  const [autoTrigger, setAutoTrigger] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [testingId, setTestingId] = React.useState<string | null>(null);

  if (!authToken || demoMode) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#3a3a3a] bg-[#111111] p-4 text-xs">
        <div className="space-y-1">
          <p className="font-black uppercase tracking-wider text-[#e0ef4a]">
            Activepieces Webhook Automations
          </p>
          <p className="text-[#a3a3a3]">
            Sign in with your account to connect Activepieces webhooks for
            automatic Instagram publishing, Gmail sequences, and Slack alerts.
          </p>
        </div>
        <Link
          href={!authToken ? "/login" : "/settings"}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#e0ef4a] px-4 py-2 font-black text-black"
        >
          {!authToken ? "Sign In" : "Settings"}
        </Link>
      </div>
    );
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      addToast({
        title: "Enter an integration name",
        variant: "warning",
      });
      return;
    }
    if (!/^https?:\/\/.+/.test(webhookUrl.trim())) {
      addToast({
        title: "Invalid webhook URL",
        description: "Paste your Activepieces Webhook Trigger URL (https://...).",
        variant: "warning",
      });
      return;
    }

    setSubmitting(true);
    try {
      await createAutomationFlow({
        name: name.trim(),
        webhookUrl: webhookUrl.trim(),
        triggerEvent,
        authHeaderName: authHeaderName.trim() || undefined,
        authHeaderValue: authHeaderValue.trim() || undefined,
        autoTriggerOnApproval: autoTrigger,
      });
      setName("");
      setWebhookUrl("");
      setAuthHeaderName("");
      setAuthHeaderValue("");
    } catch (err) {
      addToast({
        title: "Could not save Activepieces flow",
        description: err instanceof Error ? err.message : "Validation error.",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Add New Activepieces Webhook Form */}
      <form
        onSubmit={handleAdd}
        className="space-y-3 rounded-2xl border border-[#2e2e2e] bg-[#111111] p-4 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Workflow className="h-4 w-4 text-[#f67adf]" />
            <h3 className="text-sm font-black text-white">
              Connect Activepieces Webhook Flow
            </h3>
          </div>
          <Badge variant="accent">POST JSON Webhook</Badge>
        </div>

        <p className="text-[#a3a3a3]">
          In Activepieces, create a flow with <strong>Catch Webhook</strong> (or{" "}
          <strong>Webhook Trigger</strong>), paste its URL below, and connect
          Instagram Business, Gmail, LinkedIn, or Slack pieces downstream.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Flow Name">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Instagram Auto-Poster"
            />
          </FormField>

          <FormField label="Trigger Scope">
            <Select
              value={triggerEvent}
              onValueChange={(v) => setTriggerEvent(v as AutomationTriggerEvent)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(EVENT_LABELS).map(([k, label]) => (
                  <SelectItem key={k} value={k}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        </div>

        <FormField label="Activepieces Webhook URL">
          <Input
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder="https://cloud.activepieces.com/api/v1/webhooks/..."
          />
        </FormField>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Optional Auth Header Name">
            <Input
              value={authHeaderName}
              onChange={(e) => setAuthHeaderName(e.target.value)}
              placeholder="Authorization or x-webhook-secret"
            />
          </FormField>
          <FormField label="Optional Secret / Bearer Token">
            <Input
              type="password"
              value={authHeaderValue}
              onChange={(e) => setAuthHeaderValue(e.target.value)}
              placeholder="Optional secret token"
            />
          </FormField>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="flex items-center gap-2 text-xs text-[#e5e5e5]">
            <Switch
              checked={autoTrigger}
              onCheckedChange={setAutoTrigger}
              aria-label="Auto-trigger on campaign approval"
            />
            Auto-fire when founder approves a Buddy campaign
          </label>

          <Button type="submit" size="sm" disabled={submitting}>
            <Plus className="h-3.5 w-3.5" />
            {submitting ? "Connecting..." : "Connect Activepieces Flow"}
          </Button>
        </div>
      </form>

      {/* Default Server Webhook (backend/.env) */}
      {envAutomationWebhook?.configured && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#424620] bg-[#16180f] p-4 text-xs">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-black text-white">
                Default Activepieces Webhook (backend/.env)
              </span>
              <Badge variant="success">Auto-fires on approval</Badge>
            </div>
            {envAutomationWebhook.webhookUrl && (
              <p className="truncate font-mono text-[11px] text-[#c7d36f]">
                {envAutomationWebhook.webhookUrl}
              </p>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={testingId === "env"}
            onClick={async () => {
              setTestingId("env");
              try {
                await testEnvAutomationFlow();
              } finally {
                setTestingId(null);
              }
            }}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            {testingId === "env" ? "Testing..." : "Test Ping"}
          </Button>
        </div>
      )}

      {/* Connected Flows List */}
      {automations.length === 0 && !envAutomationWebhook?.configured ? (
        <div className="rounded-2xl border border-dashed border-[#333333] bg-[#111111] p-6 text-center text-xs text-[#a3a3a3]">
          No Activepieces flows connected yet. Add one above to automate
          Instagram publishing and Gmail outreach directly from Buddy campaigns.
        </div>
      ) : (
        <div className="space-y-2.5">
          {automations.map((flow) => (
            <div
              key={flow._id}
              className="space-y-2.5 rounded-2xl border border-[#2a2a2a] bg-[#111111] p-4 text-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-black text-white">
                      {flow.name}
                    </span>
                    <Badge variant="demo">
                      {EVENT_LABELS[flow.triggerEvent]}
                    </Badge>
                    {flow.lastStatus === "success" && (
                      <Badge variant="success">
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                        Delivered
                      </Badge>
                    )}
                    {flow.lastStatus === "failed" && (
                      <Badge variant="danger">
                        <XCircle className="mr-1 h-3 w-3" />
                        Failed
                      </Badge>
                    )}
                  </div>
                  <p className="truncate font-mono text-[11px] text-[#a3a3a3]">
                    {flow.webhookUrl}
                  </p>
                  {flow.lastMessage && (
                    <p className="text-[11px] text-[#d4d4d4]">
                      Last run: {flow.lastMessage}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1.5 text-[11px] text-[#d4d4d4]">
                    <Switch
                      checked={flow.enabled}
                      onCheckedChange={(val) =>
                        void toggleAutomationFlow(flow._id, { enabled: val })
                      }
                      aria-label={`Toggle ${flow.name}`}
                    />
                    {flow.enabled ? "Enabled" : "Paused"}
                  </label>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={testingId === flow._id}
                    onClick={async () => {
                      setTestingId(flow._id);
                      try {
                        await testAutomationFlow(flow._id);
                      } finally {
                        setTestingId(null);
                      }
                    }}
                  >
                    <FlaskConical className="h-3.5 w-3.5" />
                    {testingId === flow._id ? "Testing..." : "Test Ping"}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void deleteAutomationFlow(flow._id)}
                    aria-label={`Delete ${flow.name}`}
                    className="text-rose-300 hover:text-rose-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Activepieces Payload Reference */}
      <div className="rounded-2xl border border-[#242424] bg-[#141414] p-3.5 text-[11px] text-[#a3a3a3]">
        <p className="flex items-center gap-1.5 font-bold text-[#fff4c4]">
          <Send className="h-3 w-3 text-[#e0ef4a]" />
          Activepieces JSON Payload Fields Sent on Trigger
        </p>
        <p className="mt-1 font-mono leading-5">
          Campaigns: campaign.instagramDrafts[i].fullCaption,
          campaign.instagramDrafts[i].posterImageUrl, campaign.gmailDrafts[i].subject,
          campaign.gmailDrafts[i].bodyText, campaign.posters[i].imageUrl
        </p>
        <p className="mt-1 font-mono leading-5">
          Voice Actions (event): calendarEvent.title / .startTimeIso / .endTimeIso,
          todoTask.title / .dueDateIso, emailMessage.toPrimary / .subject / .bodyText
        </p>
      </div>
    </div>
  );
}
