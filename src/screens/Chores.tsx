import { useState } from 'react';
import { ColorPicker } from '../components/ColorPicker';
import { Confirm, DayPicker, EmojiPicker, Empty, Seg, Sheet, Switch, useToday } from '../components/ui';
import { CHORE_EMOJIS, COLOR_PRESETS, XP } from '../data/catalog';
import { addDays, dateKey, fmt12, parseKey } from '../lib/dates';
import { choreFreqLabel, choresOn } from '../lib/rules';
import { uid, useData, useStore } from '../store/store';
import { useUI } from '../store/ui';
import type { Chore, ChoreFreq } from '../store/types';
import { AddToDay, ChoreDayMenu, PlannerCalendar } from './Calendar';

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

export function ChoreRow({ c, done, onToggle, onEdit, onMore, preview, extra }: { c: Chore; done?: boolean; onToggle?: () => void; onEdit?: () => void; onMore?: () => void; preview?: boolean; extra?: boolean }) {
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
          {extra && <span className="tag" style={{ background: 'var(--card)', color: 'var(--ac)' }}>＋ just this day</span>}
        </div>
      </div>
      {!preview && onToggle && (
        <>
          <span className="pts muted">+{c.xp || XP.chore}</span>
          <div className={`check${done ? ' on' : ''}`}>{done ? '✓' : ''}</div>
        </>
      )}
      {!preview && onEdit && !onToggle && !onMore && <span className="muted">✏️</span>}
      {onMore && (
        <button className="icon-btn" aria-label={`Skip, move or swap ${c.name}`} onClick={(e) => { e.stopPropagation(); onMore(); }} style={{ fontSize: 18, fontWeight: 900 }}>⋯</button>
      )}
    </div>
  );
}

const blankChore = (): Chore => ({ id: '', name: '', emoji: CHORE_EMOJIS[0], color: COLOR_PRESETS[0], freq: 'daily', days: [], time: '08:00', onceDate: dateKey(addDays(new Date(), 1)), remind: true, xp: XP.chore });

export function ChoreEditor({ chore, preset, onClose }: { chore: Chore | null; preset?: Partial<Chore>; onClose: () => void }) {
  const save = useStore((s) => s.saveChore);
  const del = useStore((s) => s.deleteChore);
  const [c, setC] = useState<Chore>(chore ?? { ...blankChore(), ...preset });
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
  const choreDays = useData((d) => d.choreDays);
  const sub = useUI((s) => s.sub.chores) as 'today' | 'all' | 'cal';
  const setSub = useUI((s) => s.setSub);
  const [editing, setEditing] = useState<Chore | null | 'new'>(null);
  const [menu, setMenu] = useState<{ c: Chore; day: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const now = parseKey(today);
  const due = choresOn(chores, choreDays, now);
  const doneN = due.filter((x) => doneMap[`chore:${x.chore.id}`]).length;

  return (
    <>
      <Seg value={sub} onChange={(v) => setSub('chores', v)} options={[['cal', '📅 Calendar'], ['today', '🧹 Chores'], ['all', '✏️ All chores']]} />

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
              {due.map(({ chore: c, extra }) => (
                <ChoreRow key={c.id} c={c} extra={extra} done={!!doneMap[`chore:${c.id}`]} onToggle={() => toggle(c.id)} onMore={() => setMenu({ c, day: today })} />
              ))}
            </>
          )}
          {chores.length > 0 && <button className="btn dashed" onClick={() => setAdding(true)}>+ Add a chore for today</button>}
          {[1, 2, 3].map((i) => {
            const d = addDays(now, i);
            const list = choresOn(chores, choreDays, d);
            if (!list.length) return null;
            return (
              <div key={i}>
                <div className="sec">📆 {i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'long' })}</div>
                {list.map(({ chore: c, extra }) => (
                  <ChoreRow key={c.id} c={c} extra={extra} onMore={() => setMenu({ c, day: dateKey(d) })} />
                ))}
              </div>
            );
          })}
        </>
      )}

      {sub === 'all' && <AllChores chores={chores} onEdit={setEditing} />}
      {sub === 'cal' && <PlannerCalendar />}

      {sub !== 'cal' && (
        <button className="fab" aria-label="Add chore" onClick={() => setEditing('new')}>
          ＋
        </button>
      )}
      {menu && <ChoreDayMenu chore={menu.c} day={menu.day} onClose={() => setMenu(null)} />}
      {adding && <AddToDay day={today} onClose={() => setAdding(false)} />}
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
