import { beforeEach, describe, expect, it } from 'vitest';
import { dateKey } from '../lib/dates';
import { defaultData } from './defaults';
import { useStore } from './store';

const S = () => useStore.getState();
const today = () => dateKey();

beforeEach(() => useStore.setState({ data: defaultData(), hydrated: true }));

describe('rewards economy', () => {
  it('awards and exactly revokes crowns when a chore is toggled', () => {
    S().toggleChore('ch2'); // Take Out Trash — daily
    expect(S().data.progress.crowns).toBe(10);
    expect(S().data.days[today()].done['chore:ch2']).toBe(true);
    S().toggleChore('ch2');
    expect(S().data.progress.crowns).toBe(0);
    expect(S().data.progress.xp).toBe(0);
  });

  it('check-in starts a streak, grants XP and picks two acts of love', () => {
    S().checkIn();
    const d = S().data;
    expect(d.progress.streak).toBe(1);
    expect(d.progress.xp).toBe(5);
    expect(d.days[today()].love).toHaveLength(2);
    S().checkIn(); // idempotent
    expect(S().data.progress.xp).toBe(5);
  });

  it('requires check-in before acts of love', () => {
    S().toggleLove('s1', 'love');
    expect(S().data.progress.xp).toBe(0);
  });

  it('grants one egg per new level, and undo/redo cannot farm extra eggs', () => {
    S().mut((d) => {
      d.progress.xp = 195;
      d.progress.crowns = 195;
    });
    S().toggleChore('ch2'); // +10 → crosses level 2
    expect(S().data.pets.pending).toHaveLength(1);
    S().toggleChore('ch2');
    S().toggleChore('ch2');
    expect(S().data.pets.pending).toHaveLength(1);
    S().hatch('Biscuit');
    const d = S().data;
    expect(d.pets.list[0].name).toBe('Biscuit');
    expect(d.pets.companion).toBe(d.pets.list[0].id);
  });

  it('completing growth tasks pays by urgency and redeeming spends crowns', () => {
    S().saveTask({ id: 't1', text: 'Book therapy', urgency: 'critical', due: '', notif: false, notifTime: '', linkedFeedback: null, done: false, doneAt: null, createdAt: 0 });
    S().toggleTask('t1');
    expect(S().data.progress.crowns).toBe(25);
    S().saveReward({ id: 'cheap', em: '☕', title: 'Coffee', desc: '', cost: 20 });
    S().redeem('cheap');
    expect(S().data.progress.crowns).toBe(5);
    S().redeem('cheap'); // can't afford
    expect(S().data.progress.crowns).toBe(5);
  });

  it('unlocks achievements once with a bonus', () => {
    S().toggleChore('ch2');
    S().checkAchievements();
    expect(S().data.progress.achievements.chore1).toBeTruthy();
    const xp = S().data.progress.xp;
    S().checkAchievements();
    expect(S().data.progress.xp).toBe(xp);
  });

  it('reflection rewards are once per feedback per day', () => {
    S().saveFeedback({ id: 'f1', text: 'Listen', category: 'communication', occurrences: [{ ts: 1, note: '' }], practiceReminder: false, practiceTime: '' });
    S().addJournal('f1', 4, '🙂', 'ok');
    S().addJournal('f1', 5, '😊', 'better');
    expect(S().data.growth.journal).toHaveLength(2);
    expect(S().data.ledger.filter((l) => l.key.startsWith('ref:')).length).toBe(1);
  });
});

describe('calendar actions', () => {
  const tomorrow = () => { const t = new Date(); t.setDate(t.getDate() + 1); return dateKey(t); };
  it('skips, restores, moves and swaps chores for a single day', () => {
    S().skipChore('ch2', today());
    expect(S().data.choreDays[today()].skip).toContain('ch2');
    S().restoreChore('ch2', today());
    expect(S().data.choreDays[today()].skip).not.toContain('ch2');
    S().moveChore('ch2', today(), tomorrow()); // daily chore: skipped today, already due tomorrow
    expect(S().data.choreDays[today()].skip).toContain('ch2');
    S().swapChore('ch2', 'ch4', tomorrow()); // vacuum instead of trash tomorrow
    const o = S().data.choreDays[tomorrow()];
    expect(o.skip).toContain('ch2');
    expect(o.add.includes('ch4') || new Date(tomorrow()).getDay() % 6 === 0).toBe(true);
  });
  it("won't skip a chore that's already done", () => {
    S().toggleChore('ch2');
    S().skipChore('ch2', today());
    expect(S().data.choreDays[today()]?.skip ?? []).not.toContain('ch2');
  });
  it('calendar tasks pay crowns per occurrence and can be undone', () => {
    S().saveEvent({ id: 'e1', kind: 'task', emoji: '📝', title: 'Renew insurance', date: today(), time: '', endTime: '', repeat: 'none', notes: '', color: '', remind: -1, doneDates: [], createdAt: 0 });
    S().toggleEvent('e1', today());
    expect(S().data.progress.crowns).toBe(10);
    S().toggleEvent('e1', today());
    expect(S().data.progress.crowns).toBe(0);
  });
});
