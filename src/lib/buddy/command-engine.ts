import type {
  BuddyAlarm,
  BuddyDevice,
  BuddyHubState,
  BuddyListItem,
  BuddyRoutine,
  BuddyTimer,
  BuddyTrack,
} from "@/types/buddy";

export const BUDDY_TRACKS: BuddyTrack[] = [
  {
    id: "trk-1",
    title: "Midnight Focus Waves",
    artist: "Echo Ambient Collective",
    station: "Deep Focus Radio",
    durationSec: 214,
    accentColor: "#00CAFF",
  },
  {
    id: "trk-2",
    title: "Rain on Studio Glass",
    artist: "Clara & The Keys",
    station: "Chill Instrumental",
    durationSec: 186,
    accentColor: "#38BDF8",
  },
  {
    id: "trk-3",
    title: "Morning Coffee Jazz",
    artist: "Blue Note Trio",
    station: "Acoustic Morning",
    durationSec: 242,
    accentColor: "#22D3EE",
  },
  {
    id: "trk-4",
    title: "Orbit Horizon",
    artist: "Synth Horizon",
    station: "Late Night Code",
    durationSec: 198,
    accentColor: "#60A5FA",
  },
];

export const BUDDY_ROUTINES: BuddyRoutine[] = [
  {
    id: "rtn-morning",
    name: "Good Morning",
    triggerPhrase: "Hey Buddy, good morning",
    description: "Brightens kitchen lights, sets comfortable temp, and starts morning jazz.",
    actionsSummary: [
      "Kitchen Lights → 90%",
      "Thermostat → 71°F",
      "Play Morning Coffee Jazz",
    ],
    accent: "amber",
  },
  {
    id: "rtn-focus",
    name: "Deep Focus",
    triggerPhrase: "Hey Buddy, start focus mode",
    description: "Dims studio glow, locks front door, and starts ambient radio.",
    actionsSummary: [
      "Studio Desk Lamp → 60%",
      "Front Door → Locked",
      "Play Midnight Focus Waves",
    ],
    accent: "cyan",
  },
  {
    id: "rtn-movie",
    name: "Movie Night",
    triggerPhrase: "Hey Buddy, movie night",
    description: "Dims living room lighting and pauses background radio.",
    actionsSummary: [
      "Living Room Lights → 20%",
      "Bedroom Lamp → Off",
      "Pause Music",
    ],
    accent: "indigo",
  },
  {
    id: "rtn-bedtime",
    name: "Good Night",
    triggerPhrase: "Hey Buddy, good night",
    description: "Turns off all lights, locks entry, lowers thermostat, and enables morning alarm.",
    actionsSummary: [
      "All Lights → Off",
      "Front Door → Locked",
      "Thermostat → 67°F",
    ],
    accent: "emerald",
  },
];

export const INITIAL_BUDDY_STATE: BuddyHubState = {
  devices: [],
  timers: [
    {
      id: "tmr-1",
      label: "Pour-over brew",
      durationSec: 180,
      remainingSec: 180,
      running: false,
      finished: false,
    },
  ],
  alarms: [
    {
      id: "alm-1",
      time: "07:00",
      period: "AM",
      label: "Morning Standup Prep",
      days: "Mon – Fri",
      enabled: true,
    },
    {
      id: "alm-2",
      time: "08:30",
      period: "AM",
      label: "Weekend Coffee Walk",
      days: "Sat, Sun",
      enabled: false,
    },
  ],
  listItems: [
    { id: "lst-1", text: "Oat milk & espresso beans", kind: "shopping", done: false },
    { id: "lst-2", text: "USB-C braided cable", kind: "shopping", done: true },
    {
      id: "lst-3",
      text: "Review investor Q4 metrics update",
      kind: "reminder",
      done: false,
      dueLabel: "Today · 5:00 PM",
    },
  ],
  currentTrackIndex: 0,
  isPlayingMusic: false,
  musicProgressSec: 0,
  volume: 0,
  voiceReplyEnabled: true,
  wakeWordEnabled: false,
  turns: [
    {
      id: "turn-welcome",
      speaker: "buddy",
      text: "Hi, I'm Buddy, your startup copilot. Ask me about your market, competitors, customers, strategy, or next steps.",
      intent: "greeting",
      timestamp: "2026-12-01T16:30:00.000Z",
    },
  ],
};

export interface CommandResult {
  reply: string;
  intent: string;
  cardSummary?: string;
  nextState: BuddyHubState;
}

