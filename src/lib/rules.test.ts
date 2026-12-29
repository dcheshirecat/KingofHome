import { describe, expect, it } from 'vitest';
import { defaultData } from '../store/defaults';
import type { CalEvent, Chore, ScheduleItem } from '../store/types';
import { makeBackup, parseBackup } from './backup';
import { dateKey, weekKey } from './dates';
import { notifId, planReminders, toNative } from './reminders';
import { choreDueOn, choresOn, eventOn, findFreeWindow, isExpiredChore, journalStreak, levelInfo, pickLoveIds, pinnedShowsToday, scheduleActiveOn } from './rules';

const chore = (p: Partial<Chore>): Chore => ({ id: 'c', name: 'X', emoji: '🧹', color: '#000000', freq: 'daily', days: [], time: '08:00', onceDate: null, remind: true, xp: 10, ...p });
// 2026-11-16 is a Monday.
const mon = new Date(2026, 10, 16, 12);
const sun = new Date(2026, 10, 22, 12);

describe('chores', () => {
  it('follows every frequency rule', () => {
    expect(choreDueOn(chore({ freq: 'weekdays' }), mon)).toBe(true);
    expect(choreDueOn(chore({ freq: 'weekdays' }), sun)).toBe(false);
    expect(choreDueOn(chore({ freq: 'weekends' }), sun)).toBe(true);
    expect(choreDueOn(chore({ freq: 'odd' }), sun)).toBe(true);
    expect(choreDueOn(chore({ freq: 'even' }), mon)).toBe(true);
    expect(choreDueOn(chore({ freq: 'custom', days: [1] }), mon)).toBe(true);
    expect(choreDueOn(chore({ freq: 'custom', days: [2] }), mon)).toBe(false);
    expect(choreDueOn(chore({ freq: 'once', onceDate: '2026-11-16' }), mon)).toBe(true);
    expect(choreDueOn(chore({ freq: 'once', onceDate: '2026-11-17' }), mon)).toBe(false);
  });
  it('expires one-off chores after their date', () => {
    expect(isExpiredChore(chore({ freq: 'once', onceDate: '2026-11-15' }), '2026-11-16')).toBe(true);
    expect(isExpiredChore(chore({ freq: 'once', onceDate: '2026-11-16' }), '2026-11-16')).toBe(false);
  });
});

describe('love planner', () => {
  it('finds a 2-hour window around busy blocks', () => {
    expect(findFreeWindow([])).toEqual({ start: 420, end: 540 });
    expect(findFreeWindow([{ start: 420, end: 1020 }])).toEqual({ start: 1020, end: 1140 });
    expect(findFreeWindow([{ start: 400, end: 1300 }])).toBeNull();
  });
  it('prefers tasks not done recently and mixes categories', () => {
    const pool = [{ id: 'a', cat: 'service' }, { id: 'b', cat: 'service' }, { id: 'c', cat: 'plan' }];
    const ids = pickLoveIds(pool, [{ id: 'c', date: dateKey(mon) }], 2, [], () => 0.5, mon);
    expect(ids).toHaveLength(2);
    expect(new Set(ids.map((i) => pool.find((p) => p.id === i)!.cat)).size).toBe(2); // one of each category
    expect(pickLoveIds(pool, [], 5, ['a', 'b'], Math.random, mon)).toEqual(['c']);
  });
  it('hides weekly pinned tasks once done this week', () => {
    const t = { id: 'p', em: '', title: '', time: '', pts: 10, frequency: 'weekly' as const, remindAt: '' };
    expect(pinnedShowsToday(t, {}, mon)).toBe(true);
    expect(pinnedShowsToday(t, { p: weekKey(mon) }, mon)).toBe(false);
  });
  it('handles one-time and weekly-repeating schedule items', () => {
    const s: ScheduleItem = { id: 's', em: '', title: '', timeFrom: '', timeTo: '', scheduleType: 'date', days: [], date: '2026-11-09', repeat: 'weekly' };
    expect(scheduleActiveOn(s, mon)).toBe(true);
    expect(scheduleActiveOn({ ...s, repeat: 'none' }, mon)).toBe(false);
  });
});

