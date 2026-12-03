"use client";

import * as React from "react";
import { AlertCircle, Mic, MicOff, Square, Volume2 } from "lucide-react";
import { PinwheelMark } from "@/components/shared/mathical-primitives";
import { cn } from "@/lib/utils/cn";
import type { BuddyVoiceState } from "@/types/buddy";

export function BuddyVoiceOrb({
  state,
  liveTranscript,
  onToggleListen,
  onStopSpeaking,
  speechSupported,
}: {
  state: BuddyVoiceState;
  liveTranscript?: string;
  onToggleListen: () => void;
  onStopSpeaking: () => void;
  speechSupported: boolean;
}) {
  const stateLabel: Record<BuddyVoiceState, string> = {
    idle: speechSupported
      ? 'Tap Buddy or say "Hey Buddy"'
      : "Type a command below (browser mic STT unavailable)",
    listening: "Listening...",
    thinking: "Thinking...",
    speaking: "Buddy is speaking...",
    error: "Mic unavailable — use command bar",
  };

  return (
    <div className="flex flex-col items-center justify-center py-2 text-center">
      <div className="relative flex items-center justify-center">
        {/* Outer color ring (Mathical pink/blue/lime flat high-contrast rings) */}
        <div
          className={cn(
            "relative flex h-32 w-32 sm:h-36 sm:w-36 items-center justify-center rounded-full p-[5px] transition-transform duration-300",
            state === "idle" && "bg-[#f67adf]",
            state === "listening" && "bg-[#e0ef4a] scale-105 animate-pulse",
            state === "thinking" &&
              "bg-gradient-to-tr from-[#f67adf] via-[#504bef] to-[#e0ef4a] animate-spin",
            state === "speaking" && "bg-[#504bef] scale-105",
            state === "error" && "bg-[#ffb249]"
          )}
        >
          <button
            type="button"
            onClick={state === "speaking" ? onStopSpeaking : onToggleListen}
            aria-label={
              state === "listening"
                ? "Stop listening"
                : state === "speaking"
                ? "Stop Buddy speaking"
                : "Tap to talk to Buddy"
            }
            className="flex h-full w-full flex-col items-center justify-center rounded-full bg-black text-white transition-transform active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f67adf]"
          >
            {state === "listening" ? (
              <>
                <Mic className="h-8 w-8 text-[#e0ef4a] animate-pulse" />
                <span className="mt-1.5 text-[10px] font-black uppercase tracking-widest text-[#e0ef4a]">
                  Listening
                </span>
              </>
            ) : state === "thinking" ? (
              <PinwheelMark className="h-10 w-10 animate-spin-slow" color="#f67adf" />
            ) : state === "speaking" ? (
              <div className="flex flex-col items-center">
                <div className="flex items-end gap-1 h-7">
                  <span className="w-1.5 rounded-full bg-[#f67adf] animate-pulse h-4" />
                  <span className="w-1.5 rounded-full bg-[#e0ef4a] animate-pulse h-7 [animation-delay:120ms]" />
                  <span className="w-1.5 rounded-full bg-[#ffb249] animate-pulse h-5 [animation-delay:240ms]" />
                  <span className="w-1.5 rounded-full bg-[#fff4c4] animate-pulse h-6 [animation-delay:80ms]" />
                </div>
                <span className="mt-1.5 flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-[#fff4c4]">
                  <Square className="h-2.5 w-2.5 fill-current" />
                  Stop
                </span>
              </div>
            ) : state === "error" ? (
              <>
                <AlertCircle className="h-7 w-7 text-[#ffb249]" />
                <span className="mt-1 text-[10px] font-black uppercase tracking-wider text-[#ffb249]">
                  Mic Issue
                </span>
              </>
            ) : (
              <>
                {speechSupported ? (
                  <Mic className="h-7 w-7 text-[#f67adf]" />
                ) : (
                  <MicOff className="h-6 w-6 text-[#888888]" />
                )}
                <span className="mt-1.5 text-[11px] font-black uppercase tracking-[0.16em] text-[#fff4c4]">
                  Buddy
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="mt-3 space-y-1">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#282828] px-3.5 py-1 text-[11px] font-bold text-[#fff4c4]">
          {state === "speaking" && <Volume2 className="h-3.5 w-3.5 text-[#f67adf]" />}
          <span>{stateLabel[state]}</span>
        </div>

        {liveTranscript && (
          <p className="mx-auto max-w-md text-xs font-semibold text-[#e0ef4a]">
            &ldquo;{liveTranscript}&rdquo;
          </p>
        )}
      </div>
    </div>
  );
}
