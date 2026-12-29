import { useState } from 'react';
import { Avatar, Bar, PetView, useToday } from '../components/ui';
import { getCat } from '../data/catalog';
import { bondHearts } from '../data/pets';
import { parseKey } from '../lib/dates';
import { choresOn, eventDone, eventsOn, journalStreak, levelInfo, pinnedShowsToday, scheduleActiveOn, taskDueState, weeklyCheckInDue } from '../lib/rules';
import { findLove, useData, useStore } from '../store/store';
import { useUI } from '../store/ui';
import type { CalEvent, Chore } from '../store/types';
import { AddToDay, ChoreDayMenu, EventEditor, EventRow, UpcomingEvents } from './Calendar';
import { ChoreRow } from './Chores';
import { StreakStrip } from './Streaks';
import { ReminderPrompt } from './Settings';
import { GrowthTaskRow, PromiseRow } from './Growth';
import { CheckInForm, JournalForm, MomentForm, TaskDetail, TaskForm } from './GrowthForms';
import { LoveRow, PinnedRow, ScheduleRow } from './Love';

type Modal = { k: 'addToday' } | { k: 'choreMenu'; c: Chore } | { k: 'event'; e: CalEvent } | { k: 'moment' } | { k: 'journal'; fid: string } | { k: 'checkin' } | { k: 'task'; id: string } | { k: 'taskEdit'; id: string };

