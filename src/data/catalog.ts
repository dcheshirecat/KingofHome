import type { LoveTask, Reward, Urgency } from '../store/types';

// ── Chores ──────────────────────────────────────────────────────────────────
export const CHORE_EMOJIS = ['🧹', '🍽️', '👕', '🗑️', '🛁', '🧺', '🌿', '🪣', '🧼', '🐾', '🛒', '🪴', '💊', '📦', '🔧', '🛏️', '🐶', '🧽', '🪥', '🍳', '🚗', '🐱', '🧊', '🪟'];
export const COLOR_PRESETS = ['#FF6B35', '#EF476F', '#9B5DE5', '#118AB2', '#06D6A0', '#FFD166', '#F77F00', '#2EC4B6', '#E63946', '#52B788'];
export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ── Acts of Love ────────────────────────────────────────────────────────────
export const BUILT_IN_LOVE: LoveTask[] = [
  { id: 's1', em: '🍽️', title: 'Do the dishes', time: 'After meals', pts: 10, cat: 'service', color: '#fff3cd', dot: '#ffb347' },
  { id: 's2', em: '🗑️', title: 'Take out the trash', time: 'Before noon', pts: 8, cat: 'service', color: '#e8f5e9', dot: '#66bb6a' },
  { id: 's3', em: '👕', title: 'Do a load of laundry', time: 'Afternoon', pts: 12, cat: 'service', color: '#e3f2fd', dot: '#42a5f5' },
  { id: 's4', em: '🧹', title: 'Tidy the living room', time: 'Afternoon', pts: 15, cat: 'service', color: '#fff8e1', dot: '#ffca28' },
  { id: 's5', em: '🛒', title: 'Grocery run', time: 'Anytime', pts: 20, cat: 'service', color: '#fce4ec', dot: '#ef5350' },
  { id: 's6', em: '🔧', title: 'Fix something that needs it', time: 'Anytime', pts: 25, cat: 'service', color: '#f3e5f5', dot: '#ab47bc' },
  { id: 's7', em: '🛏️', title: 'Make the bed', time: 'Morning', pts: 8, cat: 'service', color: '#e8eaf6', dot: '#5c6bc0' },
  { id: 's8', em: '🫧', title: 'Clean the bathroom', time: 'Afternoon', pts: 15, cat: 'service', color: '#e0f7fa', dot: '#26c6da' },
  { id: 's9', em: '👨‍🍳', title: 'Cook a meal from scratch', time: 'Dinner time', pts: 20, cat: 'service', color: '#fff3e0', dot: '#ff9800' },
  { id: 's10', em: '⛽', title: 'Fill up her gas tank', time: 'Anytime', pts: 15, cat: 'service', color: '#e8f5e9', dot: '#43a047' },
  { id: 'p1', em: '💑', title: 'Plan a date night', time: 'Anytime', pts: 25, cat: 'plan', color: '#fce4ec', dot: '#e91e63' },
  { id: 'p2', em: '📅', title: "Book a reservation she'd love", time: 'Anytime', pts: 20, cat: 'plan', color: '#f3e5f5', dot: '#9c27b0' },
  { id: 'p3', em: '✈️', title: 'Research a weekend getaway', time: 'Anytime', pts: 25, cat: 'plan', color: '#e3f2fd', dot: '#1e88e5' },
  { id: 'p4', em: '📝', title: 'Write 3 things you appreciate', time: 'Anytime', pts: 10, cat: 'plan', color: '#fff9c4', dot: '#f9a825' },
  { id: 'p5', em: '🎬', title: 'Set up a movie night her way', time: 'Evening', pts: 12, cat: 'plan', color: '#fce4ec', dot: '#f06292' },
  { id: 'p6', em: '🍽️', title: 'Decide dinner before she asks', time: 'Before 4 PM', pts: 10, cat: 'plan', color: '#fff3e0', dot: '#fb8c00' },
  { id: 'p7', em: '🗓️', title: 'Make a weekend plan', time: 'Anytime', pts: 15, cat: 'plan', color: '#e8eaf6', dot: '#3949ab' },
  { id: 'p8', em: '💌', title: "Leave a sweet note she'll find", time: 'Morning', pts: 12, cat: 'plan', color: '#fce4ec', dot: '#ec407a' },
  { id: 'p9', em: '🌸', title: "Order something she'd love", time: 'Anytime', pts: 18, cat: 'plan', color: '#f8bbd0', dot: '#e91e63' },
  { id: 'p10', em: '🎉', title: 'Prep for an upcoming event', time: 'Anytime', pts: 15, cat: 'plan', color: '#fff9c4', dot: '#f9a825' },
];

