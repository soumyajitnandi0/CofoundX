"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  Copy,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import {
  CitationChip,
  ExecutiveRoleBadge,
  GroundingBadge,
} from "@/components/shared/grounding-badge";
import { FormattedDateTime } from "@/components/shared/relative-time";
import { Badge, DemoDataBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import type { ChatMessage as ChatMessageType } from "@/types/cofoundx";

export function TypingIndicator({ roleLabel }: { roleLabel: string }) {
  return (
    <div className="animate-message-in flex items-start gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#f67adf]/30 bg-[#f67adf]/12 text-[10px] font-black text-[#f67adf]">
        CX
      </div>
      <div className="rounded-[20px] rounded-tl-sm border border-[#1f1f1f] bg-[#111111] px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-[#8a8a8a]">
          <span className="font-semibold text-[#e5e5e5]">CofoundX</span>
          <span className="text-[#3f3f3f]">·</span>
          <span>Retrieving company memory ({roleLabel})</span>
          <span className="inline-flex gap-1 pl-1">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#f67adf] [animation-delay:-0.2s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#e0ef4a] [animation-delay:-0.1s]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#ffb249]" />
          </span>
        </div>
      </div>
    </div>
  );
}

export function ChatMessageItem({
  message,
  onClickCitation,
  onRetry,
  onFeedback,
}: {
  message: ChatMessageType;
  onClickCitation: (memoryId: string) => void;
  onRetry?: (message: ChatMessageType) => void;
  onFeedback?: (messageId: string, feedback: "helpful" | "needs_review") => void;
}) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    const textToCopy = message.structured
      ? [
          message.structured.directAnswer,
          message.structured.keyRecommendation
            ? `Key Recommendation: ${message.structured.keyRecommendation}`
            : "",
          message.structured.reasoning?.length
            ? `Reasoning:\n- ${message.structured.reasoning.join("\n- ")}`
            : "",
          message.structured.suggestedNextSteps?.length
            ? `Next Steps:\n- ${message.structured.suggestedNextSteps.join("\n- ")}`
            : "",
        ]
          .filter(Boolean)
          .join("\n\n")
      : message.content;

    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  if (message.sender === "founder") {
    return (
      <div className="animate-message-in flex justify-end">
        <div className="max-w-2xl space-y-1.5">
          <div className="flex items-center justify-end gap-2 text-[11px] text-[#737373]">
            <span className="font-semibold text-[#fff4c4]">Founder</span>
            <span className="text-[#3f3f3f]">·</span>
            <span><FormattedDateTime isoDate={message.createdAt} /></span>
          </div>
          <div className="rounded-[20px] rounded-tr-sm border border-[#504bef]/35 bg-[#504bef]/12 px-5 py-3.5 text-sm leading-6 text-[#e8e8ff]">
            <p className="whitespace-pre-wrap">{message.content}</p>
            {message.attachments && message.attachments.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-[#504bef]/25 pt-2">
                {message.attachments.map((att) => (
                  <Badge key={att.id} className="border border-[#504bef]/30 bg-[#504bef]/15 text-[#e8e8ff]">
                    {att.name}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const s = message.structured;
  const isError = message.groundingStatus === "failed" || Boolean(message.error);

  return (
    <div className="animate-message-in flex items-start gap-3">
      <div className="mt-5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#f67adf]/30 bg-[#f67adf]/12 text-[10px] font-black text-[#f67adf]">
        CX
      </div>

      <div className="min-w-0 max-w-3xl flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#737373]">
          <span className="font-semibold text-[#e5e5e5]">CofoundX</span>
          {message.roleUsed && <ExecutiveRoleBadge role={message.roleUsed} />}
          {message.groundingStatus && (
            <GroundingBadge status={message.groundingStatus} />
          )}
          {message.isDemoResponse && <DemoDataBadge label="Demo Mode" />}
          <span className="text-[#3f3f3f]">·</span>
          <span><FormattedDateTime isoDate={message.createdAt} /></span>
        </div>

        <div
          className={cn(
            "rounded-[20px] rounded-tl-sm border p-5",
            isError
              ? "border-[#ff6b6b]/40 bg-[#ff6b6b]/[0.06]"
              : "border-[#1f1f1f] bg-[#111111]"
          )}
        >
          {isError ? (
            <div className="space-y-3">
              <div className="flex items-start gap-2 text-sm text-[#ffd1d1]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#ff6b6b]" />
                <div>
                  <p className="font-bold">Failed to retrieve CofoundX response</p>
                  <p className="mt-1 text-xs leading-5 text-[#ffb3b3]">
                    {message.error || message.content}
                  </p>
                </div>
              </div>
              {onRetry && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onRetry(message)}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry Request
                </Button>
              )}
            </div>
          ) : s ? (
            <div className="space-y-4 text-sm text-white">
              <div>
                <p className="leading-6 font-medium text-white">
                  {s.directAnswer}
                </p>
              </div>

              {s.keyRecommendation && (
                <div className="rounded-2xl border border-[#fff4c4]/30 bg-[#fff4c4]/[0.07] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#fff4c4]">
                    Key Recommendation
                  </p>
                  <p className="mt-1.5 text-xs leading-5 text-[#f0ead6]">
                    {s.keyRecommendation}
                  </p>
                </div>
              )}

              {s.missingContextPrompt && (
                <div className="rounded-2xl border border-[#ffb249]/35 bg-[#ffb249]/[0.07] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#ffb249]">
                    Missing Context Needed
                  </p>
                  <p className="mt-1.5 text-xs leading-5 text-[#ffdcb0]">
                    {s.missingContextPrompt}
                  </p>
                </div>
              )}

              {s.reasoning && s.reasoning.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#f67adf]">
                    Reasoning
                  </p>
                  <ul className="space-y-1.5 pl-4 text-xs leading-5 text-[#d4d4d4] [list-style:disc] marker:text-[#f67adf]/60">
                    {s.reasoning.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {s.risksAndTradeoffs && s.risksAndTradeoffs.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#ffb249]">
                    Risks &amp; Trade-offs
                  </p>
                  <ul className="space-y-1.5 pl-4 text-xs leading-5 text-[#d4d4d4] [list-style:disc] marker:text-[#ffb249]/60">
                    {s.risksAndTradeoffs.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {s.suggestedNextSteps && s.suggestedNextSteps.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#e0ef4a]">
                    Suggested Next Steps (Subject to Founder Approval)
                  </p>
                  <ol className="space-y-1.5 pl-4 text-xs leading-5 text-[#e5e5e5] [list-style:decimal] marker:text-[#e0ef4a]/70">
                    {s.suggestedNextSteps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ol>
                </div>
              )}

              {(s.supportingContextSummary ||
                (message.citations && message.citations.length > 0)) && (
                <div className="space-y-2 border-t border-[#1f1f1f] pt-3">
                  {s.supportingContextSummary && (
                    <p className="text-[11px] text-[#a3a3a3]">
                      {s.supportingContextSummary}
                    </p>
                  )}
                  {message.citations && message.citations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {message.citations.map((cit) => (
                        <CitationChip
                          key={cit.memoryId}
                          citation={cit}
                          onClick={onClickCitation}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className="whitespace-pre-wrap text-sm leading-6 text-white">
              {message.content}
            </p>
          )}

          {!isError && (
            <div className="mt-3 flex items-center justify-between border-t border-[#1f1f1f] pt-2.5">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-[#737373] transition-colors hover:bg-[#1f1f1f] hover:text-white"
              >
                {copied ? (
                  <Check className="h-3 w-3 text-[#e0ef4a]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copied ? "Copied" : "Copy"}
              </button>

              {onFeedback && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Mark helpful"
                    onClick={() => onFeedback(message.id, "helpful")}
                    className={cn(
                      "cursor-pointer rounded-full p-1.5 text-[#737373] transition-colors hover:bg-[#1f1f1f] hover:text-white",
                      message.feedback === "helpful" &&
                        "bg-[#e0ef4a]/15 text-[#e0ef4a] hover:bg-[#e0ef4a]/20"
                    )}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Flag response for review"
                    onClick={() => onFeedback(message.id, "needs_review")}
                    className={cn(
                      "cursor-pointer rounded-full p-1.5 text-[#737373] transition-colors hover:bg-[#1f1f1f] hover:text-white",
                      message.feedback === "needs_review" &&
                        "bg-[#ffb249]/15 text-[#ffb249] hover:bg-[#ffb249]/20"
                    )}
                  >
                    <ThumbsDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
