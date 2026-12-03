"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Megaphone,
  Play,
  RefreshCw,
  Search,
  Target,
  Workflow,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/states";
import { cofoundxApi } from "@/lib/api/client";
import type {
  BuddyAgentRun,
  DepartmentAgentDefinition,
  DepartmentAgentId,
  DepartmentAgentRunResult,
} from "@/lib/api/contracts";
import { cn } from "@/lib/utils/cn";

const AGENT_ICONS: Record<DepartmentAgentId, typeof Megaphone> = {
  marketing: Megaphone,
  sales: Target,
  research: Search,
  operations: Workflow,
};

const AGENT_ACCENT: Record<DepartmentAgentId, string> = {
  marketing: "#f67adf",
  sales: "#ffb249",
  research: "#e0ef4a",
  operations: "#504bef",
};

const SUGGESTIONS: Record<DepartmentAgentId, string[]> = {
  marketing: [
    "Give me instagram content ideas for next week",
    "Rewrite our value proposition for cold traffic",
  ],
  sales: [
    "Draft a cold outreach sequence for HVAC contractors",
    "Prep discovery questions for the Apex Climate renewal call",
  ],
  research: [
    "Find likely competitors in my city, compare their positioning and pricing, and cite sources",
    "Summarize current trends and market opportunities in my sector",
  ],
  operations: [
    "Write an SOP for onboarding new hires",
    "Plan how we should evaluate and pick vendors",
  ],
};

function isAuthError(err: unknown): boolean {
  const code = (err as { code?: string } | null)?.code;
  return code === "UNAUTHORIZED" || code === "INVALID_TOKEN";
}

function errorMessage(err: unknown): string {
  return (
    (err as { message?: string } | null)?.message ??
    "Something went wrong running this agent."
  );
}

function renderCitedText(
  text: string,
  sources: NonNullable<DepartmentAgentRunResult["search"]>["results"]
) {
  const parts = text.split(/(\[S\d+\])/g);
  return parts.map((part, index) => {
    const match = part.match(/^\[S(\d+)\]$/);
    const source = match ? sources[Number(match[1]) - 1] : undefined;
    if (!source) return <React.Fragment key={index}>{part}</React.Fragment>;
    return (
      <a
        key={index}
        href={source.url}
        target="_blank"
        rel="noreferrer noopener"
        title={source.title}
        className="font-semibold text-[#e0ef4a] underline decoration-[#e0ef4a]/40 underline-offset-2 hover:decoration-[#e0ef4a]"
      >
        {part}
      </a>
    );
  });
}

