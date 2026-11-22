import { useState } from 'react';
import { ColorPicker } from '../components/ColorPicker';
import { Confirm, EmojiPicker, Sheet, Switch } from '../components/ui';
import { DAY_NAMES, MONTH_NAMES, XP, getUrg } from '../data/catalog';
import { addDays, dateKey, fmt12, parseKey } from '../lib/dates';
import { choresOn, eventDone, eventsOn, scheduleActiveOn, skippedOn } from '../lib/rules';
import { uid, useData, useStore } from '../store/store';
import type { CalEvent, Chore, EventRemind, EventRepeat } from '../store/types';
import { ChoreEditor, ChoreRow } from './Chores';

const EVENT_EMOJIS = ['📅', '🎉', '🎂', '🍽️', '✈️', '🏥', '🦷', '💇', '🏋️', '🎬', '🛒', '💼', '📞', '🎁', '💑', '👶', '🐶', '🚗', '🏠', '📝', '💊', '🎓', '⚽', '🎵'];

const fmtDay = (k: string, opts: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' }) => parseKey(k).toLocaleDateString('en-US', opts);
const shortDay = (k: string) => {
  const today = dateKey();
  if (k === today) return 'Today';
  if (k === dateKey(addDays(new Date(), 1))) return 'Tomorrow';
  return fmtDay(k, { weekday: 'short', month: 'short', day: 'numeric' });
};

// ── Event row ───────────────────────────────────────────────────────────────
export function EventRow({ e, day, onOpen }: { e: CalEvent; day: string; onOpen: () => void }) {
  const toggle = useStore((s) => s.toggleEvent);
  const done = eventDone(e, parseKey(day));
  const when = e.time ? `${fmt12(e.time)}${e.endTime ? ` – ${fmt12(e.endTime)}` : ''}` : 'All day';
  return (
    <div className={`task${done ? ' done' : ''}`} style={{ borderColor: e.color + '55', borderLeft: `5px solid ${e.color}` }} onClick={onOpen}>
      <div className="em" style={{ background: e.color + '22', borderRadius: 10, padding: 3 }}>{e.emoji}</div>
      <div className="grow">
        <div className="ttl">{e.title}</div>
        <div className="meta">
          <span className="tag" style={{ background: e.color + '22', color: e.color }}>{e.kind === 'task' ? '✅ Task' : '📅 Event'} · {when}</span>
          {e.repeat !== 'none' && <span className="tag" style={{ background: 'var(--card)', color: 'var(--sub)' }}>🔁 {e.repeat}</span>}
          {e.remind >= 0 && <span className="tag" style={{ background: 'var(--card)', color: 'var(--sub)' }}>🔔</span>}
        </div>
        {e.notes && <div className="tiny muted ellipsis" style={{ marginTop: 3 }}>{e.notes}</div>}
      </div>
      {e.kind === 'task' && (
        <>
          <span className="pts muted">+{XP.calendarTask}</span>
          <button className={`check${done ? ' on' : ''}`} aria-label={done ? 'Mark not done' : 'Mark done'} onClick={(ev) => { ev.stopPropagation(); toggle(e.id, day); }}>{done ? '✓' : ''}</button>
        </>
      )}
    </div>
  );
}

// ── Event editor ────────────────────────────────────────────────────────────
const REPEATS: [EventRepeat, string][] = [['none', 'Once'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['yearly', 'Yearly']];
const REMINDS: [EventRemind, string][] = [[-1, 'None'], [0, 'At start'], [30, '30 min before'], [60, '1 hour before'], [1440, '1 day before']];

export const blankEvent = (date: string, kind: CalEvent['kind'] = 'event'): CalEvent => ({
  id: '', kind, emoji: kind === 'task' ? '📝' : '📅', title: '', date, time: '', endTime: '', repeat: 'none', notes: '', color: kind === 'task' ? '#06D6A0' : '#118AB2', remind: 0, doneDates: [], createdAt: Date.now(),
});

export function EventEditor({ value, onClose }: { value: CalEvent; onClose: () => void }) {
  const { saveEvent, deleteEvent } = useStore();
  const [e, setE] = useState(value);
  const [confirm, setConfirm] = useState(false);
  const [more, setMore] = useState(!!(value.id && (value.notes || value.color !== blankEvent('', value.kind).color)));
  const set = (p: Partial<CalEvent>) => setE((x) => ({ ...x, ...p }));
  const allDay = !e.time;
  return (
    <Sheet open onClose={onClose} title={value.id ? `Edit ${e.kind}` : e.kind === 'task' ? 'New task ✅' : 'New event 📅'}>
      <div className="chips">
        <button className={`chip${e.kind === 'event' ? ' on' : ''}`} onClick={() => set({ kind: 'event' })}>📅 Event</button>
        <button className={`chip${e.kind === 'task' ? ' on' : ''}`} onClick={() => set({ kind: 'task' })}>✅ Task (+{XP.calendarTask} 👑)</button>
      </div>
      <label className="lbl">What?</label>
      <div className="row">
        <input className="inp" style={{ width: 56, textAlign: 'center', fontSize: 20 }} value={e.emoji} maxLength={4} onChange={(x) => set({ emoji: x.target.value })} aria-label="Emoji" />
        <input className="inp grow" value={e.title} onChange={(x) => set({ title: x.target.value })} placeholder={e.kind === 'task' ? 'e.g. Renew car insurance' : 'e.g. Dinner with Mom'} autoFocus />
      </div>
      <EmojiPicker value={e.emoji} options={EVENT_EMOJIS} onChange={(emoji) => set({ emoji })} />
      <label className="lbl">Date</label>
      <input className="inp" type="date" value={e.date} onChange={(x) => x.target.value && set({ date: x.target.value })} />
      <div className="row card soft" style={{ marginTop: 10, marginBottom: 0 }}>
        <div className="grow bold small">All day</div>
        <Switch on={allDay} onChange={(on) => set(on ? { time: '', endTime: '' } : { time: '09:00' })} label="All day" />
      </div>
      {!allDay && (
        <div className="row" style={{ gap: 10 }}>
          <div className="grow"><label className="lbl">Starts</label><input className="inp" type="time" value={e.time} onChange={(x) => set({ time: x.target.value })} /></div>
          <div className="grow"><label className="lbl">Ends (optional)</label><input className="inp" type="time" value={e.endTime} onChange={(x) => set({ endTime: x.target.value })} /></div>
        </div>
      )}
      <label className="lbl">Repeat</label>
      <div className="chips">
        {REPEATS.map(([k, l]) => <button key={k} className={`chip${e.repeat === k ? ' on' : ''}`} onClick={() => set({ repeat: k })}>{l}</button>)}
      </div>
      <label className="lbl">🔔 Reminder{allDay ? ' (all-day items remind at 9:00)' : ''}</label>
      <div className="chips">
        {REMINDS.map(([k, l]) => <button key={k} className={`chip${e.remind === k ? ' on' : ''}`} onClick={() => set({ remind: k })}>{l}</button>)}
      </div>
      {!more ? (
        <button className="tiny bold" style={{ color: 'var(--ac)', marginTop: 12 }} onClick={() => setMore(true)}>+ Notes & colour</button>
      ) : (
        <>
          <label className="lbl">Notes</label>
          <textarea className="inp" style={{ minHeight: 60 }} value={e.notes} onChange={(x) => set({ notes: x.target.value })} placeholder="Address, what to bring…" />
          <label className="lbl">Colour</label>
          <ColorPicker value={e.color} onChange={(color) => set({ color })} />
        </>
      )}
      <div className="btns">
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn" disabled={!e.title.trim()} onClick={() => { saveEvent({ ...e, title: e.title.trim(), emoji: e.emoji || '📅', id: e.id || 'ev_' + uid() }); onClose(); }}>Save</button>
      </div>
      {value.id && <button className="btn danger block" style={{ marginTop: 8 }} onClick={() => setConfirm(true)}>Delete{e.repeat !== 'none' ? ' (all repeats)' : ''}</button>}
      <Confirm open={confirm} icon={e.emoji} message={`Delete "${e.title}"?`} onClose={() => setConfirm(false)} onConfirm={() => { deleteEvent(e.id); onClose(); }} />
    </Sheet>
  );
}

// ── Per-chore day menu: skip / move / swap ──────────────────────────────────
export function ChoreDayMenu({ chore, day, onClose }: { chore: Chore; day: string; onClose: () => void }) {
  const chores = useData((d) => d.chores);
  const choreDays = useData((d) => d.choreDays);
  const { skipChore, moveChore, swapChore } = useStore();
  const [mode, setMode] = useState<'menu' | 'move' | 'swap'>('menu');
  const [to, setTo] = useState(dateKey(addDays(parseKey(day), 1)));
  const [edit, setEdit] = useState(false);
  const onDay = new Set(choresOn(chores, choreDays, parseKey(day)).map((x) => x.chore.id));
  const swapOptions = chores.filter((c) => c.id !== chore.id && !onDay.has(c.id));
  const quick = [1, 2, 3, 7].map((n) => dateKey(addDays(parseKey(day), n)));
  if (edit) return <ChoreEditor chore={chore} onClose={onClose} />;
  return (
    <Sheet open onClose={onClose} title={<>{chore.emoji} {chore.name} <span className="small muted">· {shortDay(day)}</span></>}>
      {mode === 'menu' && (
        <div className="col">
          <button className="btn ghost block" onClick={() => { skipChore(chore.id, day); onClose(); }}>⏭️ Skip it {day === dateKey() ? 'today' : 'this day'}</button>
          <button className="btn ghost block" onClick={() => setMode('move')}>📆 Move to another day</button>
          <button className="btn ghost block" disabled={!swapOptions.length} onClick={() => setMode('swap')}>🔄 Swap for a different chore</button>
          <button className="btn ghost block" onClick={() => setEdit(true)}>✏️ Edit chore (every day)</button>
          <div className="tiny muted center">Skip, move and swap only change this one day — the regular schedule stays the same.</div>
        </div>
      )}
      {mode === 'move' && (
        <>
          <label className="lbl">Move to</label>
          <div className="chips" style={{ marginBottom: 8 }}>
            {quick.map((k) => <button key={k} className={`chip${to === k ? ' on' : ''}`} onClick={() => setTo(k)}>{shortDay(k)}</button>)}
          </div>
          <input className="inp" type="date" value={to} onChange={(x) => x.target.value && setTo(x.target.value)} />
          <div className="btns">
            <button className="btn ghost" onClick={() => setMode('menu')}>Back</button>
            <button className="btn" disabled={to === day} onClick={() => { moveChore(chore.id, day, to); onClose(); }}>Move to {shortDay(to)}</button>
          </div>
        </>
      )}
      {mode === 'swap' && (
        <>
          <div className="small muted" style={{ marginBottom: 8 }}>Do one of these instead of {chore.name.toLowerCase()} {day === dateKey() ? 'today' : 'that day'}:</div>
          {swapOptions.map((c) => <ChoreRow key={c.id} c={c} onEdit={() => { swapChore(chore.id, c.id, day); onClose(); }} />)}
          <button className="btn ghost block" style={{ marginTop: 6 }} onClick={() => setMode('menu')}>Back</button>
        </>
      )}
    </Sheet>
  );
}

// ── "Add to this day" sheet ─────────────────────────────────────────────────
export function AddToDay({ day, onClose }: { day: string; onClose: () => void }) {
  const chores = useData((d) => d.chores);
  const choreDays = useData((d) => d.choreDays);
  const addChoreToDay = useStore((s) => s.addChoreToDay);
  const [step, setStep] = useState<'pick' | 'chore' | 'newChore' | CalEvent>('pick');
  const onDay = new Set(choresOn(chores, choreDays, parseKey(day)).map((x) => x.chore.id));
  const avail = chores.filter((c) => !onDay.has(c.id));
  if (typeof step === 'object') return <EventEditor value={step} onClose={onClose} />;
  if (step === 'newChore') return <ChoreEditor chore={null} preset={{ freq: 'once', onceDate: day }} onClose={onClose} />;
  return (
    <Sheet open onClose={onClose} title={`Add to ${shortDay(day)}`}>
      {step === 'pick' && (
        <div className="col">
          <button className="btn ghost block" onClick={() => setStep(blankEvent(day, 'event'))}>📅 Event <span className="tiny muted">— appointment, plans, birthday</span></button>
          <button className="btn ghost block" onClick={() => setStep(blankEvent(day, 'task'))}>✅ Task <span className="tiny muted">— a to-do for that day, +{XP.calendarTask} 👑</span></button>
          <button className="btn ghost block" onClick={() => setStep('chore')} disabled={!avail.length}>🧹 One of my chores <span className="tiny muted">— extra, just this day</span></button>
          <button className="btn ghost block" onClick={() => setStep('newChore')}>✨ New one-time chore</button>
        </div>
      )}
      {step === 'chore' && (
        <>
          <div className="small muted" style={{ marginBottom: 8 }}>Tap a chore to add it to {shortDay(day).toLowerCase() === 'today' ? 'today' : fmtDay(day, { weekday: 'long', month: 'short', day: 'numeric' })}:</div>
          {avail.map((c) => <ChoreRow key={c.id} c={c} onEdit={() => { addChoreToDay(c.id, day); onClose(); }} />)}
          <button className="btn ghost block" style={{ marginTop: 6 }} onClick={() => setStep('pick')}>Back</button>
        </>
      )}
    </Sheet>
  );
}

// ── The planner calendar ────────────────────────────────────────────────────
export function PlannerCalendar() {
  const d = useData((x) => x);
  const toggleChore = useStore((s) => s.toggleChore);
  const restoreChore = useStore((s) => s.restoreChore);
  const today = dateKey();
  const [ym, setYm] = useState(() => ({ y: new Date().getFullYear(), m: new Date().getMonth() }));
  const [sel, setSel] = useState(today);
  const [modal, setModal] = useState<null | { k: 'add' } | { k: 'event'; e: CalEvent } | { k: 'chore'; c: Chore }>(null);
  const first = new Date(ym.y, ym.m, 1).getDay();
  const nDays = new Date(ym.y, ym.m + 1, 0).getDate();
  const nav = (dir: number) =>
    setYm(({ y, m }) => {
      const mm = m + dir;
      return mm > 11 ? { y: y + 1, m: 0 } : mm < 0 ? { y: y - 1, m: 11 } : { y, m: mm };
    });

  const selDate = parseKey(sel);
  const dayChores = choresOn(d.chores, d.choreDays, selDate);
  const skipped = skippedOn(d.chores, d.choreDays, selDate);
  const dayEvents = eventsOn(d.events, selDate);
  const dayTasks = d.growth.tasks.filter((t) => t.due === sel);
  const daySched = d.love.schedule.filter((s) => scheduleActiveOn(s, selDate));
  const done = d.days[sel]?.done ?? {};
  const isToday = sel === today;
  const isPast = sel < today;

  return (
    <>
      <div className="row" style={{ marginBottom: 10 }}>
        <button className="icon-btn" onClick={() => nav(-1)} aria-label="Previous month">◀</button>
        <div className="grow center bold" style={{ fontSize: 16 }}>{MONTH_NAMES[ym.m]} {ym.y}</div>
        <button className="icon-btn" onClick={() => nav(1)} aria-label="Next month">▶</button>
      </div>
      <div className="cal">
        {DAY_NAMES.map((n) => <div key={n} className="dl">{n.slice(0, 2)}</div>)}
        {Array.from({ length: first }, (_, i) => <div key={'e' + i} />)}
        {Array.from({ length: nDays }, (_, i) => {
          const date = new Date(ym.y, ym.m, i + 1, 12);
          const k = dateKey(date);
          const ch = choresOn(d.chores, d.choreDays, date);
          const ev = eventsOn(d.events, date);
          const hasDue = d.growth.tasks.some((t) => !t.done && t.due === k);
          return (
            <button key={k} className={`${k === today ? 'today' : ''} ${sel === k ? 'sel' : ''}`} onClick={() => setSel(k)} aria-label={fmtDay(k)} style={{ opacity: k < today && sel !== k ? 0.6 : 1 }}>
              {i + 1}
              <span className="dots">
                {ev.slice(0, 2).map((e) => <i key={e.id} style={{ background: e.color, borderRadius: 1 }} />)}
                {hasDue && <i style={{ background: '#6c3bff', borderRadius: 1 }} />}
                {ch.slice(0, Math.max(0, 4 - ev.length - (hasDue ? 1 : 0))).map((x) => <i key={x.chore.id} style={{ background: x.chore.color }} />)}
              </span>
            </button>
          );
        })}
      </div>
      <div className="row tiny muted" style={{ gap: 12, margin: '6px 2px 0' }}>
        <span>■ events & tasks</span><span>● chores</span>
        {(ym.y !== new Date().getFullYear() || ym.m !== new Date().getMonth() || sel !== today) && (
          <button className="bold" style={{ marginLeft: 'auto', color: 'var(--ac)' }} onClick={() => { setSel(today); setYm({ y: new Date().getFullYear(), m: new Date().getMonth() }); }}>Jump to today</button>
        )}
      </div>

      <div className="sec" style={{ marginTop: 14 }}>
        📅 {fmtDay(sel)}{isToday ? ' · today' : ''}
        <button className="more" onClick={() => setModal({ k: 'add' })}>+ Add</button>
      </div>

      {dayEvents.map((e) => <EventRow key={e.id} e={e} day={sel} onOpen={() => setModal({ k: 'event', e })} />)}

      {daySched.map((s) => (
        <div key={s.id} className="task" style={{ background: '#e3f2fd', borderColor: '#42a5f540', color: '#0d2a45' }}>
          <div className="em">{s.em}</div>
          <div className="grow"><div className="ttl">{s.title}</div><div className="tiny bold" style={{ color: '#1e88e5' }}>{s.timeFrom && s.timeTo ? `⏰ ${s.timeFrom}–${s.timeTo} · ` : ''}schedule block</div></div>
        </div>
      ))}

      {dayTasks.map((t) => {
        const u = getUrg(t.urgency);
        return (
          <div key={t.id} className={`task${t.done ? ' done' : ''}`} style={{ borderColor: 'var(--bdr)', borderLeft: `5px solid ${u.color}` }}>
            <div className="grow"><div className="ttl">{t.text}</div><div className="tiny bold" style={{ color: u.color }}>🌀 Growth task due · {u.id}</div></div>
          </div>
        );
      })}

      {dayChores.map(({ chore: c, extra }) => (
        <ChoreRow
          key={c.id}
          c={c}
          extra={extra}
          done={!!done[`chore:${c.id}`]}
          onToggle={isToday ? () => toggleChore(c.id) : undefined}
          onEdit={isToday ? undefined : () => setModal({ k: 'chore', c })}
          onMore={isPast ? undefined : () => setModal({ k: 'chore', c })}
          preview={isPast}
        />
      ))}

      {skipped.length > 0 && (
        <div className="card soft small">
          <div className="tiny bold muted" style={{ textTransform: 'uppercase', marginBottom: 4 }}>Skipped this day</div>
          {skipped.map((c) => (
            <div key={c.id} className="row" style={{ padding: '4px 0' }}>
              <span className="grow" style={{ textDecoration: 'line-through', opacity: 0.7 }}>{c.emoji} {c.name}</span>
              {!isPast && <button className="tiny bold" style={{ color: 'var(--ac)' }} onClick={() => restoreChore(c.id, sel)}>Restore</button>}
            </div>
          ))}
        </div>
      )}

      {!dayEvents.length && !dayChores.length && !dayTasks.length && !daySched.length && (
        <div className="card soft center small muted">Nothing planned{isPast ? '' : ' — tap + to add something'}.</div>
      )}

      {!isPast && <button className="fab" aria-label="Add to this day" onClick={() => setModal({ k: 'add' })}>＋</button>}
      {modal?.k === 'add' && <AddToDay day={sel} onClose={() => setModal(null)} />}
      {modal?.k === 'event' && <EventEditor value={modal.e} onClose={() => setModal(null)} />}
      {modal?.k === 'chore' && <ChoreDayMenu chore={modal.c} day={sel} onClose={() => setModal(null)} />}
    </>
  );
}

/** Compact "coming up" list for the Today screen. */
export function UpcomingEvents({ days = 7, onOpen }: { days?: number; onOpen: (e: CalEvent) => void }) {
  const events = useData((d) => d.events);
  const items: { e: CalEvent; k: string }[] = [];
  for (let i = 1; i <= days; i++) {
    const date = addDays(new Date(), i);
    for (const e of eventsOn(events, date)) items.push({ e, k: dateKey(date) });
  }
  if (!items.length) return null;
  return (
    <div className="card">
      <div className="tiny bold muted" style={{ textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 6 }}>Coming up this week</div>
      {items.slice(0, 6).map(({ e, k }) => (
        <button key={e.id + k} className="row small" style={{ width: '100%', padding: '5px 0', textAlign: 'left' }} onClick={() => onOpen(e)}>
          <span style={{ width: 24 }}>{e.emoji}</span>
          <span className="grow bold ellipsis">{e.title}</span>
          <span className="tiny muted">{shortDay(k)}{e.time ? ` · ${fmt12(e.time)}` : ''}</span>
        </button>
      ))}
    </div>
  );
}