export function applyBuddyRoutine(
  state: BuddyHubState,
  routineId: string
): CommandResult {
  let devices = state.devices.map((d) => ({ ...d }));
  let alarms = state.alarms.map((a) => ({ ...a }));
  let isPlayingMusic = state.isPlayingMusic;
  let currentTrackIndex = state.currentTrackIndex;
  let reply = "Routine executed.";

  if (routineId === "rtn-morning") {
    devices = devices.map((d) => {
      if (d.type === "light") return { ...d, isOn: true, brightness: 90 };
      if (d.type === "thermostat") return { ...d, isOn: true, temperatureF: 71 };
      if (d.id === "dev-plug") return { ...d, isOn: true };
      return d;
    });
    currentTrackIndex = 2;
    isPlayingMusic = true;
    reply =
      "Good morning! I turned on your lights to 90%, set the thermostat to 71 degrees, powered the coffee maker plug, and started Morning Coffee Jazz.";
  } else if (routineId === "rtn-focus") {
    devices = devices.map((d) => {
      if (d.id === "dev-studio") return { ...d, isOn: true, brightness: 65 };
      if (d.id === "dev-lock") return { ...d, locked: true };
      return d;
    });
    currentTrackIndex = 0;
    isPlayingMusic = true;
    reply =
      "Deep Focus mode is active. Studio lamp is at 65%, front door is locked, and Midnight Focus Waves is playing.";
  } else if (routineId === "rtn-movie") {
    devices = devices.map((d) => {
      if (d.id === "dev-living") return { ...d, isOn: true, brightness: 20 };
      if (d.id === "dev-bedroom" || d.id === "dev-studio")
        return { ...d, isOn: false };
      return d;
    });
    isPlayingMusic = false;
    reply =
      "Movie night ready. I dimmed the living room lights to 20% and paused music playback.";
  } else if (routineId === "rtn-bedtime") {
    devices = devices.map((d) => {
      if (d.type === "light" || d.type === "plug") return { ...d, isOn: false };
      if (d.type === "lock") return { ...d, locked: true };
      if (d.type === "thermostat") return { ...d, temperatureF: 67 };
      return d;
    });
    alarms = alarms.map((a) =>
      a.id === "alm-1" ? { ...a, enabled: true } : a
    );
    isPlayingMusic = false;
    reply =
      "Good night. All lights are off, the front door is locked, thermostat is set to 67 degrees, and your 7:00 AM alarm is armed.";
  }

  return {
    reply,
    intent: `routine:${routineId}`,
    cardSummary: "Routine Activated",
    nextState: {
      ...state,
      devices,
      alarms,
      isPlayingMusic,
      currentTrackIndex,
    },
  };
}

