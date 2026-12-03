"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Play,
  Target,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge, DemoDataBadge } from "@/components/ui/badge";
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
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/states";
import {
  DEMO_EVALUATION_METRICS,
  DEMO_GROUNDEDNESS_EXAMPLES,
  DEMO_RETRIEVAL_COMPARISON,
} from "@/data/demo-data";
import { cn } from "@/lib/utils/cn";
import type { EvaluationRunState } from "@/types/cofoundx";

export default function EvaluationsPage() {
  const [runState, setRunState] = React.useState<EvaluationRunState>("demo");
  const [lastRunAt, setLastRunAt] = React.useState<string | null>(
    "Nov 30, 2026 · 2:15 PM"
  );

  const simulateRun = () => {
    setRunState("in_progress");
    setTimeout(() => {
      setRunState("complete");
      setLastRunAt(
        new Date().toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })
      );
    }, 900);
  };

  const stateBadge = () => {
    switch (runState) {
      case "demo":
        return <DemoDataBadge label="Demo / Example Results" />;
      case "in_progress":
        return <Badge variant="accent">Evaluation in Progress</Badge>;
      case "complete":
        return <Badge variant="success">Example Run Complete</Badge>;
      case "failed":
        return <Badge variant="danger">Evaluation Failed</Badge>;
      case "not_evaluated":
        return <Badge variant="neutral">Not Evaluated</Badge>;
    }
  };

  const showMetrics = runState === "demo" || runState === "complete";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-black tracking-tight text-white">
              Evaluation Center
            </h1>
            {stateBadge()}
          </div>
          <p className="max-w-2xl text-xs leading-5 text-[#a3a3a3]">
            Measure retrieval quality, response groundedness, and startup-stage
            classification. PRD target thresholds are shown separately from
            illustrative demo benchmark figures.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={runState}
            onValueChange={(v) => setRunState(v as EvaluationRunState)}
          >
            <SelectTrigger
              aria-label="Select evaluation state"
              className="w-52 text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="demo">Demo / Example Results</SelectItem>
              <SelectItem value="in_progress">Evaluation in Progress</SelectItem>
              <SelectItem value="complete">Evaluation Complete</SelectItem>
              <SelectItem value="not_evaluated">Not Evaluated</SelectItem>
              <SelectItem value="failed">Evaluation Failed</SelectItem>
            </SelectContent>
          </Select>

          <Button
            variant="primary"
            onClick={simulateRun}
            loading={runState === "in_progress"}
          >
            <Play className="h-3.5 w-3.5" />
            Run Demo Benchmark
          </Button>
        </div>
      </div>

      {/* Transparency notice */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#191919] px-4 py-3 text-xs text-[#d4d4d4]">
        <span>
          <strong className="font-bold text-[#fff4c4]">
            Measurement Transparency:
          </strong>{" "}
          Targets reflect CofoundX PRD acceptance criteria. Numbers labeled{" "}
          <em>Demo Example</em> illustrate evaluation formatting and are not
          claims of live production benchmark runs.
        </span>
        {lastRunAt && showMetrics && (
          <span className="flex items-center gap-1 text-[11px] text-[#a3a3a3]">
            <Clock className="h-3 w-3 text-[#f67adf]" />
            Sample snapshot: {lastRunAt}
          </span>
        )}
      </div>

      {/* State-specific Views */}
      {runState === "not_evaluated" && (
        <EmptyState
          icon={<Activity className="h-5 w-5 text-[#f67adf]" />}
          title="No evaluation suite executed yet"
          description="Target thresholds are defined below (Precision@5 >= 85%, Groundedness >= 90%, OCR/STT >= 90%, Stage Agreement >= 80%, Chat Latency < 5.0s). Run a benchmark once connected to the FastAPI evaluation runner or preview demo examples."
          actions={
            <Button variant="primary" size="sm" onClick={simulateRun}>
              Preview Demo Benchmark
            </Button>
          }
        />
      )}

      {runState === "failed" && (
        <ErrorState
          title="Evaluation runner failed"
          message="Could not reach the backend evaluation endpoint (/evaluations/run). Ensure the FastAPI evaluation service is online or switch back to Demo / Example Results."
          onRetry={simulateRun}
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRunState("demo")}
            >
              View Demo Results
            </Button>
          }
        />
      )}

      {runState === "in_progress" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx} className="p-5 space-y-3">
              <LoadingSkeleton className="h-4 w-32" />
              <LoadingSkeleton className="h-8 w-20" />
              <LoadingSkeleton className="h-3 w-full" />
            </Card>
          ))}
        </div>
      )}

      {/* KPI Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-black uppercase tracking-wider text-white">
            PRD Evaluation KPIs &amp; Targets
          </h2>
          {showMetrics && <DemoDataBadge label="Demo Example Measurements" />}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_EVALUATION_METRICS.map((kpi) => {
            const val = showMetrics ? kpi.measuredValue : null;
            const meetsTarget =
              val !== null &&
              (kpi.unit === "s"
                ? val <= kpi.targetValue
                : val >= kpi.targetValue);

            return (
              <Card key={kpi.id} className="p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-white">
                    {kpi.name}
                  </span>
                  <Badge variant="neutral" className="gap-1 shrink-0">
                    <Target className="h-3 w-3 text-[#f67adf]" />
                    {kpi.targetLabel}
                  </Badge>
                </div>

                <div className="flex items-baseline justify-between gap-2 pt-1">
                  {val !== null ? (
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-black tracking-tight text-[#fff4c4]">
                        {val}
                        {kpi.unit}
                      </span>
                      <span className="text-[11px] font-medium text-[#888888]">
                        (Demo Example)
                      </span>
                    </div>
                  ) : (
                    <span className="text-lg font-bold text-[#737373]">
                      Not measured
                    </span>
                  )}

                  {val !== null && (
                    <Badge variant={meetsTarget ? "success" : "warning"}>
                      {meetsTarget ? "Meets PRD Target" : "Below Target"}
                    </Badge>
                  )}
                </div>

                <p className="text-[11px] leading-4 text-[#a3a3a3]">
                  {kpi.description}
                </p>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Baseline vs Primary Comparison */}
      {showMetrics && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="bg-[#504bef] text-white">
            <CardHeader>
              <div>
                <CardTitle>
                  Baseline Keyword vs. Primary pgvector + RAG
                </CardTitle>
                <CardDescription className="text-white/80 opacity-100">
                  Illustrative comparison across core retrieval &amp; grounding benchmarks
                </CardDescription>
              </div>
              <Badge className="bg-[#e0ef4a] text-black">Demo Comparison</Badge>
            </CardHeader>
            <CardContent>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={DEMO_RETRIEVAL_COMPARISON}
                    margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.18)" />
                    <XAxis
                      dataKey="metric"
                      tick={{ fontSize: 11, fill: "#ffffff" }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: "#ffffff" }}
                      unit="%"
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#191919",
                        borderRadius: 16,
                        borderColor: "#333333",
                        color: "#ffffff",
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12, color: "#ffffff" }} />
                    <Bar
                      dataKey="baselineScore"
                      name="Baseline Keyword / Naive"
                      fill="#ffb249"
                      radius={[14, 14, 14, 14]}
                    />
                    <Bar
                      dataKey="primaryRagScore"
                      name="Primary pgvector + RAG"
                      fill="#e0ef4a"
                      radius={[14, 14, 14, 14]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Retrieval Comparison Breakdown</CardTitle>
                <CardDescription>
                  Observed deltas in example evaluation set
                </CardDescription>
              </div>
              <DemoDataBadge label="Demo Table" />
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#2e2e2e] text-[11px] uppercase tracking-wider text-[#a3a3a3]">
                      <th className="py-2 pr-3 font-bold">Metric</th>
                      <th className="py-2 px-3 font-bold">Baseline</th>
                      <th className="py-2 px-3 font-bold">Primary RAG</th>
                      <th className="py-2 pl-3 font-bold">Delta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2e2e2e]">
                    {DEMO_RETRIEVAL_COMPARISON.map((row) => {
                      const delta = row.primaryRagScore - row.baselineScore;
                      return (
                        <tr key={row.metric}>
                          <td className="py-3 pr-3 align-top">
                            <p className="font-bold text-white">{row.metric}</p>
                            <p className="mt-0.5 text-[11px] leading-4 text-[#a3a3a3]">
                              {row.note}
                            </p>
                          </td>
                          <td className="py-3 px-3 align-top font-mono text-[#ffb249]">
                            {row.baselineScore}
                            {row.unit}
                          </td>
                          <td className="py-3 px-3 align-top font-mono font-bold text-[#e0ef4a]">
                            {row.primaryRagScore}
                            {row.unit}
                          </td>
                          <td className="py-3 pl-3 align-top">
                            <Badge variant="success">
                              +{delta}
                              {row.unit}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Response Quality Examples */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-black uppercase tracking-wider text-white">
            Response Groundedness Evaluation Examples
          </h2>
          <DemoDataBadge label="Illustrative Examples" />
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {DEMO_GROUNDEDNESS_EXAMPLES.map((ex) => {
            const good = ex.kind === "well_grounded";
            return (
              <Card
                key={ex.id}
                className={cn(
                  "flex flex-col justify-between",
                  good ? "bg-[#e0ef4a] text-black" : "bg-[#282828] text-white"
                )}
              >
                <CardHeader>
                  <div className="flex items-center gap-2">
                    {good ? (
                      <CheckCircle2 className="h-4 w-4 text-black" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-[#ff6b6b]" />
                    )}
                    <CardTitle className="text-sm">
                      {good
                        ? "Well-Grounded Response"
                        : "Poorly-Grounded Response"}
                    </CardTitle>
                  </div>
                  <Badge variant={good ? "demo" : "danger"}>
                    {ex.statusLabel}
                  </Badge>
                </CardHeader>

                <CardContent className="space-y-3 text-xs">
                  <div
                    className={cn(
                      "rounded-2xl p-3.5",
                      good ? "bg-black/10" : "bg-[#191919]"
                    )}
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">
                      Founder Prompt
                    </p>
                    <p className="mt-1 font-bold">{ex.prompt}</p>
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">
                      Example Answer
                    </p>
                    <p className="mt-1 leading-5 opacity-90">{ex.answer}</p>
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">
                      Retrieved Memory References
                    </p>
                    <ul className="mt-1 space-y-1 pl-4 list-disc text-[11px] opacity-85">
                      {ex.retrievedReferences.map((ref, i) => (
                        <li key={i}>{ref}</li>
                      ))}
                    </ul>
                  </div>

                  <div
                    className={cn(
                      "rounded-2xl p-3.5 text-[11px] leading-4",
                      good
                        ? "bg-black text-[#e0ef4a]"
                        : "bg-[#2a1515] text-[#ffd1d1]"
                    )}
                  >
                    <strong>Evaluation Rationale: </strong>
                    {ex.explanation}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
