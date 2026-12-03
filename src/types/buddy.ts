export type BuddyVoiceState = "idle" | "listening" | "thinking" | "speaking" | "error";

export type BuddyTab =
  | "hub"
  | "campaigns"
  | "automations"
  | "devices"
  | "timers"
  | "routines"
  | "history";

export interface BuddyDevice {
  id: string;
  name: string;
  room: string;
  type: "light" | "thermostat" | "lock" | "plug" | "speaker";
  isOn: boolean;
  brightness?: number; // 0-100 for lights
  temperatureF?: number; // for thermostat
  locked?: boolean; // for locks
}

export interface BuddyTimer {
  id: string;
  label: string;
  durationSec: number;
  remainingSec: number;
  running: boolean;
  finished: boolean;
}

export interface BuddyAlarm {
  id: string;
  time: string; // e.g. "07:00"
  period: "AM" | "PM";
  label: string;
  days: string;
  enabled: boolean;
}

export interface BuddyListItem {
  id: string;
  text: string;
  kind: "shopping" | "reminder";
  done: boolean;
  dueLabel?: string;
}

export interface BuddyTrack {
  id: string;
  title: string;
  artist: string;
  station: string;
  durationSec: number;
  accentColor: string;
}

export interface BuddyRoutine {
  id: string;
  name: string;
  triggerPhrase: string;
  description: string;
  actionsSummary: string[];
  accent: "cyan" | "indigo" | "amber" | "emerald";
}

export interface BuddyTurn {
  id: string;
  speaker: "user" | "buddy";
  text: string;
  intent?: string;
  timestamp: string;
  cardSummary?: string;
  providerUsed?: string;
  modelUsed?: string;
  suggestedFollowUp?: string;
  suggestedAgentCommand?: string;
  citationTitles?: string[];
}

export interface BuddyHubState {
  devices: BuddyDevice[];
  timers: BuddyTimer[];
  alarms: BuddyAlarm[];
  listItems: BuddyListItem[];
  currentTrackIndex: number;
  isPlayingMusic: boolean;
  musicProgressSec: number;
  volume: number;
  voiceReplyEnabled: boolean;
  wakeWordEnabled: boolean;
  turns: BuddyTurn[];
}