export function processBuddyCommand(
  rawInput: string,
  state: BuddyHubState
): CommandResult {
  const cleaned = rawInput
    .trim()
    .replace(/^(hey\s+buddy|ok\s+buddy|buddy)[,\s]*/i, "")
    .trim();
  const lower = cleaned.toLowerCase();

  if (!cleaned) {
    return {
      reply: "I didn't catch that. Ask me about your startup, customers, market, or next steps.",
      intent: "empty",
      nextState: state,
    };
  }

  // 2. Timer creation: "set a 5 minute timer" / "timer for 30 seconds"
  const timerMatch = lower.match(
    /(\d+)\s*(second|seconds|sec|secs|minute|minutes|min|mins|hour|hours|hr|hrs)/
  );
  if (lower.includes("timer") && timerMatch) {
    const qty = Math.max(1, Number(timerMatch[1]));
    const unit = timerMatch[2];
    const seconds = unit.startsWith("h")
      ? qty * 3600
      : unit.startsWith("m")
      ? qty * 60
      : qty;

    const newTimer: BuddyTimer = {
      id: `tmr-${Date.now()}`,
      label: `${qty} ${unit.replace(/s$/, "")} timer`,
      durationSec: seconds,
      remainingSec: seconds,
      running: true,
      finished: false,
    };

    return {
      reply: `Starting a ${qty} ${unit} timer now.`,
      intent: "timer.create",
      cardSummary: `Timer · ${newTimer.label}`,
      nextState: {
        ...state,
        timers: [newTimer, ...state.timers],
      },
    };
  }

  const alarmMatch = cleaned.match(
    /\b(?:set|create|add)\s+(?:an?\s+)?alarm\s+(?:for|at)\s+(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\b/i
  );
  if (alarmMatch) {
    let hour = Number(alarmMatch[1]);
    const minute = Number(alarmMatch[2] ?? 0);
    const periodToken = alarmMatch[3]?.toLowerCase().replace(/\./g, "");
    if (hour > 23 || minute > 59) {
      return {
        reply: "Please give me a valid alarm time, such as 7:30 AM.",
        intent: "alarm.invalid",
        nextState: state,
      };
    }
    const period: BuddyAlarm["period"] =
      periodToken === "pm" || (!periodToken && hour >= 12) ? "PM" : "AM";
    if (hour === 0) hour = 12;
    else if (hour > 12) hour -= 12;
    const alarm: BuddyAlarm = {
      id: `alm-${Date.now()}`,
      time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
      period,
      label: "Buddy alarm",
      days: "Every day",
      enabled: true,
    };
    return {
      reply: `Alarm set for ${alarm.time} ${alarm.period}, every day.`,
      intent: "alarm.create",
      cardSummary: `Alarm · ${alarm.time} ${alarm.period}`,
      nextState: { ...state, alarms: [alarm, ...state.alarms] },
    };
  }

  // Cancel timers
  if (/(cancel|stop|clear)\s+(all\s+)?timers?/.test(lower)) {
    return {
      reply: "I cleared your active timers.",
      intent: "timer.clear",
      nextState: {
        ...state,
        timers: [],
      },
    };
  }

  // 7. Shopping list / Reminders
  const addMatch = cleaned.match(
    /^(?:add|put)\s+(.+?)\s+(?:to|on)\s+(?:my\s+)?(shopping\s+list|list|reminders?)$/i
  );
  if (addMatch) {
    const itemText = addMatch[1].trim();
    const isReminder = addMatch[2].toLowerCase().includes("reminder");
    const newItem: BuddyListItem = {
      id: `lst-${Date.now()}`,
      text: itemText,
      kind: isReminder ? "reminder" : "shopping",
      done: false,
      dueLabel: isReminder ? "Added by voice" : undefined,
    };
    return {
      reply: `Added "${itemText}" to your ${isReminder ? "reminders" : "shopping list"}.`,
      intent: "list.add",
      cardSummary: `Added: ${itemText}`,
      nextState: {
        ...state,
        listItems: [newItem, ...state.listItems],
      },
    };
  }

  const remindMatch = cleaned.match(/^remind me to\s+(.+)$/i);
  if (remindMatch) {
    const itemText = remindMatch[1].trim();
    const newItem: BuddyListItem = {
      id: `lst-${Date.now()}`,
      text: itemText,
      kind: "reminder",
      done: false,
      dueLabel: "Today",
    };
    return {
      reply: `Okay, I'll remind you to ${itemText}.`,
      intent: "reminder.add",
      cardSummary: `Reminder · ${itemText}`,
      nextState: {
        ...state,
        listItems: [newItem, ...state.listItems],
      },
    };
  }

  // 8. Alarms check / add
  if (lower.includes("alarm")) {
    const enabledCount = state.alarms.filter((a) => a.enabled).length;
    const summary = state.alarms
      .map((a) => `${a.time} ${a.period} (${a.enabled ? "on" : "off"})`)
      .join(", ");
    return {
      reply: `You have ${enabledCount} active alarm${enabledCount === 1 ? "" : "s"}: ${summary}.`,
      intent: "alarm.list",
      nextState: state,
    };
  }

  // 9. Time / Date / Weather / Joke (clearly simulated local responses)
  if (/(what time|current time|time is it)/.test(lower)) {
    const now = new Date().toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
    return {
      reply: `It's currently ${now}.`,
      intent: "utility.time",
      nextState: state,
    };
  }

  if (/(joke|make me laugh)/.test(lower)) {
    return {
      reply:
        "Why do distributed systems engineers hate knock-knock jokes? Because you never know if the packet arrived in order.",
      intent: "fun.joke",
      nextState: state,
    };
  }

  if (/(who are you|what can you do|help)/.test(lower)) {
    return {
      reply:
        "I'm Buddy, CofoundX's startup copilot. Ask me about your company, market, customers, strategy, or next steps.",
      intent: "help",
      nextState: state,
    };
  }

  // Fallback
  const newAlarmCheck: BuddyAlarm | undefined = undefined;
  void newAlarmCheck;
  return {
    reply: `I heard "${cleaned}". I can help with your startup's strategy, market research, customers, and operations.`,
    intent: "fallback",
    nextState: state,
  };
}
