import type { DateKey } from '../store/types';

const pad = (n: number) => String(n).padStart(2, '0');

/** Local-time YYYY-MM-DD (never UTC — avoids the "wrong day after 9pm" bug). */
export const dateKey = (d: Date = new Date()): DateKey => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseKey = (k: DateKey) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

export const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

export const yesterdayKey = (from: Date = new Date()) => dateKey(addDays(from, -1));

/** ISO-8601 week key, e.g. 2026-W47. */
export function weekKey(d: Date = new Date()): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const wk = Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${pad(wk)}`;
}

export const monthKey = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

export const toMins = (s: string | null | undefined): number | null => {
  if (!s) return null;
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
};

export const nowMins = (d: Date = new Date()) => d.getHours() * 60 + d.getMinutes();

export const fmtMins = (m: number) => {
  const h = Math.floor(m / 60) % 24;
  const mn = m % 60;
  return `${h % 12 || 12}:${pad(mn)} ${h >= 12 ? 'PM' : 'AM'}`;
};

export const fmt12 = (t: string) => {
  const m = toMins(t);
  return m == null ? '' : fmtMins(m);
};

export const fmtDate = (ts: number | Date) =>
  new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
export const fmtShort = (ts: number | Date) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** Whole days from today until the given date (negative = overdue). */
export function daysUntil(k: DateKey, from: Date = new Date()): number {
  const a = parseKey(dateKey(from)).getTime();
  const b = parseKey(k).getTime();
  return Math.round((b - a) / 86400000);
}

export const daysBetween = (a: DateKey, b: DateKey) => Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 86400000);
