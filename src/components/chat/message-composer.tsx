"use client";

import * as React from "react";
import {
  Globe,
  Mic,
  Paperclip,
  Send,
  X,
} from "lucide-react";
import {
  ExecutiveRoleBadge,
  getExecutiveIcon,
} from "@/components/shared/grounding-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField, Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AttachmentQueueList,
  FileDropzone,
  VoiceRecorder,
} from "@/components/uploads/multimodal-upload";
import {
  ACTIVE_EXECUTIVE_ROLE_IDS,
  EXECUTIVE_ROLES,
} from "@/lib/constants/cofoundx";
import { cn } from "@/lib/utils/cn";
import type {
  ActiveExecutiveRole,
  ExecutiveRole,
  ExtractedContentDraft,
  FileUploadItem,
  MemoryEntryType,
} from "@/types/cofoundx";

const MENTION_OPTIONS: { tag: string; role: ActiveExecutiveRole; label: string }[] =
  ACTIVE_EXECUTIVE_ROLE_IDS.map((r) => ({
    tag: `@${r.toUpperCase()}`,
    role: r,
    label: EXECUTIVE_ROLES[r].subtitle,
  }));

export function MessageComposer({
  selectedRole,
  onSelectRole,
  onSendMessage,
  isSending,
  uploadItems,
  onEnqueueFiles,
  onEnqueueUrl,
  onRetryUpload,
  onRemoveUpload,
  onConfirmUploadDraft,
}: {
  selectedRole: ExecutiveRole;
  onSelectRole: (role: ExecutiveRole) => void;
  onSendMessage: (text: string) => void;
  isSending: boolean;
  uploadItems: FileUploadItem[];
  onEnqueueFiles: (files: File[]) => void;
  onEnqueueUrl: (url: string) => { ok: boolean; error?: string };
  onRetryUpload: (id: string) => void;
  onRemoveUpload: (id: string) => void;
  onConfirmUploadDraft: (
    itemId: string,
    draft: ExtractedContentDraft,
    edited: { title: string; extractedText: string; entryType: MemoryEntryType }
  ) => void;
}) {
  const [text, setText] = React.useState("");
  const [showDropzone, setShowDropzone] = React.useState(false);
  const [showVoice, setShowVoice] = React.useState(false);
  const [urlDialogOpen, setUrlDialogOpen] = React.useState(false);
  const [urlInput, setUrlInput] = React.useState("");
  const [urlError, setUrlError] = React.useState("");
  const [mentionQuery, setMentionQuery] = React.useState<string | null>(null);

  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  // Auto-resize textarea
  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  const handleTextChange = (val: string) => {
    setText(val);
    const match = val.match(/(?:^|\s)@([a-zA-Z]{0,5})$/);
    if (match) {
      setMentionQuery(match[1].toLowerCase());
    } else {
      setMentionQuery(null);
    }
  };

  const applyMention = (opt: (typeof MENTION_OPTIONS)[number]) => {
    const replaced = text.replace(/(?:^|\s)@[a-zA-Z]{0,5}$/, (m) => {
      const leadingSpace = m.startsWith(" ") ? " " : "";
      return `${leadingSpace}${opt.tag} `;
    });
    setText(replaced);
    onSelectRole(opt.role);
    setMentionQuery(null);
    textareaRef.current?.focus();
  };

  const filteredMentions = React.useMemo(() => {
    if (mentionQuery === null) return [];
    return MENTION_OPTIONS.filter(
      (m) =>
        m.role.includes(mentionQuery) || m.label.toLowerCase().includes(mentionQuery)
    );
  }, [mentionQuery]);

  const handleSubmit = () => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;
    // Detect inline @CFO etc.
    const explicitMention = trimmed.match(/@(ceo|cfo|cto|cpo|cmo)\b/i);
    if (explicitMention) {
      onSelectRole(explicitMention[1].toLowerCase() as ActiveExecutiveRole);
    }
    onSendMessage(trimmed);
    setText("");
    setMentionQuery(null);
  };

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onEnqueueUrl(urlInput);
    if (!res.ok) {
      setUrlError(res.error || "Enter a valid URL.");
      return;
    }
    setUrlError("");
    setUrlInput("");
    setUrlDialogOpen(false);
  };

  return (
    <div className="space-y-3 border-t border-[#1f1f1f] bg-[#0d0d0d] p-3 sm:p-4">
      {/* Attachment / Voice / Review Queue */}
      <AttachmentQueueList
        items={uploadItems}
        onRetry={onRetryUpload}
        onRemove={onRemoveUpload}
        onConfirmDraft={onConfirmUploadDraft}
      />

      {showVoice && (
        <VoiceRecorder
          onAudioReady={(file) => {
            onEnqueueFiles([file]);
            setShowVoice(false);
          }}
          onCancel={() => setShowVoice(false)}
        />
      )}

      {showDropzone && (
        <div className="space-y-2 rounded-2xl border border-[#1f1f1f] bg-[#111111] p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#e5e5e5]">
              Attach multimodal context
              <span className="ml-2 font-normal text-[#737373]">
                reviewed before saving to memory
              </span>
            </span>
            <button
              type="button"
              onClick={() => setShowDropzone(false)}
              className="rounded-full p-1 text-[#a3a3a3] hover:bg-[#1f1f1f] hover:text-white"
              aria-label="Hide attachment dropzone"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <FileDropzone
            compact
            onFilesSelected={(files) => {
              onEnqueueFiles(files);
              setShowDropzone(false);
            }}
          />
        </div>
      )}

      {/* Main composer box */}
      <div className="relative rounded-[24px] border border-[#242424] bg-[#141414] p-3 transition-colors focus-within:border-[#f67adf]/60">
        {/* @mention autocomplete */}
        {mentionQuery !== null && filteredMentions.length > 0 && (
          <div className="absolute bottom-full left-0 z-20 mb-2 w-80 rounded-2xl border border-[#242424] bg-[#141414] p-1.5 shadow-2xl shadow-black/60">
            <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#737373]">
              Invoke perspective
            </p>
            {filteredMentions.map((opt) => (
              <button
                key={opt.role}
                type="button"
                onClick={() => applyMention(opt)}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-[#1f1f1f]"
              >
                <ExecutiveRoleBadge role={opt.role} />
                <span className="truncate text-xs text-[#d4d4d4]">
                  {opt.label}
                </span>
              </button>
            ))}
          </div>
        )}

        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          disabled={isSending}
          onChange={(e) => handleTextChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          placeholder="Ask CofoundX anything about your startup… Type @CFO, @CTO, @CPO, @CMO or @CEO to route a perspective."
          aria-label="Message CofoundX"
          className="w-full resize-none bg-transparent px-2 py-1 text-sm leading-6 text-white placeholder:text-[#6b6b6b] focus:outline-none disabled:opacity-60"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#1f1f1f] pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Perspective selector */}
            <Select
              value={selectedRole}
              onValueChange={(v) => onSelectRole(v as ExecutiveRole)}
            >
              <SelectTrigger
                aria-label="Select executive perspective"
                className="h-8 w-auto min-w-[140px] border border-[#242424] bg-[#191919] text-xs font-semibold text-[#e5e5e5] hover:bg-[#1f1f1f]"
              >
                <span className="flex items-center gap-1.5">
                  {getExecutiveIcon(selectedRole, "h-3.5 w-3.5 text-[#f67adf]")}
                  <SelectValue />
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Auto / Best Perspective</SelectItem>
                {ACTIVE_EXECUTIVE_ROLE_IDS.map((role) => (
                  <SelectItem key={role} value={role}>
                    {EXECUTIVE_ROLES[role].shortName} —{" "}
                    {EXECUTIVE_ROLES[role].subtitle.split(",")[0]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <span className="mx-1 h-5 w-px bg-[#242424]" aria-hidden="true" />

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowDropzone((p) => !p)}
              aria-label="Attach document or image"
              title="Attach document or image"
              className={cn(
                "h-8 w-8 border border-transparent text-[#a3a3a3] hover:border-[#242424] hover:bg-[#191919] hover:text-white",
                showDropzone && "border-[#f67adf]/40 bg-[#f67adf]/15 text-[#f67adf]"
              )}
            >
              <Paperclip className="h-4 w-4" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowVoice((p) => !p)}
              aria-label="Record voice note"
              title="Record voice note"
              className={cn(
                "h-8 w-8 border border-transparent text-[#a3a3a3] hover:border-[#242424] hover:bg-[#191919] hover:text-white",
                showVoice && "border-[#f67adf]/40 bg-[#f67adf]/15 text-[#f67adf]"
              )}
            >
              <Mic className="h-4 w-4" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setUrlDialogOpen(true)}
              aria-label="Add URL source"
              title="Add URL source"
              className="h-8 w-8 border border-transparent text-[#a3a3a3] hover:border-[#242424] hover:bg-[#191919] hover:text-white"
            >
              <Globe className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden text-[11px] text-[#5f5f5f] md:inline">
              Enter to send · Shift+Enter for newline
            </span>
            <Button
              type="button"
              variant="accent"
              size="icon"
              loading={isSending}
              disabled={!text.trim() || isSending}
              onClick={handleSubmit}
              aria-label="Send message"
              title="Send message"
              className="h-8 w-8 rounded-full"
            >
              <Send className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* URL Input Dialog */}
      <Dialog open={urlDialogOpen} onOpenChange={setUrlDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Web URL for Extraction Review</DialogTitle>
            <DialogDescription>
              Submit a competitor page, customer article, or reference URL.
              Extracted takeaways require your review before saving to memory.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUrlSubmit} className="mt-4 space-y-4">
            <FormField label="Page URL" error={urlError}>
              <Input
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com/article"
              />
            </FormField>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setUrlDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Fetch for Review
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
