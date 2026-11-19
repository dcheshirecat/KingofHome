import { useState } from 'react';
import { Bar, Confirm, Empty, Seg, useToday } from '../components/ui';
import { FOCUS_CATS, MOOD_VALUES, PROMISE_SECTIONS, TONES, getCat, getUrg } from '../data/catalog';
import { addDays, dateKey, daysUntil, fmtDate, fmtShort, parseKey } from '../lib/dates';
import { journalStreak, taskDueState, weeklyCheckInDue } from '../lib/rules';
import { useData, useStore } from '../store/store';
import { useUI } from '../store/ui';
import type { Feedback, GrowthTask, Promise_ } from '../store/types';
import { CheckInForm, FeedbackDetail, FeedbackForm, JournalForm, MomentForm, PromiseForm, SayForm, TaskDetail, TaskForm } from './GrowthForms';

type Sub = 'feedback' | 'moments' | 'journal' | 'tasks' | 'contract' | 'say' | 'insights';
type Modal =
  | { k: 'fbNew' } | { k: 'fbEdit'; item: Feedback } | { k: 'fbDetail'; id: string }
  | { k: 'moment' } | { k: 'journal'; fid: string }
  | { k: 'taskNew' } | { k: 'taskEdit'; t: GrowthTask } | { k: 'taskDetail'; id: string }
  | { k: 'promise'; item: Promise_ | null; section: string } | { k: 'checkin' } | { k: 'say' };

export function DueBadge({ t }: { t: GrowthTask }) {
  if (!t.due) return null;
  const st = taskDueState(t);
  const d = daysUntil(t.due);
  const map = {
    overdue: ['#ff3b3b', `⚠ ${Math.abs(d)}d overdue`],
    today: ['#ff3b3b', '⚠ Due today'],
    soon: ['#e07b00', `⏰ ${d}d left`],
    later: ['var(--sub)', `📅 ${fmtShort(parseKey(t.due))}`],
    none: ['', ''],
  } as const;
  const [c, l] = map[st];
  return <span className="tag" style={{ background: 'var(--card)', color: c }}>{l}</span>;
}

export function GrowthTaskRow({ t, onOpen, onToggle }: { t: GrowthTask; onOpen: () => void; onToggle: () => void }) {
  const u = getUrg(t.urgency);
  const lf = useData((d) => d.growth.feedback.find((f) => f.id === t.linkedFeedback));
  return (
    <div className={`task${t.done ? ' done' : ''}`} style={{ borderColor: 'var(--bdr)', borderLeft: `5px solid ${u.color}` }} onClick={onOpen}>
      <div className="grow">
        <div className="ttl">{t.text}</div>
        <div className="meta">
          <span className="tag" style={{ background: u.color + '1c', color: u.color, textTransform: 'capitalize' }}>{u.emoji} {u.id}</span>
          {!t.done && <DueBadge t={t} />}
          {lf && <span className="tag" style={{ background: 'var(--card)', color: 'var(--ac)' }}>🔗 {lf.text.slice(0, 24)}…</span>}
        </div>
      </div>
      <button className={`check${t.done ? ' on' : ''}`} onClick={(e) => { e.stopPropagation(); onToggle(); }} aria-label={t.done ? 'Mark pending' : 'Mark done'}>{t.done ? '✓' : ''}</button>
    </div>
  );
}

