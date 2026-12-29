import { DEFAULT_REWARDS } from '../data/catalog';
import type { AppData, Chore } from './types';

const starterChores: Chore[] = [
  { id: 'ch1', name: 'Wash Dishes', emoji: '🍽️', color: '#FF6B35', freq: 'odd', days: [], time: '19:00', onceDate: null, remind: true, xp: 10 },
  { id: 'ch2', name: 'Take Out Trash', emoji: '🗑️', color: '#EF476F', freq: 'daily', days: [], time: '08:00', onceDate: null, remind: true, xp: 10 },
  { id: 'ch3', name: 'Laundry', emoji: '👕', color: '#9B5DE5', freq: 'custom', days: [1], time: '10:00', onceDate: null, remind: true, xp: 10 },
  { id: 'ch4', name: 'Vacuum', emoji: '🧹', color: '#118AB2', freq: 'weekends', days: [], time: '11:00', onceDate: null, remind: true, xp: 10 },
];

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export function defaultData(): AppData {
  return {
    version: 1,
    profile: {
      name: '',
      avatar: { style: 'lorelei', seed: Math.random().toString(36).slice(2, 8), backgroundColor: 'f2c14e', options: {} },
      theme: 'royal',
      ownedThemes: ['royal', 'sunny'],
      onboarded: false,
      notifAsked: false,
    },
    progress: { xp: 0, crowns: 0, streak: 0, lastCheckIn: null, redeemCount: 0, eggLevel: 1, freezes: 1, frozenDays: [], bestStreaks: {}, achievements: {} },
    ledger: [],
    days: {},
    chores: starterChores,
    choreDays: {},
    events: [],
    love: { custom: [], disabled: [], pinned: [], schedule: [], periodDone: {}, history: [] },
    growth: { feedback: [], moments: [], journal: [], tasks: [], promises: [], say: [], checkins: [] },
    pets: { list: [], pending: [], companion: null },
    rewards: DEFAULT_REWARDS.map((r) => ({ ...r })),
    reminders: {
      enabled: true,
      checkIn: { on: true, mode: 'notify', time: '08:00', days: ALL_DAYS, sound: 'chime', vibrate: true, snooze: 10 },
      reflection: { on: true, mode: 'notify', time: '21:00', days: ALL_DAYS, sound: 'gentle', vibrate: true, snooze: 15 },
      weekly: { on: true, mode: 'notify', weekday: 0, time: '19:00', days: [0], sound: 'bell', vibrate: true, snooze: 30 },
      streakSaver: { on: true, mode: 'notify', time: '20:30', days: ALL_DAYS, sound: 'chime', vibrate: true, snooze: 30 },
      chores: true,
      love: true,
      growth: true,
      events: true,
      other: { mode: 'notify', sound: 'default', vibrate: true, snooze: 10 },
      custom: [],
      sounds: [],
    },
  };
}

/** Fill in any keys missing from older or imported data. */
export function withDefaults(raw: Partial<AppData> | null | undefined): AppData {
  const d = defaultData();
  if (!raw || typeof raw !== 'object') return d;
  return {
    ...d,
    ...raw,
    version: 1,
    profile: { ...d.profile, ...raw.profile, avatar: { ...d.profile.avatar, ...raw.profile?.avatar } },
    progress: { ...d.progress, ...raw.progress },
    love: { ...d.love, ...raw.love },
    growth: { ...d.growth, ...raw.growth },
    pets: { ...d.pets, ...raw.pets, pending: Array.isArray(raw.pets?.pending) ? raw.pets!.pending : [] },
    reminders: {
      ...d.reminders,
      ...raw.reminders,
      checkIn: { ...d.reminders.checkIn, ...raw.reminders?.checkIn },
      reflection: { ...d.reminders.reflection, ...raw.reminders?.reflection },
      weekly: {
        ...d.reminders.weekly,
        ...raw.reminders?.weekly,
        // Older data stored a single weekday.
        days: raw.reminders?.weekly?.days ?? (raw.reminders?.weekly?.weekday != null ? [raw.reminders.weekly.weekday] : d.reminders.weekly.days),
      },
      other: { ...d.reminders.other, ...raw.reminders?.other },
      custom: raw.reminders?.custom ?? [],
      sounds: raw.reminders?.sounds ?? [],
      streakSaver: { ...d.reminders.streakSaver, ...raw.reminders?.streakSaver },
    },
    chores: raw.chores ?? d.chores,
    choreDays: raw.choreDays ?? {},
    events: raw.events ?? [],
    rewards: raw.rewards ?? d.rewards,
    ledger: raw.ledger ?? [],
    days: raw.days ?? {},
  };
}
