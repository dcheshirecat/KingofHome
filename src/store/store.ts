import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import { ACHIEVEMENTS } from '../data/achievements';
import { BUILT_IN_LOVE, getUrg, XP } from '../data/catalog';
import { rollSpecies } from '../data/pets';
import { getTheme } from '../data/themes';
import { addDays, dateKey, monthKey, nowMins, parseKey, weekKey } from '../lib/dates';
import { busySlots, choreDueOn, findFreeWindow, isExpiredChore, isExpiredEvent, isExpiredSchedule, levelInfo, pickLoveIds, type Slot } from '../lib/rules';
import { FREEZE_COST, MAX_FREEZES, MILESTONES, STREAKS, allStreaks, computeStreak, daysToFreeze, milestoneBonus } from '../lib/streaks';
import { appStorage } from './persistence';
import { defaultData, withDefaults } from './defaults';
import { toast } from './ui';
import type {
  AppData, AvatarConfig, CalEvent, Chore, DateKey, Feedback, GrowthTask, LoveTask, Pet, PinnedTask, Promise_, ReminderSettings, Reward, SayDraft, ScheduleItem,
} from './types';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const LEDGER_CAP = 3000;
/** Earliest start for a new love-task slot: now (rounded up to 15 min), but not before 7:00. */
const slotFrom = () => Math.max(420, Math.ceil(nowMins() / 15) * 15);
const DAY_HISTORY = 400;

// ── Helpers that mutate a draft copy of AppData ─────────────────────────────
function dayOf(d: AppData, k: DateKey = dateKey()) {
  if (!d.days[k]) d.days[k] = { done: {}, late: {}, love: [] };
  return d.days[k];
}

/** Grant XP + crowns once per key. Returns true if it was newly granted. */
function grant(d: AppData, key: string, xp: number, label: string): boolean {
  if (xp <= 0 || d.ledger.some((l) => l.key === key)) return false;
  const before = levelInfo(d.progress.xp).lvl;
  d.progress.xp += xp;
  d.progress.crowns += xp;
  d.ledger.push({ key, date: dateKey(), xp, label, ts: Date.now() });
  if (d.ledger.length > LEDGER_CAP) d.ledger = d.ledger.slice(-LEDGER_CAP);
  // Your companion pet grows closer with every good deed.
  const comp = d.pets.list.find((p) => p.id === d.pets.companion);
  if (comp) comp.bond = Math.min(100, comp.bond + 1);
  const after = levelInfo(d.progress.xp).lvl;
  // Eggs are only granted the first time each level is reached (undo/redo can't farm them).
  for (let l = Math.max(before, d.progress.eggLevel) + 1; l <= after; l++) {
    d.progress.eggLevel = l;
    const sp = rollSpecies(l);
    d.pets.pending.push({ speciesId: sp.id, rarity: sp.rarity, level: l });
    toast(`Level ${l}! An egg appeared 🥚`, 'gold');
  }
  return true;
}

/** Undo a grant (crowns never go below zero; pets you hatched stay). */
function revoke(d: AppData, key: string): number {
  const i = d.ledger.findIndex((l) => l.key === key);
  if (i < 0) return 0;
  const { xp } = d.ledger[i];
  d.ledger.splice(i, 1);
  d.progress.xp = Math.max(0, d.progress.xp - xp);
  d.progress.crowns = Math.max(0, d.progress.crowns - xp);
  return xp;
}

function choreDay(d: AppData, k: DateKey) {
  if (!d.choreDays[k]) d.choreDays[k] = { skip: [], add: [] };
  return d.choreDays[k];
}
const without = (a: string[], id: string) => a.filter((x) => x !== id);

