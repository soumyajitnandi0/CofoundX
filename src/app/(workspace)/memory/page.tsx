"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import {
  Calendar,
  Database,
  FileCode2,
  FileUp,
  FilterX,
  MessageSquareText,
  Mic,
  Plus,
} from "lucide-react";
import { MemorySourceBadge } from "@/components/shared/grounding-badge";
import { Badge, DemoDataBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField, Input, SearchInput, Textarea } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/ui/states";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AttachmentQueueList,
  FileDropzone,
  useUploadManager,
  VoiceRecorder,
} from "@/components/uploads/multimodal-upload";
import { useWorkspace } from "@/hooks/use-workspace";
import { cofoundxApi, CofoundXApiError } from "@/lib/api/client";
import { mapBackendMemory } from "@/lib/api/contracts";
import { MEMORY_ENTRY_TYPES, SOURCE_MODALITIES } from "@/lib/constants/cofoundx";
import { formatShortDate } from "@/lib/utils/format";
import {
  memoryEntrySchema,
  type MemoryEntryFormValues,
} from "@/lib/validations/schemas";
import type {
  ExtractedContentDraft,
  MemoryEntryType,
  SourceModality,
} from "@/types/cofoundx";

function MemoryWorkspaceInner() {
  const searchParams = useSearchParams();
  const {
    startup,
    demoMode,
    authToken,
    memoryEntries,
    openMemoryDrawer,
    addMemoryEntry,
    addToast,
  } = useWorkspace();

  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<string>("all");
  const [modalityFilter, setModalityFilter] = React.useState<string>("all");
  const [dateFilter, setDateFilter] = React.useState<string>("all");

  const [addModalOpen, setAddModalOpen] = React.useState(false);
  const [uploadModalOpen, setUploadModalOpen] = React.useState(
    () => searchParams.get("upload") === "1"
  );
  const [urlInput, setUrlInput] = React.useState("");
  const [urlError, setUrlError] = React.useState("");
  const [filterNowTs, setFilterNowTs] = React.useState<number>(0);

  const {
    items: uploadItems,
    enqueueFiles,
    enqueueUrl,
    retryItem,
    removeItem,
    markConfirmed,
  } = useUploadManager({
    demoMode,
    startupId: startup?.id,
  });

  const form = useForm<MemoryEntryFormValues>({
    resolver: zodResolver(memoryEntrySchema),
    defaultValues: {
      title: "",
      content: "",
      entryType: "fact",
      modality: "text",
      sourceReference: "",
    },
  });

  const filteredEntries = React.useMemo(() => {
    const q = search.trim().toLowerCase();

    return memoryEntries.filter((entry) => {
      if (typeFilter !== "all" && entry.entryType !== typeFilter) return false;
      if (modalityFilter !== "all" && entry.modality !== modalityFilter)
        return false;

      if (dateFilter !== "all") {
        const ts = new Date(entry.createdAt).getTime();
        const days = dateFilter === "7d" ? 7 : 30;
        if (filterNowTs - ts > days * 24 * 60 * 60 * 1000) return false;
      }

      if (q) {
        const haystack = `${entry.title} ${entry.content} ${entry.sourceReference ?? ""} ${(entry.tags ?? []).join(" ")}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [memoryEntries, search, typeFilter, modalityFilter, dateFilter, filterNowTs]);

  const hasActiveFilters =
    search.trim() !== "" ||
    typeFilter !== "all" ||
    modalityFilter !== "all" ||
    dateFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setTypeFilter("all");
    setModalityFilter("all");
    setDateFilter("all");
  };

  const handleAddTextMemory = form.handleSubmit((values) => {
    addMemoryEntry(
      {
        title: values.title,
        content: values.content,
        entryType: values.entryType,
        modality: values.modality,
        sourceReference: values.sourceReference || "Founder Manual Note",
      },
      values.entryType === "decision" ? "decision_recorded" : "memory_updated"
    );
    form.reset();
    setAddModalOpen(false);
    addToast({
      title: "Memory entry added",
      description: demoMode
        ? "Stored in local Demo Mode memory."
        : "Saved locally.",
      variant: "success",
    });
  });

  const handleConfirmUpload = async (
    itemId: string,
    draft: ExtractedContentDraft,
    edited: { title: string; extractedText: string; entryType: MemoryEntryType }
  ) => {
    const activityType =
      draft.modality === "voice"
        ? "voice_note_added"
        : draft.modality === "document"
        ? "document_submitted"
        : "memory_updated";

    if (!demoMode && authToken && draft.uploadId && !draft.uploadId.startsWith("mock-")) {
      try {
        const res = await cofoundxApi.confirmFileToMemory(draft.uploadId, {
          title: edited.title,
          extractedText: edited.extractedText,
          entryType: edited.entryType,
        });
        const mapped = mapBackendMemory(res.memory);
        addMemoryEntry(mapped, activityType, {
          skipBackendSync: true,
          persistedId: mapped.id,
        });
        markConfirmed(itemId);
        addToast({
          title: "Confirmed & saved to MongoDB Memory",
          description: `"${edited.title}" is now indexed in your workspace.`,
          variant: "success",
        });
      } catch (err) {
        addToast({
          title: "Confirmation failed",
          description:
            err instanceof CofoundXApiError ? err.message : "Could not confirm upload.",
          variant: "error",
        });
      }
      return;
    }

    addMemoryEntry(
      {
        title: edited.title,
        content: edited.extractedText,
        entryType: edited.entryType,
        modality: draft.modality,
        sourceReference: draft.fileName,
      },
      activityType
    );
    markConfirmed(itemId);
    addToast({
      title: "Confirmed & added to Company Memory",
      description: `"${edited.title}" is now indexed in your workspace.`,
      variant: "success",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-black tracking-tight text-white">
              Company Memory
            </h1>
            <Badge variant="primary">
              {memoryEntries.length}{" "}
              {memoryEntries.length === 1 ? "Entry" : "Entries"}
            </Badge>
            {demoMode && <DemoDataBadge />}
          </div>
          <p className="max-w-2xl text-xs leading-5 text-[#a3a3a3]">
            One persistent memory across your startup workspace. CofoundX
            remembers facts, decisions, experiments, customers, metrics, and
            key interactions—and requires founder confirmation before saving extracted files.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setUploadModalOpen(true)}>
            <FileUp className="h-4 w-4" />
            Upload / Voice / URL
          </Button>
          <Button variant="primary" onClick={() => setAddModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Memory
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search facts, decisions, metrics, tags..."
              ariaLabel="Search company memory"
            />
          </div>

          <div className="md:col-span-2">
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger aria-label="Filter by entry type">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {MEMORY_ENTRY_TYPES.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select value={modalityFilter} onValueChange={setModalityFilter}>
              <SelectTrigger aria-label="Filter by source modality">
                <SelectValue placeholder="All Modalities" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Modalities</SelectItem>
                {SOURCE_MODALITIES.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-3 flex items-center gap-2">
            <Select
              value={dateFilter}
              onValueChange={(v) => {
                setFilterNowTs(Date.now());
                setDateFilter(v);
              }}
            >
              <SelectTrigger aria-label="Filter by date range">
                <SelectValue placeholder="Any Time" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any Time</SelectItem>
                <SelectItem value="7d">Last 7 Days</SelectItem>
                <SelectItem value="30d">Last 30 Days</SelectItem>
              </SelectContent>
            </Select>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                title="Clear all filters"
              >
                <FilterX className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Memory List or Empty States */}
      {memoryEntries.length === 0 ? (
        <EmptyState
          icon={<Database className="h-5 w-5 text-[#19A68B]" />}
          title="Company Memory is currently empty"
          description="Company Memory stores the verified facts, metrics, customer interviews, and decisions that power grounded executive advice."
          actions={
            <>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setAddModalOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Company Update
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setUploadModalOpen(true)}
              >
                <FileUp className="h-3.5 w-3.5" />
                Upload a Document
              </Button>
              <Link href="/chat">
                <Button variant="outline" size="sm">
                  <MessageSquareText className="h-3.5 w-3.5" />
                  Start a Conversation
                </Button>
              </Link>
            </>
          }
        />
      ) : filteredEntries.length === 0 ? (
        <EmptyState
          icon={<FilterX className="h-5 w-5" />}
          title="No memory entries match your filters"
          description="Try broadening your search keywords or resetting the type, modality, and date filters."
          actions={
            <Button variant="outline" size="sm" onClick={clearFilters}>
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filteredEntries.map((entry) => (
            <Card
              key={entry.id}
              className="group flex flex-col justify-between p-5 transition-colors hover:bg-[#222222]"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <MemorySourceBadge
                    modality={entry.modality}
                    entryType={entry.entryType}
                  />
                  <span className="flex items-center gap-1 text-[11px] text-[#888888]">
                    <Calendar className="h-3 w-3" />
                    {formatShortDate(entry.createdAt)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => openMemoryDrawer(entry.id)}
                  className="text-left cursor-pointer"
                >
                  <h3 className="text-sm font-bold text-white group-hover:text-[#f67adf]">
                    {entry.title}
                  </h3>
                  <p className="mt-1 line-clamp-3 text-xs leading-5 text-[#a3a3a3]">
                    {entry.content}
                  </p>
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#2e2e2e] pt-3">
                <span className="flex items-center gap-1 truncate text-[11px] text-[#888888] max-w-[210px]">
                  <FileCode2 className="h-3 w-3 shrink-0" />
                  <span className="truncate">
                    {entry.sourceReference || "Workspace entry"}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => openMemoryDrawer(entry.id)}
                  className="text-xs font-bold text-[#f67adf] hover:underline cursor-pointer"
                >
                  Inspect Details →
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add Manual Text Memory Modal */}
      <Dialog open={addModalOpen} onOpenChange={setAddModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Memory Entry</DialogTitle>
            <DialogDescription>
              Record a verified company fact, metric, experiment, customer note,
              or founder decision.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddTextMemory} className="mt-4 space-y-4">
            <FormField
              label="Title / Summary"
              htmlFor="mem-title"
              error={form.formState.errors.title?.message}
            >
              <Input
                id="mem-title"
                placeholder="e.g., Q4 Customer Churn Interview Takeaway"
                {...form.register("title")}
              />
            </FormField>

            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Entry Type">
                <Controller
                  control={form.control}
                  name="entryType"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(v) => field.onChange(v as MemoryEntryType)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MEMORY_ENTRY_TYPES.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </FormField>

              <FormField label="Source Modality">
                <Controller
                  control={form.control}
                  name="modality"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(v) => field.onChange(v as SourceModality)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SOURCE_MODALITIES.map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </FormField>
            </div>

            <FormField
              label="Content"
              htmlFor="mem-content"
              error={form.formState.errors.content?.message}
            >
              <Textarea
                id="mem-content"
                rows={5}
                placeholder="Enter exact metrics, quotes, constraints, or decision rationale..."
                {...form.register("content")}
              />
            </FormField>

            <FormField
              label="Source Reference"
              htmlFor="mem-source"
              optional
            >
              <Input
                id="mem-source"
                placeholder="e.g., Customer Call #12 or Stripe Export"
                {...form.register("sourceReference")}
              />
            </FormField>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Save to Memory
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Multimodal Upload + Confirmation Modal */}
      <Dialog open={uploadModalOpen} onOpenChange={setUploadModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Ingest Multimodal Sources into Memory</DialogTitle>
            <DialogDescription>
              Upload documents, screenshots, voice notes, or URLs. Extracted
              content is always presented for your review before persisting.
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="files" className="mt-4">
            <TabsList>
              <TabsTrigger value="files">
                <FileUp className="h-3.5 w-3.5" />
                Files &amp; Screenshots
              </TabsTrigger>
              <TabsTrigger value="voice">
                <Mic className="h-3.5 w-3.5" />
                Voice Recording
              </TabsTrigger>
              <TabsTrigger value="url">URL Source</TabsTrigger>
            </TabsList>

            <TabsContent value="files">
              <FileDropzone onFilesSelected={enqueueFiles} />
            </TabsContent>

            <TabsContent value="voice">
              <VoiceRecorder onAudioReady={(file) => enqueueFiles([file])} />
            </TabsContent>

            <TabsContent value="url">
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="flex-1">
                  <Input
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://example.com/competitor-or-notes"
                  />
                  {urlError && (
                    <p className="mt-1 text-xs text-[#CF5555]">{urlError}</p>
                  )}
                </div>
                <Button
                  variant="primary"
                  onClick={() => {
                    const res = enqueueUrl(urlInput);
                    if (!res.ok) {
                      setUrlError(res.error || "Invalid URL");
                    } else {
                      setUrlError("");
                      setUrlInput("");
                    }
                  }}
                >
                  Process URL
                </Button>
              </div>
            </TabsContent>
          </Tabs>

          <div className="mt-4">
            <AttachmentQueueList
              items={uploadItems}
              onRetry={retryItem}
              onRemove={removeItem}
              onConfirmDraft={handleConfirmUpload}
            />
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setUploadModalOpen(false)}
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function MemoryPage() {
  return (
    <React.Suspense
      fallback={
        <div className="rounded-xl border border-[#E6EAF0] bg-white p-8 text-xs text-[#667085]">
          Loading Company Memory...
        </div>
      }
    >
      <MemoryWorkspaceInner />
    </React.Suspense>
  );
}
