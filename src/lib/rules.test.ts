import { describe, expect, it } from 'vitest';
import { defaultData } from '../store/defaults';
import type { Chore, ScheduleItem } from '../store/types';
import { makeBackup, parseBackup } from './backup';
import { dateKey, weekKey } from './dates';
import { notifId, planReminders } from './reminders';
import { choreDueOn, findFreeWindow, isExpiredChore, journalStreak, levelInfo, pickLoveIds, pinnedShowsToday, scheduleActiveOn } from './rules';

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
    expect(keys).toEqual(expect.arrayContaining(['daily:checkin', 'daily:reflect', 'daily:weekly', 'chore:a', 'practice:f', 'task:t']));
    expect(keys).not.toContain('chore:b');
    expect(plan.find((p) => p.key === 'chore:a')).toMatchObject({ hour: 11, minute: 30, weekdays: [0, 6] });
    d.reminders.enabled = false;
    expect(planReminders(d, mon)).toEqual([]);
  });
  it('produces stable, distinct positive ids', () => {
    expect(notifId('chore:a', 1)).toBe(notifId('chore:a', 1));
    expect(notifId('chore:a', 1)).not.toBe(notifId('chore:a', 2));
    expect(notifId('x')).toBeGreaterThan(0);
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
