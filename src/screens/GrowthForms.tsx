import { useState } from 'react';
import { Confirm, Sheet, Switch } from '../components/ui';
import { CHECKIN_QUESTIONS, GROWTH_CATS, JOURNAL_MOODS, MOMENT_MOODS, PROMISE_SECTIONS, STAR_LABELS, TONES, URGENCIES, getCat, getUrg } from '../data/catalog';
import { fmtDate, parseKey } from '../lib/dates';
import { uid, useData, useStore } from '../store/store';
import type { Feedback, GrowthTask, Promise_, SayDraft } from '../store/types';

function CatGrid({ value, onChange }: { value: string | null; onChange: (id: string) => void }) {
  return (
    <div className="cat-grid">
      {GROWTH_CATS.map((c) => (
        <button key={c.id} className={value === c.id ? 'on' : ''} onClick={() => onChange(c.id)}>
          <span className="ci">{c.icon}</span>
          {c.label}
        </button>
      ))}
    </div>
  );
}

function MoodRow({ moods, value, onChange }: { moods: string[]; value: string; onChange: (m: string) => void }) {
  return (
    <div className="row" style={{ gap: 6 }}>
      {moods.map((m) => (
        <button key={m} onClick={() => onChange(m)} style={{ flex: 1, fontSize: 26, padding: '6px 0', borderRadius: 12, border: `2px solid ${value === m ? 'var(--ac)' : 'var(--bdr)'}`, background: value === m ? 'color-mix(in srgb, var(--ac) 12%, var(--surface))' : 'var(--surface)' }}>
          {m}
        </button>
      ))}
    </div>
  );
}

const FeedbackPick = ({ value, onChange, none = '— none —' }: { value: string; onChange: (v: string) => void; none?: string }) => {
  const fb = useData((d) => d.growth.feedback);
  return (
    <select className="inp" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{none}</option>
      {fb.map((f) => (
        <option key={f.id} value={f.id}>
          {f.text.slice(0, 55)}
          {f.text.length > 55 ? '…' : ''}
        </option>
      ))}
    </select>
  );
};

// ── Feedback ────────────────────────────────────────────────────────────────
export function FeedbackForm({ item, onClose }: { item: Feedback | null; onClose: () => void }) {
  const { saveFeedback, deleteFeedback } = useStore();
  const [text, setText] = useState(item?.text ?? '');
  const [note, setNote] = useState(item?.occurrences[0]?.note ?? '');
  const [cat, setCat] = useState<string | null>(item?.category ?? null);
  const [practice, setPractice] = useState(item?.practiceReminder ?? false);
  const [time, setTime] = useState(item?.practiceTime || '08:00');
  const [confirm, setConfirm] = useState(false);
  return (
    <Sheet open onClose={onClose} title={item ? 'Edit feedback' : 'New feedback'}>
      <label className="lbl">What did he say?</label>
      <textarea className="inp" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write it as it was said…" autoFocus />
      <label className="lbl">Category</label>
      <CatGrid value={cat} onChange={setCat} />
      <label className="lbl">Context / note (optional)</label>
      <input className="inp" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Where, when, how it felt…" />
      <div className="row card soft" style={{ marginTop: 12 }}>
        <div className="grow">
          <div className="bold">🔔 Daily practice reminder</div>
          <div className="tiny muted">Remind me every day to work on this.</div>
        </div>
        <Switch on={practice} onChange={setPractice} label="Daily practice reminder" />
      </div>
      {practice && <input className="inp" type="time" value={time} onChange={(e) => setTime(e.target.value)} style={{ marginTop: 6 }} />}
      <div className="btns">
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button
          className="btn"
          disabled={!text.trim() || !cat}
          onClick={() => {
            const occ = item ? item.occurrences.map((o, i) => (i === 0 ? { ...o, note } : o)) : [{ ts: Date.now(), note }];
            saveFeedback({ id: item?.id ?? uid(), text: text.trim(), category: cat!, occurrences: occ, practiceReminder: practice, practiceTime: time });
            onClose();
          }}
        >
          Save feedback
        </button>
      </div>
      {item && <button className="btn danger block" style={{ marginTop: 8 }} onClick={() => setConfirm(true)}>Delete this entry</button>}
      <Confirm open={confirm} message="Delete this feedback?" onClose={() => setConfirm(false)} onConfirm={() => { deleteFeedback(item!.id); onClose(); }} />
    </Sheet>
  );
}