export function Growth() {
  const sub = useUI((s) => s.sub.growth) as Sub;
  const setSub = useUI((s) => s.setSub);
  const [modal, setModal] = useState<Modal | null>(null);
  const close = () => setModal(null);
  const fabAction: Record<Sub, () => void> = {
    feedback: () => setModal({ k: 'fbNew' }),
    moments: () => setModal({ k: 'moment' }),
    journal: () => setModal({ k: 'journal', fid: '' }),
    tasks: () => setModal({ k: 'taskNew' }),
    contract: () => setModal({ k: 'promise', item: null, section: 'household' }),
    say: () => setModal({ k: 'say' }),
    insights: () => setModal({ k: 'fbNew' }),
  };
  return (
    <>
      <Seg
        value={sub}
        onChange={(v) => setSub('growth', v)}
        options={[['feedback', '💬 Feedback'], ['moments', '💛 Moments'], ['journal', '📓 Journal'], ['tasks', '✅ Tasks'], ['contract', '📜 Contract'], ['say', '🗣 Say It'], ['insights', '📊 Insights']]}
      />
      {sub === 'feedback' && <FeedbackList open={(id) => setModal({ k: 'fbDetail', id })} />}
      {sub === 'moments' && <Moments />}
      {sub === 'journal' && <Journal reflect={(fid) => setModal({ k: 'journal', fid })} />}
      {sub === 'tasks' && <Tasks open={(id) => setModal({ k: 'taskDetail', id })} />}
      {sub === 'contract' && <Contract edit={(item, section) => setModal({ k: 'promise', item, section })} checkin={() => setModal({ k: 'checkin' })} />}
      {sub === 'say' && <SayIt create={() => setModal({ k: 'say' })} />}
      {sub === 'insights' && <Insights open={(id) => setModal({ k: 'fbDetail', id })} />}

      <button className="fab" aria-label="Add" onClick={fabAction[sub]}>＋</button>

      {modal?.k === 'fbNew' && <FeedbackForm item={null} onClose={close} />}
      {modal?.k === 'fbEdit' && <FeedbackForm item={modal.item} onClose={close} />}
      {modal?.k === 'fbDetail' && <FeedbackDetailWrap id={modal.id} setModal={setModal} />}
      {modal?.k === 'moment' && <MomentForm onClose={close} />}
      {modal?.k === 'journal' && <JournalForm feedbackId={modal.fid} onClose={close} />}
      {modal?.k === 'taskNew' && <TaskForm task={null} onClose={close} />}
      {modal?.k === 'taskEdit' && <TaskForm task={modal.t} onClose={close} />}
      {modal?.k === 'taskDetail' && <TaskDetailWrap id={modal.id} setModal={setModal} />}
      {modal?.k === 'promise' && <PromiseForm item={modal.item} section={modal.section} onClose={close} />}
      {modal?.k === 'checkin' && <CheckInForm onClose={close} />}
      {modal?.k === 'say' && <SayForm onClose={close} />}
    </>
  );
}

function FeedbackDetailWrap({ id, setModal }: { id: string; setModal: (m: Modal | null) => void }) {
  const item = useData((d) => d.growth.feedback.find((f) => f.id === id));
  return <FeedbackDetail id={id} onClose={() => setModal(null)} onEdit={() => item && setModal({ k: 'fbEdit', item })} onReflect={() => setModal({ k: 'journal', fid: id })} />;
}
function TaskDetailWrap({ id, setModal }: { id: string; setModal: (m: Modal | null) => void }) {
  const t = useData((d) => d.growth.tasks.find((x) => x.id === id));
  return <TaskDetail id={id} onClose={() => setModal(null)} onEdit={() => t && setModal({ k: 'taskEdit', t })} />;
}

