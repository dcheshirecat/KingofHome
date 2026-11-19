import { useState } from 'react';
import { Confirm, DayPicker, Empty, Seg, Sheet, Switch } from '../components/ui';
import { BUILT_IN_LOVE, FREQ_COLORS, FREQ_LABELS } from '../data/catalog';
import { dateKey, fmtMins, nowMins } from '../lib/dates';
import { scheduleLabel } from '../lib/rules';
import { uid, useData, useStore } from '../store/store';
import { useUI } from '../store/ui';
import type { LoveTask, PinnedFreq, PinnedTask, ScheduleItem, TodayLoveSlot } from '../store/types';

// ── Rows shared with the Today screen ───────────────────────────────────────
export function LoveRow({ task, slot, done, late, onToggle, onSwap }: { task: LoveTask; slot?: TodayLoveSlot; done: boolean; late: boolean; onToggle: () => void; onSwap?: () => void }) {
  const n = nowMins();
  const isLate = !done && !!slot && slot.endMin != null && n > slot.endMin;
  const isNow = !done && !!slot && slot.startMin != null && n >= slot.startMin && n <= slot.endMin!;
  const pts = (isLate || late) ? Math.max(1, Math.floor(task.pts / 2)) : task.pts;
  const when = slot?.startMin != null ? `${fmtMins(slot.startMin)} – ${fmtMins(slot.endMin!)}` : task.time;
  return (
    <div>
      <div
        className={`task${done ? ' done' : ''}`}
        onClick={onToggle}
        style={{ background: done ? 'color-mix(in srgb, var(--good) 12%, var(--surface))' : isLate ? '#fff3e0' : task.color, borderColor: isNow ? task.dot : task.dot + '40', color: done ? undefined : '#3a2a0a' }}
      >
        <div className="em">{done ? '✅' : isLate ? '⌛' : task.em}</div>
        <div className="grow">
          <div className="ttl">{task.title}</div>
          <div className="meta">
            {when && <span className="tiny bold" style={{ color: isLate ? '#e07b00' : task.dot }}>⏰ {when}</span>}
            {isLate && <span className="tiny bold" style={{ color: '#ff5722' }}>LATE · half crowns</span>}
            {isNow && <span className="tiny bold" style={{ color: task.dot }}>● Now</span>}
          </div>
        </div>
        <span className="pts" style={{ color: done ? 'var(--good)' : isLate ? '#e07b00' : task.dot }}>+{pts}</span>
      </div>
      {onSwap && !done && (
        <div style={{ textAlign: 'right', marginTop: -4, marginBottom: 6 }}>
          <button className="tiny bold muted" style={{ padding: '2px 6px' }} onClick={onSwap}>
            🔄 not relevant today?
          </button>
        </div>
      )}
    </div>
  );
}

export function PinnedRow({ t, done, onToggle }: { t: PinnedTask; done: boolean; onToggle: () => void }) {
  const fc = FREQ_COLORS[t.frequency];
  return (
    <div className={`task${done ? ' done' : ''}`} onClick={onToggle} style={{ background: done ? 'color-mix(in srgb, var(--good) 12%, var(--surface))' : '#fff9c4', borderColor: '#f9a82540', color: done ? undefined : '#3a2a0a' }}>
      <div className="em">{done ? '✅' : t.em}</div>
      <div className="grow">
        <div className="ttl">{t.title}</div>
        <div className="meta">
          {t.time && <span className="tiny bold" style={{ color: '#c68400' }}>⏰ {t.time}</span>}
          {t.frequency !== 'daily' && <span className="tag" style={{ background: fc.bg, color: fc.tx }}>{FREQ_LABELS[t.frequency]}</span>}
        </div>
      </div>
      <span className="pts" style={{ color: '#c68400' }}>+{Math.max(1, Math.floor(t.pts / 2))}</span>
    </div>
  );
}

