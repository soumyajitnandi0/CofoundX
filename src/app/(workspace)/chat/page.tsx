"use client";

import * as React from "react";
import {
  ArrowUpRight,
  Database,
  MessageSquareText,
  PanelLeft,
  PanelRight,
  Sparkles,
} from "lucide-react";
import { ChatContextPanel } from "@/components/chat/chat-context-panel";
import {
  ChatMessageItem,
  TypingIndicator,
} from "@/components/chat/chat-message";
import { ConversationList } from "@/components/chat/conversation-list";
import { MessageComposer } from "@/components/chat/message-composer";
import { PinwheelMark } from "@/components/shared/mathical-primitives";
import { AiProviderSwitcher } from "@/components/shared/ai-provider-switcher";
import { DemoDataBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { useUploadManager } from "@/components/uploads/multimodal-upload";
import { useWorkspace } from "@/hooks/use-workspace";
import { cofoundxApi, CofoundXApiError } from "@/lib/api/client";
import { mapBackendMemory } from "@/lib/api/contracts";
import { EXECUTIVE_ROLES } from "@/lib/constants/cofoundx";
import type {
  ActiveExecutiveRole,
  ChatMessage,
  ExtractedContentDraft,
  MemoryEntryType,
} from "@/types/cofoundx";

function buildSuggestedPrompts(startupName?: string, sector?: string): string[] {
  const brand = startupName || "our startup";
  const area = sector || "our market";
  return [
    `What is ${brand}'s highest-leverage priority right now in ${area}?`,
    `@CFO How should ${brand} structure pricing and marketing budget for our current stage?`,
    `@CMO What acquisition channels and campaign angles fit ${brand} best?`,
  ];
}

function createChatId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function ChatPage() {
  const {
    startup,
    demoMode,
    authToken,
    aiProvider,
    memoryEntries,
    conversations,
    activeConversationId,
    setActiveConversationId,
    selectedRole,
    setSelectedRole,
    createConversation,
    deleteConversation,
    appendChatMessage,
    updateChatMessage,
    openMemoryDrawer,
    addMemoryEntry,
    replaceConversationId,
    addToast,
  } = useWorkspace();

  const [isSending, setIsSending] = React.useState(false);
  const [showContextDesktop, setShowContextDesktop] = React.useState(true);
  const [mobileThreadsOpen, setMobileThreadsOpen] = React.useState(false);
  const [mobileContextOpen, setMobileContextOpen] = React.useState(false);

  const messagesEndRef = React.useRef<HTMLDivElement | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  const {
    items: uploadItems,
    enqueueFiles,
    enqueueUrl,
    retryItem,
    removeItem,
    markConfirmed,
    clearConfirmed,
  } = useUploadManager({
    demoMode,
    startupId: startup?.id,
  });

  const activeConversation = React.useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.messages.length, isSending]);

  React.useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleConfirmUploadDraft = async (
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
          description: `"${edited.title}" is now available for grounded Co-Founder responses.`,
          variant: "success",
        });
        setTimeout(() => clearConfirmed(), 1800);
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
        conversationId: activeConversation?.id,
      },
      activityType
    );

    markConfirmed(itemId);
    addToast({
      title: "Confirmed & added to Company Memory",
      description: `"${edited.title}" is now available for grounded Co-Founder responses.`,
      variant: "success",
    });
    setTimeout(() => clearConfirmed(), 1800);
  };

  const executeSend = async (
    text: string,
    targetConversationId?: string,
    skipFounderAppend = false
  ) => {
    let convId = targetConversationId ?? activeConversation?.id;
    if (!convId) {
      const created = createConversation(text.slice(0, 48), selectedRole);
      convId = created.id;
    }

    const explicitMention = text.match(/@(ceo|cfo|cto|cpo|cmo)\b/i);
    const effectiveRole = explicitMention
      ? (explicitMention[1].toLowerCase() as ActiveExecutiveRole)
      : selectedRole;

    if (!skipFounderAppend) {
      const founderMsg: ChatMessage = {
        id: createChatId("msg-f"),
        conversationId: convId,
        sender: "founder",
        content: text,
        createdAt: new Date().toISOString(),
        attachments: uploadItems
          .filter((u) => u.status === "confirmed")
          .map((u) => ({
            id: u.id,
            name: u.name,
            modality: u.modality,
            sizeBytes: u.sizeBytes,
            status: u.status,
          })),
      };
      appendChatMessage(convId, founderMsg);
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsSending(true);

    try {
      const res = await cofoundxApi.sendChat(
        {
          conversationId: convId.startsWith("conv-") ? undefined : convId,
          message: text,
          role: effectiveRole,
          aiProvider,
          startupId: startup?.id,
          startupStage: startup?.stage,
        },
        {
          demoMode,
          signal: controller.signal,
          context: { startup, memories: memoryEntries },
        }
      );

      const assistantMsg: ChatMessage = {
        id: res.messageId || createChatId("msg-a"),
        conversationId: res.conversationId || convId,
        sender: "assistant",
        roleUsed: res.roleUsed,
        content: res.content,
        structured: res.structured,
        groundingStatus: res.groundingStatus,
        citations: res.citations,
        createdAt: res.createdAt,
        isDemoResponse: res.isDemoResponse,
      };
      appendChatMessage(convId, assistantMsg);
      if (!demoMode && authToken && res.conversationId) {
        replaceConversationId(convId, res.conversationId);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      const errMessage =
        err instanceof Error
          ? err.message
          : "Unable to complete request to CofoundX backend.";

      const failedMsg: ChatMessage = {
        id: createChatId("msg-err"),
        conversationId: convId,
        sender: "assistant",
        roleUsed: effectiveRole,
        content: errMessage,
        groundingStatus: "failed",
        error: errMessage,
        createdAt: new Date().toISOString(),
      };
      appendChatMessage(convId, failedMsg);
    } finally {
      setIsSending(false);
    }
  };

  const handleRetryFailedMessage = (failedMsg: ChatMessage) => {
    if (!activeConversation) return;
    const idx = activeConversation.messages.findIndex(
      (m) => m.id === failedMsg.id
    );
    let promptText = "Retry previous analysis";
    for (let i = idx - 1; i >= 0; i--) {
      if (activeConversation.messages[i].sender === "founder") {
        promptText = activeConversation.messages[i].content;
        break;
      }
    }
    void executeSend(promptText, activeConversation.id, true);
  };

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden rounded-[24px] border border-[#1f1f1f] bg-[#0d0d0d]">
      {/* Left Conversation Panel (Desktop) */}
      <aside className="hidden w-72 shrink-0 border-r border-[#1f1f1f] bg-[#0d0d0d] lg:block">
        <ConversationList
          conversations={conversations}
          activeId={activeConversation?.id ?? ""}
          onSelect={(id) => setActiveConversationId(id)}
          onNew={() => createConversation("New strategic discussion", selectedRole)}
          onDelete={deleteConversation}
        />
      </aside>

      {/* Center Main Chat Area */}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#0a0a0a]">
        {/* Chat header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#1f1f1f] bg-[#0d0d0d] px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 border border-[#242424] bg-[#141414] text-[#a3a3a3] lg:hidden"
              onClick={() => setMobileThreadsOpen(true)}
              aria-label="Open conversations list"
            >
              <PanelLeft className="h-4 w-4" />
            </Button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-semibold tracking-tight text-white">
                  {activeConversation?.title || "AI Co-Founder Workspace"}
                </h1>
                {demoMode && <DemoDataBadge label="Demo Mode" />}
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#8a8a8a]">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#e0ef4a]"
                  aria-hidden="true"
                />
                <span className="font-semibold text-[#e0ef4a]">
                  {EXECUTIVE_ROLES[selectedRole].title}
                </span>
                <span className="text-[#3f3f3f]" aria-hidden="true">
                  /
                </span>
                <span className="truncate">Grounded in company memory</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <AiProviderSwitcher compact className="hidden sm:inline-flex" />
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 border border-[#242424] bg-[#141414] text-[#a3a3a3] xl:hidden"
              onClick={() => setMobileContextOpen(true)}
              aria-label="Open context and citations panel"
            >
              <PanelRight className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="hidden h-8 border border-[#242424] bg-[#141414] text-[#a3a3a3] hover:bg-[#1c1c1c] hover:text-white xl:inline-flex"
              onClick={() => setShowContextDesktop((p) => !p)}
            >
              <PanelRight className="h-3.5 w-3.5" />
              {showContextDesktop ? "Hide context" : "Show context"}
            </Button>
          </div>
        </div>

        {/* Messages scroll container */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6">
          <div className="mx-auto w-full max-w-3xl space-y-6">
            {!activeConversation || activeConversation.messages.length === 0 ? (
              <div className="flex min-h-[58vh] flex-col items-center justify-center py-6 text-center">
                <div className="relative">
                  <div
                    className="absolute -inset-6 rounded-full bg-[#f67adf]/15 blur-3xl"
                    aria-hidden="true"
                  />
                  <span className="relative flex h-16 w-16 items-center justify-center rounded-[22px] border border-[#242424] bg-[#141414]">
                    <PinwheelMark className="h-8 w-8" color="#f67adf" />
                  </span>
                </div>

                <h2 className="mt-6 text-xl font-semibold tracking-tight text-white sm:text-2xl">
                  Start a grounded Co-Founder conversation
                </h2>
                <p className="mt-2.5 max-w-md text-sm leading-6 text-[#9a9a9a]">
                  CofoundX retrieves facts, metrics and customer evidence from
                  Company Memory before it offers an executive recommendation.
                </p>

                <span className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-[#242424] bg-[#111111] px-3 py-1.5 text-[11px] font-medium text-[#a3a3a3]">
                  <Database className="h-3.5 w-3.5 text-[#e0ef4a]" />
                  {memoryEntries.length}{" "}
                  {memoryEntries.length === 1 ? "entry" : "entries"} in Company
                  Memory
                </span>

                <div className="mt-9 w-full">
                  <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#737373]">
                    Suggested prompts
                  </p>
                  <div className="grid gap-2.5">
                    {buildSuggestedPrompts(
                      startup?.name,
                      startup?.sector
                    ).map((prompt) => {
                      const mention = prompt.match(/^@([A-Za-z]+)\s+(.*)$/);
                      return (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => void executeSend(prompt)}
                          className="group flex w-full items-start gap-3 rounded-2xl border border-[#1f1f1f] bg-[#111111] px-4 py-3.5 text-left transition-all duration-150 hover:border-[#f67adf]/50 hover:bg-[#161616] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f67adf] cursor-pointer"
                        >
                          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f67adf]/15 text-[#f67adf] transition-colors group-hover:bg-[#f67adf] group-hover:text-black">
                            {mention ? (
                              <MessageSquareText className="h-3.5 w-3.5" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            {mention && (
                              <span className="mb-1.5 inline-block rounded-full bg-[#fff4c4] px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-black">
                                {mention[1]}
                              </span>
                            )}
                            <span className="block text-sm font-medium leading-5 text-[#e5e5e5] transition-colors group-hover:text-white">
                              {mention ? mention[2] : prompt}
                            </span>
                          </span>
                          <ArrowUpRight
                            className="mt-1 h-4 w-4 shrink-0 text-[#4a4a4a] transition-colors group-hover:text-[#f67adf]"
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              activeConversation.messages.map((msg) => (
                <ChatMessageItem
                  key={msg.id}
                  message={msg}
                  onClickCitation={openMemoryDrawer}
                  onRetry={handleRetryFailedMessage}
                  onFeedback={(messageId, fb) =>
                    updateChatMessage(activeConversation.id, messageId, {
                      feedback: fb,
                    })
                  }
                />
              ))
            )}

            {isSending && (
              <TypingIndicator
                roleLabel={EXECUTIVE_ROLES[selectedRole].shortName}
              />
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Fixed bottom composer */}
        <MessageComposer
          selectedRole={selectedRole}
          onSelectRole={setSelectedRole}
          onSendMessage={(txt) => void executeSend(txt)}
          isSending={isSending}
          uploadItems={uploadItems}
          onEnqueueFiles={enqueueFiles}
          onEnqueueUrl={enqueueUrl}
          onRetryUpload={retryItem}
          onRemoveUpload={removeItem}
          onConfirmUploadDraft={handleConfirmUploadDraft}
        />
      </section>

      {/* Right Context & Source Panel (Desktop) */}
      {showContextDesktop && (
        <aside className="hidden w-80 shrink-0 border-l border-[#1f1f1f] bg-[#0d0d0d] xl:block">
          <ChatContextPanel
            startup={startup}
            selectedRole={selectedRole}
            conversation={activeConversation}
            memoryEntries={memoryEntries}
            onClickCitation={openMemoryDrawer}
          />
        </aside>
      )}

      {/* Mobile Conversation List Drawer */}
      <Drawer
        open={mobileThreadsOpen}
        onOpenChange={setMobileThreadsOpen}
        side="left"
        title="Conversations"
      >
        <div className="-mx-5 -my-4 h-[calc(100vh-5rem)]">
          <ConversationList
            conversations={conversations}
            activeId={activeConversation?.id ?? ""}
            onSelect={(id) => {
              setActiveConversationId(id);
              setMobileThreadsOpen(false);
            }}
            onNew={() => {
              createConversation("New strategic discussion", selectedRole);
              setMobileThreadsOpen(false);
            }}
            onDelete={deleteConversation}
          />
        </div>
      </Drawer>

      {/* Mobile Context Drawer */}
      <Drawer
        open={mobileContextOpen}
        onOpenChange={setMobileContextOpen}
        side="right"
        title="Context & Citations"
      >
        <div className="-mx-5 -my-4">
          <ChatContextPanel
            startup={startup}
            selectedRole={selectedRole}
            conversation={activeConversation}
            memoryEntries={memoryEntries}
            onClickCitation={(id) => {
              setMobileContextOpen(false);
              openMemoryDrawer(id);
            }}
          />
        </div>
      </Drawer>
    </div>
  );
}