// ── Feedback ────────────────────────────────────────────────────────────────
function FeedbackList({ open }: { open: (id: string) => void }) {
  const data = useData((d) => d.growth.feedback);
  const journal = useData((d) => d.growth.journal);
  const [filter, setFilter] = useState('all');
  const now = new Date();
  const items = (filter === 'all' ? [...data] : data.filter((d) => d.category === filter)).sort((a, b) => b.occurrences.at(-1)!.ts - a.occurrences.at(-1)!.ts);
  const thisMonth = data.filter((d) => { const m = new Date(d.occurrences.at(-1)!.ts); return m.getMonth() === now.getMonth() && m.getFullYear() === now.getFullYear(); }).length;
  const avg = (id: string) => { const e = journal.filter((j) => j.feedbackId === id && j.stars > 0); return e.length ? (e.reduce((a, b) => a + b.stars, 0) / e.length).toFixed(1) : null; };
  return (
    <>
      <div className="stats">
        <div className="stat"><b>{data.length}</b><span>Total</span></div>
        <div className="stat"><b>{data.filter((d) => d.occurrences.length > 1).length}</b><span>Recurring</span></div>
        <div className="stat"><b>{thisMonth}</b><span>This month</span></div>
      </div>
      {data.length > 0 && (
        <div className="chips" style={{ marginBottom: 10 }}>
          <button className={`chip${filter === 'all' ? ' on' : ''}`} onClick={() => setFilter('all')}>All</button>
          {[...new Set(data.map((d) => d.category))].map((c) => (
            <button key={c} className={`chip${filter === c ? ' on' : ''}`} onClick={() => setFilter(c)}>{getCat(c).icon} {getCat(c).label}</button>
          ))}
        </div>
      )}
      {!items.length && <Empty icon="🌱">Nothing yet!<br />Tap + to log your first feedback.</Empty>}
      {items.map((it) => {
        const cat = getCat(it.category);
        const n = it.occurrences.length;
        const a = avg(it.id);
        return (
          <div key={it.id} className="card" style={{ borderLeft: `5px solid ${cat.color}`, cursor: 'pointer' }} onClick={() => open(it.id)}>
            <div style={{ fontWeight: 600, lineHeight: 1.45 }}>{it.text}</div>
            <div className="row wrap" style={{ gap: 5, marginTop: 7 }}>
              <span className="tag" style={{ background: cat.color + '18', color: cat.color }}>{cat.icon} {cat.label}</span>
              {n > 1 && <span className="tag" style={{ background: '#ff3d8b18', color: '#e0306f' }}>×{n}</span>}
              {a && <span className="tag" style={{ background: '#ff8c0018', color: '#c06a00' }}>★ {a}</span>}
              <span className="tag" style={{ background: 'var(--card)', color: 'var(--sub)' }}>{fmtDate(it.occurrences.at(-1)!.ts)}</span>
              {it.practiceReminder && <span className="tag" style={{ background: 'var(--card)', color: 'var(--ac)' }}>⏰ practicing</span>}
            </div>
            {n > 1 && <div className="tiny muted" style={{ marginTop: 6 }}>🔴 Recurring · first {fmtShort(it.occurrences[0].ts)}</div>}
          </div>
        );
      })}
    </>
  );
}

// ── Moments ─────────────────────────────────────────────────────────────────
function Moments() {
  const moments = useData((d) => d.growth.moments);
  const del = useStore((s) => s.deleteMoment);
  const [confirm, setConfirm] = useState<string | null>(null);
  const now = new Date();
  const sorted = [...moments].sort((a, b) => b.ts - a.ts);
  return (
    <>
      <div className="stats">
        <div className="stat"><b>{moments.length}</b><span>Total</span></div>
        <div className="stat"><b>{moments.filter((m) => { const d = new Date(m.ts); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }).length}</b><span>This month</span></div>
      </div>
      {!sorted.length && <Empty icon="💛">No good moments logged yet.<br />Tap + to celebrate something!</Empty>}
      {sorted.map((m) => {
        const cat = m.category ? getCat(m.category) : null;
        return (
          <div key={m.id} className="card" style={{ background: 'linear-gradient(135deg, #fff8e1, #ffeef6)', borderColor: '#ffd9a8', color: '#3a2a0a' }}>
            <div style={{ lineHeight: 1.5, fontWeight: 600 }}>{m.text}</div>
            <div className="row" style={{ marginTop: 7 }}>
              {m.mood && <span style={{ fontSize: 18 }}>{m.mood}</span>}
              {cat && <span className="tiny bold" style={{ color: cat.color }}>{cat.icon} {cat.label}</span>}
              <span className="tiny" style={{ marginLeft: 'auto', color: '#9a7a4a' }}>{fmtDate(m.ts)}</span>
              <button className="tiny bold" style={{ color: '#c0506a' }} onClick={() => setConfirm(m.id)}>Delete</button>
            </div>
          </div>
        );
      })}
      <Confirm open={!!confirm} icon="💛" message="Delete this good moment?" onClose={() => setConfirm(null)} onConfirm={() => confirm && del(confirm)} />
    </>
  );
}

