import { beforeEach, describe, expect, it } from 'vitest';
import { defaultData } from '../store/defaults';
import { useStore } from '../store/store';
import type { AppData } from '../store/types';
import { addDays, dateKey } from './dates';
import { planReminders } from './reminders';
import { computeStreak, daysToFreeze } from './streaks';

// Wednesday 18 Nov 2026, noon.
const now = new Date(2026, 10, 18, 12);
const k = (offset: number) => dateKey(addDays(now, offset));

function withCheckIns(offsets: number[], d: AppData = defaultData()) {
  d.chores = [];
  for (const o of offsets) d.days[k(o)] = { checkedIn: true, done: {}, late: {}, love: [] };
  return d;
}

describe('streaks', () => {
  it('counts consecutive days and waits for today', () => {
    const d = withCheckIns([-3, -2, -1]);
    const s = computeStreak(d, 'checkin', now);
    expect(s).toMatchObject({ current: 3, todayDone: false, runStart: k(-3) });
    d.days[k(0)] = { checkedIn: true, done: {}, late: {}, love: [] };
    expect(computeStreak(d, 'checkin', now)).toMatchObject({ current: 4, todayDone: true });
  });

  it('breaks on a missed day but remembers the best run', () => {
    const d = withCheckIns([-6, -5, -4, -3, -1]);
    const s = computeStreak(d, 'checkin', now);
    expect(s.current).toBe(1);
    expect(s.best).toBe(4);
  });

  it('frozen days and chore-free days keep the streak without counting', () => {
    const d = withCheckIns([-3, -1]);
    d.progress.frozenDays = [k(-2)];
    expect(computeStreak(d, 'checkin', now).current).toBe(2);
    // Chores streak: no chores scheduled => rest days, never broken.
    expect(computeStreak(d, 'chores', now).current).toBe(0);
    expect(computeStreak(d, 'chores', now).history.some((h) => h.s === 'missed')).toBe(false);
  });

  it('freezes cover a short gap after a streak, not a long one', () => {
    const d = withCheckIns([-4, -3]);
    d.progress.freezes = 2;
    expect(daysToFreeze(d, now)).toEqual([k(-1), k(-2)]);
    d.progress.freezes = 1;
    expect(daysToFreeze(d, now)).toEqual([]); // 2-day gap, only 1 freeze
    expect(daysToFreeze(withCheckIns([-1]), now)).toEqual([]); // nothing missed
  });

  it('chores streak needs every chore of the day done', () => {
    const d = defaultData();
    d.chores = [{ id: 'a', name: 'A', emoji: '', color: '', freq: 'daily', days: [], time: '', onceDate: null, remind: false, xp: 10 }];
    d.days[k(-2)] = { done: { 'chore:a': true }, late: {}, love: [] };
    d.days[k(-1)] = { done: { 'chore:a': true }, late: {}, love: [] };
    expect(computeStreak(d, 'chores', now).current).toBe(2);
    d.days[k(-1)].done = {};
    expect(computeStreak(d, 'chores', now).current).toBe(0);
  });
});

describe('streak rewards', () => {
  beforeEach(() => useStore.setState({ data: defaultData(), hydrated: true }));
  it('pays a milestone bonus once per run', () => {
    const today = dateKey();
    useStore.getState().mut((d) => {
      d.chores = [];
      for (const o of [-2, -1]) d.days[dateKey(addDays(new Date(), o))] = { checkedIn: true, done: {}, late: {}, love: [] };
    });
    useStore.getState().checkIn(); // day 3
    useStore.getState().checkStreaks();
    const bonus = useStore.getState().data.ledger.filter((l) => l.key.startsWith('streak:checkin:3:'));
    expect(bonus).toHaveLength(1);
    useStore.getState().checkStreaks();
    expect(useStore.getState().data.ledger.filter((l) => l.key.startsWith('streak:checkin:3:'))).toHaveLength(1);
    expect(useStore.getState().data.progress.bestStreaks.checkin).toBe(3);
    expect(useStore.getState().data.progress.streak).toBe(3);
    expect(today).toBeTruthy();
  });
  it('buys freezes with crowns, up to the cap', () => {
    useStore.getState().mut((d) => void (d.progress.crowns = 500));
    for (let i = 0; i < 5; i++) useStore.getState().buyFreeze();
    expect(useStore.getState().data.progress.freezes).toBe(3); // started with 1
    expect(useStore.getState().data.progress.crowns).toBe(500 - 2 * 60);
  });
});

describe('smart reminders', () => {
  it('drops today’s check-in and lists what is left in the streak saver', () => {
    const d = withCheckIns([-2, -1]);
    const early = new Date(2026, 10, 18, 7);
    let plan = planReminders(d, early);
    expect(plan.find((p) => p.key === `daily:checkin:${k(0)}`)?.body).toMatch(/2-day streak/);
    expect(plan.find((p) => p.key === `daily:saver:${k(0)}`)?.body).toMatch(/check in/);
    d.days[k(0)] = { checkedIn: true, done: {}, late: {}, love: [] };
    plan = planReminders(d, early);
    expect(plan.some((p) => p.key === `daily:checkin:${k(0)}`)).toBe(false);
    expect(plan.find((p) => p.key === `daily:saver:${k(0)}`)?.body).not.toMatch(/check in/);
    expect(plan.find((p) => p.key === `daily:checkin:${k(1)}`)?.action).toEqual({ kind: 'checkin' });
  });
});
