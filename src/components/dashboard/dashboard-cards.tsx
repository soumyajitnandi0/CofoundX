"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Clock,
  Database,
  FileUp,
  Gauge,
  ExternalLink,
  LoaderCircle,
  MessageSquarePlus,
  Plus,
  ShieldAlert,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  CitationChip,
  ExecutiveRoleBadge,
  GroundingBadge,
} from "@/components/shared/grounding-badge";
import { RelativeTime } from "@/components/shared/relative-time";
import { Badge, DemoDataBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { ACTIVE_EXECUTIVE_ROLE_IDS } from "@/lib/constants/cofoundx";
import { cn } from "@/lib/utils/cn";
import { formatCurrency } from "@/lib/utils/format";
import type {
  ActiveExecutiveRole,
  ActivityEvent,
  BottleneckInfo,
  ExecutiveAnalysis,
  Startup,
  StartupHealth,
  StartupHealthAssessment,
} from "@/types/cofoundx";

export function StartupHealthCard({
  health,
  assessment,
  assessing,
  canAssess,
  onAssess,
}: {
  health: StartupHealth;
  assessment: StartupHealthAssessment | null;
  assessing: boolean;
  canAssess: boolean;
  onAssess: () => void;
}) {
  const statusConfig = {
    strong: { label: "Strong", variant: "success" as const },
    moderate: { label: "Moderate · Watch Activation", variant: "warning" as const },
    attention: { label: "Needs Attention", variant: "danger" as const },
    unavailable: { label: "Not Scored", variant: "neutral" as const },
  };
  const badge = statusConfig[health.status];

  return (
    <Card className="flex flex-col bg-[#fff4c4] text-black">
      <CardHeader>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="flex items-center gap-2">
              <Gauge className="h-4 w-4 text-black" />
              Startup Health
            </CardTitle>
            {health.isDemoData && (
              <Badge className="bg-black text-[#fff4c4]">Demo Data</Badge>
            )}
          </div>
          <CardDescription className="text-black/75 opacity-100">
            Composite view of traction, activation, runway, and memory grounding
          </CardDescription>
        </div>
        <Badge variant={badge.variant}>{badge.label}</Badge>
      </CardHeader>

      <CardContent className="flex-1 space-y-4">
        {assessment?.isStale && (
          <p className="rounded-xl border border-[#ffb249]/40 bg-[#ffb249]/10 px-3 py-2 text-xs text-[#8b5200]">
            Company profile or memory changed since this score. Rerun the assessment for an up-to-date result.
          </p>
        )}
        {health.score !== null ? (
          <>
            <div className="flex items-baseline gap-3 rounded-2xl bg-black/10 p-4">
              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-black tracking-tight text-black">
                  {health.score}
                </span>
                <span className="text-sm font-bold text-black/65">/ 100</span>
              </div>
              <p className="text-xs leading-5 text-black/85">{health.summary}</p>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {health.indicators.map((ind) => (
                <div
                  key={ind.label}
                  className="rounded-2xl bg-black/90 p-3.5 text-white space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#a3a3a3]">
                      {ind.label}
                    </span>
                    <span
                      className={cn(
                        "h-2.5 w-2.5 rounded-full",
                        ind.status === "healthy" && "bg-[#e0ef4a]",
                        ind.status === "watch" && "bg-[#ffb249]",
                        ind.status === "critical" && "bg-[#ff6b6b]"
                      )}
                    />
                  </div>
                  <p className="text-sm font-black text-white">{ind.value}</p>
                  <p className="text-[11px] leading-4 text-[#b3b3b3]">
                    {ind.detail}
                  </p>
                </div>
              ))}
            </div>
            {assessment && (
              <details className="rounded-2xl bg-black/90 p-4 text-white">
                <summary className="cursor-pointer text-sm font-bold text-[#e0ef4a]">
                  Detailed score, market research &amp; evidence
                </summary>
                <div className="mt-4 space-y-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    {[
                      { label: "Market suitability", value: assessment.marketFit },
                      { label: "Market size (TAM / SAM / SOM)", value: assessment.marketSize ?? "Not established from current sources." },
                      { label: "Scalability", value: assessment.scalability },
                      { label: "Evidence confidence", value: `${assessment.confidence}%` },
                    ].map(({ label, value }) => (
                      <div key={label} className="rounded-xl bg-[#191919] p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#a3a3a3]">{label}</p>
                        <p className="mt-1 text-xs font-semibold leading-5 text-white">{value}</p>
                      </div>
                    ))}
                  </div>

                  <section className="space-y-2">
                    <h4 className="text-xs font-black uppercase tracking-wider text-[#f67adf]">Weighted score breakdown</h4>
                    {assessment.dimensions.map((dimension) => (
                      <div key={dimension.id} className="rounded-xl bg-[#191919] p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold">{dimension.label}</p>
                          <p className="font-mono text-xs font-bold text-[#e0ef4a]">
                            {dimension.score}/100 · {dimension.weight}% weight
                          </p>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-5 text-[#c5c5c5]">{dimension.rationale}</p>
                        {dimension.evidenceRefs.length > 0 && (
                          <p className="mt-1 text-[10px] text-[#a3a3a3]">
                            Evidence: {dimension.evidenceRefs.join(", ")} (P1 = company profile, M = memory, S = web source)
                          </p>
                        )}
                      </div>
                    ))}
                  </section>

                  {assessment.risks.length > 0 && (
                    <section>
                      <h4 className="text-xs font-black uppercase tracking-wider text-[#ffb249]">Key risks</h4>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] leading-5 text-[#d4d4d4]">
                        {assessment.risks.map((risk, i) => <li key={i}>{risk}</li>)}
                      </ul>
                    </section>
                  )}
                  {assessment.recommendations.length > 0 && (
                    <section>
                      <h4 className="text-xs font-black uppercase tracking-wider text-[#e0ef4a]">Recommended validation steps</h4>
                      <ol className="mt-2 list-decimal space-y-1 pl-4 text-[11px] leading-5 text-[#d4d4d4]">
                        {assessment.recommendations.map((step, i) => <li key={i}>{step}</li>)}
                      </ol>
                    </section>
                  )}
                  {assessment.missingInformation.length > 0 && (
                    <section>
                      <h4 className="text-xs font-black uppercase tracking-wider text-[#a3a3a3]">Information that would improve the score</h4>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] leading-5 text-[#d4d4d4]">
                        {assessment.missingInformation.map((item, i) => <li key={i}>{item}</li>)}
                      </ul>
                    </section>
                  )}

                  {assessment.sources.length > 0 ? (
                    <section>
                      <h4 className="text-xs font-black uppercase tracking-wider text-[#f67adf]">Live research sources</h4>
                      <ol className="mt-2 space-y-2">
                        {assessment.sources.map((source) => (
                          <li key={source.id} className="rounded-xl bg-[#191919] p-3">
                            <a href={source.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-xs font-bold text-[#e0ef4a] hover:underline">
                              [{source.id}] {source.title}<ExternalLink className="h-3 w-3" />
                            </a>
                            <p className="mt-1 text-[10px] text-[#888]">Query: {source.query}</p>
                            <p className="mt-1 text-[11px] leading-5 text-[#c5c5c5]">{source.snippet}</p>
                          </li>
                        ))}
                      </ol>
                    </section>
                  ) : (
                    <p className="text-xs text-[#ffb249]">Live search returned no sources. Treat this score as a preliminary profile and memory assessment.</p>
                  )}
                  {assessment.memoryEvidence.length > 0 && (
                    <details className="rounded-xl bg-[#191919] p-3">
                      <summary className="cursor-pointer text-xs font-bold text-white">Company memory used ({assessment.memoryEvidence.length} entries)</summary>
                      <ul className="mt-2 space-y-2">
                        {assessment.memoryEvidence.map((entry) => (
                          <li key={entry.id} className="text-[11px] leading-5 text-[#c5c5c5]">
                            <strong className="text-[#e0ef4a]">[{entry.id}] {entry.title}:</strong> {entry.excerpt}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  <p className="text-[10px] text-[#777]">
                    Researched {new Date(assessment.research.completedAt).toLocaleString()} · {assessment.providerUsed}{assessment.modelUsed ? ` / ${assessment.modelUsed}` : ""}
                  </p>
                </div>
              </details>
            )}
            {canAssess && (
              <Button variant="outline" size="sm" onClick={onAssess} disabled={assessing}>
                {assessing ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Activity className="h-3.5 w-3.5" />}
                {assessing ? "Researching & scoring..." : "Refresh researched assessment"}
              </Button>
            )}
          </>
        ) : (
          <div className="rounded-2xl bg-black/90 p-6 text-center text-white space-y-3">
            <p className="text-sm font-bold">{assessing ? "Researching your startup..." : "No startup assessment yet"}</p>
            <p className="text-xs text-[#a3a3a3]">{health.summary}</p>
            {canAssess ? (
              <Button variant="primary" size="sm" onClick={onAssess} disabled={assessing}>
                {assessing ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Activity className="h-3.5 w-3.5" />}
                {assessing ? "Searching market & scoring..." : "Research market & score startup"}
              </Button>
            ) : (
              <Link href="/memory" className="inline-block">
                <Button variant="primary" size="sm">Add Company Context</Button>
              </Link>
            )}
          </div>
        )}
        <Link href="/health" className="inline-flex items-center gap-1 text-xs font-bold text-[#111] underline underline-offset-4 hover:text-[#504bef]">
          View all health score history <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </CardContent>
    </Card>
  );
}

export function BottleneckCard({
  bottleneck,
  resolveCitation,
  onClickCitation,
}: {
  bottleneck: BottleneckInfo;
  resolveCitation: (id: string) => {
    memoryId: string;
    title: string;
    entryType: "fact" | "decision" | "experiment" | "customer" | "metric" | "interaction";
    modality: "text" | "voice" | "image" | "document" | "url";
    excerpt: string;
  } | null;
  onClickCitation: (memoryId: string) => void;
}) {
  const citations = bottleneck.citationIds
    .map(resolveCitation)
    .filter((c): c is NonNullable<typeof c> => c !== null);

  return (
    <Card className="flex flex-col bg-[#191919] text-white">
      <CardHeader>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#ffb249]" />
              Current Bottleneck
            </CardTitle>
            {bottleneck.isDemoData && <DemoDataBadge />}
          </div>
          <CardDescription>
            Highest-leverage constraint surfaced from company memory
          </CardDescription>
        </div>
        {bottleneck.isEstablished ? (
          <Badge variant={bottleneck.severity === "high" ? "danger" : "warning"}>
            {bottleneck.severity === "high" ? "High Priority" : "Active Focus"}
          </Badge>
        ) : (
          <Badge variant="neutral">Pending Context</Badge>
        )}
      </CardHeader>

      <CardContent className="flex-1 space-y-4">
        <div
          className={cn(
            "rounded-2xl p-4 space-y-2",
            bottleneck.isEstablished
              ? "bg-[#ffb249] text-black"
              : "bg-[#282828] text-white"
          )}
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <h4 className="text-sm font-black">{bottleneck.title}</h4>
          </div>
          <p className="text-xs leading-5 opacity-90">
            <strong className="font-bold">Why it matters: </strong>
            {bottleneck.whyItMatters}
          </p>
        </div>

        <div className="space-y-2.5 text-xs">
          <div>
            <p className="font-bold text-[#fff4c4]">Supporting Company Context</p>
            <p className="mt-1 leading-5 text-[#b3b3b3]">
              {bottleneck.supportingContext}
            </p>
          </div>

          <div className="rounded-2xl bg-[#282828] p-3.5">
            <p className="font-bold text-[#e0ef4a]">Suggested Next Step</p>
            <p className="mt-1 leading-5 text-white">
              {bottleneck.suggestedNextStep}
            </p>
          </div>
        </div>

        {citations.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#888888]">
              Source References
            </p>
            <div className="flex flex-wrap gap-1.5">
              {citations.map((cit) => (
                <CitationChip
                  key={cit.memoryId}
                  citation={cit}
                  onClick={onClickCitation}
                />
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function KeyMetricsGrid({ startup }: { startup: Startup | null }) {
  if (!startup) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Key Company Metrics</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={<TrendingUp className="h-5 w-5" />}
            title="No company metrics recorded"
            description="Add your current revenue, customer count, or active users in Company Profile to display verified operating metrics."
            actions={
              <Link href="/company">
                <Button variant="outline" size="sm">
                  Set Up Company Profile
                </Button>
              </Link>
            }
          />
        </CardContent>
      </Card>
    );
  }

  const m = startup.metrics;
  const cards: {
    label: string;
    value: string;
    detail: string;
    tone: string;
    icon: React.ReactNode;
  }[] = [];

  if (typeof m.mrrUsd === "number") {
    cards.push({
      label: "MRR",
      value: formatCurrency(m.mrrUsd),
      detail:
        typeof m.arrUsd === "number"
          ? `${formatCurrency(m.arrUsd)} ARR run-rate`
          : "Founder-reported MRR",
      tone: "bg-[#e0ef4a] text-black",
      icon: <TrendingUp className="h-4 w-4 text-black" />,
    });
  }
  if (typeof m.payingCustomers === "number") {
    cards.push({
      label: "Paying Customers",
      value: String(m.payingCustomers),
      detail: "Active paid pilot accounts",
      tone: "bg-[#f67adf] text-black",
      icon: <Users className="h-4 w-4 text-black" />,
    });
  }
  if (typeof m.activeUsers === "number") {
    cards.push({
      label: "Active Users",
      value: String(m.activeUsers),
      detail: "Weekly active field users",
      tone: "bg-[#504bef] text-white",
      icon: <Activity className="h-4 w-4 text-white" />,
    });
  }
  if (typeof m.monthlyGrowthPercent === "number") {
    cards.push({
      label: "Monthly Growth",
      value: `${m.monthlyGrowthPercent}%`,
      detail: "MoM usage expansion",
      tone: "bg-[#ffb249] text-black",
      icon: <ArrowUpRight className="h-4 w-4 text-black" />,
    });
  }
  if (typeof m.runwayMonths === "number") {
    cards.push({
      label: "Est. Runway",
      value: `${m.runwayMonths} mo`,
      detail:
        typeof m.burnRateUsd === "number"
          ? `At ${formatCurrency(m.burnRateUsd)}/mo burn`
          : "Estimated months left",
      tone: "bg-[#9f8b71] text-black",
      icon: <Clock className="h-4 w-4 text-black" />,
    });
  }

  if (cards.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Key Company Metrics</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={<TrendingUp className="h-5 w-5" />}
            title="No metrics entered yet"
            description="Only metrics provided in your Company Profile or returned by the backend appear here."
            actions={
              <Link href="/company">
                <Button variant="outline" size="sm">
                  Add Metrics
                </Button>
              </Link>
            }
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-black uppercase tracking-wider text-white">
            Key Company Metrics
          </h2>
          {m.isDemoData && <DemoDataBadge />}
        </div>
        <Link
          href="/company"
          className="text-xs font-bold text-[#f67adf] hover:underline"
        >
          Edit metrics →
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => (
          <div
            key={c.label}
            className={cn("rounded-[24px] p-5 flex flex-col justify-between", c.tone)}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider opacity-80">
                {c.label}
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black/10">
                {c.icon}
              </span>
            </div>
            <p className="mt-3 text-3xl font-black tracking-tight leading-none">
              {c.value}
            </p>
            <p className="mt-2 text-[11px] font-medium opacity-80">{c.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ExecutiveInsightsGrid({
  analyses,
  onClickCitation,
}: {
  analyses: Record<ActiveExecutiveRole, ExecutiveAnalysis>;
  onClickCitation: (memoryId: string) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-black tracking-tight text-white">
            Executive Team Insights
          </h2>
          <p className="text-xs text-[#a3a3a3]">
            Five functional AI reasoning perspectives grounded in the same company memory
          </p>
        </div>
        <Link
          href="/executives"
          className="inline-flex items-center gap-1 rounded-full bg-[#282828] px-3.5 py-1.5 text-xs font-bold text-[#fff4c4] hover:bg-[#464646]"
        >
          View All Perspectives
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ACTIVE_EXECUTIVE_ROLE_IDS.map((roleId) => {
          const item = analyses[roleId];
          return (
            <Card key={roleId} className="flex flex-col justify-between p-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ExecutiveRoleBadge role={roleId} />
                    {item.isDemoData && <DemoDataBadge />}
                  </div>
                  <GroundingBadge status={item.groundingStatus} />
                </div>

                <div>
                  <h3 className="text-sm font-bold leading-5 text-white">
                    {item.headline}
                  </h3>
                  <p className="mt-1.5 line-clamp-3 text-xs leading-5 text-[#a3a3a3]">
                    {item.summary}
                  </p>
                </div>

                {item.citations.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {item.citations.slice(0, 2).map((cit) => (
                      <CitationChip
                        key={cit.memoryId}
                        citation={cit}
                        onClick={onClickCitation}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#2e2e2e] pt-3">
                <span className="text-[11px] text-[#737373]">
                  Updated <RelativeTime isoDate={item.generatedAt} />
                </span>
                <Link
                  href={`/executives/${roleId}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#f67adf] hover:underline"
                >
                  Open {roleId.toUpperCase()}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function RecentActivityCard({
  activities,
  onSelectMemory,
}: {
  activities: ActivityEvent[];
  onSelectMemory: (memoryId: string) => void;
}) {
  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#e0ef4a]" />
            Recent Company Activity
          </CardTitle>
          <CardDescription>
            Memory updates, uploaded sources, and executive sessions
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="flex-1">
        {activities.length === 0 ? (
          <EmptyState
            icon={<Activity className="h-5 w-5" />}
            title="No recent activity yet"
            description="Actions such as confirming uploaded files, logging company updates, or running executive analyses will appear here."
          />
        ) : (
          <ul className="divide-y divide-[#2e2e2e]">
            {activities.slice(0, 6).map((act) => (
              <li key={act.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    {act.memoryId ? (
                      <button
                        type="button"
                        onClick={() => onSelectMemory(act.memoryId!)}
                        className="text-left text-xs font-bold text-white hover:text-[#f67adf] cursor-pointer"
                      >
                        {act.title}
                      </button>
                    ) : act.href ? (
                      <Link
                        href={act.href}
                        className="text-xs font-bold text-white hover:text-[#f67adf]"
                      >
                        {act.title}
                      </Link>
                    ) : (
                      <p className="text-xs font-bold text-white">{act.title}</p>
                    )}
                    <p className="text-[11px] leading-4 text-[#a3a3a3]">
                      {act.description}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-[#737373]">
                    <RelativeTime isoDate={act.timestamp} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function QuickActionsCard({
  onOpenAddUpdate,
}: {
  onOpenAddUpdate: () => void;
}) {
  const actions = [
    {
      label: "Ask CofoundX",
      description: "Discuss strategic trade-offs with grounded citations",
      href: "/chat",
      icon: MessageSquarePlus,
    },
    {
      label: "Upload a Document",
      description: "Submit PDF, screenshot, or voice note for review",
      href: "/memory?upload=1",
      icon: FileUp,
    },
    {
      label: "Review Company Memory",
      description: "Inspect stored facts, decisions, and metrics",
      href: "/memory",
      icon: Database,
    },
    {
      label: "View Evaluations",
      description: "Check retrieval precision, recall, and groundedness",
      href: "/evaluations",
      icon: Activity,
    },
  ];

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div className="space-y-1">
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Jump directly into core CofoundX workflows</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-2.5">
        <button
          type="button"
          onClick={onOpenAddUpdate}
          className="flex w-full items-center justify-between gap-3 rounded-2xl bg-[#f67adf] p-3.5 text-left text-black transition-colors hover:bg-[#c756b6] cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-black text-[#f67adf]">
              <Plus className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-black">Add a Company Update</p>
              <p className="text-[11px] text-black/80">
                Record a new fact, metric, or decision to memory
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4" />
        </button>

        {actions.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="flex items-center justify-between gap-3 rounded-2xl bg-[#282828] p-3 text-white transition-colors hover:bg-[#333333]"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#191919] text-[#e0ef4a]">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">{item.label}</p>
                  <p className="text-[11px] text-[#a3a3a3]">{item.description}</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#a3a3a3]" />
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
