// ─────────────────────────────────────────────────────────────────────────────
// King of Home — persisted data model.
// Everything lives in ONE document (AppData) so it can be backed up, restored,
// and later synced as a unit.
// ─────────────────────────────────────────────────────────────────────────────

export type DateKey = string; // YYYY-MM-DD in local time

// ── Chores (from Chore Champion) ────────────────────────────────────────────
export type ChoreFreq =
  | 'daily'
  | 'weekdays'
  | 'weekends'
  | 'odd' // Sun · Tue · Thu · Sat
  | 'even' // Mon · Wed · Fri
  | 'custom' // specific weekdays
  | 'once';

export interface Chore {
  id: string;
  name: string;
  emoji: string;
  color: string;
  freq: ChoreFreq;
  days: number[]; // 0=Sun … 6=Sat, used by 'custom'
  time: string; // HH:MM, '' for no time
  onceDate: DateKey | null;
  remind: boolean;
  xp: number;
}

// ── Acts of Love (from Good Partner) ────────────────────────────────────────
export type LoveCat = 'service' | 'plan' | 'custom';
export interface LoveTask {
  id: string;
  em: string;
  title: string;
  time: string; // free-text hint
  pts: number;
  cat: LoveCat;
  color: string;
  dot: string;
}

export type PinnedFreq = 'daily' | 'weekly' | 'monthly';
export interface PinnedTask {
  id: string;
  em: string;
  title: string;
  time: string;
  pts: number; // earns half of this
  frequency: PinnedFreq;
  remindAt: string; // HH:MM or ''
}

export interface ScheduleItem {
  id: string;
  em: string;
  title: string;
  timeFrom: string;
  timeTo: string;
  scheduleType: 'days' | 'date';
  days: number[];
  date: DateKey | null;
  repeat: 'none' | 'weekly';
}

export interface TodayLoveSlot {
  id: string;
  startMin: number | null;
  endMin: number | null;
}

// ── Growth (from Echo) ──────────────────────────────────────────────────────
export interface Occurrence {
  ts: number;
  note: string;
}
export interface Feedback {
  id: string;
  text: string;
  category: string;
  occurrences: Occurrence[];
  practiceReminder: boolean;
  practiceTime: string;
}
export interface GoodMoment {
  id: string;
  text: string;
  mood: string;
  category: string | null;
  ts: number;
}
export interface JournalEntry {
  id: string;
  feedbackId: string;
  stars: number;
  mood: string;
  note: string;
  date: DateKey;
  ts: number;
}
export type Urgency = 'critical' | 'high' | 'medium' | 'low';
export interface GrowthTask {
  id: string;
  text: string;
  urgency: Urgency;
  due: DateKey | '';
  notif: boolean;
  notifTime: string;
  linkedFeedback: string | null;
  done: boolean;
  doneAt: number | null;
  createdAt: number;
}
export interface Promise_ {
  id: string;
  text: string;
  section: string;
  createdAt: number;
}
export interface SayDraft {
  id: string;
  topic: string;
  tone: 'calm' | 'loving' | 'direct';
  draft: string;
  linkedFeedback: string | null;
  ts: number;
}
export interface CheckIn {
  id: string;
  date: DateKey;
  answers: string[];
  ts: number;
}

// ── Rewards, pets, avatar ───────────────────────────────────────────────────
export interface Pet {
  id: string;
  speciesId: string;
  name: string;
  rarity: 1 | 2 | 3 | 4;
  level: number; // player level when hatched
  hatchedOn: DateKey;
  accessory: string;
  habitat: string;
  hue: number;
  bond: number; // grows as you complete things while it's your companion
}

export interface PendingHatch {
  speciesId: string;
  rarity: 1 | 2 | 3 | 4;
  level: number;
}

export interface Reward {
  id: string;
  em: string;
  title: string;
  desc: string;
  cost: number;
}

export interface AvatarConfig {
  style: string;
  seed: string;
  backgroundColor: string;
  options: Record<string, string>; // per-style variant picks
}

/** One XP/crown-earning event. Keys are unique per day (or per item) so an
 *  action can be undone and its reward taken back exactly. */
export interface LedgerEntry {
  key: string;
  date: DateKey;
  xp: number;
  label: string;
  ts: number;
}

