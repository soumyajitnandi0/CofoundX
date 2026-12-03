"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Eraser,
  Globe,
  RefreshCw,
  RotateCcw,
  Server,
  Shield,
} from "lucide-react";
import { FormattedDateTime } from "@/components/shared/relative-time";
import { ActivepiecesPanel } from "@/components/automations/activepieces-panel";
import { AiProviderSwitcher } from "@/components/shared/ai-provider-switcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useWorkspace } from "@/hooks/use-workspace";
import { API_CONFIG } from "@/lib/api/config";
import { PROTOTYPE_DISCLAIMER } from "@/lib/constants/cofoundx";

export default function SettingsPage() {
  const {
    startup,
    currentUser,
    authToken,
    logout,
    aiProvider,
    aiProvidersInfo,
    demoMode,
    setDemoMode,
    backendHealth,
    checkBackendHealth,
    compactDensity,
    setCompactDensity,
    timezone,
    setTimezone,
    resetToDemoWorkspace,
    clearToEmptyWorkspace,
  } = useWorkspace();

  const statusBadge = () => {
    switch (backendHealth.status) {
      case "connected":
        return (
          <Badge variant="success" dot>
            Backend Connected
          </Badge>
        );
      case "checking":
        return <Badge variant="accent">Checking /health...</Badge>;
      case "demo_mode":
        return (
          <Badge variant="warning" dot>
            Demo Mode Active
          </Badge>
        );
      case "unreachable":
      default:
        return (
          <Badge variant="danger" dot>
            Backend Unreachable
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="space-y-1">
        <h1 className="text-3xl font-black tracking-tight text-white">
          Settings
        </h1>
        <p className="text-xs text-[#a3a3a3]">
          Workspace preferences, Node.js + MongoDB backend diagnostics, and
          data governance.
        </p>
      </div>

      {/* Founder Authentication */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Founder Session &amp; Authentication</CardTitle>
            <CardDescription>
              Email/Password or Google OAuth session backed by MongoDB
            </CardDescription>
          </div>
          <Badge variant={authToken ? "success" : "demo"} dot>
            {authToken ? "Signed In" : "Anonymous / Demo"}
          </Badge>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-bold text-white">
              {currentUser
                ? `${currentUser.name} (${currentUser.email})`
                : "Not signed in to a live MongoDB founder account"}
            </p>
            <p className="mt-0.5 text-[#a3a3a3]">
              {currentUser
                ? `Provider: ${currentUser.authProvider ?? "local"} · Onboarding ${currentUser.onboardingCompleted ? "complete" : "pending"}`
                : "Sign in to persist company profile, memory entries, chats, and Buddy agent campaigns."}
            </p>
          </div>
          {authToken ? (
            <Button variant="outline" size="sm" onClick={logout}>
              Sign Out
            </Button>
          ) : (
            <Link href="/login">
              <Button size="sm">Sign In / Google OAuth</Button>
            </Link>
          )}
        </CardContent>
      </Card>

      {/* AI Model Provider Selection */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>AI Engine Provider (Gemini, Groq &amp; OpenAI)</CardTitle>
            <CardDescription>
              Choose which AI provider powers Buddy, Co-Founder Chat, and Executive Team analysis
            </CardDescription>
          </div>
          <Badge
            variant={
              aiProvider === "gemini"
                ? "accent"
                : aiProvider === "groq"
                  ? "warning"
                  : "success"
            }
          >
            Active:{" "}
            {aiProvider === "gemini"
              ? "Google Gemini"
              : aiProvider === "groq"
                ? "Groq Cloud"
                : "OpenAI"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#282828] p-4">
            <div>
              <p className="font-bold text-white">Select Default Model Engine</p>
              <p className="mt-0.5 text-[#a3a3a3]">
                Switch anytime between Google Gemini, Groq Cloud, and OpenAI; preference saves to your founder profile in MongoDB when signed in.
              </p>
            </div>
            <AiProviderSwitcher />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl border border-[#262626] bg-[#141414] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">Google Gemini</span>
                <Badge
                  variant={
                    aiProvidersInfo?.providers.find((p) => p.id === "gemini")
                      ?.configured
                      ? "success"
                      : "demo"
                  }
                >
                  {aiProvidersInfo?.providers.find((p) => p.id === "gemini")
                    ?.configured
                    ? "Configured"
                    : "Backend Env"}
                </Badge>
              </div>
              <p className="mt-1 font-mono text-[11px] text-[#a3a3a3]">
                Model:{" "}
                {aiProvidersInfo?.providers.find((p) => p.id === "gemini")
                  ?.model ?? "gemini-3-flash-preview"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#262626] bg-[#141414] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">Groq Cloud</span>
                <Badge
                  variant={
                    aiProvidersInfo?.providers.find((p) => p.id === "groq")
                      ?.configured
                      ? "success"
                      : "demo"
                  }
                >
                  {aiProvidersInfo?.providers.find((p) => p.id === "groq")
                    ?.configured
                    ? "Configured"
                    : "Backend Env"}
                </Badge>
              </div>
              <p className="mt-1 font-mono text-[11px] text-[#a3a3a3]">
                Model:{" "}
                {aiProvidersInfo?.providers.find((p) => p.id === "groq")
                  ?.model ?? "openai/gpt-oss-120b"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#262626] bg-[#141414] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">OpenAI</span>
                <Badge
                  variant={
                    aiProvidersInfo?.providers.find((p) => p.id === "openai")
                      ?.configured
                      ? "success"
                      : "demo"
                  }
                >
                  {aiProvidersInfo?.providers.find((p) => p.id === "openai")
                    ?.configured
                    ? "Configured"
                    : "Backend Env"}
                </Badge>
              </div>
              <p className="mt-1 font-mono text-[11px] text-[#a3a3a3]">
                Model:{" "}
                {aiProvidersInfo?.providers.find((p) => p.id === "openai")
                  ?.model ?? "gpt-4o-mini"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Activepieces Automations */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Activepieces Automations</CardTitle>
            <CardDescription>
              Connect Activepieces webhook flows to publish Instagram posts, Gmail outreach, and campaign alerts automatically
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <ActivepiecesPanel />
        </CardContent>
      </Card>

      {/* Workspace Preferences */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Workspace</CardTitle>
            <CardDescription>
              Current startup identity and display preferences
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#282828] p-4">
            <div>
              <p className="font-bold text-white">Active Startup Workspace</p>
              <p className="mt-0.5 text-[#a3a3a3]">
                {startup
                  ? `${startup.name} (${startup.sector})`
                  : "No startup configured"}
              </p>
            </div>
            <Link href={startup ? "/company" : "/onboarding"}>
              <Button variant="outline" size="sm">
                {startup ? "Manage Profile" : "Run Onboarding"}
              </Button>
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#e5e5e5]">
                Display Timezone
              </label>
              <Select value={timezone} onValueChange={setTimezone}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="America/New_York">
                    America/New_York (ET)
                  </SelectItem>
                  <SelectItem value="America/Los_Angeles">
                    America/Los_Angeles (PT)
                  </SelectItem>
                  <SelectItem value="Europe/London">
                    Europe/London (UTC/GMT)
                  </SelectItem>
                  <SelectItem value="Asia/Kolkata">
                    Asia/Kolkata (IST)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-[#282828] px-4 py-3">
              <div>
                <p className="font-bold text-white">Color-Blocked Dark Theme</p>
                <p className="text-[11px] text-[#a3a3a3]">
                  Pure-black canvas with high-contrast color surfaces
                </p>
              </div>
              <Badge variant="accent">Active</Badge>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-[#282828] px-4 py-3">
            <div>
              <p className="font-bold text-white">Compact List Density</p>
              <p className="text-[11px] text-[#a3a3a3]">
                Preference stored locally in browser
              </p>
            </div>
            <Switch
              checked={compactDensity}
              onCheckedChange={setCompactDensity}
              aria-label="Toggle compact list density"
            />
          </div>
        </CardContent>
      </Card>

      {/* Backend Connection & Demo Mode */}
      <Card>
        <CardHeader>
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <Server className="h-4 w-4 text-[#f67adf]" />
              Backend Connection
            </CardTitle>
            <CardDescription>
              Connects to the separate FastAPI application (`GET /health`, `POST /chat`, `POST /files`, `POST /executives/&#123;role&#125;`)
            </CardDescription>
          </div>
          {statusBadge()}
        </CardHeader>

        <CardContent className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#282828] p-4">
            <div className="space-y-1">
              <p className="font-bold text-white">Frontend Demo Mode</p>
              <p className="max-w-lg text-[#a3a3a3]">
                When enabled, CofoundX uses realistic simulated mock responses
                and local browser persistence without requiring the FastAPI
                server. Disable to send requests directly to the configured API endpoint.
              </p>
            </div>
            <Switch
              checked={demoMode}
              onCheckedChange={setDemoMode}
              aria-label="Toggle Frontend Demo Mode"
            />
          </div>

          <div className="grid gap-3 rounded-2xl bg-[#111111] p-4 sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#888888]">
                Configured API Base URL
              </p>
              <p className="mt-1 flex items-center gap-1.5 font-mono text-xs font-bold text-[#e0ef4a]">
                <Globe className="h-3.5 w-3.5" />
                {API_CONFIG.baseUrl}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#888888]">
                Health Check Result
              </p>
              <p className="mt-1 text-xs font-semibold text-white">
                {backendHealth.message}
              </p>
              {backendHealth.lastCheckedAt && (
                <p className="mt-0.5 text-[10px] text-[#737373]">
                  Last checked:{" "}
                  <FormattedDateTime isoDate={backendHealth.lastCheckedAt} />
                  {typeof backendHealth.latencyMs === "number"
                    ? ` · ${backendHealth.latencyMs}ms`
                    : ""}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={resetToDemoWorkspace}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Demo Data
              </Button>
              <Button variant="outline" size="sm" onClick={clearToEmptyWorkspace}>
                <Eraser className="h-3.5 w-3.5" />
                Clear to Empty State
              </Button>
            </div>

            <Button
              variant="primary"
              size="sm"
              loading={backendHealth.status === "checking"}
              onClick={() => void checkBackendHealth()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Test GET /health
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Privacy and Data */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#e0ef4a]" />
            Privacy and Data Governance
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 text-xs leading-5 text-[#d4d4d4]">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#e0ef4a]" />
            <span>
              <strong className="text-white">Founder Workspace Ownership:</strong>{" "}
              Company information, metrics, and documents belong solely to your
              startup workspace.
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#e0ef4a]" />
            <span>
              <strong className="text-white">Explicit Review Before Persistence:</strong>{" "}
              Extracted document text, image OCR, and voice transcriptions are
              always presented for founder review and editing before entering Company Memory.
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#e0ef4a]" />
            <span>
              <strong className="text-white">Decision Support Only:</strong>{" "}
              CofoundX never autonomously executes strategic, financial, or legal
              actions. Recommendations require human founder approval.
            </span>
          </div>
        </CardContent>
      </Card>

      {/* About & Mandatory Prototype Disclaimer */}
      <Card className="bg-[#fff4c4] text-black">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-4 w-4 text-black" />
            About CofoundX
          </CardTitle>
          <Badge className="bg-black text-[#fff4c4]">Frontend v0.1.0 Prototype</Badge>
        </CardHeader>
        <CardContent className="space-y-3 text-xs leading-5 text-black/85">
          <p>
            CofoundX is a multimodal AI Co-Founder and Startup Operating System
            designed around context before advice, grounded citations, and
            transparent evaluation.
          </p>
          <div className="flex items-start gap-2.5 rounded-2xl bg-black p-4 text-[#fff4c4]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#ffb249]" />
            <p className="font-semibold leading-5">{PROTOTYPE_DISCLAIMER}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
