"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Download,
  ExternalLink,
  History,
  Mail,
  Megaphone,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  RotateCcw,
  Send,
  Timer,
  Volume2,
  VolumeX,
  Workflow,
  XCircle,
} from "lucide-react";
import { ActivepiecesPanel } from "@/components/automations/activepieces-panel";
import { ListsCard, TimersAlarmsCard } from "@/components/buddy/smart-widgets";
import { BuddyVoiceOrb } from "@/components/buddy/voice-orb";
import { AiProviderSwitcher } from "@/components/shared/ai-provider-switcher";
import { Badge, DemoDataBadge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useWorkspace } from "@/hooks/use-workspace";
import { cofoundxApi, fileToBase64 } from "@/lib/api/client";
import {
  INITIAL_BUDDY_STATE,
  processBuddyCommand,
} from "@/lib/buddy/command-engine";
import { API_CONFIG } from "@/lib/api/config";
import { getStageMeta } from "@/lib/constants/cofoundx";
import { cn } from "@/lib/utils/cn";
import {
  formatDurationSeconds,
  safeReadLocalStorage,
  safeWriteLocalStorage,
} from "@/lib/utils/format";
import type {
  BuddyHubState,
  BuddyTab,
  BuddyTurn,
  BuddyVoiceState,
} from "@/types/buddy";

const BUDDY_STORAGE_KEY = "buddy_hub_v1";

function readStringList(
  payload: Record<string, unknown> | undefined,
  key: string
): string[] {
  const value = payload?.[key];
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function readResearchSources(payload: Record<string, unknown> | undefined) {
  const value = payload?.searchResults;
  if (!Array.isArray(value)) return [];
  return value.filter(
    (
      item
    ): item is {
      title: string;
      url: string;
      snippet?: string;
      query?: string;
    } =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as { title?: unknown }).title === "string" &&
      typeof (item as { url?: unknown }).url === "string"
  );
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function playChimeBeep() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.46);
  } catch {
    // Ignore audio restrictions
  }
}

/** Buddy waits this long after the last heard word before treating the sentence as done. */
const SPEECH_PAUSE_FLUSH_MS = 1200;
/** Once the mic opens, how long we wait for any audio input before giving up. */
const AUDIO_INPUT_TIMEOUT_MS = 5000;
const AUDIO_TIMEOUT_MESSAGE =
  "No speech detected — tap the mic to talk to Buddy again";
/** Mic levels are ignored right after Buddy starts talking (speaker echo has to settle). */
const BARGE_IN_GRACE_MS = 600;
/** RMS level that counts as "the founder is talking" once the echo floor is known. */
const BARGE_IN_RMS_THRESHOLD = 0.07;
/** How long the level must stay elevated before we cut Buddy off mid-reply. */
const BARGE_IN_SUSTAIN_MS = 350;
/** RMS above this means real audio is arriving (MediaRecorder fallback timeout). */
const AUDIO_PRESENT_RMS = 0.02;

/**
 * Samples microphone RMS levels until the returned cleanup is called.
 * With `ownStream` (default) cleanup also stops the stream's tracks.
 */
function startRmsMonitor(
  stream: MediaStream,
  onRms: (rms: number) => void,
  options: { ownStream?: boolean } = {}
): () => void {
  const ownStream = options.ownStream !== false;
  let stopped = false;
  let timer = 0;
  let ctx: AudioContext | null = null;

  const stopTracks = () => {
    if (!ownStream) return;
    try {
      stream.getTracks().forEach((track) => track.stop());
    } catch {
      // Ignore
    }
  };

  const cleanup = () => {
    if (stopped) return;
    stopped = true;
    if (timer) window.clearInterval(timer);
    timer = 0;
    stopTracks();
    try {
      if (ctx && ctx.state !== "closed") void ctx.close();
    } catch {
      // Ignore
    }
    ctx = null;
  };

  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) {
      stopTracks();
      return () => {};
    }
    ctx = new Ctor();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    if (ctx.state === "suspended") void ctx.resume();
    const buffer = new Uint8Array(analyser.fftSize);
    timer = window.setInterval(() => {
      if (stopped) return;
      try {
        analyser.getByteTimeDomainData(buffer);
        let sum = 0;
        for (let i = 0; i < buffer.length; i++) {
          const value = (buffer[i] - 128) / 128;
          sum += value * value;
        }
        onRms(Math.sqrt(sum / buffer.length));
      } catch {
        cleanup();
      }
    }, 60);
  } catch {
    cleanup();
  }

  return cleanup;
}