/** Take a chore off a day: undo an extra, or skip a regular occurrence. */
function removeFromDay(d: AppData, id: string, k: DateKey) {
  const o = choreDay(d, k);
  if (o.add.includes(id)) o.add = without(o.add, id);
  else if (!o.skip.includes(id)) o.skip.push(id);
}
/** Put a chore on a day: un-skip a regular occurrence, or add it as an extra. */
function addToDay(d: AppData, c: Chore, k: DateKey) {
  const o = choreDay(d, k);
  if (o.skip.includes(c.id)) o.skip = without(o.skip, c.id);
  else if (!choreDueOn(c, parseKey(k)) && !o.add.includes(c.id)) o.add.push(c.id);
}
function choreDoneOn(d: AppData, id: string, k: DateKey) {
  return !!d.days[k]?.done[`chore:${id}`];
}

export const lovePool = (d: AppData): LoveTask[] => {
  const dis = new Set(d.love.disabled);
  return [...BUILT_IN_LOVE, ...d.love.custom].filter((t) => !dis.has(t.id));
};
export const findLove = (d: AppData, id: string) => [...BUILT_IN_LOVE, ...d.love.custom].find((t) => t.id === id);

function usedSlots(d: AppData): Slot[] {
  const today = dayOf(d);
  return [
    ...busySlots(d.love.schedule, new Date()),
    ...today.love.filter((s) => s.startMin != null).map((s) => ({ start: s.startMin!, end: s.endMin! })),
  ];
}

/** Drop expired one-offs and very old day records. */
export function housekeep(d: AppData) {
  const today = dateKey();
  d.chores = d.chores.filter((c) => !isExpiredChore(c, today));
  d.love.schedule = d.love.schedule.filter((s) => !isExpiredSchedule(s, today));
  const cutoff = dateKey(addDays(new Date(), -DAY_HISTORY));
  for (const k of Object.keys(d.days)) if (k < cutoff) delete d.days[k];
  for (const k of Object.keys(d.choreDays)) if (k < cutoff) delete d.choreDays[k];
  d.events = d.events.filter((e) => !isExpiredEvent(e, today));
  // Missed a day? A streak freeze (if you have one) covers it automatically.
  const gap = daysToFreeze(d);
  if (gap.length) {
    d.progress.frozenDays.push(...gap);
    d.progress.freezes -= gap.length;
    toast(`🧊 A streak freeze saved your streak (${gap.length} missed day${gap.length > 1 ? 's' : ''})`, 'gold');
  }
  d.progress.frozenDays = d.progress.frozenDays.filter((k) => k >= cutoff);
  d.progress.streak = computeStreak(d, 'checkin').current;
}

// ── Store ───────────────────────────────────────────────────────────────────
interface Store {
  data: AppData;
  hydrated: boolean;
  mut: (fn: (d: AppData) => void) => void;

  // profile
  setProfile: (p: Partial<AppData['profile']>) => void;
  setAvatar: (a: AvatarConfig) => void;
  applyTheme: (id: string) => void;
  buyTheme: (id: string) => void;

  // daily
  checkIn: () => void;

  // chores
  saveChore: (c: Chore) => void;
  deleteChore: (id: string) => void;
  toggleChore: (id: string) => void;
  skipChore: (id: string, day: DateKey) => void;
  restoreChore: (id: string, day: DateKey) => void;
  addChoreToDay: (id: string, day: DateKey) => void;
  moveChore: (id: string, from: DateKey, to: DateKey) => void;
  swapChore: (oldId: string, newId: string, day: DateKey) => void;

  // calendar
  saveEvent: (e: CalEvent) => void;
  deleteEvent: (id: string) => void;
  toggleEvent: (id: string, day: DateKey) => void;

  // love
  toggleLove: (id: string, kind: 'love' | 'pin' | 'sched') => void;
  suggestLove: () => void;
  swapLove: (id: string) => void;
  togglePool: (id: string) => void;
  addCustomLove: (t: Omit<LoveTask, 'id' | 'cat' | 'color' | 'dot'>) => void;
  deleteCustomLove: (id: string) => void;
  savePinned: (t: PinnedTask) => void;
  deletePinned: (id: string) => void;
  saveSchedule: (s: ScheduleItem) => void;
  deleteSchedule: (id: string) => void;

