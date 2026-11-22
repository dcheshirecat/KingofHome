// Pure scheduling / game rules, carried over from the original apps and unit-tested.
import { DAY_NAMES } from '../data/catalog';
import type { AppData, CalEvent, Chore, ChoreDay, DateKey, GrowthTask, JournalEntry, PinnedTask, ScheduleItem } from '../store/types';
import { addDays, dateKey, daysUntil, monthKey, parseKey, toMins, weekKey } from './dates';

// ── Chores ──────────────────────────────────────────────────────────────────
export function choreDueOn(c: Chore, date: Date): boolean {
  const dow = date.getDay();
  switch (c.freq) {
    case 'daily':
      return true;
    case 'weekdays':
      return dow >= 1 && dow <= 5;
    case 'weekends':
      return dow === 0 || dow === 6;
    case 'odd':
      return [0, 2, 4, 6].includes(dow);
    case 'even':
      return [1, 3, 5].includes(dow);
    case 'custom':
      return c.days.includes(dow);
    case 'once':
      return !!c.onceDate && c.onceDate === dateKey(date);
  }
}

export function choreFreqLabel(c: Chore): string {
  switch (c.freq) {
    case 'daily':
      return 'Every day';
    case 'weekdays':
      return 'Weekdays';
    case 'weekends':
      return 'Weekends';
    case 'odd':
      return 'Sun · Tue · Thu · Sat';
    case 'even':
      return 'Mon · Wed · Fri';
    case 'custom':
      return [...c.days].sort().map((d) => DAY_NAMES[d]).join(' · ') || 'No days';
    case 'once':
      return c.onceDate ? '📅 ' + parseKey(c.onceDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'One time';
  }
}

export interface DayChore {
  chore: Chore;
  extra: boolean; // added just for this day
}

/** Chores for a date: the regular schedule, minus skips, plus extras added for that day. */
export function choresOn(chores: Chore[], days: Record<DateKey, ChoreDay>, date: Date): DayChore[] {
  const o = days[dateKey(date)];
  const skip = new Set(o?.skip ?? []);
  const out: DayChore[] = chores.filter((c) => choreDueOn(c, date) && !skip.has(c.id)).map((chore) => ({ chore, extra: false }));
  for (const id of o?.add ?? []) {
    const c = chores.find((x) => x.id === id);
    if (c && !out.some((x) => x.chore.id === id)) out.push({ chore: c, extra: true });
  }
  return out;
}

/** Regular chores that were skipped on a date (so they can be restored). */
export function skippedOn(chores: Chore[], days: Record<DateKey, ChoreDay>, date: Date): Chore[] {
  const skip = new Set(days[dateKey(date)]?.skip ?? []);
  return chores.filter((c) => skip.has(c.id) && choreDueOn(c, date));
}

// ── Calendar events ─────────────────────────────────────────────────────────
export function eventOn(e: CalEvent, date: Date): boolean {
  const k = dateKey(date);
  if (k < e.date) return false;
  if (e.repeat === 'none') return k === e.date;
  const start = parseKey(e.date);
  if (e.repeat === 'weekly') return start.getDay() === date.getDay();
  // Monthly on the 31st falls on the last day of shorter months.
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const dom = Math.min(start.getDate(), lastDay);
  if (e.repeat === 'monthly') return date.getDate() === dom;
  return date.getMonth() === start.getMonth() && date.getDate() === dom; // yearly
}

export const eventsOn = (events: CalEvent[], date: Date) =>
  events.filter((e) => eventOn(e, date)).sort((a, b) => (a.time || '00:00').localeCompare(b.time || '00:00'));

export const eventDone = (e: CalEvent, date: Date) => e.doneDates.includes(dateKey(date));

/** A one-time event more than a year old can be dropped. */
export const isExpiredEvent = (e: CalEvent, today: DateKey) => e.repeat === 'none' && daysUntil(e.date, parseKey(today)) < -365;

/** One-off chores whose date has passed are dropped automatically. */
export const isExpiredChore = (c: Chore, today: DateKey) => c.freq === 'once' && !!c.onceDate && c.onceDate < today;

// ── Love: pinned & schedule ─────────────────────────────────────────────────
export function pinnedShowsToday(t: PinnedTask, periodDone: Record<string, string>, now = new Date()): boolean {
  if (t.frequency === 'weekly') return periodDone[t.id] !== weekKey(now);
  if (t.frequency === 'monthly') return periodDone[t.id] !== monthKey(now);
  return true;
}

export function scheduleActiveOn(item: ScheduleItem, date: Date): boolean {
  if (item.scheduleType === 'date' && item.date) {
    if (item.repeat === 'weekly') return parseKey(item.date).getDay() === date.getDay() && dateKey(date) >= item.date;
    return item.date === dateKey(date);
  }
  return item.days.includes(date.getDay());
}

export const isExpiredSchedule = (s: ScheduleItem, today: DateKey) =>
  s.scheduleType === 'date' && s.repeat === 'none' && !!s.date && s.date < today;

export function scheduleLabel(item: ScheduleItem): string {
  if (item.scheduleType === 'date' && item.date) {
    const d = parseKey(item.date);
    const ds = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return item.repeat === 'weekly' ? `📅 Weekly from ${ds} · ${DAY_NAMES[d.getDay()]}s` : `📅 ${ds} (one-time)`;
  }
  return `📅 Every ${[...item.days].sort((a, b) => a - b).map((d) => DAY_NAMES[d]).join(', ')}`;
}

// ── Love: time-slot planner ─────────────────────────────────────────────────
export interface Slot {
  start: number;
  end: number;
}

export function busySlots(items: ScheduleItem[], date: Date): Slot[] {
  return items
    .filter((s) => scheduleActiveOn(s, date) && s.timeFrom && s.timeTo)
    .map((s) => ({ start: toMins(s.timeFrom)!, end: toMins(s.timeTo)! }))
    .sort((a, b) => a.start - b.start);
}

/** First free 2-hour window between 7:00 and 22:00 that avoids busy blocks. */
export function findFreeWindow(busy: Slot[], dayStart = 420, dayEnd = 1320, win = 120): Slot | null {
  const merged: Slot[] = [];
  for (const s of [...busy].sort((a, b) => a.start - b.start)) {
    const last = merged[merged.length - 1];
    if (last && s.start <= last.end) last.end = Math.max(last.end, s.end);
    else merged.push({ ...s });
  }
  let cursor = dayStart;
  for (const b of merged) {
    if (b.start > dayEnd) break;
    if (b.end <= dayStart) continue;
    if (b.start - cursor >= win) return { start: cursor, end: cursor + win };
    cursor = Math.max(cursor, b.end);
  }
  if (dayEnd - cursor >= win) return { start: cursor, end: cursor + win };
  return null;
}

/** Pick love tasks: favour ones not done in the last week, and mix categories. */
export function pickLoveIds(
  pool: { id: string; cat: string }[],
  history: { id: string; date: DateKey }[],
  count: number,
  exclude: string[] = [],
  rand: () => number = Math.random,
  today: Date = new Date(),
): string[] {
  const ex = new Set(exclude);
  const cutoff = dateKey(addDays(today, -7));
  const recent = new Set(history.filter((h) => h.date >= cutoff).map((h) => h.id));
  const avail = pool.filter((t) => !ex.has(t.id));
  const shuffle = <T,>(a: T[]) => a.map((v) => [rand(), v] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const ordered = [...shuffle(avail.filter((t) => !recent.has(t.id))), ...shuffle(avail.filter((t) => recent.has(t.id)))];
  const picked: typeof ordered = [];
  // First pass: one per category for variety.
  for (const t of ordered) {
    if (picked.length >= count) break;
    if (!picked.some((p) => p.cat === t.cat)) picked.push(t);
  }
  for (const t of ordered) {
    if (picked.length >= count) break;
    if (!picked.includes(t)) picked.push(t);
  }
  return picked.map((t) => t.id);
}

// ── Levels ──────────────────────────────────────────────────────────────────
export const LEVEL_NAMES = [
  'Squire of the House',
  'Getting Warmer',
  'Solid Effort',
  'Knight of Chores',
  'Great Partner',
  'Duke of Domestic Bliss',
  'Prince Charming',
  'King of Home 👑',
];

export function levelInfo(total: number) {
  let lvl = 1;
  let needed = 200;
  let cum = 0;
  while (cum + needed <= total) {
    cum += needed;
    lvl++;
    needed += 100;
  }
  const progress = total - cum;
  return { lvl, needed, progress, pct: Math.round((progress / needed) * 100), name: LEVEL_NAMES[Math.min(lvl - 1, LEVEL_NAMES.length - 1)] };
}

// ── Growth helpers ──────────────────────────────────────────────────────────
export function journalStreak(journal: JournalEntry[], today: Date = new Date()): number {
  const dates = new Set(journal.map((j) => j.date));
  let s = 0;
  let cur = today;
  // A streak still counts if today's reflection hasn't happened yet.
  if (!dates.has(dateKey(cur))) cur = addDays(cur, -1);
  while (dates.has(dateKey(cur))) {
    s++;
    cur = addDays(cur, -1);
  }
  return s;
}

export function taskDueState(t: GrowthTask, now = new Date()): 'overdue' | 'today' | 'soon' | 'later' | 'none' {
  if (!t.due) return 'none';
  const d = daysUntil(t.due, now);
  if (d < 0) return 'overdue';
  if (d === 0) return 'today';
  if (d <= 3) return 'soon';
  return 'later';
}

export function weeklyCheckInDue(data: AppData, now = new Date()): boolean {
  const last = data.growth.checkins.at(-1);
  if (!data.growth.promises.length) return false;
  if (!last) return true;
  return daysUntil(last.date, now) <= -7;
}