export function FeedbackDetail({ id, onClose, onEdit, onReflect }: { id: string; onClose: () => void; onEdit: () => void; onReflect: () => void }) {
  const item = useData((d) => d.growth.feedback.find((f) => f.id === id));
  const allJournal = useData((d) => d.growth.journal);
  const journal = allJournal.filter((j) => j.feedbackId === id && j.stars > 0);
  const linked = useData((d) => d.growth.tasks.filter((t) => t.linkedFeedback === id).length);
  const logAgain = useStore((s) => s.logAgain);
  const [again, setAgain] = useState<string | null>(null);
  if (!item) return null;
  const cat = getCat(item.category);
  const avg = journal.length ? (journal.reduce((a, b) => a + b.stars, 0) / journal.length).toFixed(1) : null;
  return (
    <Sheet open onClose={onClose}>
      <div className="row" style={{ alignItems: 'flex-start', marginBottom: 12 }}>
        <div className="grow">
          <div className="tiny bold" style={{ color: cat.color, textTransform: 'uppercase', letterSpacing: '.08em' }}>{cat.icon} {cat.label}</div>
          <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.4, marginTop: 4 }}>{item.text}</div>
        </div>
        <div className="card soft center" style={{ margin: 0, padding: '8px 12px' }}>
          <div style={{ fontSize: 26, fontWeight: 900, color: 'var(--ac)' }}>{item.occurrences.length}</div>
          <div className="tiny muted">times</div>
        </div>
      </div>
      {avg && <div className="card soft small bold" style={{ color: '#c06a00' }}>⭐ Avg self-rating: {avg}/5 from {journal.length} reflections</div>}
      <div className="sec">All occurrences</div>
      {[...item.occurrences].reverse().map((o, i) => (
        <div key={i} className="row small" style={{ padding: '6px 0', borderBottom: '1px solid var(--bdr)' }}>
          <span className="bold muted" style={{ width: 100, flexShrink: 0 }}>{fmtDate(o.ts)}</span>
          <span className="grow">{o.note || '—'}</span>
        </div>
      ))}
      {!!linked && <div className="tiny bold" style={{ color: 'var(--ac)', marginTop: 8 }}>✅ {linked} linked task{linked > 1 ? 's' : ''}</div>}
      {again === null ? (
        <button className="btn block" style={{ marginTop: 14 }} onClick={() => setAgain('')}>Log it happened again</button>
      ) : (
        <div className="card soft" style={{ marginTop: 14 }}>
          <input className="inp" value={again} onChange={(e) => setAgain(e.target.value)} placeholder="Any context? (optional)" autoFocus />
          <button className="btn block" style={{ marginTop: 8 }} onClick={() => { logAgain(id, again.trim()); setAgain(null); }}>Save occurrence</button>
        </div>
      )}
      <div className="btns" style={{ marginTop: 8 }}>
        <button className="btn ghost" onClick={onReflect}>Reflect ✏️</button>
        <button className="btn ghost" onClick={onEdit}>Edit</button>
      </div>
    </Sheet>
  );
}

// ── Good moment ─────────────────────────────────────────────────────────────
export function MomentForm({ onClose }: { onClose: () => void }) {
  const add = useStore((s) => s.addMoment);
  const [text, setText] = useState('');
  const [mood, setMood] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  return (
    <Sheet open onClose={onClose} title="✨ Log a good moment">
      <label className="lbl">What went well?</label>
      <textarea className="inp" value={text} onChange={(e) => setText(e.target.value)} placeholder="Something he did, something you did, a moment between you two…" autoFocus />
      <label className="lbl">How did it make you feel?</label>
      <MoodRow moods={MOMENT_MOODS} value={mood} onChange={setMood} />
      <label className="lbl">Category</label>
      <CatGrid value={cat} onChange={setCat} />
      <div className="btns">
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn" disabled={!text.trim()} onClick={() => { add(text.trim(), mood, cat); onClose(); }}>Save this moment 💛</button>
      </div>
    </Sheet>
  );
}

