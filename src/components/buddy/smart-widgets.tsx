"use client";

import * as React from "react";
import {
  AlarmClock,
  Check,
  CloudSun,
  Lightbulb,
  ListTodo,
  Lock,
  Minus,
  Music2,
  Pause,
  Play,
  Plug,
  Plus,
  RotateCcw,
  ShoppingCart,
  SkipBack,
  SkipForward,
  Sparkles,
  Thermometer,
  Timer,
  Trash2,
  Unlock,
  Volume2,
} from "lucide-react";
import { BUDDY_ROUTINES, BUDDY_TRACKS } from "@/lib/buddy/command-engine";
import { cn } from "@/lib/utils/cn";
import { formatDurationSeconds } from "@/lib/utils/format";
import type {
  BuddyAlarm,
  BuddyDevice,
  BuddyListItem,
  BuddyTimer,
} from "@/types/buddy";

export function SmartCard({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-[24px] bg-[#282828] p-4 text-white",
        className
      )}
    >
      {children}
    </div>
  );
}

export function DeviceControlCard({
  device,
  onToggle,
  onBrightness,
  onTempDelta,
}: {
  device: BuddyDevice;
  onToggle: (id: string) => void;
  onBrightness: (id: string, val: number) => void;
  onTempDelta: (id: string, delta: number) => void;
}) {
  const icon = () => {
    if (device.type === "light") return <Lightbulb className="h-4 w-4" />;
    if (device.type === "thermostat") return <Thermometer className="h-4 w-4" />;
    if (device.type === "lock") {
      return device.locked ? (
        <Lock className="h-4 w-4" />
      ) : (
        <Unlock className="h-4 w-4" />
      );
    }
    return <Plug className="h-4 w-4" />;
  };

  const active = device.type === "lock" ? Boolean(device.locked) : device.isOn;

  return (
    <div
      className={cn(
        "rounded-[20px] p-3.5 transition-colors",
        active ? "bg-[#fff4c4] text-black" : "bg-[#282828] text-white"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onToggle(device.id)}
            aria-label={`Toggle ${device.name}`}
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer",
              active
                ? "bg-black text-[#e0ef4a]"
                : "bg-[#191919] text-[#a3a3a3] hover:text-white"
            )}
          >
            {icon()}
          </button>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold">{device.name}</p>
            <p
              className={cn(
                "text-[11px]",
                active ? "text-black/70" : "text-[#a3a3a3]"
              )}
            >
              {device.room}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggle(device.id)}
          className={cn(
            "rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider cursor-pointer",
            active
              ? "bg-black text-[#fff4c4]"
              : "bg-[#464646] text-[#d4d4d4]"
          )}
        >
          {device.type === "lock"
            ? device.locked
              ? "Locked"
              : "Unlocked"
            : device.isOn
            ? "On"
            : "Off"}
        </button>
      </div>

      {device.type === "light" && (
        <div className="mt-3 flex items-center gap-2">
          <input
            type="range"
            min={5}
            max={100}
            value={device.brightness ?? 75}
            disabled={!device.isOn}
            onChange={(e) => onBrightness(device.id, Number(e.target.value))}
            aria-label={`${device.name} brightness`}
            className="h-1.5 flex-1 accent-[#504bef] cursor-pointer disabled:opacity-40"
          />
          <span className="w-8 text-right font-mono text-[11px] font-bold">
            {device.isOn ? `${device.brightness ?? 75}%` : "Off"}
          </span>
        </div>
      )}

      {device.type === "thermostat" && (
        <div className="mt-3 flex items-center justify-between rounded-full bg-black/90 px-3 py-1.5 text-white">
          <button
            type="button"
            onClick={() => onTempDelta(device.id, -1)}
            aria-label="Decrease temperature"
            className="rounded-full p-1 text-[#fff4c4] hover:bg-[#282828] cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="font-mono text-sm font-black text-[#e0ef4a]">
            {device.temperatureF ?? 70}°F
          </span>
          <button
            type="button"
            onClick={() => onTempDelta(device.id, 1)}
            aria-label="Increase temperature"
            className="rounded-full p-1 text-[#fff4c4] hover:bg-[#282828] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export function MediaPlayerCard({
  trackIndex,
  isPlaying,
  progressSec,
  volume,
  onTogglePlay,
  onPrev,
  onNext,
  onVolumeChange,
}: {
  trackIndex: number;
  isPlaying: boolean;
  progressSec: number;
  volume: number;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onVolumeChange: (v: number) => void;
}) {
  const track = BUDDY_TRACKS[trackIndex] ?? BUDDY_TRACKS[0];
  const pct = Math.min(100, Math.round((progressSec / track.durationSec) * 100));

  return (
    <SmartCard className="flex flex-col justify-between bg-[#504bef] text-white">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#e0ef4a] text-black">
            <Music2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#fff4c4]">
              {track.station}
            </p>
            <h3 className="truncate text-sm font-black text-white">
              {track.title}
            </h3>
            <p className="truncate text-xs text-white/80">{track.artist}</p>
          </div>
        </div>
        <span className="rounded-full bg-black px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#e0ef4a]">
          {isPlaying ? "Playing" : "Paused"}
        </span>
      </div>

      <div className="mt-4 space-y-2">
        <div className="h-2 w-full overflow-hidden rounded-full bg-black/30">
          <div
            className="h-full rounded-full bg-[#e0ef4a] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex justify-between font-mono text-[10px] text-white/80">
          <span>{formatDurationSeconds(progressSec)}</span>
          <span>{formatDurationSeconds(track.durationSec)}</span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous track"
            className="rounded-full p-2 text-white hover:bg-black/25 cursor-pointer"
          >
            <SkipBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f67adf] text-black hover:bg-[#c756b6] cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 fill-current ml-0.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next track"
            className="rounded-full p-2 text-white hover:bg-black/25 cursor-pointer"
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Volume2 className="h-3.5 w-3.5 text-white/85" />
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label="Media volume"
            className="w-20 h-1.5 accent-[#e0ef4a] cursor-pointer"
          />
        </div>
      </div>
    </SmartCard>
  );
}

export function TimersAlarmsCard({
  timers,
  alarms,
  onAddPresetTimer,
  onToggleTimer,
  onResetTimer,
  onDeleteTimer,
  onToggleAlarm,
}: {
  timers: BuddyTimer[];
  alarms: BuddyAlarm[];
  onAddPresetTimer: (seconds: number, label: string) => void;
  onToggleTimer: (id: string) => void;
  onResetTimer: (id: string) => void;
  onDeleteTimer: (id: string) => void;
  onToggleAlarm: (id: string) => void;
}) {
  return (
    <SmartCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#fff4c4]">
          <Timer className="h-4 w-4 text-[#f67adf]" />
          Timers &amp; Alarms
        </h3>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAddPresetTimer(60, "1 min timer")}
            className="rounded-full bg-[#191919] px-2.5 py-1 text-[10px] font-bold text-[#e0ef4a] hover:bg-black cursor-pointer"
          >
            +1m
          </button>
          <button
            type="button"
            onClick={() => onAddPresetTimer(300, "5 min focus")}
            className="rounded-full bg-[#191919] px-2.5 py-1 text-[10px] font-bold text-[#f67adf] hover:bg-black cursor-pointer"
          >
            +5m
          </button>
        </div>
      </div>

      {timers.length === 0 ? (
        <p className="rounded-2xl bg-[#191919] px-3.5 py-3 text-xs text-[#a3a3a3]">
          No active timers. Say &ldquo;Set a 3 minute timer&rdquo; or tap +1m / +5m.
        </p>
      ) : (
        <div className="space-y-2">
          {timers.map((t) => (
            <div
              key={t.id}
              className={cn(
                "flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5",
                t.finished ? "bg-[#ffb249] text-black" : "bg-[#191919] text-white"
              )}
            >
              <div>
                <p className="font-mono text-lg font-black">
                  {formatDurationSeconds(t.remainingSec)}
                </p>
                <p
                  className={cn(
                    "text-[11px]",
                    t.finished ? "text-black/80 font-bold" : "text-[#a3a3a3]"
                  )}
                >
                  {t.label} {t.finished ? "· Done!" : ""}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onToggleTimer(t.id)}
                  aria-label={t.running ? "Pause timer" : "Start timer"}
                  className="rounded-full bg-[#f67adf] p-1.5 text-black hover:bg-[#c756b6] cursor-pointer"
                >
                  {t.running ? (
                    <Pause className="h-3.5 w-3.5" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onResetTimer(t.id)}
                  aria-label="Reset timer"
                  className="rounded-full p-1.5 text-[#a3a3a3] hover:bg-[#464646] hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteTimer(t.id)}
                  aria-label="Delete timer"
                  className="rounded-full p-1.5 text-[#a3a3a3] hover:bg-[#464646] hover:text-[#ff6b6b] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="border-t border-white/10 pt-3 space-y-2">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#a3a3a3]">
          <AlarmClock className="h-3.5 w-3.5" /> Alarms
        </p>
        {alarms.map((a) => (
          <div
            key={a.id}
            className="flex items-center justify-between gap-2 rounded-2xl bg-[#191919] px-3.5 py-2.5"
          >
            <div>
              <p className="text-sm font-black text-white">
                {a.time}{" "}
                <span className="text-xs font-semibold text-[#a3a3a3]">
                  {a.period}
                </span>
              </p>
              <p className="text-[11px] text-[#a3a3a3]">
                {a.label} · {a.days}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleAlarm(a.id)}
              aria-label={`Toggle alarm ${a.time} ${a.period}`}
              className={cn(
                "h-6 w-11 rounded-full p-0.5 transition-colors cursor-pointer",
                a.enabled ? "bg-[#e0ef4a]" : "bg-[#464646]"
              )}
            >
              <span
                className={cn(
                  "block h-5 w-5 rounded-full bg-black transition-transform",
                  a.enabled ? "translate-x-5" : "translate-x-0"
                )}
              />
            </button>
          </div>
        ))}
      </div>
    </SmartCard>
  );
}

export function ListsCard({
  items,
  onAddItem,
  onToggleItem,
  onDeleteItem,
}: {
  items: BuddyListItem[];
  onAddItem: (text: string, kind: "shopping" | "reminder") => void;
  onToggleItem: (id: string) => void;
  onDeleteItem: (id: string) => void;
}) {
  const [newText, setNewText] = React.useState("");
  const [kind, setKind] = React.useState<"shopping" | "reminder">("shopping");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText.trim()) return;
    onAddItem(newText.trim(), kind);
    setNewText("");
  };

  return (
    <SmartCard className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#fff4c4]">
          <ListTodo className="h-4 w-4 text-[#e0ef4a]" />
          Reminders &amp; Shopping
        </h3>
        <div className="flex rounded-full bg-[#191919] p-0.5 text-[10px]">
          <button
            type="button"
            onClick={() => setKind("shopping")}
            className={cn(
              "rounded-full px-2.5 py-0.5 font-bold cursor-pointer",
              kind === "shopping"
                ? "bg-[#f67adf] text-black"
                : "text-[#a3a3a3]"
            )}
          >
            Shopping
          </button>
          <button
            type="button"
            onClick={() => setKind("reminder")}
            className={cn(
              "rounded-full px-2.5 py-0.5 font-bold cursor-pointer",
              kind === "reminder"
                ? "bg-[#e0ef4a] text-black"
                : "text-[#a3a3a3]"
            )}
          >
            Reminder
          </button>
        </div>
      </div>

      <form onSubmit={handleAdd} className="flex gap-2">
        <input
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          placeholder={
            kind === "shopping" ? "Add shopping item..." : "Add reminder..."
          }
          className="h-9 flex-1 rounded-full border border-[#3a3a3a] bg-[#191919] px-3.5 text-xs text-white placeholder:text-[#737373] focus:border-[#f67adf] focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Add list item"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f67adf] text-black hover:bg-[#c756b6] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
        </button>
      </form>

      <div className="space-y-1.5 max-h-56 overflow-y-auto">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-2 rounded-2xl bg-[#191919] px-3 py-2"
          >
            <button
              type="button"
              onClick={() => onToggleItem(item.id)}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
            >
              <span
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded-md border",
                  item.done
                    ? "border-[#e0ef4a] bg-[#e0ef4a] text-black"
                    : "border-[#555555]"
                )}
              >
                {item.done && <Check className="h-3 w-3" />}
              </span>
              <span className="min-w-0">
                <span
                  className={cn(
                    "block truncate text-xs font-medium",
                    item.done ? "line-through text-[#737373]" : "text-white"
                  )}
                >
                  {item.text}
                </span>
                <span className="flex items-center gap-1 text-[10px] text-[#a3a3a3]">
                  {item.kind === "shopping" ? (
                    <ShoppingCart className="h-2.5 w-2.5" />
                  ) : (
                    <AlarmClock className="h-2.5 w-2.5" />
                  )}
                  {item.kind === "shopping"
                    ? "Shopping"
                    : item.dueLabel || "Reminder"}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => onDeleteItem(item.id)}
              aria-label={`Remove ${item.text}`}
              className="rounded-full p-1 text-[#737373] hover:text-[#ff6b6b] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </SmartCard>
  );
}