describe('levels & streaks', () => {
  it('uses growing level thresholds', () => {
    expect(levelInfo(0).lvl).toBe(1);
    expect(levelInfo(199).lvl).toBe(1);
    expect(levelInfo(200).lvl).toBe(2);
    expect(levelInfo(500).lvl).toBe(3); // 200 + 300
  });
  it('counts a journal streak even before today’s entry', () => {
    const e = (date: string) => ({ id: date, feedbackId: 'f', stars: 3, mood: '', note: '', date, ts: 0 });
    expect(journalStreak([e('2026-11-15'), e('2026-11-14')], mon)).toBe(2);
    expect(journalStreak([e('2026-11-16'), e('2026-11-15')], mon)).toBe(2);
    expect(journalStreak([e('2026-11-13')], mon)).toBe(0);
  });
});

describe('reminders', () => {
  it('plans daily, chore, practice and task reminders', () => {
    const d = defaultData();
    d.chores = [chore({ id: 'a', freq: 'weekends', time: '11:30' }), chore({ id: 'b', remind: false })];
    d.growth.feedback = [{ id: 'f', text: 'Listen more', category: 'communication', occurrences: [], practiceReminder: true, practiceTime: '09:15' }];
    d.growth.tasks = [{ id: 't', text: 'Call', urgency: 'high', due: '2026-11-20', notif: true, notifTime: '10:00', linkedFeedback: null, done: false, doneAt: null, createdAt: 0 }];
    const plan = planReminders(d, mon);
    const keys = plan.map((p) => p.key);
    // Daily ones are per-day; at noon on Mon 16th, today's 8:00 check-in has passed so the first is the 17th.
    expect(keys).toEqual(expect.arrayContaining(['daily:checkin:2026-11-17', 'daily:reflect:2026-11-16', 'daily:saver:2026-11-16', 'daily:weekly:2026-11-22', 'practice:f:2026-11-17', 'task:t']));
    expect(keys).not.toContain('daily:checkin:2026-11-16');
    // Chores get one alarm per real occurrence: Sat 21 & Sun 22 Nov at 11:30, never chore b.
    expect(keys).toEqual(expect.arrayContaining(['chore:a:2026-11-21', 'chore:a:2026-11-22']));
    expect(keys.some((k) => k.startsWith('chore:b'))).toBe(false);
    const ch = plan.find((p) => p.key === 'chore:a:2026-11-21')!;
    expect([ch.at.getHours(), ch.at.getMinutes()]).toEqual([11, 30]);
    expect(ch.action).toEqual({ kind: 'chore', id: 'a', date: '2026-11-21' });
    // Skipping a day removes that day's alarm; adding an extra day creates one.
    d.choreDays = { '2026-11-21': { skip: ['a'], add: [] }, '2026-11-18': { skip: [], add: ['a'] } };
    const keys2 = planReminders(d, mon).map((p) => p.key);
    expect(keys2).not.toContain('chore:a:2026-11-21');
    expect(keys2).toContain('chore:a:2026-11-18');
    d.reminders.enabled = false;
    expect(planReminders(d, mon)).toEqual([]);
  });
  it('produces stable, distinct positive ids', () => {
    expect(notifId('chore:a:2026-11-21')).toBe(notifId('chore:a:2026-11-21'));
    expect(notifId('chore:a:2026-11-21')).not.toBe(notifId('chore:a:2026-11-22'));
    expect(notifId('x')).toBeGreaterThan(0);
    expect(notifId('x')).toBeLessThan(1_900_000_001); // below native snooze/test ids
  });
});

describe('backup', () => {
  it('round-trips and rejects foreign files', () => {
    const d = defaultData();
    d.profile.name = 'Test';
    expect(parseBackup(JSON.stringify(makeBackup(d))).profile.name).toBe('Test');
    expect(() => parseBackup('{"hello":1}')).toThrow(/King of Home/);
    expect(() => parseBackup('nope')).toThrow(/JSON/);
  });
});

