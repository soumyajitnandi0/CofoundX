"use client";

import * as React from "react";
import Link from "next/link";
import {
  Calendar,
  Edit3,
  ExternalLink,
  FileCode2,
  MessageSquare,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { MemorySourceBadge } from "@/components/shared/grounding-badge";
import { FormattedDateTime } from "@/components/shared/relative-time";
import { Badge, DemoDataBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/dialog";
import { Drawer } from "@/components/ui/drawer";
import { FormField, Input, Textarea } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useWorkspace } from "@/hooks/use-workspace";
import { MEMORY_ENTRY_TYPES } from "@/lib/constants/cofoundx";
import type { MemoryEntryType } from "@/types/cofoundx";

export function MemoryDetailDrawer() {
  const {
    activeMemoryDrawerId,
    closeMemoryDrawer,
    memoryEntries,
    demoMode,
    updateMemoryEntry,
    deleteMemoryEntry,
    openMemoryDrawer,
    addToast,
  } = useWorkspace();

  const entry = React.useMemo(
    () => memoryEntries.find((m) => m.id === activeMemoryDrawerId) ?? null,
    [memoryEntries, activeMemoryDrawerId]
  );

  const [editingEntryId, setEditingEntryId] = React.useState<string | null>(null);
  const [editTitle, setEditTitle] = React.useState("");
  const [editContent, setEditContent] = React.useState("");
  const [editType, setEditType] = React.useState<MemoryEntryType>("fact");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = React.useState(false);

  const isEditing = Boolean(entry && editingEntryId === entry.id);

  const startEditing = () => {
    if (!entry) return;
    setEditTitle(entry.title);
    setEditContent(entry.content);
    setEditType(entry.entryType);
    setEditingEntryId(entry.id);
  };

  const relatedEntries = React.useMemo(() => {
    if (!entry) return [];
    const entryTags = new Set(entry.tags ?? []);
    return memoryEntries
      .filter((m) => m.id !== entry.id)
      .filter(
        (m) =>
          entry.relatedMemoryIds?.includes(m.id) ||
          (m.tags ?? []).some((tag) => entryTags.has(tag))
      )
      .slice(0, 3);
  }, [entry, memoryEntries]);

  const handleSaveEdit = () => {
    if (!entry) return;
    if (editTitle.trim().length < 3 || editContent.trim().length < 10) {
      addToast({
        title: "Validation failed",
        description: "Title (3+ chars) and content (10+ chars) are required.",
        variant: "error",
      });
      return;
    }
    updateMemoryEntry(entry.id, {
      title: editTitle.trim(),
      content: editContent.trim(),
      entryType: editType,
    });
    setEditingEntryId(null);
    addToast({
      title: "Memory entry updated",
      description: demoMode
        ? "Updated in local demo browser storage."
        : "Saved locally.",
      variant: "success",
    });
  };

  return (
    <>
      <Drawer
        open={Boolean(entry)}
        onOpenChange={(open) => {
          if (!open) closeMemoryDrawer();
        }}
        title={entry ? entry.title : "Memory Entry"}
        description={
          entry
            ? `Memory ID: ${entry.id}${entry.isDemoData ? " · Demo Data (local workspace)" : ""}`
            : undefined
        }
        footer={
          entry && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {demoMode ? (
                  <>
                    {!isEditing ? (
                      <Button variant="outline" size="sm" onClick={startEditing}>
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    ) : (
                      <>
                        <Button variant="primary" size="sm" onClick={handleSaveEdit}>
                          <Save className="h-3.5 w-3.5" />
                          Save
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingEntryId(null)}
                        >
                          <X className="h-3.5 w-3.5" />
                          Cancel
                        </Button>
                      </>
                    )}
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => setConfirmDeleteOpen(true)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </>
                ) : (
                  <span className="text-[11px] text-[#a3a3a3]">
                    Edit/delete requires Demo Mode or backend mutation endpoint.
                  </span>
                )}
              </div>
              <Link
                href="/memory"
                onClick={() => closeMemoryDrawer()}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#f67adf] hover:underline"
              >
                Open Memory
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
          )
        }
      >
        {entry && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <MemorySourceBadge
                modality={entry.modality}
                entryType={entry.entryType}
              />
              {entry.isDemoData && <DemoDataBadge />}
            </div>

            {isEditing ? (
              <div className="space-y-4">
                <FormField label="Summary Title">
                  <Input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                  />
                </FormField>
                <FormField label="Category">
                  <Select
                    value={editType}
                    onValueChange={(v) => setEditType(v as MemoryEntryType)}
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
                </FormField>
                <FormField label="Full Content">
                  <Textarea
                    rows={6}
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                  />
                </FormField>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#282828] p-4">
                <p className="whitespace-pre-wrap text-sm leading-6 text-white">
                  {entry.content}
                </p>
              </div>
            )}

            <div className="grid gap-3 rounded-2xl bg-[#111111] p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[#a3a3a3]">
                  <Calendar className="h-3.5 w-3.5 text-[#f67adf]" />
                  Recorded
                </span>
                <span className="font-semibold text-white">
                  <FormattedDateTime isoDate={entry.createdAt} />
                </span>
              </div>
              {entry.sourceReference && (
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[#a3a3a3]">
                    <FileCode2 className="h-3.5 w-3.5 text-[#e0ef4a]" />
                    Source Reference
                  </span>
                  <span className="truncate font-mono text-[11px] font-medium text-[#fff4c4] max-w-[240px]">
                    {entry.sourceReference}
                  </span>
                </div>
              )}
              {entry.conversationId && (
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[#a3a3a3]">
                    <MessageSquare className="h-3.5 w-3.5 text-[#504bef]" />
                    Origin Conversation
                  </span>
                  <Link
                    href="/chat"
                    onClick={() => closeMemoryDrawer()}
                    className="font-bold text-[#f67adf] hover:underline"
                  >
                    View in Chat
                  </Link>
                </div>
              )}
            </div>

            {entry.tags && entry.tags.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#a3a3a3]">Context Tags</p>
                <div className="flex flex-wrap gap-1.5">
                  {entry.tags.map((tag) => (
                    <Badge key={tag} variant="neutral">
                      #{tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {relatedEntries.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#a3a3a3]">
                  Related Memory Entries
                </p>
                <div className="space-y-2">
                  {relatedEntries.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => openMemoryDrawer(rel.id)}
                      className="w-full rounded-2xl bg-[#282828] p-3.5 text-left transition-colors hover:bg-[#333333] cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">
                          {rel.title}
                        </span>
                        <MemorySourceBadge modality={rel.modality} />
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-[#a3a3a3]">
                        {rel.content}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>

      <ConfirmationDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="Delete memory entry?"
        description="Removing this entry deletes it from your local demo Company Memory and future AI context retrieval."
        confirmLabel="Delete entry"
        destructive
        onConfirm={() => {
          if (entry) {
            deleteMemoryEntry(entry.id);
          }
          setConfirmDeleteOpen(false);
        }}
      />
    </>
  );
}
