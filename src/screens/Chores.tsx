import { useState } from 'react';
import { ColorPicker } from '../components/ColorPicker';
import { Confirm, DayPicker, EmojiPicker, Empty, Seg, Sheet, Switch, useToday } from '../components/ui';
import { CHORE_EMOJIS, COLOR_PRESETS, DAY_NAMES, MONTH_NAMES, XP } from '../data/catalog';
import { addDays, dateKey, fmt12, parseKey } from '../lib/dates';
import { choreDueOn, choreFreqLabel } from '../lib/rules';
import { uid, useData, useStore } from '../store/store';
import { useUI } from '../store/ui';
import type { Chore, ChoreFreq } from '../store/types';

const NO_DONE: Record<string, boolean> = {};

const FREQS: [ChoreFreq, string][] = [
  ['daily', 'Every day'],
  ['weekdays', 'Weekdays'],
  ['weekends', 'Weekends'],
  ['odd', 'Sun·Tue·Thu·Sat'],
  ['even', 'Mon·Wed·Fri'],
  ['custom', 'Pick days'],
  ['once', 'One time'],
];

export function ChoreRow({ c, done, onToggle, onEdit, preview }: { c: Chore; done?: boolean; onToggle?: () => void; onEdit?: () => void; preview?: boolean }) {
  return (
    <div className={`task${done ? ' done' : ''}`} style={{ borderColor: c.color + '55', borderLeft: `5px solid ${c.color}` }} onClick={preview ? undefined : onToggle ?? onEdit}>
      <div className="em" style={{ background: c.color + '22', borderRadius: 10, padding: 3 }}>
        {c.emoji}
      </div>
      <div className="grow">
        <div className="ttl">{c.name}</div>
        <div className="meta">
          <span className="tag" style={{ background: c.color + '22', color: c.color }}>
            {choreFreqLabel(c)}
          </span>
          {c.time && <span className="tag" style={{ background: 'var(--card)', color: 'var(--sub)' }}>⏰ {fmt12(c.time)}</span>}
        </div>
      </div>
      {!preview && onToggle && (
        <>
          <span className="pts muted">+{c.xp || XP.chore}</span>
          <div className={`check${done ? ' on' : ''}`}>{done ? '✓' : ''}</div>
        </>
      )}
      {!preview && onEdit && !onToggle && <span className="muted">✏️</span>}
    </div>
  );
}

const blankChore = (): Chore => ({ id: '', name: '', emoji: CHORE_EMOJIS[0], color: COLOR_PRESETS[0], freq: 'daily', days: [], time: '08:00', onceDate: dateKey(addDays(new Date(), 1)), remind: true, xp: XP.chore });