describe('calendar', () => {
  it('applies per-day skips and extras to the chore schedule', () => {
    const a = chore({ id: 'a', freq: 'daily' });
    const b = chore({ id: 'b', freq: 'weekends' });
    const days = { '2026-11-16': { skip: ['a'], add: ['b'] } };
    expect(choresOn([a, b], days, mon).map((x) => [x.chore.id, x.extra])).toEqual([['b', true]]);
    expect(choresOn([a, b], days, sun).map((x) => x.chore.id)).toEqual(['a', 'b']);
  });
  it('repeats events weekly, monthly (clamped to month end) and yearly', () => {
    const ev = (p: Partial<CalEvent>): CalEvent => ({ id: 'e', kind: 'event', emoji: '', title: '', date: '2026-01-31', time: '', endTime: '', repeat: 'none', notes: '', color: '', remind: -1, doneDates: [], createdAt: 0, ...p });
    expect(eventOn(ev({}), new Date(2026, 0, 31, 12))).toBe(true);
    expect(eventOn(ev({}), new Date(2026, 1, 28, 12))).toBe(false);
    expect(eventOn(ev({ repeat: 'monthly' }), new Date(2026, 1, 28, 12))).toBe(true); // Feb has no 31st
    expect(eventOn(ev({ repeat: 'monthly' }), new Date(2025, 11, 31, 12))).toBe(false); // before start
    expect(eventOn(ev({ repeat: 'yearly' }), new Date(2027, 0, 31, 12))).toBe(true);
    expect(eventOn(ev({ repeat: 'weekly', date: '2026-11-09' }), mon)).toBe(true);
  });
  it('plans event reminders before the start time', () => {
    const d = defaultData();
    d.events = [{ id: 'e', kind: 'event', emoji: '🦷', title: 'Dentist', date: '2026-11-18', time: '14:00', endTime: '', repeat: 'none', notes: '', color: '', remind: 60, doneDates: [], createdAt: 0 }];
    const ev = planReminders(d, mon).find((p) => p.key === 'event:e:2026-11-18')!;
    expect([ev.at.getHours(), ev.at.getMinutes()]).toEqual([13, 0]);
  });
});

describe('alarm-clock settings', () => {
  it('honours days, style and custom alarms', () => {
    const d = defaultData();
    d.chores = [];
    d.reminders.checkIn = { ...d.reminders.checkIn, days: [1, 2, 3, 4, 5], mode: 'ring', sound: '/data/user/0/app/files/alarm_sounds/song.mp3', snooze: 5 };
    d.reminders.custom = [
      { id: 'gym', on: true, mode: 'cover', time: '06:30', days: [2, 4], sound: 'silent', vibrate: false, snooze: 0, emoji: '🏋️', label: 'Gym', message: 'Bag is by the door', date: null, createdAt: 0 },
      { id: 'pill', on: true, mode: 'ring', time: '18:00', days: [], sound: 'bell', vibrate: true, snooze: 10, emoji: '💊', label: 'Pill', message: '', date: '2026-11-16', createdAt: 0 },
      { id: 'off', on: false, mode: 'ring', time: '18:00', days: [0, 1, 2, 3, 4, 5, 6], sound: 'bell', vibrate: true, snooze: 10, emoji: '', label: 'Off', message: '', date: null, createdAt: 0 },
    ];
    const plan = planReminders(d, mon);
    const keys = plan.map((p) => p.key);
    // Weekdays only: Tue 17 yes, Sat 21 / Sun 22 no.
    expect(keys).toContain('daily:checkin:2026-11-17');
    expect(keys).not.toContain('daily:checkin:2026-11-21');
    expect(plan.find((p) => p.key === 'daily:checkin:2026-11-17')!.style).toEqual({ mode: 'ring', sound: '/data/user/0/app/files/alarm_sounds/song.mp3', vibrate: true, snooze: 5 });
    // Gym on Tue/Thu as quiet cover; one-time pill tonight; disabled alarm never.
    expect(keys).toEqual(expect.arrayContaining(['alarm:gym:2026-11-17', 'alarm:gym:2026-11-19', 'alarm:pill:2026-11-16']));
    expect(keys.some((k) => k.startsWith('alarm:off'))).toBe(false);
    expect(plan.find((p) => p.key === 'alarm:gym:2026-11-17')!.style.mode).toBe('cover');
    // Sorted by time and converted for the native engine.
    const times = plan.map((p) => p.at.getTime());
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(toNative(plan[0])).toMatchObject({ id: expect.any(Number), at: times[0], mode: expect.any(String) });
  });
});