// ── Journal reflection ──────────────────────────────────────────────────────
export function JournalForm({ feedbackId, onClose }: { feedbackId: string; onClose: () => void }) {
  const add = useStore((s) => s.addJournal);
  const [fid, setFid] = useState(feedbackId);
  const [stars, setStars] = useState(0);
  const [mood, setMood] = useState('');
  const [note, setNote] = useState('');
  return (
    <Sheet open onClose={onClose} title="Today’s reflection">
      <label className="lbl">Which feedback are you reflecting on?</label>
      <FeedbackPick value={fid} onChange={setFid} none="— pick one —" />
      <label className="lbl">How did I do with this today?</label>
      <div className="row">
        {[1, 2, 3, 4, 5].map((s) => (
          <button key={s} onClick={() => setStars(s)} style={{ fontSize: 28, filter: s <= stars ? 'none' : 'grayscale(1) opacity(.35)' }} aria-label={`${s} stars`}>⭐</button>
        ))}
        <span className="tiny bold muted" style={{ marginLeft: 6 }}>{STAR_LABELS[stars] || 'tap to rate'}</span>
      </div>
      <label className="lbl">My mood today</label>
      <MoodRow moods={JOURNAL_MOODS} value={mood} onChange={setMood} />
      <label className="lbl">Notes — what happened, what I felt, what I’ll try</label>
      <textarea className="inp" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Be honest. This is private." style={{ minHeight: 100 }} />
      <div className="btns">
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn" disabled={!fid || (!note.trim() && !stars && !mood)} onClick={() => { add(fid, stars, mood, note.trim()); onClose(); }}>Save reflection</button>
      </div>
    </Sheet>
  );
}

// ── Growth task ─────────────────────────────────────────────────────────────
export function TaskForm({ task, onClose }: { task: GrowthTask | null; onClose: () => void }) {
  const { saveTask, deleteTask } = useStore();
  const [t, setT] = useState<GrowthTask>(task ?? { id: '', text: '', urgency: 'medium', due: '', notif: false, notifTime: '09:00', linkedFeedback: null, done: false, doneAt: null, createdAt: Date.now() });
  const [confirm, setConfirm] = useState(false);
  return (
    <Sheet open onClose={onClose} title={task ? 'Edit task' : 'New task'}>
      <label className="lbl">What do I need to do?</label>
      <textarea className="inp" value={t.text} onChange={(e) => setT({ ...t, text: e.target.value })} placeholder="Describe the action…" autoFocus />
      <label className="lbl">Urgency</label>
      <div className="row" style={{ gap: 6 }}>
        {URGENCIES.map((u) => (
          <button key={u.id} onClick={() => setT({ ...t, urgency: u.id })} style={{ flex: 1, padding: '8px 2px', borderRadius: 11, border: `2px solid ${t.urgency === u.id ? u.color : 'var(--bdr)'}`, background: t.urgency === u.id ? u.color + '1c' : 'var(--surface)', fontSize: 11, fontWeight: 800, textTransform: 'capitalize' }}>
            <div style={{ fontSize: 18 }}>{u.emoji}</div>
            {u.id}
            <div className="tiny muted">+{u.xp}</div>
          </button>
        ))}
      </div>
      <label className="lbl">Due date</label>
      <input className="inp" type="date" value={t.due} onChange={(e) => setT({ ...t, due: e.target.value })} />
      <div className="row card soft" style={{ marginTop: 12 }}>
        <div className="grow">
          <div className="bold">🔔 Remind me on the due date</div>
          {!t.due && <div className="tiny muted">Set a due date first.</div>}
        </div>
        <Switch on={t.notif} onChange={(notif) => setT({ ...t, notif })} label="Reminder" />
      </div>
      {t.notif && <input className="inp" type="time" value={t.notifTime} onChange={(e) => setT({ ...t, notifTime: e.target.value })} style={{ marginTop: 6 }} />}
      <label className="lbl">Linked feedback (optional)</label>
      <FeedbackPick value={t.linkedFeedback ?? ''} onChange={(v) => setT({ ...t, linkedFeedback: v || null })} />
      <div className="btns">
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn" disabled={!t.text.trim()} onClick={() => { saveTask({ ...t, text: t.text.trim(), id: t.id || uid() }); onClose(); }}>Save task</button>
      </div>
      {task && <button className="btn danger block" style={{ marginTop: 8 }} onClick={() => setConfirm(true)}>Delete task</button>}
      <Confirm open={confirm} message="Delete this task?" onClose={() => setConfirm(false)} onConfirm={() => { deleteTask(t.id); onClose(); }} />
    </Sheet>
  );
}