export function ChoreEditor({ chore, onClose }: { chore: Chore | null; onClose: () => void }) {
  const save = useStore((s) => s.saveChore);
  const del = useStore((s) => s.deleteChore);
  const [c, setC] = useState<Chore>(chore ?? blankChore());
  const [confirm, setConfirm] = useState(false);
  const set = (p: Partial<Chore>) => setC((x) => ({ ...x, ...p }));
  const valid = c.name.trim() && (c.freq !== 'once' || c.onceDate) && (c.freq !== 'custom' || c.days.length);
  return (
    <Sheet open onClose={onClose} title={chore ? 'Edit Chore ✏️' : 'New Chore ✨'}>
      <label className="lbl">Chore name</label>
      <input className="inp" value={c.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Water the plants" autoFocus />
      <label className="lbl">Emoji</label>
      <EmojiPicker value={c.emoji} options={CHORE_EMOJIS} onChange={(emoji) => set({ emoji })} />
      <label className="lbl">Colour</label>
      <ColorPicker value={c.color} onChange={(color) => set({ color })} />
      <label className="lbl">How often?</label>
      <div className="chips">
        {FREQS.map(([f, l]) => (
          <button key={f} className={`chip${c.freq === f ? ' on' : ''}`} onClick={() => set({ freq: f })}>
            {l}
          </button>
        ))}
      </div>
      {c.freq === 'custom' && (
        <>
          <label className="lbl">Which days?</label>
          <DayPicker days={c.days} onChange={(days) => set({ days })} />
        </>
      )}
      {c.freq === 'once' && (
        <>
          <label className="lbl">Date</label>
          <input className="inp" type="date" value={c.onceDate ?? ''} onChange={(e) => set({ onceDate: e.target.value })} />
        </>
      )}
      <div className="row" style={{ gap: 10 }}>
        <div className="grow">
          <label className="lbl">Time</label>
          <input className="inp" type="time" value={c.time} onChange={(e) => set({ time: e.target.value })} />
        </div>
        <div style={{ width: 100 }}>
          <label className="lbl">Crowns</label>
          <input className="inp" type="number" min={1} max={50} value={c.xp} onChange={(e) => set({ xp: Math.max(1, Math.min(50, Number(e.target.value) || XP.chore)) })} />
        </div>
      </div>
      <div className="row card soft" style={{ marginTop: 12 }}>
        <div className="grow">
          <div className="bold">🔔 Remind me</div>
          <div className="tiny muted">A notification at the chore’s time on the days it’s due.</div>
        </div>
        <Switch on={c.remind && !!c.time} onChange={(remind) => set({ remind })} label="Remind me" />
      </div>
      <div className="btns">
        <button className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button
          className="btn"
          disabled={!valid}
          onClick={() => {
            save({ ...c, name: c.name.trim(), id: c.id || 'ch_' + uid() });
            onClose();
          }}
        >
          Save
        </button>
      </div>
      {chore && (
        <button className="btn danger block" style={{ marginTop: 8 }} onClick={() => setConfirm(true)}>
          Delete chore
        </button>
      )}
      <Confirm
        open={confirm}
        icon={c.emoji}
        message={`Delete "${c.name}"?`}
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          del(c.id);
          onClose();
        }}
      />
    </Sheet>
  );
}

