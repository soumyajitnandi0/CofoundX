"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Globe,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  getModalityIcon,
} from "@/components/shared/grounding-badge";
import { Badge, DemoDataBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input, Textarea } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cofoundxApi, fileToBase64 } from "@/lib/api/client";
import { UPLOAD_LIMITS } from "@/lib/api/config";
import { MEMORY_ENTRY_TYPES } from "@/lib/constants/cofoundx";
import { cn } from "@/lib/utils/cn";
import { formatBytes, formatDurationSeconds } from "@/lib/utils/format";
import { urlAttachmentSchema, validateAttachmentFile } from "@/lib/validations/schemas";
import type {
  ExtractedContentDraft,
  FileUploadItem,
  MemoryEntryType,
  UploadStatus,
} from "@/types/cofoundx";

export function UploadStatusBadge({ status }: { status: UploadStatus }) {
  const map: Record<
    UploadStatus,
    { label: string; variant: "neutral" | "accent" | "success" | "warning" | "danger" }
  > = {
    selected: { label: "Selected", variant: "neutral" },
    validating: { label: "Validating", variant: "neutral" },
    uploading: { label: "Uploading", variant: "accent" },
    processing: { label: "Processing", variant: "accent" },
    ready_for_review: { label: "Ready for Review", variant: "warning" },
    confirmed: { label: "Saved to Memory", variant: "success" },
    rejected: { label: "Rejected", variant: "danger" },
    failed: { label: "Failed", variant: "danger" },
  };
  const cfg = map[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export interface FileDropzoneProps {
  onFilesSelected: (files: File[]) => void;
  disabled?: boolean;
  compact?: boolean;
}

export function FileDropzone({
  onFilesSelected,
  disabled = false,
  compact = false,
}: FileDropzoneProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = React.useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    const dropped = Array.from(e.dataTransfer.files);
    if (dropped.length > 0) onFilesSelected(dropped);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => {
        if (!disabled) inputRef.current?.click();
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !disabled) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      aria-label="Select or drop files to upload"
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center rounded-[20px] border-2 border-dashed transition-colors text-center",
        compact ? "px-4 py-4" : "px-6 py-7",
        dragging
          ? "border-[#f67adf] bg-[#f67adf]/10"
          : "border-[#3a3a3a] bg-[#111111] hover:border-[#f67adf] hover:bg-[#191919]",
        disabled && "pointer-events-none opacity-60"
      )}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        accept={UPLOAD_LIMITS.allowedExtensions.join(",")}
        onChange={(e) => {
          const picked = Array.from(e.target.files ?? []);
          if (picked.length > 0) onFilesSelected(picked);
          e.target.value = "";
        }}
      />
      <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-[#f67adf] text-black">
        <UploadCloud className="h-5 w-5" />
      </div>
      <p className="text-xs font-bold text-white">
        Drop files here or click to browse
      </p>
      <p className="mt-1 text-[11px] text-[#a3a3a3]">
        Documents (PDF, DOCX, TXT, MD, CSV), Images (PNG, JPG, WEBP), or Audio (MP3, WAV, M4A, WEBM) · Configurable limit {Math.round(UPLOAD_LIMITS.maxFileSizeBytes / (1024 * 1024))} MB
      </p>
    </div>
  );
}

export interface VoiceRecorderProps {
  onAudioReady: (file: File) => void;
  onCancel?: () => void;
}

