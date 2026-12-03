"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Swords,
  Users,
} from "lucide-react";
import { CitationChip } from "@/components/shared/grounding-badge";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField, Input, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useWorkspace } from "@/hooks/use-workspace";
import { cn } from "@/lib/utils/cn";

export default function InsightsPage() {
  const {
    demoMode,
    memoryEntries,
    customerSegments,
    competitors,
    fundraisingReadiness,
    addCompetitor,
    openMemoryDrawer,
    addToast,
  } = useWorkspace();

  const [addCompOpen, setAddCompOpen] = React.useState(false);
  const [compName, setCompName] = React.useState("");
  const [compPos, setCompPos] = React.useState("");
  const [compDiff, setCompDiff] = React.useState("");
  const [compSource, setCompSource] = React.useState("");

  const resolveCitation = React.useCallback(
    (id: string) => {
      const m = memoryEntries.find((x) => x.id === id);
      if (!m) return null;
      return {
        memoryId: m.id,
        title: m.title,
        entryType: m.entryType,
        modality: m.modality,
        excerpt: m.content,
      };
    },
    [memoryEntries]
  );

  const handleAddCompetitor = (e: React.FormEvent) => {
    e.preventDefault();
    if (compName.trim().length < 2 || compDiff.trim().length < 5) {
      addToast({
        title: "Missing competitor details",
        description: "Provide at least a competitor name and differentiation note.",
        variant: "warning",
      });
      return;
    }
    addCompetitor({
      name: compName.trim(),
      positioning: compPos.trim() || "Founder-logged competitor",
      differentiation: compDiff.trim(),
      strengths: ["Founder-logged positioning entry"],
      weaknesses: ["Pending deeper customer comparison"],
      sourceNote: compSource.trim() || "Founder-provided input",
    });
    setCompName("");
    setCompPos("");
    setCompDiff("");
    setCompSource("");
    setAddCompOpen(false);
  };

  const readinessBadge = (status: "ready" | "needs_review" | "missing") => {
    if (status === "ready") return <Badge variant="success">Ready</Badge>;
    if (status === "needs_review")
      return <Badge variant="warning">Needs Review</Badge>;
    return <Badge variant="danger">Missing Information</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-black tracking-tight text-white">
              Market &amp; Fundraising
            </h1>
            <Badge variant="beta">Beta</Badge>
            {demoMode && <DemoDataBadge />}
          </div>
          <p className="max-w-2xl text-xs leading-5 text-[#a3a3a3]">
            Structured synthesis of founder-provided customer insights,
            competitor positioning, and fundraising readiness checks. CofoundX
            does not fabricate external market research or run automated investor matching.
          </p>
        </div>
      </div>

      <Tabs defaultValue="customers">
        <TabsList>
          <TabsTrigger value="customers">
            <Users className="h-3.5 w-3.5" />
            Customer Analysis
          </TabsTrigger>
          <TabsTrigger value="competitors">
            <Swords className="h-3.5 w-3.5" />
            Competitor Analysis
          </TabsTrigger>
          <TabsTrigger value="fundraising">
            <ClipboardCheck className="h-3.5 w-3.5" />
            Fundraising Readiness
          </TabsTrigger>
        </TabsList>

        {/* Customer Analysis */}
        <TabsContent value="customers" className="space-y-4">
          {customerSegments.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No customer segment analysis yet"
              description="Add customer interviews and feedback notes to Company Memory to organize segment pain points here."
            />
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              {customerSegments.map((seg) => {
                const cits = seg.citationIds
                  .map(resolveCitation)
                  .filter((c): c is NonNullable<typeof c> => c !== null);

                return (
                  <Card key={seg.id}>
                    <CardHeader>
                      <div>
                        <CardTitle>{seg.segmentName}</CardTitle>
                        <CardDescription>
                          Grounded in customer interview &amp; pilot memory
                        </CardDescription>
                      </div>
                      {seg.isDemoData && <DemoDataBadge />}
                    </CardHeader>
                    <CardContent className="space-y-4 text-xs">
                      <div>
                        <p className="font-bold text-[#fff4c4]">
                          Observed Pain Points
                        </p>
                        <ul className="mt-1.5 space-y-1 pl-4 list-disc text-[#d4d4d4]">
                          {seg.painPoints.map((p, idx) => (
                            <li key={idx}>{p}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-bold text-[#fff4c4]">
                          Feedback Summary
                        </p>
                        <p className="mt-1 leading-5 text-[#d4d4d4]">
                          {seg.feedbackSummary}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#fff4c4] p-3.5 text-black">
                        <p className="font-black">Key Learning</p>
                        <p className="mt-1 leading-5 text-black/85">
                          {seg.keyLearning}
                        </p>
                      </div>
                      {cits.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {cits.map((c) => (
                            <CitationChip
                              key={c.memoryId}
                              citation={c}
                              onClick={openMemoryDrawer}
                            />
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Competitor Analysis */}
        <TabsContent value="competitors" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-[#a3a3a3]">
              Entries below reflect founder-provided competitive intelligence—never unverified automated scraping.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAddCompOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Competitor Note
            </Button>
          </div>

          {competitors.length === 0 ? (
            <EmptyState
              icon={<Swords className="h-5 w-5" />}
              title="No competitors documented yet"
              description="Record competitor positioning and differentiation notes provided by your team."
              actions={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setAddCompOpen(true)}
                >
                  Add Competitor Note
                </Button>
              }
            />
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              {competitors.map((comp) => (
                <Card key={comp.id}>
                  <CardHeader>
                    <div>
                      <CardTitle>{comp.name}</CardTitle>
                      <CardDescription>{comp.positioning}</CardDescription>
                    </div>
                    {comp.isDemoData && <DemoDataBadge />}
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <div className="rounded-2xl bg-[#f67adf] p-3.5 text-black">
                      <p className="font-black">Our Differentiation</p>
                      <p className="mt-1 leading-5 text-black/85">
                        {comp.differentiation}
                      </p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="font-bold text-[#e0ef4a]">Strengths</p>
                        <ul className="mt-1 space-y-1 pl-4 list-disc text-[#d4d4d4]">
                          {comp.strengths.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-bold text-[#ffb249]">
                          Weaknesses / Gaps
                        </p>
                        <ul className="mt-1 space-y-1 pl-4 list-disc text-[#d4d4d4]">
                          {comp.weaknesses.map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <p className="border-t border-[#2e2e2e] pt-2.5 text-[11px] text-[#888888]">
                      Source: {comp.sourceNote}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Fundraising Readiness */}
        <TabsContent value="fundraising" className="space-y-4">
          {fundraisingReadiness.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="h-5 w-5" />}
              title="Fundraising readiness not yet assessed"
              description="Populate your Company Profile and Memory first to review diligence readiness across all six core pillars."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {fundraisingReadiness.map((item) => (
                <Card
                  key={item.id}
                  className={cn(
                    "flex flex-col justify-between p-5",
                    item.status === "missing" && "border border-[#ff6b6b]/40"
                  )}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-white">
                        {item.area}
                      </h3>
                      {readinessBadge(item.status)}
                    </div>
                    <p className="text-xs leading-5 text-[#d4d4d4]">
                      {item.summary}
                    </p>
                  </div>

                  <div className="mt-4 rounded-2xl bg-[#282828] p-3.5 text-[11px] text-[#e5e5e5]">
                    <div className="flex items-center gap-1.5 font-bold text-[#fff4c4]">
                      {item.status === "ready" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#e0ef4a]" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 text-[#ffb249]" />
                      )}
                      Recommended Action
                    </div>
                    <p className="mt-1 leading-4 text-[#a3a3a3]">
                      {item.actionItem}
                    </p>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Add Competitor Dialog */}
      <Dialog open={addCompOpen} onOpenChange={setAddCompOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Competitor Positioning Note</DialogTitle>
            <DialogDescription>
              Document founder-observed competitor strengths and differentiation.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddCompetitor} className="mt-4 space-y-4">
            <FormField label="Competitor Name">
              <Input
                value={compName}
                onChange={(e) => setCompName(e.target.value)}
                placeholder="e.g., Legacy FSM Suite"
              />
            </FormField>
            <FormField label="Positioning" optional>
              <Input
                value={compPos}
                onChange={(e) => setCompPos(e.target.value)}
                placeholder="e.g., Enterprise field billing platform"
              />
            </FormField>
            <FormField label="Our Differentiation">
              <Textarea
                rows={3}
                value={compDiff}
                onChange={(e) => setCompDiff(e.target.value)}
                placeholder="How Fieldline Ops differs for our ICP..."
              />
            </FormField>
            <FormField label="Source Note" optional>
              <Input
                value={compSource}
                onChange={(e) => setCompSource(e.target.value)}
                placeholder="e.g., Customer discovery call with Apex Climate"
              />
            </FormField>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddCompOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Save Competitor
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
