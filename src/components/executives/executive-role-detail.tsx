"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  MessageSquareText,
  Play,
  ShieldCheck,
} from "lucide-react";
import {
  CitationChip,
  ExecutiveRoleBadge,
  GroundingBadge,
} from "@/components/shared/grounding-badge";
import { Badge, DemoDataBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ErrorState } from "@/components/ui/states";
import { AiProviderSwitcher } from "@/components/shared/ai-provider-switcher";
import { FormattedDateTime } from "@/components/shared/relative-time";
import { useWorkspace } from "@/hooks/use-workspace";
import { cofoundxApi } from "@/lib/api/client";
import {
  ACTIVE_EXECUTIVE_ROLE_IDS,
  EXECUTIVE_ROLES,
} from "@/lib/constants/cofoundx";
import type { ActiveExecutiveRole } from "@/types/cofoundx";

export function ExecutiveRoleDetailClient({
  role,
}: {
  role: ActiveExecutiveRole;
}) {
  const router = useRouter();
  const {
    startup,
    memoryEntries,
    demoMode,
    aiProvider,
    executiveAnalyses,
    setExecutiveAnalysis,
    setSelectedRole,
    openMemoryDrawer,
    addToast,
  } = useWorkspace();

  const [isRunning, setIsRunning] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const meta = EXECUTIVE_ROLES[role];
  const analysis = executiveAnalyses[role];

  const handleRunAnalysis = async () => {
    setErrorMsg(null);
    setIsRunning(true);
    try {
      const result = await cofoundxApi.runExecutiveAnalysis(
        {
          role,
          aiProvider,
          startupId: startup?.id,
        },
        {
          demoMode,
          context: { startup, memories: memoryEntries },
        }
      );
      setExecutiveAnalysis(role, result);
      addToast({
        title: `${meta.shortName} analysis updated`,
        description: demoMode
          ? "Generated simulated Demo Mode synthesis from current workspace memory."
          : `Retrieved fresh executive analysis via ${aiProvider === "groq" ? "Groq" : aiProvider === "openai" ? "OpenAI" : "Gemini"}.`,
        variant: "success",
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to run executive analysis."
      );
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top navigation + role switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/executives"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#a3a3a3] hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Executive Team
        </Link>

        <div className="flex flex-wrap items-center gap-1.5">
          <AiProviderSwitcher compact className="mr-1" />
          {ACTIVE_EXECUTIVE_ROLE_IDS.map((r) => (
            <Link key={r} href={`/executives/${r}`}>
              <Button
                variant={r === role ? "primary" : "outline"}
                size="sm"
              >
                {r.toUpperCase()}
              </Button>
            </Link>
          ))}
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-4 rounded-[24px] bg-[#191919] p-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <ExecutiveRoleBadge role={role} size="md" />
            <GroundingBadge status={analysis.groundingStatus} />
            {analysis.isDemoData && <DemoDataBadge />}
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white">
            {meta.title}
          </h1>
          <p className="max-w-2xl text-xs leading-5 text-[#a3a3a3]">
            {meta.description}
          </p>
          <p className="text-[11px] text-[#737373]">
            Last synthesized: <FormattedDateTime isoDate={analysis.generatedAt} />
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setSelectedRole(role);
              router.push("/chat");
            }}
          >
            <MessageSquareText className="h-4 w-4" />
            Ask @{meta.shortName} in Chat
          </Button>
          <Button
            variant="primary"
            loading={isRunning}
            onClick={handleRunAnalysis}
          >
            <Play className="h-4 w-4" />
            Run Analysis
          </Button>
        </div>
      </div>

      {errorMsg && (
        <ErrorState
          title={`${meta.shortName} analysis failed`}
          message={errorMsg}
          onRetry={handleRunAnalysis}
        />
      )}

      {/* Analysis Output */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Analysis Output</CardTitle>
                <CardDescription>
                  Decision-support synthesis — subject to founder review
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-2xl bg-[#fff4c4] p-4 text-black">
                <h2 className="text-sm font-black">
                  {analysis.headline}
                </h2>
                <p className="mt-1.5 text-xs leading-6 text-black/85">
                  {analysis.summary}
                </p>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#a3a3a3]">
                  Key Recommendations
                </h3>
                {analysis.keyRecommendations.map((rec, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-[#282828] p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white">
                        {rec.title}
                      </span>
                      <Badge
                        variant={
                          rec.priority === "high"
                            ? "warning"
                            : rec.priority === "medium"
                            ? "primary"
                            : "neutral"
                        }
                      >
                        {rec.priority.toUpperCase()} PRIORITY
                      </Badge>
                    </div>
                    <p className="text-xs leading-5 text-[#d4d4d4]">
                      {rec.detail}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-5 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <AlertTriangle className="h-4 w-4 text-[#ffb249]" />
                  Identified Risks
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-xs leading-5 text-[#d4d4d4] list-disc pl-4">
                  {analysis.risks.map((risk, i) => (
                    <li key={i}>{risk}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <CheckCircle2 className="h-4 w-4 text-[#e0ef4a]" />
                  Suggested Next Steps
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-2 text-xs leading-5 text-[#e5e5e5] list-decimal pl-4">
                  {analysis.nextSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Right Context & Citations */}
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Strategic Focus</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-xs leading-5 text-[#d4d4d4]">
                {analysis.strategicFocus.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#f67adf]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Company Context Used</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {analysis.companyContextUsed.map((ctx, i) => (
                <div
                  key={i}
                  className="rounded-2xl bg-[#282828] px-3.5 py-2.5 text-xs text-[#e5e5e5]"
                >
                  {ctx}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">
                Memory Citations ({analysis.citations.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {analysis.citations.length === 0 ? (
                <p className="text-xs text-[#a3a3a3]">
                  No memory citations referenced for this run.
                </p>
              ) : (
                analysis.citations.map((cit) => (
                  <div
                    key={cit.memoryId}
                    className="rounded-2xl bg-[#282828] p-3.5 space-y-1.5"
                  >
                    <CitationChip
                      citation={cit}
                      onClick={openMemoryDrawer}
                    />
                    <p className="text-[11px] leading-4 text-[#a3a3a3]">
                      {cit.excerpt}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
