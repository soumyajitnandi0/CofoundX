"use client";

import * as React from "react";
import { Cpu, Sparkles, Zap } from "lucide-react";
import { useWorkspace } from "@/hooks/use-workspace";
import type { AiProviderId } from "@/lib/api/contracts";
import { cn } from "@/lib/utils/cn";

export function AiProviderSwitcher({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { aiProvider, setAiProvider } = useWorkspace();

  const options: {
    id: AiProviderId;
    label: string;
    sub: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "gemini", label: "Gemini", sub: "3 Flash", icon: Cpu },
    { id: "groq", label: "Groq", sub: "OSS 120B", icon: Zap },
    { id: "openai", label: "OpenAI", sub: "GPT-4o mini", icon: Sparkles },
  ];

  return (
    <div
      role="group"
      aria-label="Select AI Model Provider"
      className={cn(
        "inline-flex items-center rounded-full border border-[#303030] bg-[#141414] p-0.5",
        className
      )}
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = aiProvider === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              void setAiProvider(opt.id);
            }}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1 rounded-full font-bold transition-colors",
              compact ? "px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-xs",
              active
                ? opt.id === "gemini"
                  ? "bg-[#504bef] text-white"
                  : opt.id === "groq"
                    ? "bg-[#ffb249] text-black"
                    : "bg-[#10a37f] text-white"
                : "text-[#a3a3a3] hover:text-white"
            )}
            title={`Switch AI Engine to ${opt.label} (${opt.sub})`}
          >
            <Icon className="h-3 w-3" />
            <span>{opt.label}</span>
            {!compact && (
              <span
                className={cn(
                  "text-[10px] font-medium",
                  active
                    ? opt.id === "gemini"
                      ? "text-white/80"
                      : opt.id === "groq"
                        ? "text-black/75"
                        : "text-white/80"
                    : "text-[#737373]"
                )}
              >
                {opt.sub}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