export function ScheduleRow({ s, done, onToggle }: { s: ScheduleItem; done: boolean; onToggle: () => void }) {
  return (
    <div className={`task${done ? ' done' : ''}`} onClick={onToggle} style={{ background: done ? 'color-mix(in srgb, var(--good) 12%, var(--surface))' : '#e3f2fd', borderColor: '#42a5f540', color: done ? undefined : '#0d2a45' }}>
      <div className="em">{done ? '✅' : s.em}</div>
      <div className="grow">
        <div className="ttl">{s.title}</div>
        {s.timeFrom && s.timeTo && <div className="tiny bold" style={{ color: '#1e88e5', marginTop: 2 }}>⏰ {s.timeFrom}–{s.timeTo}</div>}
      </div>
    </div>
  );
}

// ── Screen ──────────────────────────────────────────────────────────────────
export function Love() {
  const sub = useUI((s) => s.sub.love) as 'pool' | 'pinned' | 'schedule';
  const setSub = useUI((s) => s.setSub);
  return (
    <>
      <Seg value={sub} onChange={(v) => setSub('love', v)} options={[['pool', '🎯 Pool'], ['pinned', '📌 Pinned'], ['schedule', '📅 Schedule']]} />
      {sub === 'pool' && <Pool />}
      {sub === 'pinned' && <Pinned />}
      {sub === 'schedule' && <Schedule />}
    </>
  );
}

function Pool() {
  const custom = useData((d) => d.love.custom);
  const disabled = useData((d) => d.love.disabled);
  const { togglePool, addCustomLove, deleteCustomLove } = useStore();
  const [form, setForm] = useState(false);
  const [del, setDel] = useState<LoveTask | null>(null);
  const [n, setN] = useState({ em: '⭐', title: '', pts: 15, time: 'Anytime' });
  const all = [...BUILT_IN_LOVE, ...custom];
  const dis = new Set(disabled);
  return (
    <>
      <div className="card soft small muted">
        Each morning’s check-in picks two acts of love from this pool, fitted around your schedule. Toggle tasks off to keep them out. <b style={{ color: 'var(--ac)' }}>{all.filter((t) => !dis.has(t.id)).length}/{all.length} enabled.</b>
      </div>
      <button className="btn dashed" style={{ marginBottom: 10 }} onClick={() => setForm(true)}>
        + Add custom task ⭐
      </button>
      {all.map((t) => {
        const on = !dis.has(t.id);
        return (
          <div key={t.id} className="task" style={{ background: on ? t.color : 'var(--card)', borderColor: on ? t.dot + '50' : 'var(--bdr)', opacity: on ? 1 : 0.55, color: on ? '#3a2a0a' : undefined }}>
            <div className="em">{t.em}</div>
            <div className="grow">
              <div className="ttl">{t.title}</div>
              <div className="tiny bold" style={{ color: t.dot, marginTop: 2 }}>
                {t.pts} crowns · {t.cat === 'service' ? 'Service' : t.cat === 'plan' ? 'Planning' : 'Custom'}
              </div>
            </div>
            {t.cat === 'custom' && (
              <button className="icon-btn" style={{ background: '#fce4ec', color: '#e53935' }} onClick={() => setDel(t)} aria-label="Delete">
                ✕
              </button>
            )}
            <Switch on={on} onChange={() => togglePool(t.id)} label={`Enable ${t.title}`} />
          </div>
        );
      })}
      <Sheet open={form} onClose={() => setForm(false)} title="New custom task ⭐">
        <div className="row">
          <input className="inp" style={{ width: 56, textAlign: 'center', fontSize: 20 }} value={n.em} maxLength={4} onChange={(e) => setN({ ...n, em: e.target.value })} aria-label="Emoji" />
          <input className="inp grow" value={n.title} onChange={(e) => setN({ ...n, title: e.target.value })} placeholder="Task name…" autoFocus />
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <input className="inp grow" value={n.time} onChange={(e) => setN({ ...n, time: e.target.value })} placeholder="When? e.g. Evening" />
          <input className="inp" type="number" min={5} max={50} style={{ width: 90 }} value={n.pts} onChange={(e) => setN({ ...n, pts: Number(e.target.value) })} aria-label="Crowns" />
        </div>
        <div className="tiny muted" style={{ marginTop: 6 }}>Crowns: 5–50</div>
        <div className="btns">
          <button className="btn ghost" onClick={() => setForm(false)}>Cancel</button>
          <button
            className="btn"
            disabled={!n.title.trim()}
            onClick={() => {
              addCustomLove({ em: n.em || '⭐', title: n.title.trim(), pts: Math.max(5, Math.min(50, n.pts || 15)), time: n.time || 'Anytime' });
              setN({ em: '⭐', title: '', pts: 15, time: 'Anytime' });
              setForm(false);
            }}
          >
            Add to pool
          </button>
        </div>
      </Sheet>
      <Confirm open={!!del} icon={del?.em} message={`Delete "${del?.title}"?`} onClose={() => setDel(null)} onConfirm={() => del && deleteCustomLove(del.id)} />
    </>
  );
}

