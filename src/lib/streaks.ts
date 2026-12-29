// Streaks — computed from history, so they're always correct (no counters to drift).
import type { AppData, DateKey } from '../store/types';
import { addDays, dateKey, parseKey } from './dates';
import { choresOn } from './rules';

export type StreakId = 'checkin' | 'chores' | 'love' | 'reflect';
export type DayStatus = 'done' | 'missed' | 'rest' | 'frozen' | 'pending' | 'before';

export const STREAKS: { id: StreakId; icon: string; label: string; rule: string }[] = [
  { id: 'checkin', icon: '🔥', label: 'Check-in', rule: 'Check in every day' },
  { id: 'chores', icon: '🧹', label: 'Chores', rule: 'Finish all of the day’s chores (days with no chores don’t count against you)' },
  { id: 'love', icon: '💕', label: 'Acts of love', rule: 'Do at least one act of love or pinned habit' },
  { id: 'reflect', icon: '📓', label: 'Reflection', rule: 'Write a reflection or log a good moment' },
];

export const MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365];
/** Crown bonus for reaching a milestone. */
export const milestoneBonus = (n: number) => Math.min(100, 10 + n * 2);

export const FREEZE_COST = 60;
export const MAX_FREEZES = 3;

/** First day the app has any record of — earlier days never break a streak. */
export function firstDay(d: AppData): DateKey | null {
  const keys = [...Object.keys(d.days), ...d.growth.journal.map((j) => j.date), ...d.growth.moments.map((m) => dateKey(new Date(m.ts)))];
  return keys.length ? keys.sort()[0] : null;
}

function satisfied(d: AppData, id: StreakId, k: DateKey): boolean | null {
  const day = d.days[k];
  switch (id) {
    case 'checkin':
      return !!day?.checkedIn;
    case 'love':
      return !!day && Object.keys(day.done).some((key) => day.done[key] && (key.startsWith('love:') || key.startsWith('pin:')));
    case 'reflect':
      return d.growth.journal.some((j) => j.date === k) || d.growth.moments.some((m) => dateKey(new Date(m.ts)) === k);
    case 'chores': {
      const list = choresOn(d.chores, d.choreDays, parseKey(k));
      if (!list.length) return null; // rest day
      return list.every((x) => day?.done[`chore:${x.chore.id}`]);
    }
  }
}

export function dayStatus(d: AppData, id: StreakId, k: DateKey, today: DateKey = dateKey(), first: DateKey | null = firstDay(d)): DayStatus {
  if (!first || k < first) return 'before';
  const s = satisfied(d, id, k);
  if (s === true) return 'done';
  if (s === null) return 'rest';
  if (d.progress.frozenDays.includes(k)) return 'frozen';
  return k === today ? 'pending' : 'missed';
}

export interface StreakInfo {
  id: StreakId;
  current: number;
  todayDone: boolean;
  /** first day of the current run (for one-time milestone rewards) */
  runStart: DateKey | null;
  best: number;
  /** last 14 days, oldest first */
  history: { k: DateKey; s: DayStatus }[];
}

export function computeStreak(d: AppData, id: StreakId, now: Date = new Date()): StreakInfo {
  const today = dateKey(now);
  const first = firstDay(d);
  // Current run: walk back from today; today only counts once it's done.
  let current = 0;
  let runStart: DateKey | null = null;
  const todayS = dayStatus(d, id, today, today, first);
  for (let i = todayS === 'done' ? 0 : 1; i < 800; i++) {
    const k = dateKey(addDays(now, -i));
    const s = dayStatus(d, id, k, today, first);
    if (s === 'done') {
      current++;
      runStart = k;
    } else if (s === 'rest' || s === 'frozen') continue; // pass through without counting
    else break;
  }
  // Best run over the whole history we still have.
  let best = 0;
  let run = 0;
  if (first) {
    for (let t = parseKey(first); dateKey(t) <= today; t = addDays(t, 1)) {
      const s = dayStatus(d, id, dateKey(t), today, first);
      if (s === 'done') best = Math.max(best, ++run);
      else if (s === 'missed') run = 0;
    }
  }
  best = Math.max(best, current, d.progress.bestStreaks[id] ?? 0);
  const history = Array.from({ length: 14 }, (_, i) => {
    const k = dateKey(addDays(now, i - 13));
    return { k, s: dayStatus(d, id, k, today, first) };
  });
  return { id, current, todayDone: todayS === 'done', runStart, best, history };
}

export const allStreaks = (d: AppData, now = new Date()) => STREAKS.map((s) => computeStreak(d, s.id, now));

/**
 * Days that would break the check-in streak and can be covered by freezes:
 * consecutive missed days ending yesterday, only if a streak existed before them.
 */
export function daysToFreeze(d: AppData, now: Date = new Date()): DateKey[] {
  if (d.progress.freezes <= 0) return [];
  const today = dateKey(now);
  const first = firstDay(d);
  const gap: DateKey[] = [];
  for (let i = 1; i <= MAX_FREEZES + 1; i++) {
    const k = dateKey(addDays(now, -i));
    const s = dayStatus(d, 'checkin', k, today, first);
    if (s === 'missed') gap.push(k);
    else {
      // Only worth freezing if the day before the gap was part of a streak.
      return s === 'done' && gap.length <= d.progress.freezes ? gap : [];
    }
  }
  return [];
}