export default function DepartmentAgentsPage() {
  const [agents, setAgents] = React.useState<DepartmentAgentDefinition[]>([]);
  const [runs, setRuns] = React.useState<BuddyAgentRun[]>([]);
  const [selectedId, setSelectedId] =
    React.useState<DepartmentAgentId>("research");
  const [instruction, setInstruction] = React.useState("");
  const [result, setResult] = React.useState<DepartmentAgentRunResult | null>(
    null
  );
  const [loadingCatalogue, setLoadingCatalogue] = React.useState(true);
  const [running, setRunning] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoadingCatalogue(true);
    setError(null);
    try {
      const [catalogue, history] = await Promise.all([
        cofoundxApi.listDepartmentAgents(),
        cofoundxApi.listDepartmentAgentRuns(),
      ]);
      setAgents(catalogue.agents);
      setRuns(history.runs);
    } catch (err) {
      if (isAuthError(err)) setNeedsAuth(true);
      else setError(errorMessage(err));
    } finally {
      setLoadingCatalogue(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const selected =
    agents.find((a) => a.id === selectedId) ?? agents[0] ?? null;

  const runAgent = async () => {
    const trimmed = instruction.trim();
    if (!trimmed || running) return;
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      const response = await cofoundxApi.runDepartmentAgent({
        agentId: selectedId,
        instruction: trimmed,
      });
      setResult(response);
      const history = await cofoundxApi.listDepartmentAgentRuns();
      setRuns(history.runs);
    } catch (err) {
      if (isAuthError(err)) setNeedsAuth(true);
      else setError(errorMessage(err));
    } finally {
      setRunning(false);
    }
  };

  if (needsAuth) {
    return (
      <ErrorState
        title="Sign in to run department agents"
        message="Agent runs are tied to your company workspace. Sign in to load your agents, memory and automation history."
        action={
          <Button variant="primary" size="sm" onClick={() => (window.location.href = "/login")}>
            Go to Sign In
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-black tracking-tight text-white">
              Department Agents
            </h1>
            <Badge variant="accent" className="gap-1">
              <Bot className="h-3 w-3" />
              LLM · Memory · Web Search · Automations
            </Badge>
          </div>
          <p className="max-w-2xl text-xs leading-5 text-[#a3a3a3]">
            Four operators that do the work themselves — no CEO/CTO/CMO
            delegation. Each one recalls company memory, searches the live web
            when the question needs current facts, reasons with the LLM, fires an
            Activepieces automation when you ask for one, and writes its result
            back to memory so the next run compounds.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => void load()}
          loading={loadingCatalogue}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl bg-[#2a1515] px-4 py-3 text-xs text-[#ffd1d1]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Agent catalogue */}
      {loadingCatalogue ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="p-5 space-y-3">
              <LoadingSkeleton className="h-4 w-28" />
              <LoadingSkeleton className="h-3 w-full" />
              <LoadingSkeleton className="h-3 w-2/3" />
            </Card>
          ))}
        </div>
      ) : agents.length === 0 ? (
        <EmptyState
          icon={<Bot className="h-5 w-5 text-[#f67adf]" />}
          title="No department agents registered"
          description="The backend did not return any agents. Check that the API is running and restart it if you just pulled these changes."
          actions={
            <Button variant="outline" size="sm" onClick={() => void load()}>
              Retry
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {agents.map((agent) => {
            const Icon = AGENT_ICONS[agent.id];
            const isActive = agent.id === selectedId;
            const accent = AGENT_ACCENT[agent.id];
            return (
              <button
                key={agent.id}
                type="button"
                onClick={() => {
                  setSelectedId(agent.id);
                  setResult(null);
                }}
                className={cn(
                  "rounded-2xl border p-5 text-left transition-colors",
                  isActive
                    ? "border-[#504bef] bg-[#191919]"
                    : "border-[#2e2e2e] bg-[#111111] hover:border-[#4a4a4a]"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${accent}22`, color: accent }}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <Badge variant={isActive ? "accent" : "neutral"}>
                    {isActive ? "Selected" : "Idle"}
                  </Badge>
                </div>

                <p className="mt-3 text-sm font-bold text-white">
                  {agent.title}
                </p>
                <p className="mt-1 line-clamp-3 text-[11px] leading-4 text-[#a3a3a3]">
                  {agent.mission}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge variant="neutral" className="gap-1">
                    <Globe className="h-2.5 w-2.5" />
                    {agent.searchPolicy === "always"
                      ? "Always searches"
                      : "Searches on demand"}
                  </Badge>
                  <Badge variant="neutral">{agent.automations.length} flows</Badge>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Run panel + result */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>
                Run {selected ? selected.title : "an agent"}
              </CardTitle>
              <CardDescription>
                {selected
                  ? `Owns: ${selected.expertise.slice(0, 4).join(" · ")}`
                  : "Pick an agent above to get started."}
              </CardDescription>
            </div>
            {selected && (
              <Badge
                variant="neutral"
                style={{ color: AGENT_ACCENT[selected.id] }}
              >
                {selected.id}
              </Badge>
            )}
          </CardHeader>

          <CardContent className="space-y-4">
            <textarea
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  void runAgent();
                }
              }}
              rows={5}
              placeholder="What should this agent do? e.g. Research competitors in Bangalore, compare their products and public pricing, and cite sources."
              className="w-full resize-y rounded-2xl border border-[#2e2e2e] bg-[#111111] px-4 py-3 text-sm leading-5 text-white placeholder:text-[#737373] focus:border-[#504bef] focus:outline-none"
            />

            <div className="flex flex-wrap gap-1.5">
              {SUGGESTIONS[selectedId]?.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setInstruction(s);
                    setResult(null);
                  }}
                  className="rounded-full border border-[#2e2e2e] px-3 py-1 text-[11px] text-[#a3a3a3] transition-colors hover:border-[#504bef] hover:text-white"
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] text-[#737373]">
                Ctrl/⌘ + Enter to run · automations fire only when you ask for one
              </p>
              <Button
                variant="primary"
                onClick={() => void runAgent()}
                loading={running}
                disabled={!instruction.trim()}
              >
                <Play className="h-3.5 w-3.5" />
                Run Agent
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>
                {selectedId === "research" ? "Research report" : "Result"}
              </CardTitle>
              <CardDescription>
                {selectedId === "research"
                  ? "Evidence-backed market and competitor analysis with linked citations and next steps"
                  : "Findings, recommended next steps, sources and any automation fired"}
              </CardDescription>
            </div>
            {result && (
              <Badge variant="neutral">
                {result.providerUsed}
                {result.modelUsed ? ` · ${result.modelUsed}` : ""}
              </Badge>
            )}
          </CardHeader>

          <CardContent>
            {!result && !running && (
              <EmptyState
                icon={<ArrowRight className="h-5 w-5 text-[#e0ef4a]" />}
                title="No run yet"
                description="Give the selected agent a task. It will pull relevant memory, search the web when needed, and return grounded findings."
              />
            )}

            {running && (
              <div className="space-y-3">
                <LoadingSkeleton className="h-4 w-full" />
                <LoadingSkeleton className="h-4 w-5/6" />
                <LoadingSkeleton className="h-4 w-2/3" />
                <p className="text-[11px] text-[#737373]">
                  Recalling memory · searching · reasoning…
                </p>
              </div>
            )}

            {result && !running && (
              <div className="space-y-4">
                {result.search?.queries && result.search.queries.length > 0 && (
                  <div className="rounded-xl border border-[#2e2e2e] bg-[#111111] px-3 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#a3a3a3]">
                      Search plan · {result.search.resultCount} sources
                    </p>
                    <ul className="mt-1.5 space-y-1">
                      {result.search.queries.map((query) => (
                        <li key={query} className="text-[11px] leading-4 text-[#a3a3a3]">
                          {query}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="text-sm leading-6 text-[#d4d4d4]">
                  {renderCitedText(result.summary, result.search?.results ?? [])}
                </p>

                {result.findings.length > 0 && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#a3a3a3]">
                      Findings
                    </p>
                    <ul className="mt-1.5 space-y-1.5">
                      {result.findings.map((f, i) => (
                        <li
                          key={i}
                          className="flex gap-2 text-xs leading-5 text-[#d4d4d4]"
                        >
                          <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-[#e0ef4a]" />
                          <span>{renderCitedText(f, result.search?.results ?? [])}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.companyImplications?.length > 0 && (
                  <div className="rounded-xl border border-[#504bef]/30 bg-[#504bef]/[0.07] p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#c7c5ff]">
                      What this means for your startup
                    </p>
                    <ul className="mt-1.5 space-y-1.5">
                      {result.companyImplications.map((item, i) => (
                        <li key={i} className="text-xs leading-5 text-[#d4d4d4]">
                          {renderCitedText(item, result.search?.results ?? [])}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.recommendations.length > 0 && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#a3a3a3]">
                      Recommended next steps
                    </p>
                    <ul className="mt-1.5 space-y-1.5">
                      {result.recommendations.map((r, i) => (
                        <li
                          key={i}
                          className="flex gap-2 text-xs leading-5 text-[#d4d4d4]"
                        >
                          <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-[#ffb249]" />
                          <span>{r}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.search && result.search.results.length > 0 && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#a3a3a3]">
                      Web sources ({result.search.resultCount})
                    </p>
                    <ul className="mt-1.5 space-y-1.5">
                      {result.search.results.map((s, index) => (
                        <li key={s.url} className="text-xs leading-5">
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="inline-flex items-center gap-1 font-medium text-[#e0ef4a] hover:underline"
                          >
                            <span className="mr-1 rounded bg-[#e0ef4a]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#e0ef4a]">
                              S{index + 1}
                            </span>
                            {s.title}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                          {s.query && (
                            <p className="text-[10px] leading-4 text-[#737373]">
                              Found for: {s.query}
                            </p>
                          )}
                          {s.snippet && (
                            <p className="text-[11px] leading-4 text-[#a3a3a3]">
                              {s.snippet}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.search && !result.search.ok && (
                  <p className="rounded-xl bg-[#191919] px-3 py-2 text-[11px] text-[#ffb249]">
                    Live search was unavailable
                    {result.search.error ? ` (${result.search.error})` : ""} —
                    this answer relies on company memory only.
                  </p>
                )}

                <div className="space-y-2 rounded-2xl bg-[#191919] p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={result.actionDispatched ? "success" : "neutral"}
                    >
                      {result.actionDispatched
                        ? "Automation dispatched"
                        : "No automation fired"}
                    </Badge>
                    {result.savedMemory && (
                      <Badge variant="accent">Saved to memory</Badge>
                    )}
                  </div>

                  {result.actionDispatched && result.actionResults.length > 0 && (
                    <ul className="space-y-1">
                      {result.actionResults.map((r, i) => (
                        <li
                          key={`${r.event}-${i}`}
                          className="flex items-center gap-2 text-[11px] text-[#a3a3a3]"
                        >
                          {r.ok ? (
                            <CheckCircle2 className="h-3 w-3 text-[#e0ef4a]" />
                          ) : (
                            <AlertTriangle className="h-3 w-3 text-[#ffb249]" />
                          )}
                          <span>
                            {r.event} → {r.name}{" "}
                            {r.statusCode ? `(${r.statusCode})` : ""}
                            {r.message ? `: ${r.message}` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {result.actionSkippedReason && (
                    <p className="text-[11px] leading-4 text-[#a3a3a3]">
                      {result.actionSkippedReason}
                    </p>
                  )}

                  {result.savedMemory && (
                    <p className="text-[11px] text-[#a3a3a3]">
                      Memory written: {result.savedMemory.title}
                    </p>
                  )}

                  {result.memoryNote && (
                    <p className="text-[11px] italic text-[#737373]">
                      Remembered: {result.memoryNote}
                    </p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* History */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-black uppercase tracking-wider text-white">
            Agent History
          </h2>
          <span className="text-[11px] text-[#a3a3a3]">
            {runs.length} run{runs.length === 1 ? "" : "s"}
          </span>
        </div>

        {runs.length === 0 ? (
          <EmptyState
            icon={<Clock className="h-5 w-5 text-[#ffb249]" />}
            title="No department runs yet"
            description="Every run you execute is recorded here with its findings, sources and any automation it fired."
          />
        ) : (
          <div className="space-y-2">
            {runs.map((run) => {
              const accent = AGENT_ACCENT[run.primaryAgent as DepartmentAgentId];
              return (
                <div
                  key={run._id}
                  className="rounded-2xl border border-[#2e2e2e] bg-[#111111] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="neutral" style={accent ? { color: accent } : undefined}>
                        {run.primaryAgent}
                      </Badge>
                      <span className="text-xs font-bold text-white">
                        {run.userUtterance.length > 90
                          ? `${run.userUtterance.slice(0, 90)}…`
                          : run.userUtterance}
                      </span>
                    </div>
                    <span className="flex items-center gap-1 text-[11px] text-[#737373]">
                      <Clock className="h-3 w-3" />
                      {run.createdAt
                        ? new Date(run.createdAt).toLocaleString()
                        : "just now"}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-[11px] leading-4 text-[#a3a3a3]">
                    {run.buddySpeechReply}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
