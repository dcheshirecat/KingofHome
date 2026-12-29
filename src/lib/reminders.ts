// Unified reminders: every notification in the app is derived from AppData and handed to
// the native alarm engine (AlarmPlugin.java), so they fire even when the app is closed,
// survive reboots, and can ring until dismissed, cover the screen quietly, or use your MP3s.
import { LocalNotifications } from '@capacitor/local-notifications';
import type { AlarmSettings, AppData } from '../store/types';
import { KohAlarm, nativeAlarms, type AlarmAction, type NativeAlarm } from './alarmNative';
import { addDays, dateKey, parseKey, toMins } from './dates';
import { choresOn, eventDone, eventsOn } from './rules';
import { computeStreak } from './streaks';

const CHORE_HORIZON_DAYS = 21;
const EVENT_HORIZON_DAYS = 60;
const DAILY_HORIZON_DAYS = 14;
/** Android caps alarms per app (~500 on some phones); keep well under it. */
const MAX_ALARMS = 400;

type Style = Pick<AlarmSettings, 'mode' | 'sound' | 'vibrate' | 'snooze'>;

export interface PlannedReminder {
  key: string; // stable identity, hashed into a numeric id
  group: 'Alarms' | 'Daily' | 'Chores' | 'Calendar' | 'Acts of Love' | 'Growth';
  title: string;
  body: string;
  emoji: string;
  at: Date;
  label: string;
  style: Style;
  actionLabel: string;
  action: AlarmAction;
}

const hm = (t: string) => {
  const m = toMins(t) ?? 480;
  return { hour: Math.floor(m / 60), minute: m % 60 };
};
export const timeLabel = (t: string) => {
  const { hour, minute } = hm(t);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
};
const at = (day: Date, t: string) => {
  const { hour, minute } = hm(t);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
};
const dayLabel = (day: Date, t: string) => `${day.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · ${timeLabel(t)}`;
const style = (s: Style): Style => ({ mode: s.mode, sound: s.sound, vibrate: s.vibrate, snooze: s.snooze });

