import { FOCUS_CATS } from './catalog';
import { journalStreak, levelInfo } from '../lib/rules';
import { computeStreak } from '../lib/streaks';
import type { AppData } from '../store/types';

export interface Achievement {
  id: string;
  icon: string;
  title: string;
  desc: string;
  area: 'home' | 'love' | 'growth' | 'pets' | 'royal';
  check: (d: AppData) => boolean;
  progress?: (d: AppData) => [number, number];
}

const count = (d: AppData, prefix: string) => d.ledger.filter((l) => l.key.startsWith(prefix)).length;
const choresDone = (d: AppData) => Object.values(d.days).reduce((n, day) => n + Object.keys(day.done).filter((k) => k.startsWith('chore:') && day.done[k]).length, 0);
const tasksDone = (d: AppData) => d.growth.tasks.filter((t) => t.done).length;

const p = (cur: number, max: number): [number, number] => [Math.min(cur, max), max];

export const ACHIEVEMENTS: Achievement[] = [
  // Royal / overall
  { id: 'first_step', icon: '✅', title: 'First Step', desc: 'Check in for the first time', area: 'royal', check: (d) => !!d.progress.lastCheckIn },
  { id: 'streak3', icon: '🔥', title: 'Getting Warm', desc: '3-day check-in streak', area: 'royal', check: (d) => d.progress.streak >= 3, progress: (d) => p(d.progress.streak, 3) },
  { id: 'streak7', icon: '🔥', title: 'Week Warrior', desc: '7-day check-in streak', area: 'royal', check: (d) => d.progress.streak >= 7, progress: (d) => p(d.progress.streak, 7) },
  { id: 'streak30', icon: '🔥', title: 'Monthly Master', desc: '30-day check-in streak', area: 'royal', check: (d) => d.progress.streak >= 30, progress: (d) => p(d.progress.streak, 30) },
  { id: 'xp500', icon: '✦', title: 'Point Collector', desc: 'Earn 500 total XP', area: 'royal', check: (d) => d.progress.xp >= 500, progress: (d) => p(d.progress.xp, 500) },
  { id: 'xp2k', icon: '✦', title: 'Treasury Builder', desc: 'Earn 2,000 total XP', area: 'royal', check: (d) => d.progress.xp >= 2000, progress: (d) => p(d.progress.xp, 2000) },
  { id: 'lv3', icon: '🌟', title: 'Level Up!', desc: 'Reach level 3', area: 'royal', check: (d) => levelInfo(d.progress.xp).lvl >= 3 },
  { id: 'lv5', icon: '🌟', title: 'Rising Star', desc: 'Reach level 5', area: 'royal', check: (d) => levelInfo(d.progress.xp).lvl >= 5 },
  { id: 'lv8', icon: '👑', title: 'Long Live the King', desc: 'Reach level 8', area: 'royal', check: (d) => levelInfo(d.progress.xp).lvl >= 8 },
  { id: 'treat', icon: '🎁', title: 'Treat Yourself', desc: 'Redeem your first reward', area: 'royal', check: (d) => d.progress.redeemCount >= 1 },
  { id: 'chorestreak7', icon: '🧹', title: 'Spotless Week', desc: 'All chores done 7 days in a row', area: 'home', check: (d) => computeStreak(d, 'chores').best >= 7, progress: (d) => p(computeStreak(d, 'chores').current, 7) },
  { id: 'lovestreak7', icon: '💕', title: 'Love Every Day', desc: 'An act of love 7 days in a row', area: 'love', check: (d) => computeStreak(d, 'love').best >= 7, progress: (d) => p(computeStreak(d, 'love').current, 7) },
  // Home
  { id: 'chore1', icon: '🧹', title: 'Broom Bearer', desc: 'Complete your first chore', area: 'home', check: (d) => choresDone(d) >= 1 },
  { id: 'chore25', icon: '🧽', title: 'Clean Machine', desc: 'Complete 25 chores', area: 'home', check: (d) => choresDone(d) >= 25, progress: (d) => p(choresDone(d), 25) },
  { id: 'chore100', icon: '🏰', title: 'Keeper of the Castle', desc: 'Complete 100 chores', area: 'home', check: (d) => choresDone(d) >= 100, progress: (d) => p(choresDone(d), 100) },
  // Love
  { id: 'love10', icon: '📋', title: 'Getting Things Done', desc: 'Complete 10 acts of love', area: 'love', check: (d) => count(d, 'love:') >= 10, progress: (d) => p(count(d, 'love:'), 10) },
  { id: 'love50', icon: '💕', title: 'Dedicated Partner', desc: 'Complete 50 acts of love', area: 'love', check: (d) => count(d, 'love:') >= 50, progress: (d) => p(count(d, 'love:'), 50) },
  { id: 'love100', icon: '🏆', title: 'Task Master', desc: 'Complete 100 acts of love', area: 'love', check: (d) => count(d, 'love:') >= 100, progress: (d) => p(count(d, 'love:'), 100) },
  // Growth
  { id: 'fb1', icon: '🌱', title: 'Honest Start', desc: 'Log your first piece of feedback', area: 'growth', check: (d) => d.growth.feedback.length >= 1 },
  { id: 'fb5', icon: '💬', title: 'Getting Honest', desc: 'Log 5 pieces of feedback', area: 'growth', check: (d) => d.growth.feedback.length >= 5, progress: (d) => p(d.growth.feedback.length, 5) },
  { id: 'gm1', icon: '💛', title: 'Gratitude Starts', desc: 'Log your first good moment', area: 'growth', check: (d) => d.growth.moments.length >= 1 },
  { id: 'gm10', icon: '🌟', title: 'Joy Keeper', desc: 'Log 10 good moments', area: 'growth', check: (d) => d.growth.moments.length >= 10, progress: (d) => p(d.growth.moments.length, 10) },
  { id: 'j1', icon: '📓', title: 'Inner Voice', desc: 'Write your first reflection', area: 'growth', check: (d) => d.growth.journal.length >= 1 },
  { id: 'j7', icon: '🔥', title: '7-Day Reflection', desc: 'Reflect every day for a week', area: 'growth', check: (d) => journalStreak(d.growth.journal) >= 7, progress: (d) => p(journalStreak(d.growth.journal), 7) },
  { id: 'pr1', icon: '📜', title: 'Committed', desc: 'Add your first promise', area: 'growth', check: (d) => d.growth.promises.length >= 1 },
  { id: 'say1', icon: '🗣', title: 'Found My Words', desc: 'Write your first "Say It" draft', area: 'growth', check: (d) => d.growth.say.length >= 1 },
  { id: 'gt5', icon: '💪', title: 'Action Hero', desc: 'Complete 5 growth tasks', area: 'growth', check: (d) => tasksDone(d) >= 5, progress: (d) => p(tasksDone(d), 5) },
  { id: 'focus', icon: '🎯', title: 'All Bases Covered', desc: 'Feedback in all 4 focus areas', area: 'growth', check: (d) => FOCUS_CATS.every((c) => d.growth.feedback.some((f) => f.category === c)), progress: (d) => p(FOCUS_CATS.filter((c) => d.growth.feedback.some((f) => f.category === c)).length, 4) },
  { id: 'ci1', icon: '📋', title: 'Week One Done', desc: 'Complete your first weekly check-in', area: 'growth', check: (d) => d.growth.checkins.length >= 1 },
  // Pets
  { id: 'egg1', icon: '🥚', title: 'First Hatch!', desc: 'Hatch your first pet', area: 'pets', check: (d) => d.pets.list.length >= 1 },
  { id: 'egg5', icon: '🐾', title: 'Growing Family', desc: 'Collect 5 pets', area: 'pets', check: (d) => d.pets.list.length >= 5, progress: (d) => p(d.pets.list.length, 5) },
  { id: 'rare', icon: '🐉', title: 'Rare Find!', desc: 'Hatch a rare or legendary pet', area: 'pets', check: (d) => d.pets.list.some((x) => x.rarity >= 3) },
  { id: 'bond', icon: '💞', title: 'Best Friends', desc: 'Max out a pet’s bond (5 hearts)', area: 'pets', check: (d) => d.pets.list.some((x) => x.bond >= 100) },
];