export function TaskDetail({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit: () => void }) {
  const t = useData((d) => d.growth.tasks.find((x) => x.id === id));
  const lf = useData((d) => d.growth.feedback.find((f) => f.id === t?.linkedFeedback));
  const toggle = useStore((s) => s.toggleTask);
  if (!t) return null;
  const u = getUrg(t.urgency);
  return (
    <Sheet open onClose={onClose}>
      <span className="tag" style={{ background: u.color + '22', color: u.color, textTransform: 'capitalize' }}>{u.emoji} {u.id}</span>
      <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.4, margin: '10px 0' }}>{t.text}</div>
      {t.due && <div className="card soft small bold muted">📅 Due {fmtDate(parseKey(t.due))}{t.notif ? ` · 🔔 ${t.notifTime}` : ''}</div>}
      {lf && (
        <div className="card soft">
          <div className="tiny bold" style={{ color: 'var(--ac)', textTransform: 'uppercase' }}>🔗 Linked feedback</div>
          <div className="small muted" style={{ marginTop: 4 }}>{lf.text}</div>
        </div>
      )}
      <button className="btn block" style={{ marginTop: 10 }} onClick={() => { toggle(t.id); onClose(); }}>{t.done ? 'Mark as pending' : `Mark as done ✓ (+${u.xp} 👑)`}</button>
      <button className="btn ghost block" style={{ marginTop: 8 }} onClick={onEdit}>Edit</button>
    </Sheet>
  );
}

// ── Promise (contract item) ─────────────────────────────────────────────────
export function PromiseForm({ item, section, onClose }: { item: Promise_ | null; section: string; onClose: () => void }) {
  const { savePromise, deletePromise } = useStore();
  const [text, setText] = useState(item?.text ?? '');
  const [sec, setSec] = useState(item?.section ?? section);
  const [confirm, setConfirm] = useState(false);
  return (
    <Sheet open onClose={onClose} title={item ? 'Edit promise' : 'Add promise'}>
      <label className="lbl">My promise / commitment</label>
      <textarea className="inp" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. I will do the dishes every evening before bed…" autoFocus />
      <label className="lbl">Section</label>
      <select className="inp" value={sec} onChange={(e) => setSec(e.target.value)}>
        {PROMISE_SECTIONS.map((s) => (
          <option key={s.id} value={s.id}>{s.icon} {s.label}</option>
        ))}
      </select>
      <div className="btns">
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn" disabled={!text.trim()} onClick={() => { savePromise({ id: item?.id ?? uid(), text: text.trim(), section: sec, createdAt: item?.createdAt ?? Date.now() }); onClose(); }}>Save promise</button>
      </div>
      {item && <button className="btn danger block" style={{ marginTop: 8 }} onClick={() => setConfirm(true)}>Delete</button>}
      <Confirm open={confirm} message="Delete this promise?" onClose={() => setConfirm(false)} onConfirm={() => { deletePromise(item!.id); onClose(); }} />
    </Sheet>
  );
}

