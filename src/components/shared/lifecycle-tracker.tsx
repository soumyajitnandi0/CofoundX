"use client";

import * as React from "react";
import { Check, ChevronRight, Flag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getStageMeta, STARTUP_STAGES } from "@/lib/constants/cofoundx";
import { cn } from "@/lib/utils/cn";
import type { StartupStage } from "@/types/cofoundx";

export interface LifecycleTrackerProps {
  currentStage: StartupStage | null;
  onConfirmStageChange?: (nextStage: StartupStage) => void;
  compact?: boolean;
}

export function LifecycleTracker({
  currentStage,
  onConfirmStageChange,
  compact = false,
}: LifecycleTrackerProps) {
  const [modalOpen, setModalOpen] = React.useState(false);
  const [pendingStage, setPendingStage] = React.useState<StartupStage>(
    currentStage ?? "idea"
  );

  const openStageModal = (stageOverride?: StartupStage) => {
    setPendingStage(stageOverride ?? currentStage ?? "idea");
    setModalOpen(true);
  };

  const currentMeta = currentStage ? getStageMeta(currentStage) : null;
  const currentOrder = currentMeta?.order ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#a3a3a3]">
              Lifecycle Stage
            </span>
            {currentMeta ? (
              <Badge variant="accent">
                Stage {currentMeta.order} of 8 · {currentMeta.label}
              </Badge>
            ) : (
              <Badge variant="warning">Stage Not Set</Badge>
            )}
          </div>
          <p className="text-xs leading-5 text-[#a3a3a3]">
            {currentMeta
              ? currentMeta.description
              : "Select your startup's current lifecycle stage so CofoundX tailors executive priorities."}
          </p>
        </div>

        {onConfirmStageChange && (
          <Button variant="outline" size="sm" onClick={() => openStageModal()}>
            <Flag className="h-3.5 w-3.5" />
            {currentStage ? "Update Stage" : "Set Stage"}
          </Button>
        )}
      </div>

      {/* Desktop horizontal capsule stepper */}
      <div className="hidden md:block">
        <div className="grid grid-cols-8 gap-2">
          {STARTUP_STAGES.map((stage) => {
            const isCompleted = currentOrder > 0 && stage.order < currentOrder;
            const isCurrent = currentOrder === stage.order;

            return (
              <button
                key={stage.id}
                type="button"
                disabled={!onConfirmStageChange}
                onClick={() => {
                  if (!onConfirmStageChange) return;
                  openStageModal(stage.id);
                }}
                className={cn(
                  "group relative flex flex-col rounded-2xl p-3 text-left transition-transform duration-150",
                  onConfirmStageChange && "cursor-pointer hover:-translate-y-0.5",
                  isCurrent && "bg-[#f67adf] text-black",
                  isCompleted && "bg-[#e0ef4a] text-black",
                  !isCurrent && !isCompleted && "bg-[#282828] text-white"
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black",
                      isCurrent && "bg-black text-[#f67adf]",
                      isCompleted && "bg-black text-[#e0ef4a]",
                      !isCurrent && !isCompleted && "bg-[#464646] text-[#fff4c4]"
                    )}
                  >
                    {isCompleted ? <Check className="h-3.5 w-3.5" /> : stage.order}
                  </span>
                </div>
                <span className="mt-2.5 text-xs font-black leading-4">
                  {stage.shortLabel}
                </span>
                {!compact && (
                  <span
                    className={cn(
                      "mt-0.5 text-[10px] font-medium",
                      isCurrent || isCompleted ? "text-black/75" : "text-[#a3a3a3]"
                    )}
                  >
                    {isCurrent
                      ? "Current"
                      : isCompleted
                      ? "Done"
                      : "Upcoming"}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile / tablet compact stepper */}
      <div className="grid grid-cols-2 gap-2 md:hidden sm:grid-cols-4">
        {STARTUP_STAGES.map((stage) => {
          const isCompleted = currentOrder > 0 && stage.order < currentOrder;
          const isCurrent = currentOrder === stage.order;
          return (
            <button
              key={stage.id}
              type="button"
              disabled={!onConfirmStageChange}
              onClick={() => {
                if (!onConfirmStageChange) return;
                openStageModal(stage.id);
              }}
              className={cn(
                "flex items-center gap-2 rounded-full px-3 py-2 text-left text-xs font-bold",
                isCurrent && "bg-[#f67adf] text-black",
                isCompleted && "bg-[#e0ef4a] text-black",
                !isCurrent && !isCompleted && "bg-[#282828] text-[#d4d4d4]"
              )}
            >
              <span
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black",
                  isCurrent || isCompleted
                    ? "bg-black text-white"
                    : "bg-[#464646] text-[#fff4c4]"
                )}
              >
                {isCompleted ? <Check className="h-3 w-3" /> : stage.order}
              </span>
              <span className="truncate">{stage.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {currentMeta && !compact && (
        <div className="flex items-center gap-2 rounded-full bg-[#282828] px-4 py-2 text-xs text-[#fff4c4]">
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#f67adf]" />
          <span>
            <strong className="font-bold text-white">Stage Focus:</strong>{" "}
            {currentMeta.milestoneFocus}
          </span>
        </div>
      )}

      {onConfirmStageChange && (
        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Confirm Startup Lifecycle Stage</DialogTitle>
              <DialogDescription>
                Updating your lifecycle stage synchronizes the Dashboard, Company
                Profile, and Executive perspectives.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {STARTUP_STAGES.map((stage) => {
                const selected = pendingStage === stage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setPendingStage(stage.id)}
                    className={cn(
                      "rounded-2xl p-3 text-left transition-colors cursor-pointer",
                      selected
                        ? "bg-[#f67adf] text-black"
                        : "bg-[#282828] text-white hover:bg-[#333333]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">
                        {stage.order}. {stage.label}
                      </span>
                      {selected && <Check className="h-3.5 w-3.5" />}
                    </div>
                    <p
                      className={cn(
                        "mt-1 text-[11px] leading-4",
                        selected ? "text-black/80" : "text-[#a3a3a3]"
                      )}
                    >
                      {stage.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  onConfirmStageChange(pendingStage);
                  setModalOpen(false);
                }}
              >
                Confirm Stage Update
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
