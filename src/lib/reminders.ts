// Unified reminders: every notification in the app is derived from AppData and
// (re)scheduled as native Android alarms, so they fire even when the app is closed.
import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { DAY_NAMES } from '../data/catalog';
import type { AppData } from '../store/types';
import { addDays, dateKey, parseKey, toMins } from './dates';
import { choresOn, eventDone, eventsOn } from './rules';

const CHORE_HORIZON_DAYS = 21;
const EVENT_HORIZON_DAYS = 60;

export interface PlannedReminder {
  key: string; // stable identity, hashed into a numeric notification id
  group: 'Daily' | 'Chores' | 'Calendar' | 'Acts of Love' | 'Growth';
  title: string;
  body: string;
  /** Repeating: weekday 0–6 (undefined = every day). One-shot: `at`. */
  hour: number;
  minute: number;
  weekdays?: number[];
  at?: Date;
  label: string;
}

const hm = (t: string) => {
  const m = toMins(t) ?? 480;
  return { hour: Math.floor(m / 60), minute: m % 60 };
};

/** Build the full list of reminders the current data asks for. Pure — unit-tested. */
export function planReminders(d: AppData, now = new Date()): PlannedReminder[] {
  const r = d.reminders;
  if (!r.enabled) return [];
  const out: PlannedReminder[] = [];
  const timeLabel = (t: string) => {
    const { hour, minute } = hm(t);
    return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
  };

  if (r.checkIn.on)
    out.push({ key: 'daily:checkin', group: 'Daily', title: '👑 Good morning!', body: 'Check in to get today’s acts of love and keep your streak.', ...hm(r.checkIn.time), label: `Every day · ${timeLabel(r.checkIn.time)}` });
  if (r.reflection.on)
    out.push({ key: 'daily:reflect', group: 'Daily', title: '📓 Evening reflection', body: 'Take two minutes to reflect and log a good moment.', ...hm(r.reflection.time), label: `Every day · ${timeLabel(r.reflection.time)}` });
  if (r.weekly.on)
    out.push({ key: 'daily:weekly', group: 'Daily', title: '📋 Weekly check-in', body: 'How did you do with your promises this week?', ...hm(r.weekly.time), weekdays: [r.weekly.weekday], label: `${DAY_NAMES[r.weekly.weekday]}s · ${timeLabel(r.weekly.time)}` });

  if (r.chores) {
    // One alarm per actual occurrence over the next 3 weeks, so skipped, moved and
    // extra chores are respected. Re-planned every time the app opens or data changes.
    for (let i = 0; i < CHORE_HORIZON_DAYS; i++) {
      const day = addDays(now, i);
      for (const { chore: c } of choresOn(d.chores, d.choreDays, day)) {
        if (!c.remind || !c.time) continue;
        const { hour, minute } = hm(c.time);
        const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
        if (at <= now || d.days[dateKey(day)]?.done[`chore:${c.id}`]) continue;
        out.push({ key: `chore:${c.id}:${dateKey(day)}`, group: 'Chores', title: `${c.emoji} ${c.name}`, body: `Time to: ${c.name}!`, hour, minute, at, label: `${day.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · ${timeLabel(c.time)}` });
      }
    }
  }

  if (r.events) {
    for (let i = 0; i < EVENT_HORIZON_DAYS; i++) {
      const day = addDays(now, i);
      for (const e of eventsOn(d.events, day)) {
        if (e.remind < 0 || eventDone(e, day)) continue;
        const { hour, minute } = e.time ? hm(e.time) : { hour: 9, minute: 0 };
        const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
        at.setMinutes(at.getMinutes() - e.remind);
        if (at <= now) continue;
        const when = e.time ? `at ${timeLabel(e.time)}` : 'today';
        const lead = e.remind === 0 ? when : e.remind === 1440 ? 'tomorrow' : `in ${e.remind === 60 ? '1 hour' : '30 min'}`;
        out.push({ key: `event:${e.id}:${dateKey(day)}`, group: 'Calendar', title: `${e.emoji} ${e.title}`, body: e.notes ? `${lead} · ${e.notes.slice(0, 80)}` : lead[0].toUpperCase() + lead.slice(1), hour: at.getHours(), minute: at.getMinutes(), at, label: `${day.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · ${e.time ? timeLabel(e.time) : 'all day'}` });
      }
    }
  }

  if (r.love) {
    for (const p of d.love.pinned) {
      if (!p.remindAt) continue;
      out.push({ key: `pin:${p.id}`, group: 'Acts of Love', title: `${p.em} ${p.title}`, body: 'One of your pinned habits is waiting.', ...hm(p.remindAt), label: `Every day · ${timeLabel(p.remindAt)}` });
    }
  }

  if (r.growth) {
    for (const f of d.growth.feedback) {
      if (!f.practiceReminder || !f.practiceTime) continue;
      out.push({ key: `practice:${f.id}`, group: 'Growth', title: '🌀 Practice reminder', body: `Work on: ${f.text.slice(0, 80)}`, ...hm(f.practiceTime), label: `Every day · ${timeLabel(f.practiceTime)}` });
    }
    for (const t of d.growth.tasks) {
      if (t.done || !t.notif || !t.due || !t.notifTime) continue;
      const at = parseKey(t.due);
      const { hour, minute } = hm(t.notifTime);
      at.setHours(hour, minute, 0, 0);
      if (at > now) out.push({ key: `task:${t.id}`, group: 'Growth', title: '✅ Task reminder', body: t.text.slice(0, 100), hour, minute, at, label: `${t.due} · ${timeLabel(t.notifTime)}` });
    }
  }
  return out;
}

/** Stable positive 31-bit id per (key, weekday). */
export function notifId(key: string, weekday = 9): number {
  let h = 2166136261;
  const s = `${key}#${weekday}`;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 1) || 1;
}

function toNative(p: PlannedReminder): LocalNotificationSchema[] {
  const common = { title: p.title, body: p.body, channelId: 'reminders', smallIcon: 'ic_stat_crown' };
  if (p.at) return [{ ...common, id: notifId(p.key), schedule: { at: p.at, allowWhileIdle: true } }];
  if (!p.weekdays) return [{ ...common, id: notifId(p.key), schedule: { on: { hour: p.hour, minute: p.minute }, allowWhileIdle: true } }];
  // Capacitor weekdays are 1 = Sunday … 7 = Saturday.
  return p.weekdays.map((wd) => ({ ...common, id: notifId(p.key, wd), schedule: { on: { weekday: wd + 1, hour: p.hour, minute: p.minute }, allowWhileIdle: true } }));
}

export const remindersSupported = () => Capacitor.isNativePlatform();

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

let channelReady = false;
let lastSig = '';

/** Cancel everything we scheduled before and schedule the current plan. */
export async function syncReminders(d: AppData): Promise<number> {
  if (!remindersSupported()) return 0;
  const plan = planReminders(d);
  const natives = plan.flatMap(toNative);
  const sig = JSON.stringify(natives.map((n) => [n.id, n.title, n.body, n.schedule]));
  if (sig === lastSig) return natives.length;
  try {
    if ((await notificationPermission()) !== 'granted') return 0;
    if (!channelReady) {
      await LocalNotifications.createChannel({ id: 'reminders', name: 'Reminders', description: 'Chores, love tasks, check-ins and growth reminders', importance: 4 });
      channelReady = true;
    }
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
    if (natives.length) await LocalNotifications.schedule({ notifications: natives });
    lastSig = sig;
    return natives.length;
  } catch (e) {
    console.warn('Reminder sync failed', e);
    return 0;
  }
}