// ── Journal ─────────────────────────────────────────────────────────────────
export function MoodChart() {
  const journal = useData((d) => d.growth.journal);
  const COLORS = ['#b39dcc', '#ff5fa0', '#ff8c00', '#00bcd4', '#00c875', '#6c3bff'];
  const days = Array.from({ length: 14 }, (_, i) => {
    const dt = addDays(new Date(), i - 13);
    const k = dateKey(dt);
    const e = journal.filter((j) => j.date === k && j.mood);
    return { k, lbl: dt.toLocaleDateString('en-US', { weekday: 'narrow' }), val: e.length ? Math.round(e.reduce((a, b) => a + (MOOD_VALUES[b.mood] ?? 3), 0) / e.length) : 0 };
  });
  return (
    <div className="card">
      <div className="tiny bold muted" style={{ textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 8 }}>😊 Mood — last 14 days</div>
      <div className="row" style={{ alignItems: 'flex-end', height: 50, gap: 4 }}>
        {days.map((d) => (
          <div key={d.k} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
            <div style={{ width: '100%', height: d.val ? Math.max(8, (d.val / 5) * 40) : 4, background: d.val ? COLORS[d.val] : 'var(--bdr)', borderRadius: 5 }} />
            <span className="tiny muted">{d.lbl}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Journal({ reflect }: { reflect: (fid: string) => void }) {
  const today = useToday();
  const data = useData((d) => d.growth.feedback);
  const journal = useData((d) => d.growth.journal);
  const del = useStore((s) => s.deleteJournal);
  const [confirm, setConfirm] = useState<string | null>(null);
  const streak = journalStreak(journal);
  const todayIds = new Set(journal.filter((j) => j.date === today).map((j) => j.feedbackId));
  const notReflected = data.filter((d) => !todayIds.has(d.id));
  const prompt = notReflected.find((d) => FOCUS_CATS.includes(d.category)) ?? notReflected[0];
  return (
    <>
      {streak > 0 && (
        <div className="card center" style={{ background: 'var(--grad)', color: '#fff', border: 'none' }}>
          <div style={{ fontSize: 34, fontWeight: 900 }}>{streak}</div>
          <div className="small bold">day reflection streak</div>
          <div className="tiny" style={{ opacity: 0.9 }}>{streak < 3 ? 'Great start — keep going 💪' : streak < 7 ? 'Building the habit 🔥' : "You're on a roll! ⭐"}</div>
        </div>
      )}
      <MoodChart />
      {prompt ? (
        <div className="card soft">
          <div className="tiny bold muted" style={{ textTransform: 'uppercase', letterSpacing: '.08em' }}>Reflect on this today</div>
          <div style={{ margin: '8px 0', fontWeight: 600 }}>
            <span className="tiny bold" style={{ color: getCat(prompt.category).color, display: 'block' }}>{getCat(prompt.category).icon} {getCat(prompt.category).label}</span>
            {prompt.text.slice(0, 110)}{prompt.text.length > 110 ? '…' : ''}
          </div>
          <button className="btn block" onClick={() => reflect(prompt.id)}>Write a reflection ✏️</button>
        </div>
      ) : !data.length ? (
        <Empty icon="📓">Log some feedback first,<br />then come here to reflect.</Empty>
      ) : (
        <div className="card soft center small bold" style={{ color: 'var(--good)' }}>✓ You’ve reflected on everything today</div>
      )}
      {!!journal.length && <div className="sec">Past reflections</div>}
      {[...journal].sort((a, b) => b.ts - a.ts).slice(0, 30).map((e) => {
        const fb = data.find((d) => d.id === e.feedbackId);
        const cat = fb ? getCat(fb.category) : null;
        return (
          <div key={e.id} className="card">
            <div className="row tiny bold muted">
              <span className="grow">{fmtDate(e.ts)}{e.mood ? ' · ' + e.mood : ''} {'⭐'.repeat(e.stars)}</span>
              <button onClick={() => setConfirm(e.id)} style={{ color: 'var(--bad)' }}>Delete</button>
            </div>
            {fb && (
              <div className="small" style={{ background: 'var(--card)', borderRadius: 9, padding: '6px 9px', margin: '6px 0' }}>
                {cat && <span className="tiny bold" style={{ color: cat.color, display: 'block' }}>{cat.icon} {cat.label}</span>}
                {fb.text.slice(0, 80)}{fb.text.length > 80 ? '…' : ''}
              </div>
            )}
            {e.note && <div style={{ lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{e.note}</div>}
          </div>
        );
      })}
      <Confirm open={!!confirm} message="Delete this reflection?" onClose={() => setConfirm(null)} onConfirm={() => confirm && del(confirm)} />
    </>
  );
}

// ── Tasks ───────────────────────────────────────────────────────────────────
function Tasks({ open }: { open: (id: string) => void }) {
  const tasks = useData((d) => d.growth.tasks);
  const toggle = useStore((s) => s.toggleTask);
  const ORD = { critical: 0, high: 1, medium: 2, low: 3 };
  const pending = tasks.filter((t) => !t.done).sort((a, b) => ORD[a.urgency] - ORD[b.urgency] || (a.due && b.due ? (a.due < b.due ? -1 : 1) : a.due ? -1 : b.due ? 1 : 0));
  const done = tasks.filter((t) => t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  const overdue = pending.filter((t) => taskDueState(t) === 'overdue').length;
  return (
    <>
      <div className="stats">
        <div className="stat"><b>{pending.length}</b><span>Pending</span></div>
        <div className="stat" style={{ background: 'linear-gradient(135deg,#ff3b3b,#ff6b6b)' }}><b>{overdue}</b><span>Overdue</span></div>
        <div className="stat" style={{ background: 'linear-gradient(135deg,#00a862,#00d18f)' }}><b>{done.length}</b><span>Done</span></div>
      </div>
      {!tasks.length && <Empty icon="✅">No tasks yet.<br />Tap + to add one.</Empty>}
      {!!pending.length && <div className="sec">Pending</div>}
      {pending.map((t) => <GrowthTaskRow key={t.id} t={t} onOpen={() => open(t.id)} onToggle={() => toggle(t.id)} />)}
      {!!done.length && <div className="sec">Completed</div>}
      {done.slice(0, 30).map((t) => <GrowthTaskRow key={t.id} t={t} onOpen={() => open(t.id)} onToggle={() => toggle(t.id)} />)}
    </>
  );
}

// ── Contract ────────────────────────────────────────────────────────────────
export function PromiseRow({ p, done, onToggle, onEdit }: { p: Promise_; done: boolean; onToggle: () => void; onEdit?: () => void }) {
  return (
    <div className="row" style={{ padding: '8px 4px', borderBottom: '1px solid color-mix(in srgb, var(--bdr) 60%, transparent)' }}>
      <button className={`check${done ? ' on' : ''}`} onClick={onToggle} aria-label={done ? 'Not honored' : 'Honored'}>{done ? '✓' : ''}</button>
      <div className="grow small" style={{ fontWeight: 600, textDecoration: done ? 'line-through' : 'none', opacity: done ? 0.6 : 1 }} onClick={onToggle}>{p.text}</div>
      {onEdit && <button className="tiny muted" onClick={onEdit} aria-label="Edit promise">✏️</button>}
    </div>
  );
}

function Contract({ edit, checkin }: { edit: (p: Promise_ | null, section: string) => void; checkin: () => void }) {
  const today = useToday();
  const all = useData((d) => d);
  const toggle = useStore((s) => s.togglePromise);
  const promises = all.growth.promises;
  const done = all.days[today]?.done ?? {};
  const honored = promises.filter((p) => done[`promise:${p.id}`]).length;
  return (
    <>
      {weeklyCheckInDue(all) && (
        <div className="card" style={{ background: 'var(--grad)', color: '#fff', border: 'none' }}>
          <div className="tiny bold" style={{ textTransform: 'uppercase', opacity: 0.9 }}>📋 Weekly check-in</div>
          <div className="bold" style={{ fontSize: 16, margin: '4px 0' }}>Time to reflect on your contract</div>
          <div className="small" style={{ opacity: 0.92, marginBottom: 10 }}>How did you do with your promises this week? Take 2 minutes.</div>
          <button className="btn" style={{ background: '#fff', color: 'var(--ac)' }} onClick={checkin}>Start check-in ✨</button>
        </div>
      )}
      {!!promises.length && (
        <div className="card soft center bold small">💍 Our Relationship Agreement · {honored}/{promises.length} honored today</div>
      )}
      {PROMISE_SECTIONS.map((sec) => {
        const items = promises.filter((p) => p.section === sec.id);
        return (
          <div key={sec.id} className="card">
            <div className="bold" style={{ marginBottom: 4 }}>{sec.icon} {sec.label}</div>
            {!items.length && <div className="tiny muted" style={{ fontStyle: 'italic', padding: '4px 0' }}>No promises added yet</div>}
            {items.map((p) => <PromiseRow key={p.id} p={p} done={!!done[`promise:${p.id}`]} onToggle={() => toggle(p.id)} onEdit={() => edit(p, sec.id)} />)}
            <button className="tiny bold" style={{ color: 'var(--ac)', marginTop: 6 }} onClick={() => edit(null, sec.id)}>+ Add promise</button>
          </div>
        );
      })}
      {!!all.growth.checkins.length && <div className="sec">Past check-ins</div>}
      {[...all.growth.checkins].reverse().slice(0, 8).map((ci) => (
        <details key={ci.id} className="card">
          <summary className="bold small" style={{ cursor: 'pointer' }}>📋 {fmtDate(parseKey(ci.date))}</summary>
          {ci.answers.map((a, i) => a && (
            <div key={i} className="small" style={{ marginTop: 6 }}>
              <b className="tiny" style={{ color: 'var(--ac)' }}>Q{i + 1}:</b> {a}
            </div>
          ))}
        </details>
      ))}
    </>
  );
}

// ── Say It ──────────────────────────────────────────────────────────────────
function SayIt({ create }: { create: () => void }) {
  const drafts = useData((d) => d.growth.say);
  const del = useStore((s) => s.deleteSay);
  const [confirm, setConfirm] = useState<string | null>(null);
  return (
    <>
      <div className="card soft">
        <div className="bold">Practice hard conversations 💬</div>
        <div className="small muted" style={{ fontStyle: 'italic', margin: '4px 0 10px' }}>Write what's on your mind, pick a tone, and get a drafted opener — so you never have to start from scratch.</div>
        <button className="btn block" onClick={create}>Write a new draft ✨</button>
      </div>
      {!drafts.length && <Empty icon="🗣">No drafts yet.</Empty>}
      {!!drafts.length && <div className="sec">Your drafts</div>}
      {[...drafts].sort((a, b) => b.ts - a.ts).map((s) => {
        const tone = TONES.find((t) => t.id === s.tone)!;
        return (
          <div key={s.id} className="card">
            <div className="bold small">{s.topic.slice(0, 80)}{s.topic.length > 80 ? '…' : ''}</div>
            <span className="tag" style={{ background: tone.color + '1c', color: tone.color, margin: '6px 0' }}>{tone.icon} {tone.label}</span>
            <div className="small" style={{ fontStyle: 'italic', lineHeight: 1.55, background: 'var(--card)', borderRadius: 10, padding: 10 }}>{s.draft}</div>
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn ghost sm" onClick={() => navigator.clipboard?.writeText(s.draft)}>Copy</button>
              <button className="btn danger sm" onClick={() => setConfirm(s.id)}>Delete</button>
            </div>
          </div>
        );
      })}
      <Confirm open={!!confirm} message="Delete this draft?" onClose={() => setConfirm(null)} onConfirm={() => confirm && del(confirm)} />
    </>
  );
}

// ── Insights ────────────────────────────────────────────────────────────────
function Insights({ open }: { open: (id: string) => void }) {
  const data = useData((d) => d.growth.feedback);
  if (!data.length) return <Empty icon="📊">Add some feedback first.</Empty>;
  const lastTs = (catId: string) => Math.max(0, ...data.filter((d) => d.category === catId).flatMap((d) => d.occurrences.map((o) => o.ts)));
  const cc: Record<string, number> = {};
  data.forEach((d) => (cc[d.category] = (cc[d.category] ?? 0) + d.occurrences.length));
  const maxC = Math.max(...Object.values(cc));
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const count = data.flatMap((x) => x.occurrences).filter((o) => { const t = new Date(o.ts); return t.getFullYear() === d.getFullYear() && t.getMonth() === d.getMonth(); }).length;
    return { label: d.toLocaleDateString('en-US', { month: 'short' }), count };
  });
  const maxM = Math.max(1, ...months.map((m) => m.count));
  const recur = data.filter((d) => d.occurrences.length > 1).sort((a, b) => b.occurrences.length - a.occurrences.length).slice(0, 5);
  return (
    <>
      <div className="card">
        <div className="bold small" style={{ marginBottom: 8 }}>🎯 Focus areas — days since last feedback</div>
        {FOCUS_CATS.map((cid) => {
          const cat = getCat(cid);
          const t = lastTs(cid);
          const days = t ? Math.floor((Date.now() - t) / 86400000) : null;
          const col = days === null ? 'var(--bdr)' : days < 3 ? '#ff3b3b' : days < 7 ? '#ff8c00' : '#00a862';
          return (
            <div key={cid} className="row small" style={{ marginBottom: 6 }}>
              <span style={{ width: 120 }}>{cat.icon} {cat.label}</span>
              <div className="grow"><Bar thin pct={days === null ? 0 : Math.min((days / 14) * 100, 100)} color={col} /></div>
              <b style={{ width: 34, textAlign: 'right', color: col }}>{days === null ? '—' : days + 'd'}</b>
            </div>
          );
        })}
        <div className="tiny muted">Longer bars are good — it means it’s been a while since that came up.</div>
      </div>
      <div className="card">
        <div className="bold small" style={{ marginBottom: 8 }}>💬 Feedback by category</div>
        {Object.entries(cc).sort((a, b) => b[1] - a[1]).map(([cid, n]) => {
          const cat = getCat(cid);
          return (
            <div key={cid} className="row small" style={{ marginBottom: 6 }}>
              <span style={{ width: 120 }}>{cat.icon} {cat.label}</span>
              <div className="grow"><Bar thin pct={(n / maxC) * 100} color={cat.color} /></div>
              <b style={{ width: 34, textAlign: 'right' }}>{n}</b>
            </div>
          );
        })}
      </div>
      <div className="card">
        <div className="bold small" style={{ marginBottom: 8 }}>📅 Monthly activity</div>
        <div className="row" style={{ alignItems: 'flex-end', height: 70, gap: 6 }}>
          {months.map((m) => (
            <div key={m.label} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
              <span className="tiny bold muted">{m.count || ''}</span>
              <div style={{ width: '100%', height: m.count ? Math.max(6, (m.count / maxM) * 46) : 3, background: m.count ? 'var(--ac)' : 'var(--bdr)', borderRadius: '5px 5px 0 0' }} />
              <span className="tiny muted">{m.label}</span>
            </div>
          ))}
        </div>
      </div>
      {!!recur.length && <div className="sec">🔄 Most recurring</div>}
      {recur.map((it) => (
        <div key={it.id} className="card" style={{ cursor: 'pointer', borderLeft: `5px solid ${getCat(it.category).color}` }} onClick={() => open(it.id)}>
          <div className="small bold">{it.text.slice(0, 80)}{it.text.length > 80 ? '…' : ''}</div>
          <div className="tiny muted" style={{ marginTop: 4 }}>×{it.occurrences.length} · {fmtDate(it.occurrences[0].ts)} → {fmtDate(it.occurrences.at(-1)!.ts)}</div>
        </div>
      ))}
    </>
  );
}
