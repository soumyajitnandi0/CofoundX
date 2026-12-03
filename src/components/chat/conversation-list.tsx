"use client";

import * as React from "react";
import { MoreVertical, Plus, Trash2 } from "lucide-react";
import { ExecutiveRoleBadge } from "@/components/shared/grounding-badge";
import { RelativeTime } from "@/components/shared/relative-time";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SearchInput } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";
import type { ChatConversation } from "@/types/cofoundx";

export function ConversationList({
  conversations,
  activeId,
  onSelect,
  onNew,
  onDelete,
}: {
  conversations: ChatConversation[];
  activeId: string;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
}) {
  const [search, setSearch] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [conversations, search]);

  return (
    <div className="flex h-full flex-col bg-transparent text-white">
      <div className="space-y-2.5 border-b border-[#1f1f1f] px-3.5 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#737373]">
            Conversations
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={onNew}
            aria-label="New conversation"
            title="New conversation"
            className="h-7 w-7 border border-[#242424] bg-[#141414] text-[#a3a3a3] hover:bg-[#1f1f1f] hover:text-white"
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search threads..."
          ariaLabel="Search conversations"
        />
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto p-2">
        {filtered.length === 0 ? (
          <p className="px-3 py-8 text-center text-xs text-[#737373]">
            {conversations.length === 0
              ? "No conversations yet. Start a new thread."
              : "No conversations match your search."}
          </p>
        ) : (
          filtered.map((conv) => {
            const active = conv.id === activeId;
            return (
              <div
                key={conv.id}
                className={cn(
                  "group relative flex items-start justify-between gap-1 rounded-xl py-2.5 pl-3.5 pr-2 transition-colors",
                  active
                    ? "bg-[#141414]"
                    : "hover:bg-[#111111]"
                )}
              >
                {active && (
                  <span
                    className="absolute left-0 top-1/2 h-7 w-[3px] -translate-y-1/2 rounded-r-full bg-[#f67adf]"
                    aria-hidden="true"
                  />
                )}
                <button
                  type="button"
                  onClick={() => onSelect(conv.id)}
                  className="min-w-0 flex-1 cursor-pointer text-left"
                >
                  <p
                    className={cn(
                      "line-clamp-2 text-xs font-medium leading-4",
                      active ? "text-white" : "text-[#d4d4d4]"
                    )}
                  >
                    {conv.title}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <ExecutiveRoleBadge role={conv.defaultRole} />
                    <span className="text-[10px] text-[#6b6b6b]">
                      <RelativeTime isoDate={conv.updatedAt} />
                    </span>
                  </div>
                </button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label={`Options for ${conv.title}`}
                      className="cursor-pointer rounded-lg p-1 text-[#5f5f5f] opacity-0 hover:bg-[#1f1f1f] hover:text-white focus-visible:opacity-100 group-hover:opacity-100"
                    >
                      <MoreVertical className="h-3.5 w-3.5" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => onDelete(conv.id)}
                      className="text-[#ff6b6b] focus:text-[#ff6b6b]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete conversation
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