  // growth
  saveFeedback: (f: Feedback) => void;
  deleteFeedback: (id: string) => void;
  logAgain: (id: string, note: string) => void;
  addMoment: (text: string, mood: string, category: string | null) => void;
  deleteMoment: (id: string) => void;
  addJournal: (feedbackId: string, stars: number, mood: string, note: string) => void;
  deleteJournal: (id: string) => void;
  saveTask: (t: GrowthTask) => void;
  deleteTask: (id: string) => void;
  toggleTask: (id: string) => void;
  savePromise: (p: Promise_) => void;
  deletePromise: (id: string) => void;
  togglePromise: (id: string) => void;
  saveSay: (s: SayDraft) => void;
  deleteSay: (id: string) => void;
  addCheckIn: (answers: string[]) => void;

  // pets & rewards
  hatch: (name: string) => void;
  setPet: (id: string, patch: Partial<Pet>) => void;
  setCompanion: (id: string) => void;
  redeem: (id: string) => void;
  saveReward: (r: Reward) => void;
  deleteReward: (id: string) => void;
  checkAchievements: () => void;
  checkStreaks: () => void;
  buyFreeze: () => void;

  // settings
  setReminders: (r: Partial<ReminderSettings>) => void;
  replaceAll: (d: AppData) => void;
  resetAll: () => void;
}