export function VoiceRecorder({ onAudioReady, onCancel }: VoiceRecorderProps) {
  const [status, setStatus] = React.useState<
    "idle" | "recording" | "recorded" | "error"
  >("idle");
  const [errorMsg, setErrorMsg] = React.useState<string>("");
  const [elapsedSec, setElapsedSec] = React.useState(0);
  const [audioUrl, setAudioUrl] = React.useState<string | null>(null);
  const [recordedFile, setRecordedFile] = React.useState<File | null>(null);
  const [playing, setPlaying] = React.useState(false);

  const recorderRef = React.useRef<MediaRecorder | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const chunksRef = React.useRef<Blob[]>([]);
  const timerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const audioElRef = React.useRef<HTMLAudioElement | null>(null);

  const stopTracks = React.useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  React.useEffect(() => {
    return () => {
      stopTracks();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [stopTracks, audioUrl]);

  const startRecording = async () => {
    setErrorMsg("");
    if (
      typeof window === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setStatus("error");
      setErrorMsg(
        "Browser audio recording is not supported in this environment. You can still upload an MP3, WAV, M4A, or WEBM file."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        const ext = (recorder.mimeType || "audio/webm").includes("mp4")
          ? "m4a"
          : "webm";
        const file = new File(
          [blob],
          `founder-voice-note-${new Date().toISOString().slice(11, 19).replace(/:/g, "")}.${ext}`,
          { type: blob.type }
        );
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        setRecordedFile(file);
        setStatus("recorded");
        stopTracks();
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setElapsedSec(0);
      setStatus("recording");
      timerRef.current = setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      stopTracks();
      setStatus("error");
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setErrorMsg(
          "Microphone permission was denied. Enable microphone access in your browser settings or upload an existing audio file."
        );
      } else {
        setErrorMsg(
          "Could not start microphone recording. Check your audio input device or upload an audio file instead."
        );
      }
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  };

  const resetRecording = () => {
    stopTracks();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setRecordedFile(null);
    setElapsedSec(0);
    setPlaying(false);
    setStatus("idle");
  };

  return (
    <div className="rounded-[20px] bg-[#282828] p-4 space-y-3 text-white">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-full",
              status === "recording"
                ? "bg-[#ff6b6b] text-black"
                : "bg-[#f67adf] text-black"
            )}
          >
            <Mic className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-white">
              Founder Voice Note
            </p>
            <p className="text-[11px] text-[#a3a3a3]">
              {status === "recording"
                ? "Recording live from microphone..."
                : status === "recorded"
                ? "Preview audio before submitting for extraction review"
                : "Record a voice debrief (microphone requested only on Start)"}
            </p>
          </div>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={() => {
              resetRecording();
              onCancel();
            }}
            aria-label="Close voice recorder"
            className="rounded-full p-1 text-[#a3a3a3] hover:bg-[#464646] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {status === "error" && (
        <div className="rounded-2xl border border-[#ff6b6b]/40 bg-[#2a1515] p-3 text-xs text-[#ffd1d1]">
          {errorMsg}
        </div>
      )}

      {status === "recording" && (
        <div className="flex items-center justify-between rounded-full bg-[#191919] px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#ff6b6b]" />
            <span className="font-mono text-sm font-bold text-white">
              {formatDurationSeconds(elapsedSec)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={resetRecording}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={stopRecording}>
              <Square className="h-3 w-3 fill-current" />
              Stop
            </Button>
          </div>
        </div>
      )}

      {status === "recorded" && audioUrl && recordedFile && (
        <div className="space-y-3 rounded-2xl bg-[#191919] p-3">
          <audio
            ref={audioElRef}
            src={audioUrl}
            onEnded={() => setPlaying(false)}
            className="hidden"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const el = audioElRef.current;
                  if (!el) return;
                  if (playing) {
                    el.pause();
                    setPlaying(false);
                  } else {
                    void el.play();
                    setPlaying(true);
                  }
                }}
              >
                {playing ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                {playing ? "Pause" : "Play Preview"}
              </Button>
              <span className="text-xs text-[#a3a3a3]">
                {formatDurationSeconds(elapsedSec)} · {formatBytes(recordedFile.size)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={resetRecording}>
                <RotateCcw className="h-3.5 w-3.5" />
                Discard
              </Button>
              <Button
                variant="accent"
                size="sm"
                onClick={() => {
                  onAudioReady(recordedFile);
                  resetRecording();
                }}
              >
                Submit Audio for Review
              </Button>
            </div>
          </div>
        </div>
      )}

      {(status === "idle" || status === "error") && (
        <div className="flex items-center justify-end gap-2">
          <Button variant="primary" size="sm" onClick={startRecording}>
            <Mic className="h-3.5 w-3.5" />
            Start Recording
          </Button>
        </div>
      )}
    </div>
  );
}

export interface ExtractedContentReviewProps {
  draft: ExtractedContentDraft;
  onConfirm: (edited: {
    title: string;
    extractedText: string;
    entryType: MemoryEntryType;
  }) => void;
  onDiscard: () => void;
}