export const FREQ_LABELS = { daily: 'Every day', weekly: 'Once a week', monthly: 'Once a month' } as const;
export const FREQ_COLORS = {
  daily: { bg: '#e8f5e9', tx: '#2e7d32' },
  weekly: { bg: '#e3f2fd', tx: '#1565c0' },
  monthly: { bg: '#f3e5f5', tx: '#6a1b9a' },
} as const;

// ── Growth ──────────────────────────────────────────────────────────────────
export const GROWTH_CATS = [
  { id: 'communication', label: 'Communication', icon: '💬', color: '#6c3bff' },
  { id: 'household', label: 'Household', icon: '🏠', color: '#00a862' },
  { id: 'affection', label: 'Affection', icon: '💛', color: '#ff8c00' },
  { id: 'habits', label: 'Habits', icon: '🔄', color: '#00a3b8' },
  { id: 'work', label: 'Work', icon: '💼', color: '#a56bff' },
  { id: 'health', label: 'Health', icon: '🌿', color: '#3d5afe' },
  { id: 'personal', label: 'Personal', icon: '🪞', color: '#ff3d8b' },
  { id: 'relationship', label: 'Relationship', icon: '🔗', color: '#e0558f' },
  { id: 'other', label: 'Other', icon: '✦', color: '#8a959a' },
];
export const FOCUS_CATS = ['communication', 'household', 'affection', 'habits'];
export const getCat = (id: string | null | undefined) => GROWTH_CATS.find((c) => c.id === id) ?? GROWTH_CATS[8];

export const URGENCIES: { id: Urgency; emoji: string; color: string; xp: number }[] = [
  { id: 'critical', emoji: '🔴', color: '#ff3b3b', xp: 25 },
  { id: 'high', emoji: '🟠', color: '#ff8c00', xp: 20 },
  { id: 'medium', emoji: '🟣', color: '#6c3bff', xp: 15 },
  { id: 'low', emoji: '🟢', color: '#00c875', xp: 10 },
];
export const getUrg = (id: string) => URGENCIES.find((u) => u.id === id) ?? URGENCIES[2];

export const STAR_LABELS = ['', 'Struggled', 'Trying', 'Getting there', 'Did well', 'Nailed it! 🎉'];
export const JOURNAL_MOODS = ['😔', '😕', '😐', '🙂', '😊'];
export const MOMENT_MOODS = ['🥰', '😊', '🥹', '💪', '🌟'];
export const MOOD_VALUES: Record<string, number> = { '😔': 1, '😕': 2, '😐': 3, '🙂': 4, '😊': 5, '🥰': 5, '🥹': 4, '💪': 5, '🌟': 5 };

export const PROMISE_SECTIONS = [
  { id: 'household', label: 'Household & Chores', icon: '🏠' },
  { id: 'affection', label: 'Love & Affection', icon: '💛' },
  { id: 'communication', label: 'Communication', icon: '💬' },
  { id: 'habits', label: 'Habits & Routines', icon: '🔄' },
  { id: 'personal', label: 'Personal Growth', icon: '🌱' },
  { id: 'custom', label: 'Other Promises', icon: '✨' },
];

export const CHECKIN_QUESTIONS = [
  'How connected did I feel to my husband this week?',
  'Which commitment from our contract did I honor best?',
  'Which one do I still need to work on?',
  "What's one good moment I want to remember?",
  'How am I feeling going into next week?',
];

export const TONES = [
  { id: 'calm', icon: '🌊', label: 'Calm & Measured', color: '#00a3b8' },
  { id: 'loving', icon: '💕', label: 'Loving & Warm', color: '#ff3d8b' },
  { id: 'direct', icon: '🎯', label: 'Clear & Direct', color: '#ff8c00' },
] as const;

// ── XP table — one place to tune the economy ────────────────────────────────
export const XP = {
  checkIn: 5,
  chore: 10,
  feedback: 5,
  moment: 5,
  reflection: 10,
  say: 5,
  weeklyCheckIn: 25,
  promise: 3,
  calendarTask: 10,
  achievement: 20, // crowns bonus when an achievement unlocks
};

// ── Default vault rewards (editable in-app) ─────────────────────────────────
export const DEFAULT_REWARDS: Reward[] = [
  { id: 'r1', em: '🍕', title: 'Order food tonight', desc: 'Skip cooking, you earned it.', cost: 80 },
  { id: 'r2', em: '🎮', title: 'Gaming session (1 hr)', desc: 'One guilt-free hour.', cost: 60 },
  { id: 'r3', em: '😴', title: 'Sleep in Saturday', desc: 'A slow morning, on the house.', cost: 120 },
  { id: 'r4', em: '🎬', title: 'Movie pick tonight', desc: 'Your choice on the TV.', cost: 50 },
  { id: 'r5', em: '🍺', title: 'Night out with friends', desc: 'An evening out, earned.', cost: 180 },
  { id: 'r6', em: '🎵', title: 'Loud music in the car', desc: 'Your playlist, full volume.', cost: 30 },
];
