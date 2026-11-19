import { create } from 'zustand';

export type ToastKind = 'default' | 'good' | 'warn' | 'gold';
interface ToastMsg {
  id: number;
  text: string;
  kind: ToastKind;
}

export type Tab = 'today' | 'chores' | 'love' | 'growth' | 'rewards' | 'settings';

interface UI {
  toasts: ToastMsg[];
  tab: Tab;
  sub: Record<string, string>;
  setTab: (t: Tab) => void;
  setSub: (screen: string, sub: string) => void;
  go: (t: Tab, sub?: string) => void;
}

let n = 0;
export const useUI = create<UI>((set) => ({
  toasts: [],
  tab: 'today',
  sub: { chores: 'today', love: 'pool', growth: 'feedback', rewards: 'egg' },
  setTab: (tab) => set({ tab }),
  setSub: (screen, sub) => set((s) => ({ sub: { ...s.sub, [screen]: sub } })),
  go: (tab, sub) => set((s) => ({ tab, sub: sub ? { ...s.sub, [tab]: sub } : s.sub })),
}));

export function toast(text: string, kind: ToastKind = 'default') {
  const id = ++n;
  // Defer so toasts raised inside a state update don't re-enter it.
  queueMicrotask(() => {
    useUI.setState((s) => ({ toasts: [...s.toasts.slice(-1), { id, text, kind }] }));
    setTimeout(() => useUI.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 2600);
  });
}