const blankPinned = (): PinnedTask => ({ id: '', em: '📌', title: '', time: 'Anytime', pts: 10, frequency: 'daily', remindAt: '' });

function Pinned() {
  const list = useData((d) => d.love.pinned);
  const periodDone = useData((d) => d.love.periodDone);
  const { savePinned, deletePinned } = useStore();
  const [edit, setEdit] = useState<PinnedTask | null>(null);
  const [del, setDel] = useState<PinnedTask | null>(null);
  return (
    <>
      <button className="btn dashed" style={{ marginBottom: 10, color: '#c68400', borderColor: '#f9a82570' }} onClick={() => setEdit(blankPinned())}>
        + Add pinned habit 📌
      </button>
      {!list.length && <Empty icon="📌">No pinned habits yet.<br />Add daily, weekly or monthly must-dos!</Empty>}
      {list.map((t) => {
        const fc = FREQ_COLORS[t.frequency];
        const doneThisPeriod = t.frequency !== 'daily' && !!periodDone[t.id];
        return (
          <div key={t.id} className="task" style={{ background: '#fff9c4', borderColor: '#f9a82540', color: '#3a2a0a' }} onClick={() => setEdit(t)}>
            <div className="em">{t.em}</div>
            <div className="grow">
              <div className="ttl">{t.title}</div>
              <div className="meta">
                <span className="tiny bold" style={{ color: '#c68400' }}>⏰ {t.time} · {Math.max(1, Math.floor(t.pts / 2))} crowns</span>
                <span className="tag" style={{ background: fc.bg, color: fc.tx }}>{FREQ_LABELS[t.frequency]}</span>
                {t.remindAt && <span className="tag" style={{ background: '#fff', color: '#c68400' }}>🔔 {t.remindAt}</span>}
                {doneThisPeriod && <span className="tiny bold" style={{ color: 'var(--good)' }}>✓ done this {t.frequency === 'weekly' ? 'week' : 'month'}</span>}
              </div>
            </div>
            <button className="icon-btn" style={{ background: '#fce4ec', color: '#e53935' }} onClick={(e) => { e.stopPropagation(); setDel(t); }} aria-label="Delete">✕</button>
          </div>
        );
      })}
      {edit && (
        <Sheet open onClose={() => setEdit(null)} title={edit.id ? 'Edit pinned habit' : 'New pinned habit 📌'}>
          <PinnedForm value={edit} onCancel={() => setEdit(null)} onSave={(t) => { savePinned({ ...t, id: t.id || 'pin_' + uid() }); setEdit(null); }} />
        </Sheet>
      )}
      <Confirm open={!!del} icon={del?.em} message={`Delete "${del?.title}"?`} onClose={() => setDel(null)} onConfirm={() => del && deletePinned(del.id)} />
    </>
  );
}

