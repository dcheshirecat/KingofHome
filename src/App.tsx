import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { useEffect } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Avatar, Toasts, useToday } from './components/ui';
import { getTheme } from './data/themes';
import { KohAlarm, type AlarmAction } from './lib/alarmNative';
import { dateKey } from './lib/dates';
import { syncReminders } from './lib/reminders';
import { levelInfo } from './lib/rules';
import { Chores } from './screens/Chores';
import { Growth } from './screens/Growth';
import { Love } from './screens/Love';
import { Rewards } from './screens/Rewards';
import { Onboarding, Settings } from './screens/Settings';
import { Today } from './screens/Today';
import { housekeep, useData, useStore } from './store/store';
import { useUI, type Tab } from './store/ui';

const TABS: [Tab, string, string][] = [
  ['today', '🏠', 'Today'],
  ['chores', '📅', 'Plan'],
  ['love', '💕', 'Love'],
  ['growth', '🌀', 'Growth'],
  ['rewards', '👑', 'Rewards'],
];

function useThemeVars(themeId: string) {
  useEffect(() => {
    const t = getTheme(themeId);
    const root = document.documentElement;
    for (const k of ['grad', 'bg', 'card', 'bdr', 'ac', 'tx', 'sub', 'nav'] as const) root.style.setProperty(`--${k}`, t[k]);
    root.dataset.dark = String(!!t.dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.ac);
  }, [themeId]);
}

/** Do what an alarm's button asked for — once the saved data has loaded. */
function runAlarmAction(action: AlarmAction | undefined) {
  if (!action) return;
  const run = () => {
    const s = useStore.getState();
    const ui = useUI.getState();
    const today = dateKey();
    switch (action.kind) {
      case 'checkin':
        ui.go('today');
        if (!s.data.days[today]?.checkedIn) s.checkIn();
        break;
      case 'chore':
        ui.go('today');
        if (action.date === today && !s.data.days[today]?.done[`chore:${action.id}`]) s.toggleChore(action.id);
        break;
      case 'event': {
        ui.go('chores', 'cal');
        const ev = s.data.events.find((e) => e.id === action.id);
        if (ev && !ev.doneDates.includes(action.date)) s.toggleEvent(action.id, action.date);
        break;
      }
      case 'open':
        ui.go(action.tab as Tab, action.sub);
        break;
    }
  };
  if (useStore.getState().hydrated) run();
  else {
    const unsub = useStore.subscribe((st) => {
      if (st.hydrated) {
        unsub();
        run();
      }
    });
  }
}

/** Background jobs: reminders, achievements, day rollover, Android back button. */
function useAppEffects() {
  const data = useStore((s) => s.data);
  const hydrated = useStore((s) => s.hydrated);
  const today = useToday();

  // Keep native notifications in sync with the data (debounced).
  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => void syncReminders(data), 800);
    return () => clearTimeout(t);
  }, [data, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    useStore.getState().checkStreaks();
    useStore.getState().checkAchievements();
  }, [data, hydrated]);

  useEffect(() => {
    if (hydrated) useStore.getState().mut(housekeep);
  }, [today, hydrated]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    // Tapping a reminder (older builds' notifications) opens the screen it's about.
    const tap = LocalNotifications.addListener('localNotificationActionPerformed', (a) => {
      const open = a.notification.extra as { tab?: Tab; sub?: string } | undefined;
      if (open?.tab) useUI.getState().go(open.tab, open.sub);
    });
    // Buttons on alarms ("✓ Check in", "✓ Done", "Reflect"…), whether the app was open or not.
    const alarmTap = KohAlarm.addListener('action', (e) => runAlarmAction(e.alarm?.action));
    void KohAlarm.getLaunchAction().then((r) => runAlarmAction(r.alarm?.action)).catch(() => undefined);
    const h = CapApp.addListener('backButton', () => {
      // Close an open sheet first, then fall back to the Today tab, then leave.
      const ov = document.querySelector('.sheet-ov') as HTMLElement | null;
      if (ov) return ov.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      const ui = useUI.getState();
      if (ui.tab !== 'today') return ui.setTab('today');
      void CapApp.minimizeApp();
    });
    return () => {
      void h.then((x) => x.remove());
      void tap.then((x) => x.remove());
      void alarmTap.then((x) => x.remove());
    };
  }, []);
}

export default function App() {
  const hydrated = useStore((s) => s.hydrated);
  const theme = useData((d) => d.profile.theme);
  const onboarded = useData((d) => d.profile.onboarded);
  const profile = useData((d) => d.profile);
  const progress = useData((d) => d.progress);
  const eggs = useData((d) => d.pets.pending.length);
  const tab = useUI((s) => s.tab);
  const setTab = useUI((s) => s.setTab);
  useThemeVars(theme);
  useAppEffects();

  if (!hydrated) return null;
  const li = levelInfo(progress.xp);
  const date = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <div className="app">
      <header className="header">
        <button className="avatar-btn" onClick={() => setTab('settings')} aria-label="Profile & settings">
          <Avatar cfg={profile.avatar} size={40} />
        </button>
        <div className="who">
          <div className="brand">King of Home</div>
          <div className="date">{tab === 'settings' ? 'Settings' : date}</div>
        </div>
        <div className="pill"><b>{progress.streak}</b><span>🔥 streak</span></div>
        <button className="pill" onClick={() => useUI.getState().go('rewards', 'vault')} aria-label="Crowns">
          <b>{progress.crowns}</b><span>👑 Lv{li.lvl}</span>
        </button>
      </header>

      <main className="content" key={tab}>
        <ErrorBoundary>
        {tab === 'today' && <Today />}
        {tab === 'chores' && <Chores />}
        {tab === 'love' && <Love />}
        {tab === 'growth' && <Growth />}
        {tab === 'rewards' && <Rewards />}
        {tab === 'settings' && <Settings />}
        </ErrorBoundary>
      </main>

      <nav className="nav">
        {TABS.map(([k, ic, lb]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)} aria-current={tab === k ? 'page' : undefined}>
            <span className="ic">{ic}</span>
            <span className="lb">{lb}</span>
            {k === 'rewards' && eggs > 0 && <span className="dot" />}
          </button>
        ))}
      </nav>
      <Toasts />
      {!onboarded && <Onboarding />}
    </div>
  );
}
