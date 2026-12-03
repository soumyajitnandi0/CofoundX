"use client";

import * as React from "react";
import Link from "next/link";
import { Building2, LogIn, MessageSquareText, Sparkles } from "lucide-react";
import { BuddyDashboardPanel } from "@/components/buddy/buddy-dashboard-panel";
import {
  BottleneckCard,
  ExecutiveInsightsGrid,
  KeyMetricsGrid,
  QuickActionsCard,
  RecentActivityCard,
  StartupHealthCard,
} from "@/components/dashboard/dashboard-cards";
import { LifecycleTracker } from "@/components/shared/lifecycle-tracker";
import { Badge, DemoDataBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField, Input, Textarea } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { FormattedDateTime } from "@/components/shared/relative-time";
import { useWorkspace } from "@/hooks/use-workspace";
import { getStageMeta, MEMORY_ENTRY_TYPES } from "@/lib/constants/cofoundx";
import type { MemoryEntryType } from "@/types/cofoundx";

export default function DashboardPage() {
  const {
    startup,
    health,
    healthAssessment,
    healthAssessmentLoading,
    runStartupHealthAssessment,
    bottleneck,
    memoryEntries,
    executiveAnalyses,
    activities,
    demoMode,
    authToken,
    updateStartupStage,
    openMemoryDrawer,
    addMemoryEntry,
    addToast,
  } = useWorkspace();

  const [updateDialogOpen, setUpdateDialogOpen] = React.useState(false);
  const [noteTitle, setNoteTitle] = React.useState("");
  const [noteContent, setNoteContent] = React.useState("");
  const [noteType, setNoteType] = React.useState<MemoryEntryType>("fact");

  const resolveCitation = React.useCallback(
    (id: string) => {
      const mem = memoryEntries.find((m) => m.id === id);
      if (!mem) return null;
      return {
        memoryId: mem.id,
        title: mem.title,
        entryType: mem.entryType,
        modality: mem.modality,
        excerpt: mem.content,
      };
    },
    [memoryEntries]
  );

  const handleSaveCompanyUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (noteTitle.trim().length < 3 || noteContent.trim().length < 10) {
      addToast({
        title: "Please complete the update",
        description: "Add a short title and at least 10 characters of context.",
        variant: "warning",
      });
      return;
    }
    addMemoryEntry(
      {
        title: noteTitle.trim(),
        content: noteContent.trim(),
        entryType: noteType,
        modality: "text",
        sourceReference: "Dashboard Quick Update",
      },
      "memory_updated"
    );
    setNoteTitle("");
    setNoteContent("");
    setUpdateDialogOpen(false);
    addToast({
      title: "Company update added to memory",
      description: demoMode
        ? "Saved locally in Demo Mode and available for AI retrieval."
        : "Saved locally.",
      variant: "success",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-black leading-tight tracking-tight text-white">
              {startup ? `Welcome back, ${startup.name}` : "Founder Workspace"}
            </h1>
            {startup?.isDemoData && <DemoDataBadge label="Demo Workspace" />}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#a3a3a3]">
            {startup ? (
              <>
                <Badge variant="accent">
                  {getStageMeta(startup.stage).label} Stage
                </Badge>
                <span>·</span>
                <span>{startup.sector}</span>
                <span>·</span>
                <span>Last updated <FormattedDateTime isoDate={startup.updatedAt} /></span>
              </>
            ) : (
              <span>
                No startup profile configured yet. Sign in and complete startup onboarding to start.
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/company">
            <Button variant="outline">
              <Building2 className="h-4 w-4" />
              Update Company
            </Button>
          </Link>
          <Link href="/chat">
            <Button variant="primary">
              <MessageSquareText className="h-4 w-4" />
              Ask CofoundX
            </Button>
          </Link>
        </div>
      </div>

      {/* Empty Startup Banner */}
      {!startup && (
        <EmptyState
          icon={<Sparkles className="h-5 w-5 text-[#19A68B]" />}
          title="Your startup profile is not set up yet"
          description="Sign in with Email or Google and complete guided onboarding so Buddy and your AI Co-Founders operate on your real company profile."
          actions={
            <>
              <Link href="/login">
                <Button variant="outline" size="sm">
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </Button>
              </Link>
              <Link href="/onboarding">
                <Button variant="primary" size="sm">
                  Start Onboarding
                </Button>
              </Link>
            </>
          }
        />
      )}

      {/* Buddy Voice Assistant & Smart Hub (embedded directly in Dashboard) */}
      <BuddyDashboardPanel />

      {/* B. Startup Lifecycle Tracker */}
      <Card>
        <CardContent className="pt-5">
          <LifecycleTracker
            currentStage={startup?.stage ?? null}
            onConfirmStageChange={startup ? updateStartupStage : undefined}
          />
        </CardContent>
      </Card>

      {/* A & C: Health + Current Bottleneck */}
      <div className="grid gap-5 lg:grid-cols-2">
        <StartupHealthCard
          health={health}
          assessment={healthAssessment}
          assessing={healthAssessmentLoading}
          canAssess={Boolean(startup && authToken && !demoMode)}
          onAssess={() => void runStartupHealthAssessment()}
        />
        <BottleneckCard
          bottleneck={bottleneck}
          resolveCitation={resolveCitation}
          onClickCitation={openMemoryDrawer}
        />
      </div>

      {/* D. Key Company Metrics */}
      <KeyMetricsGrid startup={startup} />

      {/* E. Executive Insights */}
      {startup && (
        <ExecutiveInsightsGrid
          analyses={executiveAnalyses}
          onClickCitation={openMemoryDrawer}
        />
      )}

      {/* F & G: Recent Activity + Quick Actions */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RecentActivityCard
            activities={activities}
            onSelectMemory={openMemoryDrawer}
          />
        </div>
        <QuickActionsCard onOpenAddUpdate={() => setUpdateDialogOpen(true)} />
      </div>

      {/* Quick Company Update Dialog */}
      <Dialog open={updateDialogOpen} onOpenChange={setUpdateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a Company Update to Memory</DialogTitle>
            <DialogDescription>
              Log a new fact, customer takeaway, experiment result, or decision so
              CofoundX incorporates it into future executive advice.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveCompanyUpdate} className="mt-4 space-y-4">
            <FormField label="Update Title" htmlFor="quick-update-title">
              <Input
                id="quick-update-title"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="e.g., Closed annual conversion with Northstar Mechanical"
              />
            </FormField>

            <FormField label="Memory Category">
              <Select
                value={noteType}
                onValueChange={(v) => setNoteType(v as MemoryEntryType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MEMORY_ENTRY_TYPES.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.label} — {t.description}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField label="Details" htmlFor="quick-update-content">
              <Textarea
                id="quick-update-content"
                rows={4}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Share the verified numbers, customer feedback, or constraint..."
              />
            </FormField>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setUpdateDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Save to Company Memory
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