export function Chores() {
  const today = useToday();
  const chores = useData((d) => d.chores);
  const doneMap = useData((d) => d.days[today]?.done) ?? NO_DONE;
  const toggle = useStore((s) => s.toggleChore);
  const sub = useUI((s) => s.sub.chores) as 'today' | 'all' | 'cal';
  const setSub = useUI((s) => s.setSub);
  const [editing, setEditing] = useState<Chore | null | 'new'>(null);
  const now = parseKey(today);
  const due = chores.filter((c) => choreDueOn(c, now));
  const doneN = due.filter((c) => doneMap[`chore:${c.id}`]).length;

  return (
    <>
      <Seg value={sub} onChange={(v) => setSub('chores', v)} options={[['today', '📋 Today'], ['all', '✏️ All chores'], ['cal', '📅 Calendar']]} />

      {sub === 'today' && (
        <>
          <div className="stats">
            <div className="stat"><b>{chores.length}</b><span>Total</span></div>
            <div className="stat"><b>{due.length}</b><span>Today</span></div>
            <div className="stat"><b>{doneN}</b><span>Done</span></div>
          </div>
          {!chores.length ? (
            <Empty icon="🌟">Add your first chore with the + button!</Empty>
          ) : !due.length ? (
            <Empty icon="🎉">Nothing due today — enjoy your day!</Empty>
          ) : (
            <>
              <div className="sec">📅 Today {doneN === due.length && <span style={{ color: 'var(--good)' }}>· All done! 🏆</span>}</div>
              {due.map((c) => (
                <ChoreRow key={c.id} c={c} done={!!doneMap[`chore:${c.id}`]} onToggle={() => toggle(c.id)} />
              ))}
            </>
          )}
          {[1, 2, 3].map((i) => {
            const d = addDays(now, i);
            const list = chores.filter((c) => choreDueOn(c, d));
            if (!list.length) return null;
            return (
              <div key={i}>
                <div className="sec">📆 {i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'long' })}</div>
                {list.map((c) => (
                  <ChoreRow key={c.id} c={c} preview />
                ))}
              </div>
            );
          })}
        </>
      )}

      {sub === 'all' && <AllChores chores={chores} onEdit={setEditing} />}
      {sub === 'cal' && <ChoreCalendar chores={chores} />}

      <button className="fab" aria-label="Add chore" onClick={() => setEditing('new')}>
        ＋
      </button>
      {editing && <ChoreEditor chore={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function AllChores({ chores, onEdit }: { chores: Chore[]; onEdit: (c: Chore) => void }) {
  if (!chores.length) return <Empty icon="🌟">No chores yet — tap + to add one!</Empty>;
  const groups = new Map<string, Chore[]>();
  for (const c of chores) {
    const k = choreFreqLabel(c);
    groups.set(k, [...(groups.get(k) ?? []), c]);
  }
  return (
    <>
      <div className="tiny muted" style={{ marginBottom: 4 }}>Tap a chore to edit or delete it.</div>
      {[...groups].map(([label, list]) => (
        <div key={label}>
          <div className="sec">📌 {label}</div>
          {list.map((c) => (
            <ChoreRow key={c.id} c={c} onEdit={() => onEdit(c)} />
          ))}
        </div>
      ))}
    </>
  );
}

function ChoreCalendar({ chores }: { chores: Chore[] }) {
  const today = new Date();
  const [ym, setYm] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [sel, setSel] = useState<number | null>(null);
  const first = new Date(ym.y, ym.m, 1).getDay();
  const nDays = new Date(ym.y, ym.m + 1, 0).getDate();
  const nav = (dir: number) => {
    setSel(null);
    setYm(({ y, m }) => {
      const mm = m + dir;
      return mm > 11 ? { y: y + 1, m: 0 } : mm < 0 ? { y: y - 1, m: 11 } : { y, m: mm };
    });
  };
  const selDate = sel ? new Date(ym.y, ym.m, sel) : null;
  const selList = selDate ? chores.filter((c) => choreDueOn(c, selDate)) : [];
  return (
    <>
      <div className="row" style={{ marginBottom: 10 }}>
        <button className="icon-btn" onClick={() => nav(-1)} aria-label="Previous month">◀</button>
        <div className="grow center bold" style={{ fontSize: 16 }}>
          {MONTH_NAMES[ym.m]} {ym.y}
        </div>
        <button className="icon-btn" onClick={() => nav(1)} aria-label="Next month">▶</button>
      </div>
      <div className="cal">
        {DAY_NAMES.map((d) => (
          <div key={d} className="dl">{d.slice(0, 2)}</div>
        ))}
        {Array.from({ length: first }, (_, i) => (
          <div key={'e' + i} />
        ))}
        {Array.from({ length: nDays }, (_, i) => {
          const d = i + 1;
          const date = new Date(ym.y, ym.m, d);
          const list = chores.filter((c) => choreDueOn(c, date));
          const isToday = dateKey(date) === dateKey(today);
          return (
            <button key={d} className={`${isToday ? 'today' : ''} ${sel === d ? 'sel' : ''}`} onClick={() => setSel(d)}>
              {d}
              <span className="dots">
                {list.slice(0, 4).map((c) => (
                  <i key={c.id} style={{ background: c.color }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="card" style={{ marginTop: 12 }}>
        {!selDate ? (
          <div className="muted center small">Tap a day to see chores 👆</div>
        ) : (
          <>
            <div className="bold" style={{ marginBottom: 8 }}>📅 {selDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
            {!selList.length && <div className="muted small">No chores this day 🎉</div>}
            {selList.map((c) => (
              <div key={c.id} className="row" style={{ borderLeft: `4px solid ${c.color}`, padding: '6px 10px', marginBottom: 5, background: 'var(--card)', borderRadius: 9 }}>
                <span>{c.emoji}</span>
                <span className="grow bold small">{c.name}</span>
                {c.time && <span className="tiny muted">⏰ {fmt12(c.time)}</span>}
              </div>
            ))}
          </>
        )}
      </div>
    </>
  );
}
