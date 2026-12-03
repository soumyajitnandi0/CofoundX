"use client";

import * as React from "react";
import Link from "next/link";
import { Building2, Database, ExternalLink, Layers } from "lucide-react";
import {
  CitationChip,
  ExecutiveRoleBadge,
  GroundingBadge,
} from "@/components/shared/grounding-badge";
import { Badge } from "@/components/ui/badge";
import { EXECUTIVE_ROLES, getStageMeta } from "@/lib/constants/cofoundx";
import type {
  ChatConversation,
  Citation,
  ExecutiveRole,
  MemoryEntry,
  Startup,
} from "@/types/cofoundx";

export function ChatContextPanel({
  startup,
  selectedRole,
  conversation,
  memoryEntries,
  onClickCitation,
}: {
  startup: Startup | null;
  selectedRole: ExecutiveRole;
  conversation: ChatConversation | null;
  memoryEntries: MemoryEntry[];
  onClickCitation: (memoryId: string) => void;
}) {
  const roleMeta = EXECUTIVE_ROLES[selectedRole];

  const conversationCitations = React.useMemo(() => {
    if (!conversation) return [];
    const map = new Map<string, Citation>();
    for (const msg of conversation.messages) {
      for (const c of msg.citations ?? []) {
        if (!map.has(c.memoryId)) {
          map.set(c.memoryId, c);
        }
      }
    }
    return Array.from(map.values());
  }, [conversation]);

  const latestAssistantMsg = React.useMemo(() => {
    if (!conversation) return null;
    for (let i = conversation.messages.length - 1; i >= 0; i--) {
      if (conversation.messages[i].sender === "assistant") {
        return conversation.messages[i];
      }
    }
    return null;
  }, [conversation]);

  return (
    <div className="flex h-full flex-col space-y-5 overflow-y-auto bg-transparent p-4 text-white">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#737373]">
            <Building2 className="h-3.5 w-3.5 text-[#fff4c4]" />
            Startup Context
          </h3>
          <Link
            href="/company"
            className="text-[11px] font-semibold text-[#f67adf] hover:underline"
          >
            Edit
          </Link>
        </div>

        {startup ? (
          <div className="space-y-2 rounded-2xl border border-[#fff4c4]/25 bg-[#fff4c4]/[0.06] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#fff4c4]">
                {startup.name}
              </span>
              <Badge className="border border-[#fff4c4]/30 bg-[#fff4c4]/15 text-[#fff4c4]">
                {getStageMeta(startup.stage).label}
              </Badge>
            </div>
            <p className="text-[11px] leading-4 text-[#c9c4ae]">
              {startup.description}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#1f1f1f] bg-[#111111] p-3 text-xs text-[#8a8a8a]">
            No startup profile set.{" "}
            <Link href="/onboarding" className="font-semibold text-[#f67adf] underline">
              Set up profile
            </Link>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#737373]">
          <Layers className="h-3.5 w-3.5 text-[#f67adf]" />
          Active Lens
        </h3>
        <div className="space-y-2 rounded-2xl border border-[#1f1f1f] bg-[#111111] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <ExecutiveRoleBadge role={selectedRole} size="md" />
            {latestAssistantMsg?.groundingStatus && (
              <GroundingBadge status={latestAssistantMsg.groundingStatus} />
            )}
          </div>
          <p className="text-xs font-bold text-white">{roleMeta.title}</p>
          <p className="text-[11px] leading-4 text-[#8a8a8a]">
            {roleMeta.description}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#737373]">
            <Database className="h-3.5 w-3.5 text-[#e0ef4a]" />
            Cited Sources ({conversationCitations.length})
          </h3>
          <Link
            href="/memory"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#e0ef4a] hover:underline"
          >
            All ({memoryEntries.length})
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>

        {conversationCitations.length === 0 ? (
          <div className="rounded-2xl border border-[#1f1f1f] bg-[#111111] p-3.5 text-[11px] leading-4 text-[#737373]">
            Memory citations retrieved during this conversation appear here for
            quick verification.
          </div>
        ) : (
          <div className="space-y-2">
            {conversationCitations.map((cit) => (
              <div
                key={cit.memoryId}
                className="space-y-2 rounded-2xl border border-[#1f1f1f] bg-[#111111] p-3.5"
              >
                <CitationChip citation={cit} onClick={onClickCitation} />
                <p className="text-[11px] leading-4 text-[#a3a3a3]">
                  {cit.excerpt}
                </p>
                {typeof cit.relevanceScore === "number" && (
                  <p className="text-[10px] font-bold text-[#e0ef4a]">
                    Relevance match: {Math.round(cit.relevanceScore * 100)}%
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
