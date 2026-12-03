"use client";

import * as React from "react";
import { ExternalLink, Gauge, LoaderCircle, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useWorkspace } from "@/hooks/use-workspace";
import type { StartupHealthAssessment } from "@/types/cofoundx";

function HealthHistoryEntry({ assessment }: { assessment: StartupHealthAssessment }) {
  const profile = assessment.profileSnapshot;
  const profileRows: { label: string; value: string | undefined }[] = [
    { label: "Problem", value: profile?.problemStatement },
    { label: "Product", value: profile?.coreProduct || profile?.description },
    { label: "Target audience", value: profile?.targetAudience },
    { label: "Ideal customer", value: profile?.idealCustomerProfile },
    { label: "Value proposition", value: profile?.valueProposition },
    { label: "Business model", value: profile?.businessModel },
    {
      label: "Metrics",
      value: Object.entries(profile?.metrics ?? {})
        .filter(([, value]) => value !== undefined)
        .map(([key, value]) => `${key}: ${value}`)
        .join(" · "),
    },
  ];
  const statusLabel =
    assessment.status === "strong"
      ? "Strong"
      : assessment.status === "moderate"
      ? "Moderate"
      : "Needs attention";

  return (
    <Card className="bg-[#191919] text-white">
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-3xl font-black text-[#e0ef4a]">{assessment.score}</span>
              <span className="text-sm text-[#888]">/ 100</span>
              <Badge variant={assessment.status === "strong" ? "success" : assessment.status === "moderate" ? "warning" : "danger"}>
                {statusLabel}
              </Badge>
              {assessment.isStale && <Badge variant="warning">Based on older context</Badge>}
            </div>
            <p className="mt-1 text-xs text-[#888]">
              Scored {new Date(assessment.createdAt).toLocaleString()} · Evidence confidence {assessment.confidence}% · {assessment.providerUsed}{assessment.modelUsed ? ` / ${assessment.modelUsed}` : ""}
            </p>
          </div>
          <div className="text-right text-xs text-[#aaa]">
            <p className="font-bold text-white">{profile?.name ?? "Startup profile snapshot unavailable"}</p>
            {profile && <p>{profile.sector} · {profile.stage?.replace(/_/g, " ") ?? "Stage unavailable"}</p>}
          </div>
        </div>

        <p className="text-sm leading-6 text-[#d4d4d4]">{assessment.summary}</p>

        <div className="grid gap-3 md:grid-cols-3">
          {[
            { label: "Market suitability", value: assessment.marketFit },
            { label: "Market size (TAM / SAM / SOM)", value: assessment.marketSize ?? "Not established in this report." },
            { label: "Scalability", value: assessment.scalability },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-xl bg-[#111] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#888]">{label}</p>
              <p className="mt-1 text-xs leading-5 text-white">{value}</p>
            </div>
          ))}
        </div>

        <details className="rounded-xl border border-[#303030] bg-[#111] p-4">
          <summary className="cursor-pointer text-sm font-bold text-[#f67adf]">
            View full score breakdown, profile, memory &amp; research
          </summary>
          <div className="mt-4 space-y-5">
            <section>
              <h2 className="text-xs font-black uppercase tracking-wider text-[#e0ef4a]">Dimension scores</h2>
              <div className="mt-2 space-y-2">
                {assessment.dimensions.map((dimension) => (
                  <div key={dimension.id} className="rounded-xl bg-[#191919] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold">{dimension.label}</p>
                      <p className="font-mono text-xs font-bold text-[#e0ef4a]">{dimension.score}/100 · {dimension.weight}% weight</p>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#333]">
                      <div className="h-full rounded-full bg-[#f67adf]" style={{ width: `${dimension.score}%` }} />
                    </div>
                    <p className="mt-2 text-[11px] leading-5 text-[#c5c5c5]">{dimension.rationale}</p>
                    {dimension.evidenceRefs.length > 0 && <p className="mt-1 text-[10px] text-[#999]">Evidence refs: {dimension.evidenceRefs.join(", ")}</p>}
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl bg-[#191919] p-3">
              <h2 className="text-xs font-black uppercase tracking-wider text-[#e0ef4a]">Company profile snapshot used</h2>
              <dl className="mt-2 grid gap-x-4 gap-y-2 text-[11px] sm:grid-cols-2">
                {profileRows.filter((row) => Boolean(row.value)).map((row) => (
                  <div key={row.label}>
                    <dt className="font-bold text-[#999]">{row.label}</dt>
                    <dd className="mt-0.5 leading-5 text-[#ddd]">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            {assessment.risks.length > 0 && (
              <section>
                <h2 className="text-xs font-black uppercase tracking-wider text-[#ffb249]">Risks</h2>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-[#d4d4d4]">{assessment.risks.map((item, i) => <li key={i}>{item}</li>)}</ul>
              </section>
            )}
            {assessment.recommendations.length > 0 && (
              <section>
                <h2 className="text-xs font-black uppercase tracking-wider text-[#e0ef4a]">Recommended tests and next steps</h2>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-5 text-[#d4d4d4]">{assessment.recommendations.map((item, i) => <li key={i}>{item}</li>)}</ol>
              </section>
            )}
            {assessment.missingInformation.length > 0 && (
              <section>
                <h2 className="text-xs font-black uppercase tracking-wider text-[#aaa]">Missing information</h2>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-[#d4d4d4]">{assessment.missingInformation.map((item, i) => <li key={i}>{item}</li>)}</ul>
              </section>
            )}
            {assessment.memoryEvidence.length > 0 && (
              <section>
                <h2 className="text-xs font-black uppercase tracking-wider text-[#f67adf]">Company memory used</h2>
                <ul className="mt-2 space-y-2">{assessment.memoryEvidence.map((item) => <li key={item.id} className="rounded-lg bg-[#191919] p-3 text-[11px] leading-5 text-[#ccc]"><strong className="text-white">[{item.id}] {item.title}</strong><span className="text-[#888]"> · {item.entryType}</span><p className="mt-1">{item.excerpt}</p></li>)}</ul>
              </section>
            )}
            <section>
              <h2 className="text-xs font-black uppercase tracking-wider text-[#f67adf]">Research queries and sources</h2>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] text-[#aaa]">{assessment.research.queries.map((query, i) => <li key={i}>{query}</li>)}</ul>
              {assessment.sources.length > 0 ? (
                <ol className="mt-3 space-y-2">{assessment.sources.map((source) => <li key={source.id} className="rounded-lg bg-[#191919] p-3"><a href={source.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-xs font-bold text-[#e0ef4a] hover:underline">[{source.id}] {source.title}<ExternalLink className="h-3 w-3" /></a><p className="mt-1 text-[10px] text-[#888]">Query: {source.query}</p><p className="mt-1 text-[11px] leading-5 text-[#ccc]">{source.snippet}</p></li>)}</ol>
              ) : <p className="mt-2 text-xs text-[#ffb249]">No live search sources were returned for this assessment.</p>}
            </section>
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

export default function StartupHealthPage() {
  const {
    startup,
    authToken,
    demoMode,
    healthAssessmentHistory,
    healthAssessmentLoading,
    runStartupHealthAssessment,
  } = useWorkspace();
  const canAssess = Boolean(startup && authToken && !demoMode);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Gauge className="h-5 w-5 text-[#e0ef4a]" />
            <h1 className="text-3xl font-black text-white">Startup Health</h1>
          </div>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-[#a3a3a3]">
            Research-backed market fit and scalability assessments based on {startup?.name ?? "your active startup"}&apos;s company profile, company memory, and live web evidence. Each recalculation is saved in this workspace&apos;s history.
          </p>
        </div>
        <Button variant="primary" onClick={() => void runStartupHealthAssessment()} disabled={!canAssess || healthAssessmentLoading}>
          {healthAssessmentLoading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          {healthAssessmentLoading ? "Researching & scoring..." : "Recalculate health score"}
        </Button>
      </header>

      {!canAssess && (
        <p className="rounded-xl border border-[#ffb249]/30 bg-[#ffb249]/10 p-3 text-xs text-[#ffd28b]">
          Sign in and turn off Demo Mode to run live research and save health score history.
        </p>
      )}

      {healthAssessmentLoading && (
        <div className="rounded-2xl border border-[#333] bg-[#191919] p-4 text-sm text-[#ccc]">
          Searching current market and competitor evidence, then scoring the company profile and memory. This may take a short while.
        </div>
      )}

      {healthAssessmentHistory.length === 0 ? (
        <Card className="border-dashed bg-[#111] text-white">
          <CardContent className="p-8 text-center">
            <Gauge className="mx-auto h-8 w-8 text-[#f67adf]" />
            <h2 className="mt-3 text-lg font-bold">No health score history yet</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-[#999]">
              Run the first assessment to get a weighted score, market suitability and scalability verdict, source links, and next-step recommendations.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-black text-white">Assessment history</h2>
            <Badge variant="neutral">{healthAssessmentHistory.length} saved {healthAssessmentHistory.length === 1 ? "score" : "scores"}</Badge>
          </div>
          {healthAssessmentHistory.map((assessment) => (
            <HealthHistoryEntry key={assessment._id} assessment={assessment} />
          ))}
        </>
      )}
    </div>
  );
}