export function CheckInForm({ onClose }: { onClose: () => void }) {
  const add = useStore((s) => s.addCheckIn);
  const [answers, setAnswers] = useState(CHECKIN_QUESTIONS.map(() => ''));
  return (
    <Sheet open onClose={onClose} title="📋 Weekly check-in">
      {CHECKIN_QUESTIONS.map((q, i) => (
        <div key={q}>
          <label className="lbl" style={{ color: 'var(--ac)', textTransform: 'none', letterSpacing: 0, fontSize: 13 }}>{q}</label>
          <textarea className="inp" style={{ minHeight: 60 }} value={answers[i]} onChange={(e) => setAnswers(answers.map((a, j) => (j === i ? e.target.value : a)))} placeholder="Your answer…" />
        </div>
      ))}
      <div className="btns">
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn" disabled={!answers.some((a) => a.trim())} onClick={() => { add(answers.map((a) => a.trim())); onClose(); }}>Save my check-in</button>
      </div>
    </Sheet>
  );
}

// ── Say It ──────────────────────────────────────────────────────────────────
export function generateDraft(topic: string, tone: SayDraft['tone'], fbText: string | null, rand: () => number = Math.random): string {
  const ctx = fbText ? ` (this relates to feedback he gave me: "${fbText.slice(0, 60)}")` : '.';
  const starters = {
    calm: ["I've been thinking about something and I'd like to share it calmly. ", "I want to talk about something that's been on my mind — I'm approaching this with an open heart. "],
    loving: ['I love you and I want to share something with you. ', 'Because I value us so much, I want to bring something up gently. '],
    direct: ['I need to be honest with you about something. ', 'There’s something I want to address clearly so we can move forward together. '],
  };
  const closes = {
    calm: "I'm not saying this to create conflict — I just want us to understand each other better. What do you think?",
    loving: "I'm sharing this because I want us to grow closer. I'd love to hear how you see it too. 💛",
    direct: "I'm raising this because I want us to be on the same page. Can we talk about it?",
  };
  const s = starters[tone][Math.floor(rand() * starters[tone].length)];
  return `${s}${topic.trim().replace(/[.!?]?$/, '')}${ctx} ${closes[tone]}`;
}

export function SayForm({ onClose }: { onClose: () => void }) {
  const saveSay = useStore((s) => s.saveSay);
  const feedback = useData((d) => d.growth.feedback);
  const [topic, setTopic] = useState('');
  const [linked, setLinked] = useState('');
  const [tone, setTone] = useState<SayDraft['tone'] | null>(null);
  const [draft, setDraft] = useState<SayDraft | null>(null);
  const gen = () => {
    if (!tone || !topic.trim()) return;
    const fb = feedback.find((f) => f.id === linked)?.text ?? null;
    const d: SayDraft = { id: draft?.id ?? uid(), topic: topic.trim(), tone, draft: generateDraft(topic, tone, fb), linkedFeedback: linked || null, ts: Date.now() };
    setDraft(d);
    saveSay(d);
  };
  return (
    <Sheet open onClose={onClose} title="🗣 Say It To Him">
      <label className="lbl">What do you want to talk about?</label>
      <textarea className="inp" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="What's on your mind? What do you need him to understand?" autoFocus />
      <label className="lbl">Linked to feedback (optional)</label>
      <FeedbackPick value={linked} onChange={setLinked} />
      <label className="lbl">Tone</label>
      <div className="row" style={{ gap: 6 }}>
        {TONES.map((t) => (
          <button key={t.id} onClick={() => setTone(t.id)} style={{ flex: 1, padding: '10px 4px', borderRadius: 12, border: `2px solid ${tone === t.id ? t.color : 'var(--bdr)'}`, background: tone === t.id ? t.color + '1c' : 'var(--surface)', fontSize: 11, fontWeight: 800 }}>
            <div style={{ fontSize: 20 }}>{t.icon}</div>
            {t.label}
          </button>
        ))}
      </div>
      <button className="btn block" style={{ marginTop: 14 }} disabled={!tone || !topic.trim()} onClick={gen}>{draft ? 'Try again 🔄' : 'Generate my draft ✨'}</button>
      {draft && (
        <div className="card soft" style={{ marginTop: 12, lineHeight: 1.55, fontStyle: 'italic' }}>
          {draft.draft}
          <div className="tiny muted" style={{ marginTop: 8, fontStyle: 'normal' }}>Saved to your drafts. Edit it into your own words before you say it.</div>
        </div>
      )}
      <button className="btn ghost block" style={{ marginTop: 8 }} onClick={onClose}>Done</button>
    </Sheet>
  );
}