/** Build the full list of reminders the current data asks for. Pure — unit-tested. */
export function planReminders(d: AppData, now = new Date()): PlannedReminder[] {
  const r = d.reminders;
  if (!r.enabled) return [];
  const out: PlannedReminder[] = [];
  const other = style(r.other);
  const today = dateKey(now);

  // Built-in daily alarms: one per day (next 2 weeks) so today's is dropped once you've done it.
  const streak = computeStreak(d, 'checkin', now);
  const reflectStreak = computeStreak(d, 'reflect', now);
  for (let i = 0; i < DAILY_HORIZON_DAYS; i++) {
    const day = addDays(now, i);
    const k = dateKey(day);
    const dow = day.getDay();
    const isToday = k === today;
    const rec = d.days[k];

    const ci = at(day, r.checkIn.time);
    if (r.checkIn.on && r.checkIn.days.includes(dow) && ci > now && !(isToday && rec?.checkedIn)) {
      const n = isToday ? streak.current : streak.current + i;
      out.push({ key: `daily:checkin:${k}`, group: 'Daily', emoji: '👑', title: 'Good morning!', body: n > 0 ? `Check in to keep your ${n}-day streak going 🔥` : 'Check in to get today’s acts of love and start a streak 🔥', at: ci, label: dayLabel(day, r.checkIn.time), style: style(r.checkIn), actionLabel: '✓ Check in', action: { kind: 'checkin' } });
    }

    const reflectedToday = isToday && reflectStreak.todayDone;
    const rf = at(day, r.reflection.time);
    if (r.reflection.on && r.reflection.days.includes(dow) && rf > now && !reflectedToday) {
      out.push({ key: `daily:reflect:${k}`, group: 'Daily', emoji: '📓', title: 'Evening reflection', body: 'Two minutes: how did today go? Reflect or log a good moment.', at: rf, label: dayLabel(day, r.reflection.time), style: style(r.reflection), actionLabel: '✏️ Reflect', action: { kind: 'open', tab: 'growth', sub: 'journal' } });
    }

    const ss = at(day, r.streakSaver.time);
    if (r.streakSaver.on && r.streakSaver.days.includes(dow) && ss > now) {
      let title = 'Keep your streaks alive';
      let body = 'A quick look before bed: chores, an act of love and a reflection.';
      let skip = false;
      if (isToday) {
        const left: string[] = [];
        if (!rec?.checkedIn) left.push('check in');
        const chores = choresOn(d.chores, d.choreDays, day).filter((x) => !rec?.done[`chore:${x.chore.id}`]);
        if (chores.length) left.push(`${chores.length} chore${chores.length > 1 ? 's' : ''}`);
        if (!computeStreak(d, 'love', now).todayDone) left.push('an act of love');
        if (!reflectedToday) left.push('a reflection');
        skip = !left.length;
        if (streak.current > 0 && !rec?.checkedIn) title = `Your ${streak.current}-day streak ends at midnight`;
        body = `Still to do today: ${left.join(', ')}.`;
      }
      if (!skip) out.push({ key: `daily:saver:${k}`, group: 'Daily', emoji: '🔥', title, body, at: ss, label: dayLabel(day, r.streakSaver.time), style: style(r.streakSaver), actionLabel: 'Open', action: { kind: 'open', tab: 'today' } });
    }

    const wk = at(day, r.weekly.time);
    if (r.weekly.on && r.weekly.days.includes(dow) && wk > now) {
      out.push({ key: `daily:weekly:${k}`, group: 'Daily', emoji: '📋', title: 'Weekly check-in', body: 'How did you do with your promises this week?', at: wk, label: dayLabel(day, r.weekly.time), style: style(r.weekly), actionLabel: 'Start check-in', action: { kind: 'open', tab: 'growth', sub: 'contract' } });
    }

    // ⏰ Your own alarms (repeating)
    for (const a of r.custom) {
      if (!a.on || !a.days.length || !a.days.includes(dow)) continue;
      const t = at(day, a.time);
      if (t > now) out.push({ key: `alarm:${a.id}:${k}`, group: 'Alarms', emoji: a.emoji, title: a.label || 'Alarm', body: a.message, at: t, label: dayLabel(day, a.time), style: style(a), actionLabel: '', action: { kind: 'open', tab: 'today' } });
    }
  }
  // ⏰ Your own alarms (one-time)
  for (const a of r.custom) {
    if (!a.on || a.days.length || !a.date) continue;
    const t = at(parseKey(a.date), a.time);
    if (t > now) out.push({ key: `alarm:${a.id}:${a.date}`, group: 'Alarms', emoji: a.emoji, title: a.label || 'Alarm', body: a.message, at: t, label: dayLabel(parseKey(a.date), a.time), style: style(a), actionLabel: '', action: { kind: 'open', tab: 'today' } });
  }

  if (r.chores) {
    // One alarm per actual occurrence (respects skipped, moved and extra chores).
    for (let i = 0; i < CHORE_HORIZON_DAYS; i++) {
      const day = addDays(now, i);
      const k = dateKey(day);
      for (const { chore: c } of choresOn(d.chores, d.choreDays, day)) {
        if (!c.remind || !c.time) continue;
        const t = at(day, c.time);
        if (t <= now || d.days[k]?.done[`chore:${c.id}`]) continue;
        out.push({ key: `chore:${c.id}:${k}`, group: 'Chores', emoji: c.emoji, title: c.name, body: `Time to: ${c.name}!`, at: t, label: dayLabel(day, c.time), style: other, actionLabel: '✓ Done', action: { kind: 'chore', id: c.id, date: k } });
      }
    }
  }

  if (r.events) {
    for (let i = 0; i < EVENT_HORIZON_DAYS; i++) {
      const day = addDays(now, i);
      const k = dateKey(day);
      for (const e of eventsOn(d.events, day)) {
        if (e.remind < 0 || eventDone(e, day)) continue;
        const t = at(day, e.time || '09:00');
        t.setMinutes(t.getMinutes() - e.remind);
        if (t <= now) continue;
        const when = e.time ? `at ${timeLabel(e.time)}` : 'today';
        const lead = e.remind === 0 ? when : e.remind === 1440 ? 'tomorrow' : `in ${e.remind === 60 ? '1 hour' : '30 min'}`;
        const body = e.notes ? `${lead} · ${e.notes.slice(0, 80)}` : lead[0].toUpperCase() + lead.slice(1);
        out.push({ key: `event:${e.id}:${k}`, group: 'Calendar', emoji: e.emoji, title: e.title, body, at: t, label: `${day.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · ${e.time ? timeLabel(e.time) : 'all day'}`, style: other, actionLabel: e.kind === 'task' ? '✓ Done' : 'Open', action: e.kind === 'task' ? { kind: 'event', id: e.id, date: k } : { kind: 'open', tab: 'chores', sub: 'cal' } });
      }
    }
  }

  for (let i = 0; i < DAILY_HORIZON_DAYS; i++) {
    const day = addDays(now, i);
    const k = dateKey(day);
    if (r.love)
      for (const p of d.love.pinned) {
        if (!p.remindAt) continue;
        const t = at(day, p.remindAt);
        if (t > now && !d.days[k]?.done[`pin:${p.id}`]) out.push({ key: `pin:${p.id}:${k}`, group: 'Acts of Love', emoji: p.em, title: p.title, body: 'One of your pinned habits is waiting.', at: t, label: dayLabel(day, p.remindAt), style: other, actionLabel: 'Open', action: { kind: 'open', tab: 'today' } });
      }
    if (r.growth)
      for (const f of d.growth.feedback) {
        if (!f.practiceReminder || !f.practiceTime) continue;
        const t = at(day, f.practiceTime);
        if (t > now) out.push({ key: `practice:${f.id}:${k}`, group: 'Growth', emoji: '🌀', title: 'Practice reminder', body: `Work on: ${f.text.slice(0, 80)}`, at: t, label: dayLabel(day, f.practiceTime), style: other, actionLabel: 'Open', action: { kind: 'open', tab: 'growth', sub: 'feedback' } });
      }
  }
  if (r.growth)
    for (const t of d.growth.tasks) {
      if (t.done || !t.notif || !t.due || !t.notifTime) continue;
      const when = at(parseKey(t.due), t.notifTime);
      if (when > now) out.push({ key: `task:${t.id}`, group: 'Growth', emoji: '✅', title: 'Task reminder', body: t.text.slice(0, 100), at: when, label: `${t.due} · ${timeLabel(t.notifTime)}`, style: other, actionLabel: 'Open', action: { kind: 'open', tab: 'growth', sub: 'tasks' } });
    }

  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_ALARMS);
}