export const useStore = create<Store>()(
  persist(
    (set, get) => {
      const mut = (fn: (d: AppData) => void) => {
        const d = structuredClone(get().data);
        fn(d);
        set({ data: d });
      };

      return {
        data: defaultData(),
        hydrated: false,
        mut,

        setProfile: (p) => mut((d) => Object.assign(d.profile, p)),
        setAvatar: (a) => mut((d) => (d.profile.avatar = a)),
        applyTheme: (id) => mut((d) => d.profile.ownedThemes.includes(id) && (d.profile.theme = id)),
        buyTheme: (id) =>
          mut((d) => {
            const th = getTheme(id);
            if (d.profile.ownedThemes.includes(id)) return;
            if (d.progress.crowns < th.cost) return void toast(`Need ${th.cost - d.progress.crowns} more 👑`, 'warn');
            d.progress.crowns -= th.cost;
            d.profile.ownedThemes.push(id);
            d.profile.theme = id;
            toast('Theme unlocked! 🎨');
          }),

        checkIn: () =>
          mut((d) => {
            const day = dayOf(d);
            if (day.checkedIn) return void toast('Already checked in! 🌟');
            const today = dateKey();
            d.progress.lastCheckIn = today;
            day.checkedIn = true;
            d.progress.streak = computeStreak(d, 'checkin').current;
            const ids = pickLoveIds(lovePool(d), d.love.history, 2);
            const used = usedSlots(d);
            day.love = ids.map((id) => {
              const slot = findFreeWindow(used, slotFrom());
              if (slot) used.push(slot);
              return { id, startMin: slot?.start ?? null, endMin: slot?.end ?? null };
            });
            grant(d, `checkin:${today}`, XP.checkIn, 'Daily check-in');
            toast(`Good morning! +${XP.checkIn} 👑`);
          }),

        // ── chores ──
        saveChore: (c) =>
          mut((d) => {
            const i = d.chores.findIndex((x) => x.id === c.id);
            if (i >= 0) d.chores[i] = c;
            else d.chores.push(c);
          }),
        deleteChore: (id) => mut((d) => void (d.chores = d.chores.filter((c) => c.id !== id))),
        toggleChore: (id) =>
          mut((d) => {
            const day = dayOf(d);
            const key = `chore:${id}`;
            const c = d.chores.find((x) => x.id === id);
            if (!c) return;
            if (day.done[key]) {
              delete day.done[key];
              revoke(d, `${key}:${dateKey()}`);
            } else {
              day.done[key] = true;
              if (grant(d, `${key}:${dateKey()}`, c.xp || XP.chore, c.name)) toast(`${c.emoji} +${c.xp || XP.chore} 👑`);
            }
          }),

        skipChore: (id, day) =>
          mut((d) => {
            if (choreDoneOn(d, id, day)) return void toast('Already done — untick it first', 'warn');
            removeFromDay(d, id, day);
          }),
        restoreChore: (id, day) => mut((d) => void (choreDay(d, day).skip = without(choreDay(d, day).skip, id))),
        addChoreToDay: (id, day) =>
          mut((d) => {
            const c = d.chores.find((x) => x.id === id);
            if (!c) return;
            addToDay(d, c, day);
            toast(`${c.emoji} Added to ${day === dateKey() ? 'today' : parseKey(day).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}`);
          }),
        moveChore: (id, from, to) =>
          mut((d) => {
            const c = d.chores.find((x) => x.id === id);
            if (!c || from === to) return;
            if (choreDoneOn(d, id, from)) return void toast('Already done — untick it first', 'warn');
            if (c.freq === 'once') c.onceDate = to; // a one-time chore simply changes date
            else {
              removeFromDay(d, id, from);
              addToDay(d, c, to);
            }
            toast(`${c.emoji} Moved to ${parseKey(to).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}`);
          }),
        swapChore: (oldId, newId, day) =>
          mut((d) => {
            const n = d.chores.find((x) => x.id === newId);
            if (!n || oldId === newId) return;
            if (choreDoneOn(d, oldId, day)) return void toast('Already done — untick it first', 'warn');
            removeFromDay(d, oldId, day);
            addToDay(d, n, day);
            toast(`Swapped for ${n.emoji} ${n.name}`);
          }),

        // ── calendar ──
        saveEvent: (e) =>
          mut((d) => {
            const i = d.events.findIndex((x) => x.id === e.id);
            if (i >= 0) d.events[i] = e;
            else d.events.push(e);
          }),
        deleteEvent: (id) =>
          mut((d) => {
            d.events = d.events.filter((e) => e.id !== id);
          }),
        toggleEvent: (id, day) =>
          mut((d) => {
            const e = d.events.find((x) => x.id === id);
            if (!e) return;
            const key = `event:${id}:${day}`;
            if (e.doneDates.includes(day)) {
              e.doneDates = without(e.doneDates, day);
              revoke(d, key);
            } else {
              e.doneDates.push(day);
              if (e.kind === 'task' && grant(d, key, XP.calendarTask, e.title)) toast(`${e.emoji} +${XP.calendarTask} 👑`);
            }
          }),

        // ── love ──
        toggleLove: (id, kind) =>
          mut((d) => {
            const day = dayOf(d);
            if (kind !== 'sched' && !day.checkedIn) return void toast('Check in first! 🌈', 'warn');
            const key = `${kind}:${id}`;
            const ledgerKey = kind === 'love' ? `love:${id}:${dateKey()}` : `${key}:${dateKey()}`;
            if (day.done[key]) {
              delete day.done[key];
              delete day.late[key];
              revoke(d, ledgerKey);
              if (kind === 'pin') delete d.love.periodDone[id];
              if (kind === 'love') {
                const idx = d.love.history.findLastIndex((h) => h.id === id && h.date === dateKey());
                if (idx >= 0) d.love.history.splice(idx, 1);
              }
              return;
            }
            day.done[key] = true;
            if (kind === 'sched') return;
            if (kind === 'pin') {
              const t = d.love.pinned.find((x) => x.id === id);
              if (!t) return;
              if (t.frequency === 'weekly') d.love.periodDone[id] = weekKey();
              if (t.frequency === 'monthly') d.love.periodDone[id] = monthKey();
              const pts = Math.max(1, Math.floor(t.pts / 2));
              grant(d, ledgerKey, pts, t.title);
              toast(`${t.em} +${pts} 👑`);
              return;
            }
            const t = findLove(d, id);
            if (!t) return;
            const slot = day.love.find((s) => s.id === id);
            const late = !!slot && slot.endMin != null && nowMins() > slot.endMin;
            const pts = late ? Math.max(1, Math.floor(t.pts / 2)) : t.pts;
            if (late) day.late[key] = true;
            grant(d, ledgerKey, pts, t.title);
            d.love.history.push({ id, date: dateKey() });
            if (d.love.history.length > 300) d.love.history = d.love.history.slice(-300);
            toast(late ? `Late — half crowns! +${pts} ${t.em}` : `+${pts} 👑 ${t.em}`, late ? 'warn' : undefined);
          }),
        suggestLove: () =>
          mut((d) => {
            const day = dayOf(d);
            if (!day.checkedIn) return void toast('Check in first! 🌈', 'warn');
            const ids = pickLoveIds(lovePool(d), d.love.history, 1, day.love.map((s) => s.id));
            if (!ids.length) return void toast('No more tasks — enable more in the pool!', 'warn');
            const slot = findFreeWindow(usedSlots(d), slotFrom());
            day.love.push({ id: ids[0], startMin: slot?.start ?? null, endMin: slot?.end ?? null });
            const t = findLove(d, ids[0])!;
            toast(`Added: ${t.em} ${t.title}`);
          }),
        swapLove: (id) =>
          mut((d) => {
            const day = dayOf(d);
            if (day.done[`love:${id}`]) return void toast("Can't swap a completed task!", 'warn');
            const old = day.love.find((s) => s.id === id);
            const ids = pickLoveIds(lovePool(d), d.love.history, 1, [...day.love.map((s) => s.id), id]);
            if (!ids.length || !old) return void toast('No alternatives in your pool!', 'warn');
            old.id = ids[0];
            const t = findLove(d, ids[0])!;
            toast(`Swapped for: ${t.em} ${t.title}`);
          }),
        togglePool: (id) =>
          mut((d) => {
            const i = d.love.disabled.indexOf(id);
            if (i >= 0) d.love.disabled.splice(i, 1);
            else d.love.disabled.push(id);
          }),
        addCustomLove: (t) =>
          mut((d) => {
            d.love.custom.push({ ...t, id: 'c_' + uid(), cat: 'custom', color: '#fce4ec', dot: '#e91e63' });
            toast(`Added to pool: ${t.em}`);
          }),
        deleteCustomLove: (id) =>
          mut((d) => {
            d.love.custom = d.love.custom.filter((t) => t.id !== id);
            d.love.disabled = d.love.disabled.filter((x) => x !== id);
            const day = dayOf(d);
            day.love = day.love.filter((s) => s.id !== id);
          }),
        savePinned: (t) =>
          mut((d) => {
            const i = d.love.pinned.findIndex((x) => x.id === t.id);
            if (i >= 0) d.love.pinned[i] = t;
            else d.love.pinned.push(t);
          }),
        deletePinned: (id) =>
          mut((d) => {
            d.love.pinned = d.love.pinned.filter((t) => t.id !== id);
            delete d.love.periodDone[id];
          }),
        saveSchedule: (s) =>
          mut((d) => {
            const i = d.love.schedule.findIndex((x) => x.id === s.id);
            if (i >= 0) d.love.schedule[i] = s;
            else d.love.schedule.push(s);
          }),
        deleteSchedule: (id) => mut((d) => void (d.love.schedule = d.love.schedule.filter((s) => s.id !== id))),

        // ── growth ──
        saveFeedback: (f) =>
          mut((d) => {
            const i = d.growth.feedback.findIndex((x) => x.id === f.id);
            if (i >= 0) d.growth.feedback[i] = f;
            else {
              d.growth.feedback.push(f);
              grant(d, `fb:${f.id}`, XP.feedback, 'Logged feedback');
            }
          }),
        deleteFeedback: (id) =>
          mut((d) => {
            d.growth.feedback = d.growth.feedback.filter((f) => f.id !== id);
            d.growth.journal = d.growth.journal.filter((j) => j.feedbackId !== id);
            d.growth.tasks.forEach((t) => t.linkedFeedback === id && (t.linkedFeedback = null));
          }),
        logAgain: (id, note) =>
          mut((d) => {
            d.growth.feedback.find((f) => f.id === id)?.occurrences.push({ ts: Date.now(), note });
          }),
        addMoment: (text, mood, category) =>
          mut((d) => {
            const id = uid();
            d.growth.moments.push({ id, text, mood, category, ts: Date.now() });
            grant(d, `gm:${id}`, XP.moment, 'Good moment');
            toast(`Moment saved 💛 +${XP.moment} 👑`);
          }),
        deleteMoment: (id) => mut((d) => void (d.growth.moments = d.growth.moments.filter((m) => m.id !== id))),
        addJournal: (feedbackId, stars, mood, note) =>
          mut((d) => {
            const today = dateKey();
            d.growth.journal.push({ id: uid(), feedbackId, stars, mood, note, date: today, ts: Date.now() });
            // One reflection reward per feedback item per day.
            if (grant(d, `ref:${feedbackId}:${today}`, XP.reflection, 'Reflection')) toast(`Reflection saved ✏️ +${XP.reflection} 👑`);
            else toast('Reflection saved ✏️');
          }),
        deleteJournal: (id) => mut((d) => void (d.growth.journal = d.growth.journal.filter((j) => j.id !== id))),
        saveTask: (t) =>
          mut((d) => {
            const i = d.growth.tasks.findIndex((x) => x.id === t.id);
            if (i >= 0) d.growth.tasks[i] = t;
            else d.growth.tasks.push(t);
          }),
        deleteTask: (id) => mut((d) => void (d.growth.tasks = d.growth.tasks.filter((t) => t.id !== id))),
        toggleTask: (id) =>
          mut((d) => {
            const t = d.growth.tasks.find((x) => x.id === id);
            if (!t) return;
            t.done = !t.done;
            t.doneAt = t.done ? Date.now() : null;
            if (t.done) {
              const xp = getUrg(t.urgency).xp;
              if (grant(d, `task:${id}`, xp, t.text.slice(0, 40))) toast(`Task done ✅ +${xp} 👑`);
            } else revoke(d, `task:${id}`);
          }),
        savePromise: (p) =>
          mut((d) => {
            const i = d.growth.promises.findIndex((x) => x.id === p.id);
            if (i >= 0) d.growth.promises[i] = p;
            else d.growth.promises.push(p);
          }),
        deletePromise: (id) => mut((d) => void (d.growth.promises = d.growth.promises.filter((p) => p.id !== id))),
        togglePromise: (id) =>
          mut((d) => {
            const day = dayOf(d);
            const key = `promise:${id}`;
            if (day.done[key]) {
              delete day.done[key];
              revoke(d, `${key}:${dateKey()}`);
            } else {
              day.done[key] = true;
              grant(d, `${key}:${dateKey()}`, XP.promise, 'Promise honored');
            }
          }),
        saveSay: (s) =>
          mut((d) => {
            const i = d.growth.say.findIndex((x) => x.id === s.id);
            if (i >= 0) d.growth.say[i] = s;
            else {
              d.growth.say.push(s);
              grant(d, `say:${s.id}`, XP.say, 'Say It draft');
            }
          }),
        deleteSay: (id) => mut((d) => void (d.growth.say = d.growth.say.filter((s) => s.id !== id))),
        addCheckIn: (answers) =>
          mut((d) => {
            const today = dateKey();
            d.growth.checkins.push({ id: uid(), date: today, answers, ts: Date.now() });
            grant(d, `weekly:${today}`, XP.weeklyCheckIn, 'Weekly check-in');
            toast(`Check-in saved 📋 +${XP.weeklyCheckIn} 👑`);
          }),

        // ── pets & rewards ──
        hatch: (name) =>
          mut((d) => {
            const p = d.pets.pending.shift();
            if (!p) return;
            const pet: Pet = { id: 'pet_' + uid(), speciesId: p.speciesId, rarity: p.rarity, level: p.level, name: name.trim() || 'Friend', hatchedOn: dateKey(), accessory: 'none', habitat: 'meadow', hue: 0, bond: 0 };
            d.pets.list.push(pet);
            if (!d.pets.companion) d.pets.companion = pet.id;
            toast(`${pet.name} joined your family! 🎉`, 'good');
          }),
        setPet: (id, patch) => mut((d) => Object.assign(d.pets.list.find((p) => p.id === id) ?? {}, patch)),
        setCompanion: (id) => mut((d) => void (d.pets.companion = id)),
        redeem: (id) =>
          mut((d) => {
            const r = d.rewards.find((x) => x.id === id);
            if (!r) return;
            if (d.progress.crowns < r.cost) return void toast(`Need ${r.cost - d.progress.crowns} more 👑`, 'warn');
            d.progress.crowns -= r.cost;
            d.progress.redeemCount++;
            toast(`Enjoy it! ${r.em}`, 'good');
          }),
        saveReward: (r) =>
          mut((d) => {
            const i = d.rewards.findIndex((x) => x.id === r.id);
            if (i >= 0) d.rewards[i] = r;
            else d.rewards.push(r);
          }),
        deleteReward: (id) => mut((d) => void (d.rewards = d.rewards.filter((r) => r.id !== id))),
        checkAchievements: () => {
          const d0 = get().data;
          const fresh = ACHIEVEMENTS.filter((a) => !d0.progress.achievements[a.id] && a.check(d0));
          if (!fresh.length) return;
          mut((d) => {
            for (const a of fresh) {
              d.progress.achievements[a.id] = Date.now();
              grant(d, `ach:${a.id}`, XP.achievement, a.title);
              toast(`🏆 ${a.title} — +${XP.achievement} 👑`, 'gold');
            }
          });
        },

        checkStreaks: () => {
          const d0 = get().data;
          const infos = allStreaks(d0);
          const due = infos.filter((s) => s.todayDone && MILESTONES.includes(s.current) && !d0.ledger.some((l) => l.key === `streak:${s.id}:${s.current}:${s.runStart}`));
          const better = infos.filter((s) => s.best > (d0.progress.bestStreaks[s.id] ?? 0));
          if (!due.length && !better.length) return;
          mut((d) => {
            for (const s of better) d.progress.bestStreaks[s.id] = s.best;
            for (const s of due) {
              const meta = STREAKS.find((x) => x.id === s.id)!;
              const bonus = milestoneBonus(s.current);
              if (grant(d, `streak:${s.id}:${s.current}:${s.runStart}`, bonus, `${s.current}-day ${meta.label} streak`))
                toast(`${meta.icon} ${s.current}-day ${meta.label.toLowerCase()} streak! +${bonus} 👑`, 'gold');
            }
          });
        },
        buyFreeze: () =>
          mut((d) => {
            if (d.progress.freezes >= MAX_FREEZES) return void toast(`You can hold up to ${MAX_FREEZES} freezes`, 'warn');
            if (d.progress.crowns < FREEZE_COST) return void toast(`Need ${FREEZE_COST - d.progress.crowns} more 👑`, 'warn');
            d.progress.crowns -= FREEZE_COST;
            d.progress.freezes++;
            toast('🧊 Streak freeze ready — it’ll cover one missed day', 'good');
          }),

        // ── settings ──
        setReminders: (r) => mut((d) => void (d.reminders = { ...d.reminders, ...r })),
        replaceAll: (data) => set({ data: withDefaults(data) }),
        resetAll: () => set({ data: defaultData() }),
      };
    },
    {
      name: 'king-of-home',
      version: 1,
      storage: createJSONStorage(() => appStorage),
      partialize: (s) => ({ data: s.data }),
      merge: (persisted, current) => {
        const data = withDefaults((persisted as { data?: AppData } | undefined)?.data);
        housekeep(data);
        return { ...current, data };
      },
      // Deferred: with synchronous storage this runs before `useStore` is assigned.
      onRehydrateStorage: () => () => queueMicrotask(() => useStore.setState({ hydrated: true })),
    },
  ),
);

// Shallow comparison: a selector that builds a new array/object with the same contents
// must not count as a change (otherwise React re-renders forever).
export const useData = <T,>(sel: (d: AppData) => T) => useStore(useShallow((s) => sel(s.data)));