export function BuddyDashboardPanel() {
  const router = useRouter();
  const {
    startup,
    bottleneck,
    authLoading,
    setSelectedRole,
    demoMode,
    authToken,
    buddyRuns,
    refreshBuddyRuns,
    buddyCampaigns,
    automations,
    talkWithBuddyBackend,
    approveBuddyBackendRun,
    dispatchCampaignAutomation,
    addToast,
  } = useWorkspace();

  const [hub, setHub] = React.useState<BuddyHubState>(() =>
    API_CONFIG.defaultDemoMode
      ? INITIAL_BUDDY_STATE
      : { ...INITIAL_BUDDY_STATE, turns: [] }
  );
  const [hydrated, setHydrated] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<BuddyTab>(
    "campaigns"
  );
  const [voiceState, setVoiceState] = React.useState<BuddyVoiceState>("idle");
  const [liveTalkActive, setLiveTalkActive] = React.useState(false);
  const [liveTranscript, setLiveTranscript] = React.useState("");
  const [commandInput, setCommandInput] = React.useState("");
  const [speechSupported, setSpeechSupported] = React.useState(false);
  const [orchestrating, setOrchestrating] = React.useState(false);
  const [approvingRunId, setApprovingRunId] = React.useState<string | null>(null);
  const [dispatchingCampId, setDispatchingCampId] = React.useState<string | null>(
    null
  );

  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const mediaStreamRef = React.useRef<MediaStream | null>(null);
  const stateRef = React.useRef(hub);
  const buddyRunStatusesRef = React.useRef<Map<string, string> | null>(null);
  const liveTalkRef = React.useRef(liveTalkActive);
  const startListeningRef = React.useRef<() => void>(() => {});
  const beginRecognitionRef = React.useRef<() => void>(() => {});
  // Words already finalized for the utterance currently being captured.
  const finalTranscriptRef = React.useRef("");
  // Last interim phrase heard (dispatched as-is if the session ends mid-sentence).
  const interimTranscriptRef = React.useRef("");
  // Fires when speech has paused long enough to dispatch one command.
  const pauseFlushTimerRef = React.useRef<number | null>(null);
  // 5s "no audio input at all" timeout armed every time listening starts.
  const audioWaitTimerRef = React.useRef<number | null>(null);
  // True once the current turn was dispatched or intentionally closed.
  const turnHandledRef = React.useRef(false);
  // True when the 5s window expired before any audio arrived.
  const audioTimedOutRef = React.useRef(false);
  // True while the MediaRecorder fallback owns the current turn.
  const fallbackActiveRef = React.useRef(false);
  // True once any audio has been captured for the current turn.
  const audioSeenRef = React.useRef(false);
  // Invalidates stale speech-synthesis handlers after a cancel or barge-in.
  const ttsGenerationRef = React.useRef(0);
  // Set when the founder talks over Buddy's reply (keeps the conversation going).
  const voiceConversationRef = React.useRef(false);
  const bargeInMonitorRef = React.useRef<{ cleanup: () => void } | null>(null);

  React.useEffect(() => {
    stateRef.current = hub;
  }, [hub]);

  React.useEffect(() => {
    liveTalkRef.current = liveTalkActive;
  }, [liveTalkActive]);

  React.useEffect(() => {
    if (authLoading) return;

    const previous = buddyRunStatusesRef.current;
    const current = new Map<string, string>();
    let completedResearch = 0;
    let completedOther = 0;
    let failedTasks = 0;

    for (const run of buddyRuns) {
      const runKey = `run:${run._id}`;
      const previousRunStatus = previous?.get(runKey);
      current.set(runKey, run.status);
      if (
        previous &&
        (run.status === "completed" || run.status === "failed") &&
        previousRunStatus !== run.status
      ) {
        if (run.status === "failed") failedTasks += 1;
        else if (run.primaryAgent.toLowerCase() === "research") completedResearch += 1;
        else completedOther += 1;
      }

      for (const task of run.delegatedTasks) {
        const taskKey = `task:${run._id}:${task.taskId}`;
        const previousTaskStatus = previous?.get(taskKey);
        current.set(taskKey, task.status);
        if (
          previous &&
          (task.status === "completed" || task.status === "failed") &&
          previousTaskStatus !== task.status
        ) {
          if (task.status === "failed") failedTasks += 1;
          else if (task.toAgent.toLowerCase() === "research") completedResearch += 1;
          else completedOther += 1;
        }
      }
    }

    buddyRunStatusesRef.current = current;
    if (previous === null) return;

    const finishedCount = completedResearch + completedOther;
    if (finishedCount === 0 && failedTasks === 0) return;

    playChimeBeep();
    const title =
      completedResearch > 0
        ? "Research finished"
        : failedTasks > 0 && finishedCount === 0
        ? "Task ended with an issue"
        : "Task finished";
    const details = [
      completedResearch > 0
        ? `${completedResearch} research ${completedResearch === 1 ? "report is" : "reports are"} ready`
        : "",
      completedOther > 0
        ? `${completedOther} ${completedOther === 1 ? "task is" : "tasks are"} complete`
        : "",
      failedTasks > 0
        ? `${failedTasks} ${failedTasks === 1 ? "task needs" : "tasks need"} attention`
        : "",
    ].filter(Boolean);
    addToast({
      title,
      description: details.join(" · "),
      variant: failedTasks > 0 && finishedCount === 0 ? "warning" : "success",
    });
  }, [authLoading, buddyRuns, addToast]);

  React.useEffect(() => {
    const hasActiveRun = buddyRuns.some(
      (run) =>
        run.status === "running" ||
        run.delegatedTasks.some(
          (task) => task.status === "queued" || task.status === "running"
        )
    );
    if (demoMode || !authToken || !hasActiveRun) return;

    const interval = window.setInterval(() => {
      void refreshBuddyRuns().catch(() => {});
    }, 5000);
    return () => window.clearInterval(interval);
  }, [authToken, buddyRuns, demoMode, refreshBuddyRuns]);

  React.useEffect(() => {
    queueMicrotask(() => {
      if (API_CONFIG.defaultDemoMode) {
        const saved = safeReadLocalStorage<BuddyHubState | null>(
          BUDDY_STORAGE_KEY,
          null
        );
        if (saved && Array.isArray(saved.turns)) {
          setHub({
            ...INITIAL_BUDDY_STATE,
            ...saved,
            devices: [],
            isPlayingMusic: false,
            currentTrackIndex: 0,
            musicProgressSec: 0,
            volume: 0,
            turns: saved.turns.filter(
              (turn) =>
                !/^(media\.|device\.|routine:)/.test(turn.intent ?? "")
            ),
          });
        }
      }
      const w = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const hasMediaMic =
        typeof navigator !== "undefined" &&
        Boolean(navigator.mediaDevices?.getUserMedia) &&
        typeof MediaRecorder !== "undefined";
      setSpeechSupported(
        Boolean(w.SpeechRecognition || w.webkitSpeechRecognition || hasMediaMic)
      );
      setHydrated(true);
    });
  }, []);

  React.useEffect(() => {
    if (!hydrated || !demoMode) return;
    safeWriteLocalStorage(BUDDY_STORAGE_KEY, hub);
  }, [hydrated, demoMode, hub]);

  React.useEffect(() => {
    const tick = setInterval(() => {
      setHub((prev) => {
        const hasRunningTimer = prev.timers.some((t) => t.running && !t.finished);
        if (!hasRunningTimer) return prev;

        let chimeNeeded = false;
        const timers = prev.timers.map((t) => {
          if (!t.running || t.finished) return t;
          const nextRem = Math.max(0, t.remainingSec - 1);
          if (nextRem === 0) chimeNeeded = true;
          return {
            ...t,
            remainingSec: nextRem,
            running: nextRem > 0,
            finished: nextRem === 0,
          };
        });

        if (chimeNeeded) playChimeBeep();

        return { ...prev, timers };
      });
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  const clearAudioWaitTimer = React.useCallback(() => {
    if (audioWaitTimerRef.current !== null) {
      window.clearTimeout(audioWaitTimerRef.current);
      audioWaitTimerRef.current = null;
    }
  }, []);

  const clearPauseFlushTimer = React.useCallback(() => {
    if (pauseFlushTimerRef.current !== null) {
      window.clearTimeout(pauseFlushTimerRef.current);
      pauseFlushTimerRef.current = null;
    }
  }, []);

  /** No audio arrived within the window: close the turn gracefully (never an error). */
  const handleAudioTimeout = React.useCallback(() => {
    audioWaitTimerRef.current = null;
    if (turnHandledRef.current) return;
    turnHandledRef.current = true;
    audioTimedOutRef.current = true;
    clearPauseFlushTimer();
    try {
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
    } catch {
      // Ignore already stopped
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore already stopped
    }
    voiceConversationRef.current = false;
    setVoiceState((prev) => (prev === "error" ? prev : "idle"));
    setLiveTranscript(AUDIO_TIMEOUT_MESSAGE);
  }, [clearPauseFlushTimer]);

  const armAudioWaitTimer = React.useCallback(() => {
    clearAudioWaitTimer();
    audioWaitTimerRef.current = window.setTimeout(
      handleAudioTimeout,
      AUDIO_INPUT_TIMEOUT_MS
    );
  }, [clearAudioWaitTimer, handleAudioTimeout]);

  const stopBargeInMonitor = React.useCallback(() => {
    const monitor = bargeInMonitorRef.current;
    bargeInMonitorRef.current = null;
    monitor?.cleanup();
  }, []);

  /**
   * The founder started talking while Buddy was answering: cut the reply off
   * and listen to them instead — no need to tap anything first.
   */
  const handleBargeIn = React.useCallback(() => {
    ttsGenerationRef.current += 1;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    stopBargeInMonitor();
    voiceConversationRef.current = true;
    startListeningRef.current();
  }, [stopBargeInMonitor]);

  /**
   * Watches mic levels while Buddy speaks so a human voice (not the speaker
   * echo) triggers a barge-in. Echo level is learned during the grace window
   * and the threshold adapts to it.
   */
  const startBargeInMonitor = React.useCallback(() => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      return;
    }
    stopBargeInMonitor();
    const startedAt = performance.now();
    let graceSum = 0;
    let graceCount = 0;
    let aboveSince: number | null = null;
    let stopLevelMonitor: (() => void) | null = null;

    const entry = {
      cleanup: () => {
        stopLevelMonitor?.();
        stopLevelMonitor = null;
      },
    };
    bargeInMonitorRef.current = entry;

    navigator.mediaDevices
      .getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      .then((stream) => {
        if (bargeInMonitorRef.current !== entry) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        stopLevelMonitor = startRmsMonitor(stream, (rms) => {
          const elapsed = performance.now() - startedAt;
          if (elapsed < BARGE_IN_GRACE_MS) {
            graceSum += rms;
            graceCount += 1;
            return;
          }
          if (bargeInMonitorRef.current !== entry) return;
          const echoFloor = graceCount > 0 ? graceSum / graceCount : 0;
          const threshold = Math.min(
            Math.max(BARGE_IN_RMS_THRESHOLD, echoFloor * 1.6),
            0.28
          );
          if (rms >= threshold) {
            if (aboveSince === null) {
              aboveSince = performance.now();
            } else if (performance.now() - aboveSince >= BARGE_IN_SUSTAIN_MS) {
              stopBargeInMonitor();
              handleBargeIn();
            }
          } else {
            aboveSince = null;
          }
        });
      })
      .catch(() => {
        if (bargeInMonitorRef.current === entry) {
          bargeInMonitorRef.current = null;
        }
      });
  }, [handleBargeIn, stopBargeInMonitor]);

  React.useEffect(() => {
    if (voiceState !== "speaking") stopBargeInMonitor();
  }, [voiceState, stopBargeInMonitor]);

  React.useEffect(() => {
    return () => {
      stopBargeInMonitor();
      if (audioWaitTimerRef.current !== null) {
        window.clearTimeout(audioWaitTimerRef.current);
      }
      if (pauseFlushTimerRef.current !== null) {
        window.clearTimeout(pauseFlushTimerRef.current);
      }
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore already stopped
      }
    };
  }, [stopBargeInMonitor]);

  const speakReply = React.useCallback(
    (text: string, enabled: boolean, allowAutoResume = true) => {
      const resumeListening = () => {
        if (typeof window === "undefined") return;
        if (
          allowAutoResume &&
          (liveTalkRef.current || voiceConversationRef.current)
        ) {
          window.setTimeout(() => startListeningRef.current(), 350);
        }
      };
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setVoiceState("idle");
        resumeListening();
        return;
      }
      // Invalidate handlers of the utterance we are about to cancel so a
      // barge-in (or a newer reply) can't flip state or auto-resume on top of it.
      ttsGenerationRef.current += 1;
      const generation = ttsGenerationRef.current;
      window.speechSynthesis.cancel();
      if (!enabled) {
        setVoiceState("idle");
        resumeListening();
        return;
      }
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.03;
      utter.onstart = () => {
        if (generation !== ttsGenerationRef.current) return;
        setVoiceState("speaking");
      };
      utter.onend = () => {
        if (generation !== ttsGenerationRef.current) return;
        setVoiceState("idle");
        resumeListening();
      };
      utter.onerror = () => {
        if (generation !== ttsGenerationRef.current) return;
        setVoiceState("idle");
        resumeListening();
      };
      setVoiceState("speaking");
      window.speechSynthesis.speak(utter);
      startBargeInMonitor();
    },
    [startBargeInMonitor]
  );

  const handleStopSpeaking = React.useCallback(() => {
    ttsGenerationRef.current += 1;
    stopBargeInMonitor();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (liveTalkRef.current || voiceConversationRef.current) {
      startListeningRef.current();
    } else {
      setVoiceState("idle");
    }
  }, [stopBargeInMonitor]);

  const runCommand = React.useCallback(
    async (input: string, sourceModality: "voice" | "text" = "text") => {
      const trimmed = input.trim();
      if (!trimmed) return;
      const lower = trimmed.toLowerCase();

      if (/\b(stop listening|end call|goodbye buddy|bye buddy|mute buddy)\b/.test(lower)) {
        setLiveTalkActive(false);
        liveTalkRef.current = false;
        voiceConversationRef.current = false;
        const byeText = "Got it. Ending live voice mode—tap me anytime you want to talk.";
        const now = new Date().toISOString();
        const byeTurns: BuddyTurn[] = [
          {
            id: `trn-b-${Date.now() + 1}`,
            speaker: "buddy",
            text: byeText,
            intent: "buddy.end_live_call",
            cardSummary: "Live Call Ended",
            timestamp: now,
          },
          {
            id: `trn-u-${Date.now()}`,
            speaker: "user",
            text: trimmed,
            timestamp: now,
          },
        ];
        setHub((prev) => ({
          ...prev,
          turns: [...byeTurns, ...prev.turns].slice(0, 30),
        }));
        speakReply(byeText, stateRef.current.voiceReplyEnabled, false);
        return;
      }

      setVoiceState("thinking");
      setLiveTranscript("");

      const isNavIntent =
        /(open chat|ask cfo|ask cto|ask cpo|ask cmo|ask ceo|open memory|show memory)/.test(
          lower
        );

      const isTimerOrder =
        /\b(?:set|start|create|add)\b/.test(lower) && /\btimer\b/.test(lower);
      const isAlarmOrder =
        /\b(?:set|create|add|wake me)\b/.test(lower) && /\balarm\b/.test(lower);
      if (isTimerOrder || isAlarmOrder) {
        const current = stateRef.current;
        const result = processBuddyCommand(trimmed, current);
        const now = new Date().toISOString();
        setHub({
          ...result.nextState,
          turns: [
            {
              id: `trn-b-${Date.now() + 1}`,
              speaker: "buddy",
              text: result.reply,
              intent: result.intent,
              cardSummary: result.cardSummary,
              timestamp: now,
            },
            {
              id: `trn-u-${Date.now()}`,
              speaker: "user",
              text: trimmed,
              timestamp: now,
            },
            ...current.turns,
          ].slice(0, 30),
        });
        setActiveTab("timers");
        addToast({
          title:
            result.intent === "timer.create"
              ? "Timer set"
              : result.intent === "alarm.create"
              ? "Alarm set"
              : "Couldn’t set that",
          description: result.reply,
          variant:
            result.intent === "timer.create" || result.intent === "alarm.create"
              ? "success"
              : "warning",
        });
        speakReply(result.reply, result.nextState.voiceReplyEnabled, true);
        return;
      }

      if (
        !demoMode &&
        authToken &&
        !isNavIntent
      ) {
        setOrchestrating(true);
        try {
          const historyForBackend = stateRef.current.turns
            .slice(0, 8)
            .reverse()
            .map((t) => ({ speaker: t.speaker, text: t.text }));

          const res = await talkWithBuddyBackend(
            trimmed,
            historyForBackend,
            sourceModality
          );
          const now = new Date().toISOString();
          const userTurn: BuddyTurn = {
            id: `trn-u-${Date.now()}`,
            speaker: "user",
            text: trimmed,
            timestamp: now,
          };
          const okAutomations = (res.automationResults ?? []).filter(
            (r) => r.ok
          ).length;
          const totalAutomations = res.automationResults?.length ?? 0;

          // Single canonical string: what the card shows is exactly what Buddy speaks.
          const displayReply = res.textReply || res.speechReply;
          const buddyTurn: BuddyTurn = {
            id: `trn-b-${Date.now() + 1}`,
            speaker: "buddy",
            text: displayReply,
            intent:
              res.mode === "agent_delegation" && res.run
                ? `agent.${res.run.primaryAgent}`
                : res.mode === "activepieces_action"
                ? "buddy.activepieces_action"
                : "buddy.realtime_talk",
            cardSummary:
              res.mode === "agent_delegation" && res.run
                ? `${res.run.delegatedTasks.length} agent steps`
                : res.mode === "activepieces_action"
                ? totalAutomations > 0
                  ? `Activepieces (${okAutomations}/${totalAutomations})`
                  : "Activepieces Action"
                : "Real-Time Talk",
            providerUsed: res.providerUsed,
            modelUsed: res.modelUsed,
            suggestedFollowUp: res.suggestedFollowUp,
            suggestedAgentCommand: res.suggestedAgentCommand,
            citationTitles: res.citations?.map((c) => c.title) ?? [],
            timestamp: now,
          };
          setHub((prev) => ({
            ...prev,
            turns: [buddyTurn, userTurn, ...prev.turns].slice(0, 30),
          }));
          if (res.mode === "agent_delegation") {
            setActiveTab("campaigns");
          } else if (res.mode === "activepieces_action") {
            addToast({
              title:
                totalAutomations === 0
                  ? "No Activepieces webhook active"
                  : okAutomations > 0
                  ? `Activepieces triggered (${okAutomations}/${totalAutomations})`
                  : "Activepieces trigger failed",
              description:
                res.automationResults?.[0]?.message ??
                "Connect a webhook in the Activepieces tab.",
              variant:
                okAutomations > 0
                  ? "success"
                  : totalAutomations === 0
                  ? "warning"
                  : "error",
            });
          }
          // Speak exactly what the card shows (formatting symbols stripped for TTS).
          speakReply(
            displayReply.replace(/[*_`#]/g, ""),
            stateRef.current.voiceReplyEnabled,
            true
          );
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : "Could not reach Buddy real-time assistant.";
          addToast({
            title: "Buddy failed to respond",
            description: message,
            variant: "error",
          });
          setVoiceState("error");
        } finally {
          setOrchestrating(false);
        }
        return;
      }

      setTimeout(() => {
        const current = stateRef.current;
        const now = new Date().toISOString();

        // CofoundX workspace-aware intents inside Dashboard
        let replyText = "";
        let intentName = "";
        let cardSummary: string | undefined;
        let nextHubState = current;

        const isAgentDelegationIntent =
          /\b(make|create|build|generate|launch|draft|design|prepare|charge)\b.*\b(campaign|marketing|instagram|gmail|posters?|agent|cmo)\b/.test(
            lower
          );

        if (isAgentDelegationIntent) {
          replyText = authToken
            ? "Switch off Demo Mode in Settings to charge the live CMO, Finance, Product & Design agents in MongoDB."
            : "Sign in at /login and complete startup onboarding so Buddy can charge your CMO marketing agent to build Instagram, Gmail, and poster assets in MongoDB.";
          intentName = "cofoundx.agent_requires_auth";
          cardSummary = "Live Agent Auth Needed";
          setActiveTab("campaigns");
        } else if (/(bottleneck|problem|blocked)/.test(lower)) {
          replyText = bottleneck.isEstablished
            ? `Your current bottleneck is: ${bottleneck.title}. Suggested next step: ${bottleneck.suggestedNextStep}`
            : "Your primary bottleneck is not established yet. Add company memory entries to isolate it.";
          intentName = "cofoundx.bottleneck";
          cardSummary = "Current Bottleneck";
        } else if (/(runway|burn|mrr|cash)/.test(lower)) {
          if (startup?.metrics.runwayMonths !== undefined) {
            replyText = `${startup.name} currently shows ${startup.metrics.runwayMonths} months estimated runway with $${startup.metrics.mrrUsd ?? 0} MRR at the ${getStageMeta(startup.stage).label} stage${demoMode ? " (Demo Data)" : ""}.`;
          } else {
            replyText = "No runway or burn metrics are recorded in your Company Profile yet.";
          }
          intentName = "cofoundx.metrics";
          cardSummary = "Runway & MRR";
        } else if (/(open chat|ask cfo|ask cto|ask cpo|ask cmo|ask ceo)/.test(lower)) {
          const roleMatch = lower.match(/\b(ceo|cfo|cto|cpo|cmo)\b/);
          if (roleMatch) {
            setSelectedRole(roleMatch[1] as "ceo" | "cfo" | "cto" | "cpo" | "cmo");
          }
          replyText = `Opening Co-Founder Chat${roleMatch ? ` with ${roleMatch[1].toUpperCase()} lens` : ""}.`;
          intentName = "cofoundx.navigate";
          cardSummary = "Navigating → Chat";
          setTimeout(() => router.push("/chat"), 500);
        } else if (/(open memory|show memory)/.test(lower)) {
          replyText = "Opening Company Memory workspace.";
          intentName = "cofoundx.navigate";
          cardSummary = "Navigating → Memory";
          setTimeout(() => router.push("/memory"), 500);
        } else if (startup) {
          replyText = `For ${startup.name} (${getStageMeta(startup.stage).label}), your core focus is ${startup.targetAudience || startup.sector}. Sign in or turn off Demo Mode in Settings for live Gemini/Groq/OpenAI real-time business conversation.`;
          intentName = "cofoundx.demo_business_talk";
          cardSummary = "Demo Business Talk";
        } else {
          const res = processBuddyCommand(trimmed, current);
          replyText = res.reply;
          intentName = res.intent;
          cardSummary = res.cardSummary;
          nextHubState = res.nextState;
        }

        const userTurn: BuddyTurn = {
          id: `trn-u-${Date.now()}`,
          speaker: "user",
          text: trimmed,
          timestamp: now,
        };
        const buddyTurn: BuddyTurn = {
          id: `trn-b-${Date.now() + 1}`,
          speaker: "buddy",
          text: replyText,
          intent: intentName,
          cardSummary,
          timestamp: now,
        };

        setHub({
          ...nextHubState,
          turns: [buddyTurn, userTurn, ...nextHubState.turns].slice(0, 30),
        });

        speakReply(replyText, nextHubState.voiceReplyEnabled, true);
      }, 260);
    },
    [
      addToast,
      authToken,
      bottleneck,
      demoMode,
      router,
      setSelectedRole,
      speakReply,
      startup,
      talkWithBuddyBackend,
    ]
  );

  /**
   * Closes the current voice turn: dispatches everything heard so far as one
   * command and stops the recognizer so it can't restart itself.
   */
  const finishVoiceTurn = React.useCallback(
    (transcript: string) => {
      if (turnHandledRef.current) return;
      turnHandledRef.current = true;
      clearPauseFlushTimer();
      clearAudioWaitTimer();
      const text = transcript.replace(/\s+/g, " ").trim();
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore already stopped
      }
      finalTranscriptRef.current = "";
      interimTranscriptRef.current = "";
      if (!text) {
        setVoiceState("idle");
        setLiveTranscript("");
        return;
      }
      setLiveTranscript(text);
      setVoiceState("thinking");
      void runCommand(text, "voice");
    },
    [clearAudioWaitTimer, clearPauseFlushTimer, runCommand]
  );

  const startMediaRecorderFallback = React.useCallback(async () => {
    fallbackActiveRef.current = true;
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      fallbackActiveRef.current = false;
      clearAudioWaitTimer();
      setVoiceState("error");
      setLiveTalkActive(false);
      addToast({
        title: "Microphone unavailable",
        description: "Type directly in the Buddy command bar below.",
        variant: "warning",
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4";
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      // The recorder can't tell us when speech starts, so watch the levels:
      // real audio clears the 5s "no input" timer armed by startListening.
      const stopLevelMonitor = startRmsMonitor(
        stream,
        (rms) => {
          if (rms >= AUDIO_PRESENT_RMS) {
            audioSeenRef.current = true;
            clearAudioWaitTimer();
          }
        },
        { ownStream: false }
      );

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        stopLevelMonitor();
        clearAudioWaitTimer();
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        // The recorder no longer owns the turn; close it so the Web Speech
        // recognizer can't restart itself while we transcribe.
        fallbackActiveRef.current = false;
        turnHandledRef.current = true;

        if (audioTimedOutRef.current) {
          // The 5s window expired: nothing was said, so don't transcribe silence.
          audioTimedOutRef.current = false;
          setVoiceState("idle");
          setLiveTranscript(AUDIO_TIMEOUT_MESSAGE);
          return;
        }
        if (chunks.length === 0 || !audioSeenRef.current) {
          setVoiceState("idle");
          setLiveTranscript("");
          return;
        }
        setVoiceState("thinking");
        setLiveTranscript("Transcribing voice with Groq Whisper...");
        try {
          const blob = new Blob(chunks, { type: mimeType });
          const file = new File([blob], "voice.webm", { type: mimeType });
          const base64 = await fileToBase64(file);
          const { transcript } = await cofoundxApi.transcribeBuddyAudio({
            audioBase64: base64,
            mimeType,
          });
          setLiveTranscript(transcript);
          if (transcript.trim() && !transcript.startsWith("[")) {
            await runCommand(transcript, "voice");
          } else {
            addToast({
              title: "Could not transcribe audio",
              description: transcript,
              variant: "warning",
            });
            setVoiceState("idle");
          }
        } catch (err) {
          addToast({
            title: "Voice transcription failed",
            description:
              err instanceof Error ? err.message : "Backend STT unavailable.",
            variant: "error",
          });
          setVoiceState("error");
        }
      };

      mediaRecorderRef.current = recorder;
      setLiveTranscript("Recording... tap Buddy orb again when finished speaking");
      setVoiceState("listening");
      recorder.start();
    } catch {
      fallbackActiveRef.current = false;
      clearAudioWaitTimer();
      setVoiceState("error");
      setLiveTalkActive(false);
      addToast({
        title: "Microphone permission blocked",
        description: "Allow microphone access in your browser or type below.",
        variant: "warning",
      });
    }
  }, [addToast, clearAudioWaitTimer, runCommand]);

  /**
   * Starts (or restarts) a recognizer for the current turn WITHOUT resetting
   * the accumulated transcript — used both by startListening and by onend when
   * Chrome silently ends a session while audio is still coming in.
   */
  const beginRecognition = React.useCallback(() => {
    if (
      typeof window === "undefined" ||
      turnHandledRef.current ||
      fallbackActiveRef.current
    ) {
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      void startMediaRecorderFallback();
      return;
    }

    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore already stopped
    }

    try {
      const rec = new Rec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";

      // Words finalized by earlier sessions of this same turn.
      const baseFinal = finalTranscriptRef.current;
      let sessionFinals = "";
      interimTranscriptRef.current = "";

      const assembled = (interim: string) =>
        `${baseFinal} ${sessionFinals} ${interim}`.replace(/\s+/g, " ").trim();

      const flushAfterPause = () => {
        clearPauseFlushTimer();
        pauseFlushTimerRef.current = window.setTimeout(() => {
          pauseFlushTimerRef.current = null;
          finishVoiceTurn(finalTranscriptRef.current);
        }, SPEECH_PAUSE_FLUSH_MS);
      };

      rec.onspeechstart = () => {
        if (turnHandledRef.current) return;
        // Audio is arriving — cancel the 5s "no input" timeout.
        clearAudioWaitTimer();
      };

      rec.onresult = (event) => {
        if (turnHandledRef.current) return;
        clearAudioWaitTimer();

        let interim = "";
        sessionFinals = "";
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result?.[0]?.transcript ?? "";
          if (!text) continue;
          if (result.isFinal) sessionFinals += `${text} `;
          else interim += `${text} `;
        }

        finalTranscriptRef.current = assembled("");
        interimTranscriptRef.current = interim;

        const visible = assembled(interim);
        if (visible) setLiveTranscript(visible);
        if (!visible) return;

        if (interim.trim()) {
          // Still talking — never dispatch mid-sentence.
          clearPauseFlushTimer();
        } else {
          flushAfterPause();
        }
      };

      rec.onerror = (ev) => {
        if (turnHandledRef.current) return;
        const error = ev?.error;
        // Silence and our own stop() are not failures — the 5s audio timer and
        // the pause flush decide when the turn is over.
        if (error === "no-speech" || error === "aborted") return;
        if (
          error === "network" ||
          error === "service-not-allowed" ||
          error === "language-not-supported"
        ) {
          // Hand the turn to the recorder; the armed 5s audio timer stays with
          // it so silence still times out while the fallback records.
          clearPauseFlushTimer();
          void startMediaRecorderFallback();
          return;
        }
        // Mic permission blocked or hard capture failure.
        turnHandledRef.current = true;
        clearAudioWaitTimer();
        clearPauseFlushTimer();
        voiceConversationRef.current = false;
        setVoiceState("error");
        setLiveTalkActive(false);
        liveTalkRef.current = false;
      };

      rec.onend = () => {
        if (recognitionRef.current === rec) recognitionRef.current = null;
        if (turnHandledRef.current) return;
        if (fallbackActiveRef.current) return;
        if (mediaRecorderRef.current?.state === "recording") return;

        const trailingInterim = interimTranscriptRef.current.trim();
        if (trailingInterim) {
          // The session ended mid-phrase: what we heard is the utterance.
          finishVoiceTurn(`${finalTranscriptRef.current} ${trailingInterim}`);
          return;
        }

        const waitingForAudio = audioWaitTimerRef.current !== null;
        const flushPending = pauseFlushTimerRef.current !== null;
        const hasPartial = Boolean(finalTranscriptRef.current.trim());
        const wantsMore = liveTalkRef.current || voiceConversationRef.current;

        if (waitingForAudio || flushPending || hasPartial || wantsMore) {
          // Audio is still coming in — keep listening instead of going idle.
          window.setTimeout(() => {
            if (!turnHandledRef.current) beginRecognitionRef.current();
          }, 150);
          return;
        }
        setVoiceState((prev) => (prev === "listening" ? "idle" : prev));
        setLiveTranscript("");
      };

      recognitionRef.current = rec;
      setVoiceState("listening");
      rec.start();
    } catch {
      void startMediaRecorderFallback();
    }
  }, [
    clearAudioWaitTimer,
    clearPauseFlushTimer,
    finishVoiceTurn,
    startMediaRecorderFallback,
  ]);

  /**
   * Opens the mic for one voice turn. Listening keeps going while audio is
   * arriving; the command is only dispatched after a real pause, and a full
   * 5s is granted for the first audio input to show up.
   */
  const startListening = React.useCallback(() => {
    if (typeof window === "undefined") return;
    if (window.speechSynthesis?.speaking) {
      ttsGenerationRef.current += 1;
      window.speechSynthesis.cancel();
    }
    stopBargeInMonitor();

    // Fresh turn: nothing dispatched yet, nothing accumulated yet.
    turnHandledRef.current = false;
    audioTimedOutRef.current = false;
    audioSeenRef.current = false;
    fallbackActiveRef.current = false;
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    clearPauseFlushTimer();
    armAudioWaitTimer();
    setLiveTranscript("");
    setVoiceState("listening");

    beginRecognition();
  }, [armAudioWaitTimer, beginRecognition, clearPauseFlushTimer, stopBargeInMonitor]);

  React.useEffect(() => {
    startListeningRef.current = startListening;
    beginRecognitionRef.current = beginRecognition;
  }, [startListening, beginRecognition]);

  const toggleListening = React.useCallback(() => {
    if (voiceState === "speaking") {
      // Talking over Buddy's reply counts as a barge-in.
      handleBargeIn();
      return;
    }
    if (voiceState === "thinking") {
      // Buddy is mid-answer — let it finish before opening the mic again.
      return;
    }
    if (voiceState === "listening") {
      if (mediaRecorderRef.current?.state === "recording") {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore already stopped
        }
        return;
      }
      // Manual stop: close the turn so the recognizer can't restart itself.
      turnHandledRef.current = true;
      audioSeenRef.current = false;
      clearAudioWaitTimer();
      clearPauseFlushTimer();
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore already stopped
      }
      setVoiceState("idle");
      setLiveTranscript("");
      setLiveTalkActive(false);
      liveTalkRef.current = false;
      voiceConversationRef.current = false;
      return;
    }
    startListening();
  }, [
    voiceState,
    startListening,
    handleBargeIn,
    clearAudioWaitTimer,
    clearPauseFlushTimer,
  ]);

  const toggleLiveTalk = React.useCallback(() => {
    if (liveTalkActive) {
      setLiveTalkActive(false);
      liveTalkRef.current = false;
      voiceConversationRef.current = false;
      turnHandledRef.current = true;
      audioSeenRef.current = false;
      clearAudioWaitTimer();
      clearPauseFlushTimer();
      try {
        if (mediaRecorderRef.current?.state === "recording") {
          mediaRecorderRef.current.stop();
        }
        mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        ttsGenerationRef.current += 1;
        window.speechSynthesis.cancel();
      }
      stopBargeInMonitor();
      setVoiceState("idle");
      setLiveTranscript("");
      return;
    }
    setLiveTalkActive(true);
    liveTalkRef.current = true;
    startListening();
  }, [
    liveTalkActive,
    startListening,
    clearAudioWaitTimer,
    clearPauseFlushTimer,
    stopBargeInMonitor,
  ]);

  const latestBuddyTurn = hub.turns.find((t) => t.speaker === "buddy");
  const activeTimer = hub.timers.find((timer) => timer.running && !timer.finished);
  const effectiveTab: BuddyTab =
    !demoMode &&
    activeTab !== "campaigns" &&
    activeTab !== "automations" &&
    activeTab !== "timers" &&
    activeTab !== "history"
      ? "campaigns"
      : activeTab;
  const quickChips = React.useMemo(() => {
    const brand = startup?.name || "our startup";
    const chips = [
      `Make a Christmas Instagram marketing campaign of 5 posts for ${brand}`,
      `Who are ${brand}'s immediate competitors and how do we stand out?`,
      `What should ${brand} focus on this week to grow faster?`,
    ];
    return chips;
  }, [startup?.name]);

  return (
    <>
    <Card className="overflow-hidden bg-[#191919] text-white">
      <CardContent className="p-5 sm:p-6 space-y-5">
        {/* Buddy Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2e2e2e] pb-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#f67adf]" />
            <h2 className="text-lg font-black tracking-tight text-white">
              Buddy Voice Assistant
            </h2>
            <Badge variant="accent">Startup Copilot</Badge>
            {!demoMode && authToken ? (
              <Badge variant="success" dot>
                Live Multi-Agent
              </Badge>
            ) : (
              <DemoDataBadge label="Local Browser Voice" />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <AiProviderSwitcher compact />
            <button
              type="button"
              onClick={toggleLiveTalk}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer",
                liveTalkActive
                  ? "bg-[#f67adf] text-black animate-pulse"
                  : "bg-[#282828] text-[#fff4c4] hover:bg-[#3a3a3a]"
              )}
              title="Enable continuous hands-free voice conversation"
            >
              {liveTalkActive ? (
                <PhoneOff className="h-3.5 w-3.5" />
              ) : (
                <PhoneCall className="h-3.5 w-3.5" />
              )}
              {liveTalkActive ? "End Live Call" : "Live Call"}
            </button>
            <button
              type="button"
              onClick={() =>
                setHub((p) => ({
                  ...p,
                  voiceReplyEnabled: !p.voiceReplyEnabled,
                }))
              }
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer",
                hub.voiceReplyEnabled
                  ? "bg-[#e0ef4a] text-black"
                  : "bg-[#282828] text-[#a3a3a3]"
              )}
            >
              {hub.voiceReplyEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              {hub.voiceReplyEnabled ? "Voice On" : "Voice Muted"}
            </button>

            <button
              type="button"
              onClick={() => {
                handleStopSpeaking();
                setHub(
                  demoMode
                    ? INITIAL_BUDDY_STATE
                    : { ...INITIAL_BUDDY_STATE, turns: [] }
                );
              }}
              className="inline-flex items-center gap-1 rounded-full bg-[#282828] px-3 py-1.5 text-xs font-semibold text-[#fff4c4] hover:bg-[#464646] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Voice Ring + Latest Response + Quick Prompt Chips */}
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-4">
            <BuddyVoiceOrb
              state={voiceState}
              liveTranscript={liveTranscript}
              onToggleListen={toggleListening}
              onStopSpeaking={handleStopSpeaking}
              speechSupported={speechSupported}
            />
          </div>

          <div className="lg:col-span-8 space-y-4">
            {latestBuddyTurn && (
              <div className="rounded-2xl bg-[#282828] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#f67adf]">
                      Buddy Response
                    </span>
                    {latestBuddyTurn.providerUsed &&
                      latestBuddyTurn.providerUsed !== "deterministic-fallback" && (
                        <Badge variant="primary">
                          {latestBuddyTurn.providerUsed === "groq"
                            ? "Groq"
                            : latestBuddyTurn.providerUsed === "openai"
                              ? "OpenAI"
                              : "Gemini"}
                          {latestBuddyTurn.modelUsed
                            ? ` · ${latestBuddyTurn.modelUsed}`
                            : ""}
                        </Badge>
                      )}
                  </div>
                  {latestBuddyTurn.cardSummary && (
                    <Badge variant="demo">{latestBuddyTurn.cardSummary}</Badge>
                  )}
                </div>

                {hub.turns[1]?.speaker === "user" && (
                  <p className="text-xs italic text-[#a3a3a3]">
                    You: &ldquo;{hub.turns[1].text}&rdquo;
                  </p>
                )}

                <p className="text-sm leading-6 text-white">
                  {latestBuddyTurn.text}
                </p>

                {latestBuddyTurn.citationTitles &&
                  latestBuddyTurn.citationTitles.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[10px] font-bold uppercase text-[#a3a3a3]">
                        Memory used:
                      </span>
                      {latestBuddyTurn.citationTitles.map((title) => (
                        <span
                          key={title}
                          className="rounded-full bg-[#191919] px-2.5 py-0.5 text-[10px] font-semibold text-[#fff4c4]"
                        >
                          {title}
                        </span>
                      ))}
                    </div>
                  )}

                {(latestBuddyTurn.suggestedFollowUp ||
                  latestBuddyTurn.suggestedAgentCommand) && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {latestBuddyTurn.suggestedFollowUp && (
                      <button
                        type="button"
                        onClick={() =>
                          void runCommand(
                            latestBuddyTurn.suggestedFollowUp!,
                            "text"
                          )
                        }
                        className="cursor-pointer rounded-full bg-[#191919] px-3 py-1 text-[11px] font-semibold text-[#e0ef4a] hover:bg-[#e0ef4a] hover:text-black"
                      >
                        Ask: &ldquo;{latestBuddyTurn.suggestedFollowUp}&rdquo;
                      </button>
                    )}
                    {latestBuddyTurn.suggestedAgentCommand && (
                      <button
                        type="button"
                        onClick={() =>
                          void runCommand(
                            latestBuddyTurn.suggestedAgentCommand!,
                            "text"
                          )
                        }
                        className="cursor-pointer rounded-full bg-[#f67adf] px-3 py-1 text-[11px] font-black text-black hover:bg-[#c756b6]"
                      >
                        Run Agents: {latestBuddyTurn.suggestedAgentCommand}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Quick Voice / Text Command Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!commandInput.trim() || orchestrating) return;
                void runCommand(commandInput, "text");
                setCommandInput("");
              }}
              className="flex items-center gap-2"
            >
              <button
                type="button"
                onClick={toggleListening}
                aria-label={
                  voiceState === "listening" ? "Stop listening" : "Speak to Buddy"
                }
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer",
                  voiceState === "listening"
                    ? "bg-[#e0ef4a] text-black animate-pulse"
                    : speechSupported
                    ? "bg-[#f67adf] text-black hover:bg-[#c756b6]"
                    : "bg-[#282828] text-[#737373]"
                )}
              >
                {speechSupported ? (
                  <Mic className="h-4 w-4" />
                ) : (
                  <MicOff className="h-4 w-4" />
                )}
              </button>

              <input
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                placeholder='Ask Buddy... ("What&apos;s our bottleneck?", "Set a 2 minute timer", "Good morning")'
                aria-label="Ask Buddy command input"
                className="h-10 flex-1 rounded-full border border-[#3a3a3a] bg-[#111111] px-4 text-xs sm:text-sm text-white placeholder:text-[#737373] focus:border-[#f67adf] focus:outline-none"
              />

              <button
                type="submit"
                disabled={!commandInput.trim() || orchestrating}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#504bef] px-4 text-xs font-bold uppercase tracking-wide text-white hover:bg-[#302e90] disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {orchestrating ? "Working..." : "Ask"}
                </span>
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    void runCommand(chip, "text");
                  }}
                  className="rounded-full bg-[#282828] px-3 py-1 text-[11px] font-semibold text-[#fff4c4] transition-colors hover:bg-[#f67adf] hover:text-black cursor-pointer"
                >
                  &ldquo;{chip}&rdquo;
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Buddy Sub-View Pills */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#2e2e2e] pt-4">
          {(demoMode
            ? ([
                {
                  id: "campaigns",
                  label: `Agent Campaigns${buddyCampaigns.length > 0 ? ` (${buddyCampaigns.length})` : ""}`,
                  icon: Bot,
                },
                {
                  id: "automations",
                  label: `Activepieces${automations.length > 0 ? ` (${automations.length})` : ""}`,
                  icon: Workflow,
                },
                { id: "timers", label: "Timers & Lists", icon: Timer },
                { id: "history", label: "Voice Log", icon: History },
              ] as const)
            : ([
                {
                  id: "campaigns",
                  label: `Agent Campaigns${buddyCampaigns.length > 0 ? ` (${buddyCampaigns.length})` : ""}`,
                  icon: Bot,
                },
                {
                  id: "automations",
                  label: `Activepieces${automations.length > 0 ? ` (${automations.length})` : ""}`,
                  icon: Workflow,
                },
                { id: "timers", label: "Timers & Lists", icon: Timer },
                { id: "history", label: "Conversation Log", icon: History },
              ] as const)
          ).map((tab) => {
            const Icon = tab.icon;
            const active = effectiveTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer",
                  active
                    ? "bg-[#f67adf] text-black"
                    : "bg-[#282828] text-[#d4d4d4] hover:bg-[#3a3a3a]"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {effectiveTab === "campaigns" && (
          <div className="space-y-5">
            {(!authToken || demoMode) && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#3a3a3a] bg-[#111111] p-4">
                <div className="space-y-1">
                  <p className="text-xs font-black uppercase tracking-wider text-[#f67adf]">
                    Live Multi-Agent Orchestrator
                  </p>
                  <p className="text-xs text-[#a3a3a3]">
                    {!authToken
                      ? "Sign in with Email or Google and onboard your company so Buddy can charge CMO, CFO, CPO, CTO & Designer agents in MongoDB."
                      : "Demo Mode is currently enabled. Switch off Demo Mode in Settings or sign in cleanly to persist campaigns to MongoDB."}
                  </p>
                </div>
                <Link
                  href={!authToken ? "/login" : "/settings"}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#e0ef4a] px-4 py-2 text-xs font-black text-black hover:bg-[#c8d838]"
                >
                  {!authToken ? "Sign In for Live Agents" : "Open Settings"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}

            {buddyRuns.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#333333] bg-[#111111] p-6 text-center">
                <Bot className="mx-auto h-7 w-7 text-[#f67adf]" />
                <p className="mt-2 text-sm font-bold text-white">
                  No agent orchestration runs yet
                </p>
                <p className="mt-1 text-xs text-[#a3a3a3]">
                  Try asking Buddy: &ldquo;Make an Instagram &amp; Gmail marketing campaign with posters&rdquo;
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {buddyRuns.map((run) => {
                  const linkedCampaign = run.campaignId
                    ? buddyCampaigns.find((c) => c._id === run.campaignId)
                    : undefined;
                  return (
                    <div
                      key={run._id}
                      className="space-y-4 rounded-2xl border border-[#2e2e2e] bg-[#111111] p-4 sm:p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="accent">
                              Primary: {run.primaryAgent.toUpperCase()}
                            </Badge>
                            <Badge
                              variant={
                                run.status === "approved" || run.status === "completed"
                                  ? "success"
                                  : run.status === "rejected" || run.status === "failed"
                                  ? "warning"
                                  : "demo"
                              }
                            >
                              {run.status.replace(/_/g, " ")}
                            </Badge>
                            <span className="text-[11px] text-[#737373]">
                              via {run.sourceModality}
                            </span>
                            {run.aiProvider && (
                              <Badge variant="primary">
                                {run.aiProvider === "groq" ? "Groq" : run.aiProvider === "gemini" ? "Gemini" : run.aiProvider === "openai" ? "OpenAI" : run.aiProvider}
                                {run.modelUsed ? ` · ${run.modelUsed}` : ""}
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm font-bold text-white">
                            &ldquo;{run.userUtterance}&rdquo;
                          </p>
                          <p className="text-xs text-[#d4d4d4]">
                            {run.buddySpeechReply}
                          </p>
                        </div>

                        {run.status === "pending_founder_approval" && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={approvingRunId === run._id}
                              onClick={async () => {
                                setApprovingRunId(run._id);
                                try {
                                  await approveBuddyBackendRun(run._id, "approved");
                                } finally {
                                  setApprovingRunId(null);
                                }
                              }}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#e0ef4a] px-3.5 py-1.5 text-xs font-black text-black hover:bg-[#c8d838] disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={approvingRunId === run._id}
                              onClick={async () => {
                                setApprovingRunId(run._id);
                                try {
                                  await approveBuddyBackendRun(run._id, "rejected");
                                } finally {
                                  setApprovingRunId(null);
                                }
                              }}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#282828] px-3.5 py-1.5 text-xs font-bold text-rose-300 hover:bg-[#3a3a3a] disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Inter-Agent Delegation Trace */}
                      <div className="space-y-2">
                        <p className="text-[10px] font-black uppercase tracking-wider text-[#a3a3a3]">
                          Agent-to-Agent Delegation Trace ({run.delegatedTasks.length})
                        </p>
                        <div className="grid gap-2 md:grid-cols-2">
                          {run.delegatedTasks.map((task) => {
                            const findings = readStringList(task.payload, "findings");
                            const implications = readStringList(task.payload, "companyImplications");
                            const recommendations = readStringList(task.payload, "recommendations");
                            const sources = readResearchSources(task.payload);
                            const isResearch = task.toAgent.toLowerCase() === "research";
                            return (
                              <div
                                key={task.taskId}
                                className="rounded-xl border border-[#242424] bg-[#191919] p-3 text-xs"
                              >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[11px] font-bold text-[#f67adf]">
                                  {task.fromAgent.toUpperCase()} →{" "}
                                  {task.toAgent.toUpperCase()}
                                </span>
                                <Badge variant="success">{task.status}</Badge>
                              </div>
                              <p className="mt-1 font-semibold text-white">
                                {task.instruction}
                              </p>
                              <p className="mt-1 text-[11px] text-[#a3a3a3]">
                                {task.outputSummary}
                              </p>
                              {isResearch && (
                                <details open className="mt-3 border-t border-[#2e2e2e] pt-2.5">
                                  <summary className="cursor-pointer font-bold text-[#e0ef4a]">
                                    Full research report · {findings.length} findings · {sources.length} sources
                                  </summary>
                                  <div className="mt-3 space-y-3">
                                    {findings.length > 0 && (
                                      <section>
                                        <h4 className="font-bold uppercase tracking-wide text-[#a3a3a3]">Evidence-backed findings</h4>
                                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#d4d4d4]">
                                          {findings.map((finding, index) => <li key={index}>{finding}</li>)}
                                        </ul>
                                      </section>
                                    )}
                                    {implications.length > 0 && (
                                      <section>
                                        <h4 className="font-bold uppercase tracking-wide text-[#a3a3a3]">What this means for your startup</h4>
                                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#d4d4d4]">
                                          {implications.map((item, index) => <li key={index}>{item}</li>)}
                                        </ul>
                                      </section>
                                    )}
                                    {recommendations.length > 0 && (
                                      <section>
                                        <h4 className="font-bold uppercase tracking-wide text-[#a3a3a3]">Recommended next steps</h4>
                                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#d4d4d4]">
                                          {recommendations.map((item, index) => <li key={index}>{item}</li>)}
                                        </ul>
                                      </section>
                                    )}
                                    {sources.length > 0 ? (
                                      <section>
                                        <h4 className="font-bold uppercase tracking-wide text-[#a3a3a3]">Cited sources</h4>
                                        <ol className="mt-1.5 space-y-2">
                                          {sources.map((source, index) => (
                                            <li key={source.url}>
                                              <a href={source.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-semibold text-[#e0ef4a] hover:underline">
                                                [S{index + 1}] {source.title}
                                                <ExternalLink className="h-3 w-3" />
                                              </a>
                                              {source.snippet && <p className="mt-0.5 text-[11px] leading-4 text-[#a3a3a3]">{source.snippet}</p>}
                                            </li>
                                          ))}
                                        </ol>
                                      </section>
                                    ) : (
                                      <p className="text-[11px] text-[#ffb249]">No web sources were saved with this run.</p>
                                    )}
                                  </div>
                                </details>
                              )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Linked Campaign Assets: Posters, Instagram, Gmail */}
                      {linkedCampaign && (
                        <div className="space-y-4 border-t border-[#262626] pt-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-black text-white">
                                {linkedCampaign.campaignName}
                              </h3>
                              <p className="text-xs text-[#a3a3a3]">
                                {linkedCampaign.objective} · Guardrail: $
                                {linkedCampaign.budgetGuardrailUsd}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {linkedCampaign.channels.map((ch) => (
                                <Badge key={ch} variant="demo">
                                  {ch}
                                </Badge>
                              ))}
                              <button
                                type="button"
                                disabled={dispatchingCampId === linkedCampaign._id}
                                onClick={async () => {
                                  setDispatchingCampId(linkedCampaign._id);
                                  try {
                                    await dispatchCampaignAutomation(
                                      linkedCampaign._id
                                    );
                                  } finally {
                                    setDispatchingCampId(null);
                                  }
                                }}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#e0ef4a] px-3 py-1 text-[11px] font-black text-black hover:bg-[#c8d838] disabled:opacity-50"
                              >
                                <Workflow className="h-3 w-3" />
                                {dispatchingCampId === linkedCampaign._id
                                  ? "Sending..."
                                  : "Send to Activepieces"}
                              </button>
                            </div>
                          </div>

                          {/* SVG Posters */}
                          {linkedCampaign.posters.length > 0 && (
                            <div className="space-y-2">
                              <p className="text-[10px] font-black uppercase tracking-wider text-[#e0ef4a]">
                                Generated Campaign Posters ({linkedCampaign.posters.length})
                              </p>
                              <div className="grid gap-3 md:grid-cols-3">
                                {linkedCampaign.posters.map((poster) => {
                                  const svgDataUri = `data:image/svg+xml;utf8,${encodeURIComponent(
                                    poster.svgMarkup
                                  )}`;
                                  const displaySrc = poster.imageUrl || svgDataUri;
                                  const downloadExt = poster.imageUrl
                                    ? poster.imageUrl.endsWith(".jpg")
                                      ? "jpg"
                                      : "png"
                                    : "svg";
                                  return (
                                    <div
                                      key={poster.posterId}
                                      className="flex flex-col justify-between gap-2 rounded-xl border border-[#2a2a2a] bg-[#191919] p-3"
                                    >
                                      <div className="overflow-hidden rounded-lg border border-[#2e2e2e] bg-black">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                          src={displaySrc}
                                          alt={poster.title}
                                          className="h-48 w-full object-cover"
                                        />
                                      </div>
                                      <div className="space-y-1">
                                        <div className="flex flex-wrap items-center justify-between gap-1">
                                          <p className="text-xs font-bold text-white">
                                            {poster.title}
                                          </p>
                                          {poster.imageProvider && (
                                            <Badge
                                              variant={
                                                poster.imageProvider.includes("flux")
                                                  ? "success"
                                                  : poster.imageProvider.includes("gemini")
                                                  ? "accent"
                                                  : "demo"
                                              }
                                            >
                                              {poster.imageProvider.includes("flux")
                                                ? "FLUX.1-schnell"
                                                : poster.imageProvider.includes("gemini")
                                                ? "Gemini Image (Fallback)"
                                                : "SVG Layout"}
                                            </Badge>
                                          )}
                                        </div>
                                        <p className="text-[11px] text-[#a3a3a3]">
                                          {poster.format} · CTA: {poster.ctaText}
                                        </p>
                                      </div>
                                      <a
                                        href={displaySrc}
                                        download={`${poster.posterId}.${downloadExt}`}
                                        target={poster.imageUrl ? "_blank" : undefined}
                                        rel={poster.imageUrl ? "noreferrer" : undefined}
                                        className="inline-flex w-fit items-center gap-1 rounded-full bg-[#282828] px-3 py-1 text-[11px] font-bold text-[#fff4c4] hover:bg-[#3a3a3a]"
                                      >
                                        <Download className="h-3 w-3" />
                                        Download {downloadExt.toUpperCase()}
                                      </a>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Instagram & Gmail Drafts */}
                          <div className="grid gap-3 lg:grid-cols-2">
                            {linkedCampaign.instagramDrafts.length > 0 && (
                              <div className="space-y-2 rounded-xl border border-[#262626] bg-[#191919] p-3.5">
                                <div className="flex items-center gap-1.5 text-xs font-black text-[#f67adf]">
                                  <Megaphone className="h-3.5 w-3.5" />
                                  Instagram Campaign Drafts
                                </div>
                                {linkedCampaign.instagramDrafts.map((ig, idx) => (
                                  <div
                                    key={`${linkedCampaign._id}-ig-${idx}`}
                                    className="space-y-1 rounded-lg bg-[#111111] p-2.5 text-xs"
                                  >
                                    <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[#ffb249]">
                                      <span>{ig.postType}</span>
                                      <span>{ig.postingWindow}</span>
                                    </div>
                                    <p className="text-[#e5e5e5]">{ig.caption}</p>
                                    <p className="text-[11px] text-[#f67adf]">
                                      {ig.hashtags.join(" ")}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}

                            {linkedCampaign.gmailDrafts.length > 0 && (
                              <div className="space-y-2 rounded-xl border border-[#262626] bg-[#191919] p-3.5">
                                <div className="flex items-center gap-1.5 text-xs font-black text-[#e0ef4a]">
                                  <Mail className="h-3.5 w-3.5" />
                                  Gmail Outreach Drafts
                                </div>
                                {linkedCampaign.gmailDrafts.map((gm, idx) => (
                                  <div
                                    key={`${linkedCampaign._id}-gm-${idx}`}
                                    className="space-y-1 rounded-lg bg-[#111111] p-2.5 text-xs"
                                  >
                                    <p className="font-bold text-white">
                                      Subject: {gm.subject}
                                    </p>
                                    <p className="text-[11px] text-[#ffb249]">
                                      Audience: {gm.audienceSegment}
                                    </p>
                                    <p className="whitespace-pre-line text-[#d4d4d4]">
                                      {gm.bodyText}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Sub-view Panels */}
        {effectiveTab === "automations" && <ActivepiecesPanel />}

        {effectiveTab === "timers" && (
          <div className="grid gap-4 lg:grid-cols-2">
            <TimersAlarmsCard
              timers={hub.timers}
              alarms={hub.alarms}
              onAddPresetTimer={(sec, lbl) =>
                setHub((p) => ({
                  ...p,
                  timers: [
                    {
                      id: `tmr-${Date.now()}`,
                      label: lbl,
                      durationSec: sec,
                      remainingSec: sec,
                      running: true,
                      finished: false,
                    },
                    ...p.timers,
                  ],
                }))
              }
              onToggleTimer={(id) =>
                setHub((p) => ({
                  ...p,
                  timers: p.timers.map((t) =>
                    t.id === id && !t.finished ? { ...t, running: !t.running } : t
                  ),
                }))
              }
              onResetTimer={(id) =>
                setHub((p) => ({
                  ...p,
                  timers: p.timers.map((t) =>
                    t.id === id
                      ? {
                          ...t,
                          remainingSec: t.durationSec,
                          running: false,
                          finished: false,
                        }
                      : t
                  ),
                }))
              }
              onDeleteTimer={(id) =>
                setHub((p) => ({
                  ...p,
                  timers: p.timers.filter((t) => t.id !== id),
                }))
              }
              onToggleAlarm={(id) =>
                setHub((p) => ({
                  ...p,
                  alarms: p.alarms.map((a) =>
                    a.id === id ? { ...a, enabled: !a.enabled } : a
                  ),
                }))
              }
            />
            <ListsCard
              items={hub.listItems}
              onAddItem={(text, kind) =>
                setHub((p) => ({
                  ...p,
                  listItems: [
                    {
                      id: `lst-${Date.now()}`,
                      text,
                      kind,
                      done: false,
                      dueLabel: kind === "reminder" ? "Added manually" : undefined,
                    },
                    ...p.listItems,
                  ],
                }))
              }
              onToggleItem={(id) =>
                setHub((p) => ({
                  ...p,
                  listItems: p.listItems.map((i) =>
                    i.id === id ? { ...i, done: !i.done } : i
                  ),
                }))
              }
              onDeleteItem={(id) =>
                setHub((p) => ({
                  ...p,
                  listItems: p.listItems.filter((i) => i.id !== id),
                }))
              }
            />
          </div>
        )}

        {effectiveTab === "history" && (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {hub.turns.map((turn) => (
              <div
                key={turn.id}
                className={cn(
                  "rounded-2xl p-3 text-xs",
                  turn.speaker === "user"
                    ? "bg-[#282828] text-[#fff4c4]"
                    : "bg-[#111111] text-white"
                )}
              >
                <span className="text-[10px] font-black uppercase tracking-wider text-[#f67adf]">
                  {turn.speaker === "user" ? "You" : "Buddy"}
                </span>
                <p className="mt-1 leading-5">{turn.text}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
    {activeTimer && (
      <div className="fixed bottom-24 right-5 z-[55] w-[min(22rem,calc(100vw-2.5rem))] rounded-2xl border border-[#f67adf]/50 bg-[#191919] p-4 text-white shadow-2xl shadow-black/50">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f67adf]/15 text-[#f67adf]">
              <Timer className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-wider text-[#f67adf]">
                Buddy timer running
              </p>
              <p className="truncate text-xs text-[#d4d4d4]">{activeTimer.label}</p>
            </div>
          </div>
          <span className="shrink-0 font-mono text-2xl font-black tabular-nums text-[#e0ef4a]">
            {formatDurationSeconds(activeTimer.remainingSec)}
          </span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#333]">
          <div
            className="h-full rounded-full bg-[#f67adf] transition-[width] duration-1000"
            style={{
              width: `${Math.max(0, Math.min(100, (activeTimer.remainingSec / activeTimer.durationSec) * 100))}%`,
            }}
          />
        </div>
        <button
          type="button"
          onClick={() => setActiveTab("timers")}
          className="mt-3 text-xs font-bold text-[#fff4c4] underline decoration-[#f67adf] underline-offset-4 hover:text-white"
        >
          Open Timers &amp; Lists
        </button>
      </div>
    )}
    </>
  );
}