/** Stable positive id per key (kept below the native snooze/test id ranges). */
export function notifId(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1_900_000_000) + 1;
}

export const toNative = (p: PlannedReminder): NativeAlarm => ({
  id: notifId(p.key),
  at: p.at.getTime(),
  title: p.title,
  body: p.body,
  emoji: p.emoji,
  ...p.style,
  actionLabel: p.actionLabel,
  action: p.action,
});

export const remindersSupported = () => nativeAlarms();

export async function notificationPermission(): Promise<'granted' | 'denied' | 'prompt'> {
  if (!remindersSupported()) return 'denied';
  const s = await LocalNotifications.checkPermissions();
  return s.display === 'granted' ? 'granted' : s.display === 'denied' ? 'denied' : 'prompt';
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!remindersSupported()) return false;
  const s = await LocalNotifications.requestPermissions();
  return s.display === 'granted';
}

let lastSig = '';
let legacyCleared = false;

/** Forget the last sync so the next one reschedules everything (e.g. right after permission is granted). */
export const resetReminderSync = () => void (lastSig = '');

/** Ask Android for permission, then schedule everything straight away. */
export async function enableReminders(d: AppData): Promise<boolean> {
  const ok = await requestNotificationPermission();
  if (ok) {
    resetReminderSync();
    await syncReminders(d);
  }
  return ok;
}

/** Hand the current plan to the native alarm engine (replacing what it had). */
export async function syncReminders(d: AppData): Promise<number> {
  if (!remindersSupported()) return 0;
  const alarms = planReminders(d).map(toNative);
  const sig = JSON.stringify(alarms);
  if (sig === lastSig) return alarms.length;
  try {
    if ((await notificationPermission()) !== 'granted') return 0;
    if (!legacyCleared) {
      // Builds before the alarm engine used the notifications plugin: clear those once.
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
      legacyCleared = true;
    }
    await KohAlarm.schedule({ alarms });
    lastSig = sig;
    return alarms.length;
  } catch (e) {
    console.warn('Reminder sync failed', e);
    return 0;
  }
}

export interface AlarmStatus {
  exact: boolean;
  fullScreen: boolean;
}
export async function alarmStatus(): Promise<AlarmStatus | null> {
  if (!remindersSupported()) return null;
  try {
    return await KohAlarm.status();
  } catch {
    return null;
  }
}

/** Fire an alarm in ~5 seconds with these settings, so you can see/hear it. */
export async function testAlarm(s: Style, title = 'Test alarm', emoji = '⏰'): Promise<boolean> {
  if (!remindersSupported() || (await notificationPermission()) !== 'granted') return false;
  await KohAlarm.test({ alarm: { id: 1, at: Date.now() + 5000, title, body: 'This is how this alarm will look and sound.', emoji, ...style(s), actionLabel: '', action: { kind: 'open', tab: 'settings' } } });
  return true;
}