/** A built-in sound id, or the on-device path of one of your own sounds. */
export type SoundId = 'default' | 'chime' | 'bell' | 'birds' | 'gentle' | 'alarm' | 'silent' | (string & {});
/** notify: normal notification, sound once · ring: full-screen, rings until dismissed · cover: full-screen, silent. */
export type AlarmMode = 'notify' | 'ring' | 'cover';

/** Alarm-clock style settings shared by built-in reminders and your own alarms. */
export interface AlarmSettings {
  on: boolean;
  mode: AlarmMode;
  time: string; // HH:MM
  days: number[]; // weekdays it rings on (0 = Sun); empty on a custom alarm = one-time
  sound: SoundId;
  vibrate: boolean;
  snooze: number; // minutes, 0 = no snooze button
}

export interface CustomAlarm extends AlarmSettings {
  id: string;
  emoji: string;
  label: string;
  message: string;
  date: DateKey | null; // for one-time alarms
  createdAt: number;
}

export interface ReminderSettings {
  enabled: boolean;
  checkIn: AlarmSettings;
  reflection: AlarmSettings;
  weekly: AlarmSettings & { weekday: number }; // weekday kept for older data
  streakSaver: AlarmSettings;
  chores: boolean;
  love: boolean;
  growth: boolean;
  events: boolean;
  /** Sound/vibration/snooze for chore, calendar, habit and growth reminders. */
  other: { mode: AlarmMode; sound: SoundId; vibrate: boolean; snooze: number };
  custom: CustomAlarm[];
  sounds: { name: string; path: string }[]; // your own sounds, copied onto the app
}

// ── Calendar (day overrides + planned events) ──────────────────────────────
/** Per-day changes to the regular chore schedule. */
export interface ChoreDay {
  skip: string[]; // chore ids NOT done on this day
  add: string[]; // chore ids done on this day as an extra
}

export type EventKind = 'event' | 'task';
export type EventRepeat = 'none' | 'weekly' | 'monthly' | 'yearly';
/** Reminder offset in minutes before the start (for all-day items: before 9:00). -1 = none. */
export type EventRemind = -1 | 0 | 30 | 60 | 1440;

export interface CalEvent {
  id: string;
  kind: EventKind; // 'task' can be ticked off for crowns
  emoji: string;
  title: string;
  date: DateKey;
  time: string; // '' = all day
  endTime: string;
  repeat: EventRepeat;
  notes: string;
  color: string;
  remind: EventRemind;
  doneDates: DateKey[]; // tasks: which occurrences are done
  createdAt: number;
}

export interface AppData {
  version: 1;
  profile: {
    name: string;
    avatar: AvatarConfig;
    theme: string;
    ownedThemes: string[];
    onboarded: boolean;
    notifAsked: boolean; // we've asked about notifications once
  };
  progress: {
    xp: number; // lifetime, drives level
    crowns: number; // spendable
    streak: number;
    lastCheckIn: DateKey | null;
    redeemCount: number;
    eggLevel: number; // highest level that has already granted an egg
    freezes: number; // streak freezes in stock
    frozenDays: DateKey[]; // days covered by a freeze
    bestStreaks: Record<string, number>;
    achievements: Record<string, number>; // id → unlocked ts
  };
  ledger: LedgerEntry[]; // recent awards (capped)
  /** Per-day completion state: date → completion key → true. */
  days: Record<DateKey, { checkedIn?: boolean; done: Record<string, boolean>; late: Record<string, boolean>; love: TodayLoveSlot[] }>;
  chores: Chore[];
  choreDays: Record<DateKey, ChoreDay>;
  events: CalEvent[];
  love: {
    custom: LoveTask[];
    disabled: string[];
    pinned: PinnedTask[];
    schedule: ScheduleItem[];
    periodDone: Record<string, string>; // pinned id → week/month key
    history: { id: string; date: DateKey }[];
  };
  growth: {
    feedback: Feedback[];
    moments: GoodMoment[];
    journal: JournalEntry[];
    tasks: GrowthTask[];
    promises: Promise_[];
    say: SayDraft[];
    checkins: CheckIn[];
  };
  pets: {
    list: Pet[];
    pending: PendingHatch[]; // eggs waiting to hatch (one per level-up)
    companion: string | null;
  };
  rewards: Reward[];
  reminders: ReminderSettings;
}