function PinnedForm({ value, onSave, onCancel }: { value: PinnedTask; onSave: (t: PinnedTask) => void; onCancel: () => void }) {
  const [t, setT] = useState(value);
  const help: Record<PinnedFreq, string> = {
    daily: 'Shows every day. Earns half crowns.',
    weekly: 'Shows every day until done once this week, then hides until next week.',
    monthly: 'Shows every day until done once this month, then hides until next month.',
  };
  return (
    <>
      <div className="row">
        <input className="inp" style={{ width: 56, textAlign: 'center', fontSize: 20 }} value={t.em} maxLength={4} onChange={(e) => setT({ ...t, em: e.target.value })} aria-label="Emoji" />
        <input className="inp grow" value={t.title} onChange={(e) => setT({ ...t, title: e.target.value })} placeholder="e.g. Clean cat litter" autoFocus />
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <input className="inp grow" value={t.time} onChange={(e) => setT({ ...t, time: e.target.value })} placeholder="Time / when" />
        <input className="inp" type="number" min={1} max={50} style={{ width: 90 }} value={t.pts} onChange={(e) => setT({ ...t, pts: Number(e.target.value) })} aria-label="Points" />
      </div>
      <label className="lbl">How often?</label>
      <div className="chips">
        {(['daily', 'weekly', 'monthly'] as const).map((f) => (
          <button key={f} className={`chip${t.frequency === f ? ' on' : ''}`} onClick={() => setT({ ...t, frequency: f })}>
            {f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>
      <div className="tiny muted" style={{ marginTop: 6 }}>{help[t.frequency]}</div>
      <label className="lbl">Daily reminder (optional)</label>
      <input className="inp" type="time" value={t.remindAt} onChange={(e) => setT({ ...t, remindAt: e.target.value })} />
      <div className="btns">
        <button className="btn ghost" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={!t.title.trim()} onClick={() => onSave({ ...t, title: t.title.trim(), pts: Math.max(1, Math.min(50, t.pts || 10)), em: t.em || '📌' })}>Save</button>
      </div>
    </>
  );
}

const blankSched = (): ScheduleItem => ({ id: '', em: '🏋️', title: '', timeFrom: '', timeTo: '', scheduleType: 'days', days: [], date: dateKey(), repeat: 'none' });

function Schedule() {
  const list = useData((d) => d.love.schedule);
  const { saveSchedule, deleteSchedule } = useStore();
  const [edit, setEdit] = useState<ScheduleItem | null>(null);
  const [del, setDel] = useState<ScheduleItem | null>(null);
  const byDate = list.filter((i) => i.scheduleType === 'date').sort((a, b) => (a.date! > b.date! ? 1 : -1));
  const byDay = list.filter((i) => i.scheduleType === 'days');
  const row = (s: ScheduleItem) => (
    <div key={s.id} className="task" style={{ background: '#e3f2fd', borderColor: '#42a5f540', color: '#0d2a45' }} onClick={() => setEdit(s)}>
      <div className="em">{s.em}</div>
      <div className="grow">
        <div className="ttl">{s.title}</div>
        {s.timeFrom && s.timeTo && <div className="tiny bold" style={{ color: '#42a5f5' }}>⏰ {s.timeFrom}–{s.timeTo}</div>}
        <div className="tiny bold" style={{ color: '#1e88e5' }}>{scheduleLabel(s)}</div>
      </div>
      <button className="icon-btn" style={{ background: '#fce4ec', color: '#e53935' }} onClick={(e) => { e.stopPropagation(); setDel(s); }} aria-label="Delete">✕</button>
    </div>
  );
  return (
    <>
      <button className="btn dashed" style={{ marginBottom: 10, color: '#1e88e5', borderColor: '#42a5f570' }} onClick={() => setEdit(blankSched())}>
        + Add schedule block 📅
      </button>
      {!list.length && <Empty icon="📅">No schedule blocks yet.<br />Add shifts, gym, appointments — acts of love will fit around them!</Empty>}
      {!!byDate.length && <div className="sec">By date</div>}
      {byDate.map(row)}
      {!!byDay.length && <div className="sec">By day of week</div>}
      {byDay.map(row)}
      {edit && (
        <Sheet open onClose={() => setEdit(null)} title={edit.id ? 'Edit schedule block' : 'New schedule block 📅'}>
          <SchedForm value={edit} onCancel={() => setEdit(null)} onSave={(s) => { saveSchedule({ ...s, id: s.id || 'sch_' + uid() }); setEdit(null); }} />
        </Sheet>
      )}
      <Confirm open={!!del} icon={del?.em} message={`Delete "${del?.title}"?`} onClose={() => setDel(null)} onConfirm={() => del && deleteSchedule(del.id)} />
    </>
  );
}

function SchedForm({ value, onSave, onCancel }: { value: ScheduleItem; onSave: (s: ScheduleItem) => void; onCancel: () => void }) {
  const [s, setS] = useState(value);
  const valid = s.title.trim() && (s.scheduleType === 'days' ? s.days.length > 0 : !!s.date);
  return (
    <>
      <div className="row">
        <input className="inp" style={{ width: 56, textAlign: 'center', fontSize: 20 }} value={s.em} maxLength={4} onChange={(e) => setS({ ...s, em: e.target.value })} aria-label="Emoji" />
        <input className="inp grow" value={s.title} onChange={(e) => setS({ ...s, title: e.target.value })} placeholder="Gym, Psychologist, Work…" autoFocus />
      </div>
      <div className="row" style={{ marginTop: 4 }}>
        <div className="grow">
          <label className="lbl">From</label>
          <input className="inp" type="time" value={s.timeFrom} onChange={(e) => setS({ ...s, timeFrom: e.target.value })} />
        </div>
        <div className="grow">
          <label className="lbl">To</label>
          <input className="inp" type="time" value={s.timeTo} onChange={(e) => setS({ ...s, timeTo: e.target.value })} />
        </div>
      </div>
      <label className="lbl">Schedule type</label>
      <div className="chips">
        <button className={`chip${s.scheduleType === 'days' ? ' on' : ''}`} onClick={() => setS({ ...s, scheduleType: 'days' })}>By day of week</button>
        <button className={`chip${s.scheduleType === 'date' ? ' on' : ''}`} onClick={() => setS({ ...s, scheduleType: 'date' })}>Specific date</button>
      </div>
      {s.scheduleType === 'days' ? (
        <>
          <label className="lbl">Appears on</label>
          <DayPicker days={s.days} onChange={(days) => setS({ ...s, days })} />
        </>
      ) : (
        <>
          <label className="lbl">Date</label>
          <input className="inp" type="date" value={s.date ?? ''} onChange={(e) => setS({ ...s, date: e.target.value })} />
          <label className="lbl">Repeat?</label>
          <div className="chips">
            <button className={`chip${s.repeat === 'none' ? ' on' : ''}`} onClick={() => setS({ ...s, repeat: 'none' })}>No repeat</button>
            <button className={`chip${s.repeat === 'weekly' ? ' on' : ''}`} onClick={() => setS({ ...s, repeat: 'weekly' })}>Repeat weekly</button>
          </div>
          <div className="tiny muted" style={{ marginTop: 6 }}>{s.repeat === 'none' ? 'One-time — disappears automatically after this date.' : 'Repeats every week on the same day.'}</div>
        </>
      )}
      <div className="tiny muted" style={{ marginTop: 8 }}>Acts of love are auto-scheduled around this block.</div>
      <div className="btns">
        <button className="btn ghost" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={!valid} onClick={() => onSave({ ...s, title: s.title.trim(), em: s.em || '📅' })}>Save</button>
      </div>
    </>
  );
}