export function RoutinesGrid({
  onRunRoutine,
}: {
  onRunRoutine: (routineId: string) => void;
}) {
  const accentMap = {
    cyan: "bg-[#f67adf] text-black hover:bg-[#c756b6]",
    indigo: "bg-[#504bef] text-white hover:bg-[#302e90]",
    amber: "bg-[#ffb249] text-black hover:bg-[#efa237]",
    emerald: "bg-[#e0ef4a] text-black hover:bg-[#cddc39]",
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {BUDDY_ROUTINES.map((rtn) => (
        <button
          key={rtn.id}
          type="button"
          onClick={() => onRunRoutine(rtn.id)}
          className={cn(
            "rounded-[24px] p-4 text-left transition-colors cursor-pointer flex flex-col justify-between gap-3",
            accentMap[rtn.accent]
          )}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-black">{rtn.name}</span>
              <Sparkles className="h-4 w-4" />
            </div>
            <p className="mt-1 text-[11px] leading-4 opacity-85">
              {rtn.description}
            </p>
          </div>
          <div className="space-y-1 border-t border-black/15 pt-2.5">
            {rtn.actionsSummary.map((act) => (
              <p key={act} className="text-[10px] font-bold">
                • {act}
              </p>
            ))}
          </div>
        </button>
      ))}
    </div>
  );
}

export function WeatherSampleCard() {
  return (
    <SmartCard className="flex items-center justify-between gap-4 bg-[#9f8b71] text-black">
      <div className="space-y-1">
        <span className="inline-block rounded-full bg-black px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#fff4c4]">
          Demo Weather
        </span>
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-black">68°F</span>
          <span className="text-xs font-bold opacity-80">Clear Evening</span>
        </div>
        <p className="text-[11px] font-medium opacity-75">
          H: 72° · L: 56° · Light Breeze
        </p>
      </div>
      <CloudSun className="h-11 w-11 shrink-0 text-black" />
    </SmartCard>
  );
}
