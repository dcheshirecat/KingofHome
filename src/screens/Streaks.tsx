import { Bar } from '../components/ui';
import { parseKey } from '../lib/dates';
import { FREEZE_COST, MAX_FREEZES, MILESTONES, STREAKS, allStreaks, milestoneBonus, type DayStatus } from '../lib/streaks';
import { useData, useStore } from '../store/store';
import { useUI } from '../store/ui';

const DOT: Record<DayStatus, { bg: string; label: string }> = {
  done: { bg: 'var(--good)', label: 'done' },
  missed: { bg: 'var(--bad)', label: 'missed' },
  rest: { bg: 'var(--bdr)', label: 'rest day' },
  frozen: { bg: '#66c7f4', label: 'frozen 🧊' },
  pending: { bg: 'transparent', label: 'today — not yet' },
  before: { bg: 'transparent', label: '' },
};

/** Compact strip for the Today screen. */
export function StreakStrip() {
  const d = useData((x) => x);
  const go = useUI((u) => u.go);
  const infos = allStreaks(d);
  return (
    <button className="card" style={{ width: '100%', padding: '10px 8px' }} onClick={() => go('rewards', 'streaks')} aria-label="Your streaks">
      <div className="row" style={{ justifyContent: 'space-around' }}>
        {infos.map((s) => {
          const meta = STREAKS.find((m) => m.id === s.id)!;
          return (
            <div key={s.id} className="center" style={{ flex: 1, opacity: s.current || s.todayDone ? 1 : 0.55 }}>
              <div style={{ fontSize: 20, filter: s.todayDone ? 'none' : 'grayscale(.6)' }}>{meta.icon}</div>
              <div style={{ fontWeight: 900, fontSize: 17, lineHeight: 1.1 }}>{s.current}</div>
              <div className="tiny muted bold">{meta.label}</div>
              <div className="tiny bold" style={{ color: s.todayDone ? 'var(--good)' : 'var(--sub)' }}>{s.todayDone ? '✓ today' : '○ today'}</div>
            </div>
          );
        })}
      </div>
      {d.progress.freezes > 0 && <div className="tiny muted center" style={{ marginTop: 4 }}>🧊 {d.progress.freezes} streak freeze{d.progress.freezes > 1 ? 's' : ''} ready</div>}
    </button>
  );
}

/** Full page under Rewards → Streaks. */
export function StreaksPage() {
  const d = useData((x) => x);
  const buyFreeze = useStore((s) => s.buyFreeze);
  const infos = allStreaks(d);
  const { freezes, crowns } = d.progress;
  return (
    <>
      {infos.map((s) => {
        const meta = STREAKS.find((m) => m.id === s.id)!;
        const next = MILESTONES.find((m) => m > s.current) ?? MILESTONES[MILESTONES.length - 1];
        return (
          <div key={s.id} className="card">
            <div className="row">
              <span style={{ fontSize: 30 }}>{meta.icon}</span>
              <div className="grow">
                <div className="bold">{meta.label} streak</div>
                <div className="tiny muted">{meta.rule}</div>
              </div>
              <div className="center">
                <div style={{ fontWeight: 900, fontSize: 26, color: 'var(--ac)', lineHeight: 1 }}>{s.current}</div>
                <div className="tiny muted">best {s.best}</div>
              </div>
            </div>
            <div className="row" style={{ gap: 3, margin: '10px 0 4px' }} aria-label="Last 14 days">
              {s.history.map((h) => (
                <div key={h.k} title={`${parseKey(h.k).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}: ${DOT[h.s].label}`} style={{ flex: 1, height: 14, borderRadius: 4, background: DOT[h.s].bg, border: h.s === 'pending' ? '2px dashed var(--ac)' : h.s === 'before' ? '1px dashed var(--bdr)' : 'none' }} />
              ))}
            </div>
            <div className="row tiny muted"><span>2 weeks ago</span><span className="grow" /><span>today</span></div>
            <div className="row tiny bold" style={{ marginTop: 8 }}>
              <span className="muted" style={{ whiteSpace: 'nowrap' }}>Next: {next} days</span>
              <div className="grow"><Bar thin pct={(s.current / next) * 100} /></div>
              <span style={{ color: 'var(--gold)', whiteSpace: 'nowrap' }}>+{milestoneBonus(next)} 👑</span>
            </div>
            {!s.todayDone && <div className="tiny bold" style={{ color: 'var(--ac)', marginTop: 6 }}>{s.current > 0 ? `Do it today to make it ${s.current + 1}!` : 'Do it today to start a streak!'}</div>}
          </div>
        );
      })}

      <div className="card soft">
        <div className="row">
          <span style={{ fontSize: 30 }}>🧊</span>
          <div className="grow">
            <div className="bold">Streak freezes: {freezes}/{MAX_FREEZES}</div>
            <div className="tiny muted">Miss a day? A freeze is used automatically to keep your streaks alive. Frozen days don’t add to the count, but nothing is lost.</div>
          </div>
        </div>
        <button className="btn block" style={{ marginTop: 10 }} disabled={freezes >= MAX_FREEZES || crowns < FREEZE_COST} onClick={buyFreeze}>
          {freezes >= MAX_FREEZES ? 'Freezes full' : `Buy a freeze · ${FREEZE_COST} 👑`}
        </button>
      </div>

      <div className="card small muted" style={{ lineHeight: 1.5 }}>
        <b>Milestone bonuses</b> at {MILESTONES.slice(0, 6).join(', ')}… days, for every streak: {MILESTONES.slice(0, 4).map((m) => `${m}d +${milestoneBonus(m)}`).join(' · ')} 👑 and up.
      </div>
    </>
  );
}