export function Today() {
  const today = useToday();
  const d = useData((x) => x);
  const s = useStore();
  const go = useUI((u) => u.go);
  const [modal, setModal] = useState<Modal | null>(null);
  const now = parseKey(today);
  const day = d.days[today] ?? { done: {}, late: {}, love: [], checkedIn: false };
  const done = day.done;

  const chores = choresOn(d.chores, d.choreDays, now);
  const events = eventsOn(d.events, now);
  const pinned = d.love.pinned.filter((p) => pinnedShowsToday(p, d.love.periodDone) || done[`pin:${p.id}`]);
  const hiddenPinned = d.love.pinned.filter((p) => !pinnedShowsToday(p, d.love.periodDone) && !done[`pin:${p.id}`]);
  const sched = d.love.schedule.filter((x) => scheduleActiveOn(x, now)).sort((a, b) => (a.timeFrom || '99').localeCompare(b.timeFrom || '99'));
  const love = day.love.map((slot) => ({ slot, task: findLove(d, slot.id) })).filter((x) => x.task);
  const tasks = d.growth.tasks.filter((t) => !t.done && ['overdue', 'today', 'soon'].includes(taskDueState(t, now)));
  const tasksDoneToday = d.growth.tasks.filter((t) => t.done && t.doneAt && new Date(t.doneAt).toDateString() === now.toDateString());
  const promises = d.growth.promises;

  // Progress across everything that's on today's plate.
  const items = [
    ...chores.map((x) => !!done[`chore:${x.chore.id}`]),
    ...events.filter((e) => e.kind === 'task').map((e) => eventDone(e, now)),
    ...(day.checkedIn ? [...pinned.map((p) => !!done[`pin:${p.id}`]), ...love.map((l) => !!done[`love:${l.slot.id}`])] : []),
    ...tasks.map(() => false),
    ...tasksDoneToday.map(() => true),
    ...promises.map((p) => !!done[`promise:${p.id}`]),
  ];
  const doneN = items.filter(Boolean).length;
  const pct = items.length ? Math.round((doneN / items.length) * 100) : 0;

  const li = levelInfo(d.progress.xp);
  const companion = d.pets.list.find((p) => p.id === d.pets.companion);
  const reflectedIds = new Set(d.growth.journal.filter((j) => j.date === today).map((j) => j.feedbackId));
  const reflectOn = d.growth.feedback.find((f) => !reflectedIds.has(f.id));
  const jStreak = journalStreak(d.growth.journal);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <>
      <ReminderPrompt />
      <StreakStrip />
      {d.pets.pending.length > 0 && (
        <button className="card row" style={{ width: '100%', background: 'linear-gradient(135deg,#fff3c4,#ffd6ec)', borderColor: '#f2c14e', color: '#3a2600' }} onClick={() => go('rewards', 'egg')}>
          <span className="wobble" style={{ fontSize: 30 }}>🥚</span>
          <span className="grow" style={{ textAlign: 'left' }}>
            <b>An egg is ready to hatch!</b>
            <div className="tiny">Tap to meet your new friend</div>
          </span>
          <span>➜</span>
        </button>
      )}

      {!day.checkedIn ? (
        <div className="card center" style={{ padding: '22px 14px', background: 'var(--card)' }}>
          <div style={{ fontSize: 46 }}>🌈</div>
          <div style={{ fontFamily: 'var(--brand)', fontSize: 22, color: 'var(--ac)', margin: '4px 0' }}>{greet}{d.profile.name ? `, ${d.profile.name}` : ''}!</div>
          <div className="muted" style={{ marginBottom: 16, lineHeight: 1.5 }}>Ready to rule the house today?<br />Check in to get today’s acts of love.</div>
          <button className="btn" style={{ padding: '13px 34px', borderRadius: 30, fontSize: 16 }} onClick={s.checkIn}>Check in! ✨</button>
          {d.progress.streak > 0 && <div className="tiny bold muted" style={{ marginTop: 10 }}>🔥 {d.progress.streak}-day streak — keep it going</div>}
        </div>
      ) : (
        <div className="card">
          <div className="row" style={{ marginBottom: 8 }}>
            <div className="grow">
              <div className="bold">{pct === 100 ? 'Everything done — long live the king! 👑' : `${greet}${d.profile.name ? `, ${d.profile.name}` : ''}`}</div>
              <div className="tiny muted">{doneN}/{items.length} done today</div>
            </div>
            <b style={{ color: 'var(--ac)', fontSize: 18 }}>{pct}%</b>
          </div>
          <Bar pct={pct} />
        </div>
      )}

      {companion ? (
        <button className="card row" style={{ width: '100%', textAlign: 'left' }} onClick={() => go('rewards', 'pets')}>
          <div style={{ width: 64, flexShrink: 0 }}><PetView pet={companion} size={48} /></div>
          <div className="grow">
            <div className="bold small">💞 {companion.name} <span className="tiny">{'❤️'.repeat(bondHearts(companion.bond))}</span></div>
            <div className="tiny muted" style={{ margin: '2px 0 5px' }}>Lv {li.lvl} · {li.name}</div>
            <Bar thin pct={li.pct} />
          </div>
        </button>
      ) : (
        <button className="card row" style={{ width: '100%', textAlign: 'left' }} onClick={() => go('rewards', 'egg')}>
          <Avatar cfg={d.profile.avatar} size={44} />
          <div className="grow">
            <div className="bold small">Lv {li.lvl} · {li.name}</div>
            <div className="tiny muted" style={{ margin: '2px 0 5px' }}>{li.needed - li.progress} XP to level {li.lvl + 1} — and a new egg 🥚</div>
            <Bar thin pct={li.pct} />
          </div>
        </button>
      )}

      {/* ── Chores ── */}
      {/* ── Calendar ── */}
      {events.length > 0 && <div className="sec">📅 Today’s plans <button className="more" onClick={() => go('chores', 'cal')}>Calendar</button></div>}
      {events.map((e) => <EventRow key={e.id} e={e} day={today} onOpen={() => setModal({ k: 'event', e })} />)}

      {/* ── Chores ── */}
      <div className="sec">🧹 Chores <button className="more" onClick={() => go('chores', 'cal')}>Plan</button></div>
      {!chores.length && <div className="card soft small muted center">No chores due today 🎉</div>}
      {chores.map(({ chore: c, extra }) => (
        <ChoreRow key={c.id} c={c} extra={extra} done={!!done[`chore:${c.id}`]} onToggle={() => s.toggleChore(c.id)} onMore={() => setModal({ k: 'choreMenu', c })} />
      ))}
      <button className="btn dashed" style={{ marginBottom: 4 }} onClick={() => setModal({ k: 'addToday' })}>+ Add to today</button>
      <UpcomingEvents onOpen={(e) => setModal({ k: 'event', e })} />

      {/* ── Love ── */}
      {day.checkedIn && (
        <>
          {(pinned.length > 0 || hiddenPinned.length > 0) && <div className="sec" style={{ color: '#c68400' }}>📌 Daily must-dos <button className="more" onClick={() => go('love', 'pinned')}>Edit</button></div>}
          {pinned.map((p) => <PinnedRow key={p.id} t={p} done={!!done[`pin:${p.id}`]} onToggle={() => s.toggleLove(p.id, 'pin')} />)}
          {hiddenPinned.length > 0 && (
            <div className="card soft tiny bold muted">
              {hiddenPinned.map((p) => `✓ ${p.em} ${p.title} (done this ${p.frequency === 'weekly' ? 'week' : 'month'})`).join(' · ')}
            </div>
          )}
          {sched.length > 0 && <div className="sec" style={{ color: '#1e88e5' }}>📅 Today’s schedule <button className="more" onClick={() => go('love', 'schedule')}>Edit</button></div>}
          {sched.map((x) => <ScheduleRow key={x.id} s={x} done={!!done[`sched:${x.id}`]} onToggle={() => s.toggleLove(x.id, 'sched')} />)}
          <div className="sec" style={{ color: 'var(--ac)' }}>✨ Acts of love <button className="more" onClick={() => go('love', 'pool')}>Pool</button></div>
          {love.map(({ slot, task }) => (
            <LoveRow key={slot.id} task={task!} slot={slot} done={!!done[`love:${slot.id}`]} late={!!day.late[`love:${slot.id}`]} onToggle={() => s.toggleLove(slot.id, 'love')} onSwap={() => s.swapLove(slot.id)} />
          ))}
          <button className="btn dashed" onClick={s.suggestLove}>+ Suggest another act of love ✨</button>
        </>
      )}

      {/* ── Growth ── */}
      <div className="sec" style={{ color: '#6c3bff' }}>🌀 Growth <button className="more" onClick={() => go('growth')}>Open</button></div>
      {weeklyCheckInDue(d) && (
        <button className="card row" style={{ width: '100%', textAlign: 'left', background: 'var(--card)' }} onClick={() => setModal({ k: 'checkin' })}>
          <span style={{ fontSize: 24 }}>📋</span>
          <span className="grow"><b className="small">Weekly check-in is due</b><div className="tiny muted">2 minutes on how your promises went · +25 👑</div></span>
          <span>➜</span>
        </button>
      )}
      {tasks.map((t) => <GrowthTaskRow key={t.id} t={t} onOpen={() => setModal({ k: 'task', id: t.id })} onToggle={() => s.toggleTask(t.id)} />)}
      {tasksDoneToday.map((t) => <GrowthTaskRow key={t.id} t={t} onOpen={() => setModal({ k: 'task', id: t.id })} onToggle={() => s.toggleTask(t.id)} />)}
      {promises.length > 0 && (
        <div className="card">
          <div className="row"><b className="small grow">📜 Promises today</b><span className="tiny bold muted">{promises.filter((p) => done[`promise:${p.id}`]).length}/{promises.length}</span></div>
          {promises.map((p) => <PromiseRow key={p.id} p={p} done={!!done[`promise:${p.id}`]} onToggle={() => s.togglePromise(p.id)} />)}
        </div>
      )}
      {reflectOn ? (
        <button className="card row" style={{ width: '100%', textAlign: 'left' }} onClick={() => setModal({ k: 'journal', fid: reflectOn.id })}>
          <span style={{ fontSize: 24 }}>📓</span>
          <span className="grow">
            <b className="small">Reflect today {jStreak > 0 && <span className="tiny muted">· 🔥 {jStreak}-day streak</span>}</b>
            <div className="tiny muted ellipsis">{getCat(reflectOn.category).icon} {reflectOn.text}</div>
          </span>
          <span>➜</span>
        </button>
      ) : null}
      <div className="row" style={{ gap: 8 }}>
        <button className="btn ghost grow" onClick={() => setModal({ k: 'moment' })}>💛 Good moment</button>
        <button className="btn ghost grow" onClick={() => go('growth', 'feedback')}>💬 Feedback</button>
      </div>

      {modal?.k === 'addToday' && <AddToDay day={today} onClose={() => setModal(null)} />}
      {modal?.k === 'choreMenu' && <ChoreDayMenu chore={modal.c} day={today} onClose={() => setModal(null)} />}
      {modal?.k === 'event' && <EventEditor value={modal.e} onClose={() => setModal(null)} />}
      {modal?.k === 'moment' && <MomentForm onClose={() => setModal(null)} />}
      {modal?.k === 'journal' && <JournalForm feedbackId={modal.fid} onClose={() => setModal(null)} />}
      {modal?.k === 'checkin' && <CheckInForm onClose={() => setModal(null)} />}
      {modal?.k === 'task' && <TaskDetail id={modal.id} onClose={() => setModal(null)} onEdit={() => setModal({ k: 'taskEdit', id: modal.id })} />}
      {modal?.k === 'taskEdit' && <TaskForm task={d.growth.tasks.find((t) => t.id === modal.id) ?? null} onClose={() => setModal(null)} />}
    </>
  );
}