export function ExtractedContentReview({
  draft,
  onConfirm,
  onDiscard,
}: ExtractedContentReviewProps) {
  const [title, setTitle] = React.useState(draft.suggestedTitle);
  const [text, setText] = React.useState(draft.extractedText);
  const [entryType, setEntryType] = React.useState<MemoryEntryType>(
    draft.suggestedEntryType
  );

  return (
    <div className="rounded-[20px] border border-[#f67adf]/50 bg-[#191919] p-4 space-y-4 text-white">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[#f67adf]">
              {getModalityIcon(draft.modality, "h-4 w-4")}
            </span>
            <span className="text-xs font-bold text-white">
              Confirm Extracted Content Before Saving to Memory
            </span>
            {draft.isDemoExtraction && (
              <DemoDataBadge label="Demo Simulated Extraction" />
            )}
          </div>
          <p className="text-[11px] text-[#a3a3a3]">
            Source: <span className="font-mono text-[#fff4c4]">{draft.fileName}</span> (
            {draft.fileSizeBytes > 0 ? formatBytes(draft.fileSizeBytes) : "URL"} ·{" "}
            {draft.modality})
          </p>
        </div>
        <Badge variant="warning">Founder Confirmation Required</Badge>
      </div>

      {draft.summary && (
        <div className="rounded-2xl bg-[#282828] px-3.5 py-2.5 text-xs text-[#e5e5e5]">
          <strong className="font-bold text-[#fff4c4]">Summary: </strong>
          {draft.summary}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <FormField label="Memory Title" className="sm:col-span-2">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
        </FormField>
        <FormField label="Suggested Category">
          <Select
            value={entryType}
            onValueChange={(v) => setEntryType(v as MemoryEntryType)}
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
      </div>

      <FormField
        label="Extracted / Transcribed Content (Editable)"
        hint="CofoundX never silently persists extracted content. Review and edit before confirming."
      >
        <Textarea
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </FormField>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onDiscard}>
          <Trash2 className="h-3.5 w-3.5" />
          Discard
        </Button>
        <Button
          variant="accent"
          size="sm"
          disabled={title.trim().length < 3 || text.trim().length < 5}
          onClick={() =>
            onConfirm({
              title: title.trim(),
              extractedText: text.trim(),
              entryType,
            })
          }
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          Confirm & Add to Memory
        </Button>
      </div>
    </div>
  );
}

export function useUploadManager({
  demoMode,
  startupId,
}: {
  demoMode: boolean;
  startupId?: string;
}) {
  const [items, setItems] = React.useState<FileUploadItem[]>([]);

  const processUpload = React.useCallback(
    async (item: FileUploadItem) => {
      setItems((prev) =>
        prev.map((x) =>
          x.id === item.id ? { ...x, status: "uploading", progress: 40 } : x
        )
      );

      try {
        let base64Content: string | undefined;
        if (item.file) {
          base64Content = await fileToBase64(item.file);
        }

        setItems((prev) =>
          prev.map((x) =>
            x.id === item.id ? { ...x, status: "processing", progress: 78 } : x
          )
        );

        const res = await cofoundxApi.uploadFile(
          {
            fileName: item.name,
            mimeType: item.mimeType,
            sizeBytes: item.sizeBytes,
            modality: item.modality,
            base64Content,
            sourceUrl: item.url,
            startupId,
          },
          { demoMode }
        );

        const draft: ExtractedContentDraft = {
          uploadId: res.uploadId,
          fileName: res.fileName,
          fileSizeBytes: item.sizeBytes,
          mimeType: item.mimeType,
          modality: res.modality,
          extractedText: res.extractedText,
          summary: res.summary,
          suggestedEntryType: res.suggestedEntryType ?? "fact",
          suggestedTitle: res.suggestedTitle ?? item.name,
          isDemoExtraction: Boolean(res.isDemoExtraction),
        };

        setItems((prev) =>
          prev.map((x) =>
            x.id === item.id
              ? {
                  ...x,
                  status: "ready_for_review",
                  progress: 100,
                  extractedDraft: draft,
                }
              : x
          )
        );
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Upload processing failed. Check backend connectivity.";
        setItems((prev) =>
          prev.map((x) =>
            x.id === item.id
              ? { ...x, status: "failed", progress: 0, errorMessage: message }
              : x
          )
        );
      }
    },
    [demoMode, startupId]
  );

  const enqueueFiles = React.useCallback(
    (files: File[]) => {
      files.slice(0, UPLOAD_LIMITS.maxFilesPerMessage).forEach((file) => {
        const check = validateAttachmentFile(file);
        const id = `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

        if (!check.valid || !check.modality) {
          setItems((prev) => [
            ...prev,
            {
              id,
              file,
              name: file.name,
              mimeType: file.type || "unknown",
              sizeBytes: file.size,
              modality: "document",
              status: "rejected",
              progress: 0,
              errorMessage: check.error || "Unsupported file.",
            },
          ]);
          return;
        }

        const newItem: FileUploadItem = {
          id,
          file,
          name: file.name,
          mimeType: file.type || "application/octet-stream",
          sizeBytes: file.size,
          modality: check.modality,
          status: "selected",
          progress: 15,
        };
        setItems((prev) => [...prev, newItem]);
        void processUpload(newItem);
      });
    },
    [processUpload]
  );

  const enqueueUrl = React.useCallback(
    (rawUrl: string): { ok: boolean; error?: string } => {
      const parsed = urlAttachmentSchema.safeParse({ url: rawUrl });
      if (!parsed.success) {
        return {
          ok: false,
          error: parsed.error.issues[0]?.message || "Invalid URL.",
        };
      }
      const id = `url-${Date.now()}`;
      const item: FileUploadItem = {
        id,
        url: parsed.data.url,
        name: parsed.data.url,
        mimeType: "text/uri-list",
        sizeBytes: 0,
        modality: "url",
        status: "selected",
        progress: 20,
      };
      setItems((prev) => [...prev, item]);
      void processUpload(item);
      return { ok: true };
    },
    [processUpload]
  );

  const retryItem = React.useCallback(
    (id: string) => {
      const found = items.find((x) => x.id === id);
      if (!found || found.status === "rejected") return;
      void processUpload(found);
    },
    [items, processUpload]
  );

  const removeItem = React.useCallback((id: string) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const markConfirmed = React.useCallback((id: string) => {
    setItems((prev) =>
      prev.map((x) => (x.id === id ? { ...x, status: "confirmed" } : x))
    );
  }, []);

  const clearConfirmed = React.useCallback(() => {
    setItems((prev) => prev.filter((x) => x.status !== "confirmed"));
  }, []);

  return {
    items,
    enqueueFiles,
    enqueueUrl,
    retryItem,
    removeItem,
    markConfirmed,
    clearConfirmed,
  };
}

export function AttachmentQueueList({
  items,
  onRetry,
  onRemove,
  onConfirmDraft,
}: {
  items: FileUploadItem[];
  onRetry: (id: string) => void;
  onRemove: (id: string) => void;
  onConfirmDraft: (
    itemId: string,
    draft: ExtractedContentDraft,
    edited: { title: string; extractedText: string; entryType: MemoryEntryType }
  ) => void;
}) {
  if (items.length === 0) return null;

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.id} className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#282828] px-3.5 py-2.5 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#191919] text-[#f67adf]">
                {item.modality === "url" ? (
                  <Globe className="h-4 w-4" />
                ) : (
                  <FileText className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white">
                  {item.name}
                </p>
                <p className="text-[11px] text-[#a3a3a3]">
                  {item.modality.toUpperCase()}
                  {item.sizeBytes > 0 ? ` · ${formatBytes(item.sizeBytes)}` : ""}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <UploadStatusBadge status={item.status} />
              {(item.status === "uploading" || item.status === "processing") && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#e0ef4a]" />
              )}
              {item.status === "failed" && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onRetry(item.id)}
                >
                  Retry
                </Button>
              )}
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                aria-label={`Remove ${item.name}`}
                className="rounded-full p-1 text-[#a3a3a3] hover:bg-[#464646] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {(item.status === "uploading" || item.status === "processing") && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#191919]">
                <div
                  className="h-full bg-[#e0ef4a] transition-all duration-300"
                  style={{ width: `${item.progress}%` }}
                />
              </div>
            )}

            {(item.status === "rejected" || item.status === "failed") &&
              item.errorMessage && (
                <div className="flex w-full items-start gap-2 rounded-xl bg-[#2a1515] px-3 py-2 text-xs text-[#ffd1d1]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ff6b6b]" />
                  <span>{item.errorMessage}</span>
                </div>
              )}
          </div>

          {item.status === "ready_for_review" && item.extractedDraft && (
            <ExtractedContentReview
              draft={item.extractedDraft}
              onConfirm={(edited) =>
                onConfirmDraft(item.id, item.extractedDraft!, edited)
              }
              onDiscard={() => onRemove(item.id)}
            />
          )}
        </div>
      ))}
    </div>
  );
}
