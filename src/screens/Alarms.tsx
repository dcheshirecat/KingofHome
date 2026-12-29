import { useEffect, useState } from 'react';
import { Confirm, DayPicker, EmojiPicker, Sheet, Switch } from '../components/ui';
import { DAY_NAMES } from '../data/catalog';
import { KohAlarm, previewSound, stopSoundPreview } from '../lib/alarmNative';
import { dateKey, addDays } from '../lib/dates';
import { alarmStatus, enableReminders, notificationPermission, planReminders, remindersSupported, testAlarm, timeLabel, type AlarmStatus } from '../lib/reminders';
import { uid, useData, useStore } from '../store/store';
import { toast } from '../store/ui';
import type { AlarmMode, AlarmSettings, CustomAlarm, ReminderSettings, SoundId } from '../store/types';

const ALL = [0, 1, 2, 3, 4, 5, 6];
const BUILT_IN_SOUNDS: { id: SoundId; label: string }[] = [
  { id: 'default', label: 'Phone default' },
  { id: 'chime', label: 'Chime' },
  { id: 'bell', label: 'Bell' },
  { id: 'birds', label: 'Birds' },
  { id: 'gentle', label: 'Gentle' },
  { id: 'alarm', label: 'Classic alarm' },
  { id: 'silent', label: 'Silent' },
];
export const MODES: { id: AlarmMode; icon: string; label: string; desc: string }[] = [
  { id: 'notify', icon: '🔔', label: 'Notification', desc: 'A normal notification that plays its sound once.' },
  { id: 'ring', icon: '⏰', label: 'Ring until dismissed', desc: 'Full-screen alarm that keeps ringing (alarm volume) until you snooze or dismiss it.' },
  { id: 'cover', icon: '🤫', label: 'Quiet cover', desc: 'Covers the screen with a full-screen reminder — no sound.' },
];
const SNOOZES = [0, 5, 10, 15, 30];

type BuiltInKey = 'checkIn' | 'reflection' | 'streakSaver' | 'weekly';
const BUILT_INS: { key: BuiltInKey; emoji: string; label: string; desc: string }[] = [
  { key: 'checkIn', emoji: '☀️', label: 'Morning check-in', desc: 'Skipped once you’ve checked in' },
  { key: 'reflection', emoji: '🌙', label: 'Evening reflection', desc: 'Skipped once you’ve reflected' },
  { key: 'streakSaver', emoji: '🔥', label: 'Streak saver', desc: 'Lists what’s left — only if something is' },
  { key: 'weekly', emoji: '📋', label: 'Weekly check-in', desc: 'Promises & contract' },
];

export function daysLabel(days: number[]) {
  const s = [...days].sort();
  if (s.length === 7) return 'Every day';
  if (s.join() === '1,2,3,4,5') return 'Weekdays';
  if (s.join() === '0,6') return 'Weekends';
  if (!s.length) return 'Never';
  return s.map((d) => DAY_NAMES[d]).join(', ');
}

export function soundName(sound: SoundId, mine: { name: string; path: string }[]) {
  return BUILT_IN_SOUNDS.find((s) => s.id === sound)?.label ?? mine.find((m) => m.path === sound)?.name ?? 'My sound';
}

/** Big-clock alarm card, like a phone's Clock app. */
function AlarmCard({ emoji, label, sub, a, onToggle, onOpen }: { emoji: string; label: string; sub: string; a: AlarmSettings; onToggle: (on: boolean) => void; onOpen: () => void }) {
  const [t, ap] = timeLabel(a.time).split(' ');
  const mode = MODES.find((m) => m.id === a.mode)!;
  return (
    <div className="card row" style={{ cursor: 'pointer', opacity: a.on ? 1 : 0.55, padding: '12px 14px' }} onClick={onOpen}>
      <div className="grow">
        <div style={{ fontSize: 34, fontWeight: 800, lineHeight: 1, letterSpacing: '-.02em' }}>
          {t}
          <span style={{ fontSize: 15, marginLeft: 4 }}>{ap}</span>
        </div>
        <div className="small bold" style={{ marginTop: 4 }}>{emoji} {label}</div>
        <div className="tiny muted">{mode.icon} {mode.label} · {sub}</div>
      </div>
      <div onClick={(e) => e.stopPropagation()}>
        <Switch on={a.on} onChange={onToggle} label={`${label} on/off`} />
      </div>
    </div>
  );
}

function SoundPicker({ value, mode, onChange }: { value: SoundId; mode: AlarmMode; onChange: (s: SoundId) => void }) {
  const mine = useData((d) => d.reminders.sounds);
  const setReminders = useStore((s) => s.setReminders);
  const [playing, setPlaying] = useState<SoundId | null>(null);
  const [del, setDel] = useState<{ name: string; path: string } | null>(null);
  useEffect(() => () => stopSoundPreview(), []);
  if (mode === 'cover') return <div className="tiny muted">Quiet cover never plays a sound.</div>;
  const play = (id: SoundId) => {
    if (playing === id) {
      stopSoundPreview();
      setPlaying(null);
      return;
    }
    setPlaying(id);
    void previewSound(id, mode === 'ring');
    setTimeout(() => setPlaying((p) => (p === id ? null : p)), 6000);
  };
  const addMine = async () => {
    if (!remindersSupported()) return void toast('Choosing your own sounds works in the Android app', 'warn');
    try {
      const s = await KohAlarm.pickSound();
      setReminders({ sounds: [...mine, s] });
      onChange(s.path);
      toast(`🎵 Added “${s.name}”`, 'good');
    } catch (e) {
      const msg = (e as Error).message;
      if (msg && msg !== 'cancelled') toast(msg, 'warn');
    }
  };
  type Opt = { id: SoundId; label: string; mine?: { name: string; path: string } };
  const opts: Opt[] = [...BUILT_IN_SOUNDS.filter((s) => mode !== 'ring' || s.id !== 'silent'), ...mine.map((m) => ({ id: m.path, label: `🎵 ${m.name}`, mine: m }))];
  return (
    <>
      <div className="col" style={{ gap: 6 }}>
        {opts.map((o) => (
          <div key={o.id} className="row" style={{ border: `2px solid ${value === o.id ? 'var(--ac)' : 'var(--bdr)'}`, borderRadius: 11, padding: '6px 8px', background: value === o.id ? 'color-mix(in srgb, var(--ac) 10%, var(--surface))' : 'var(--surface)' }}>
            <button className="grow small bold" style={{ textAlign: 'left', padding: '4px 2px' }} onClick={() => onChange(o.id)}>
              {value === o.id ? '◉ ' : '○ '}
              {o.label}
            </button>
            {o.id !== 'silent' && (
              <button className="icon-btn" onClick={() => play(o.id)} aria-label={`Preview ${o.label}`}>{playing === o.id ? '⏹' : '▶'}</button>
            )}
            {o.mine && (
              <button className="icon-btn" style={{ color: 'var(--bad)' }} onClick={() => setDel(o.mine ?? null)} aria-label={`Remove ${o.label}`}>🗑</button>
            )}
          </div>
        ))}
      </div>
      <button className="btn dashed" style={{ marginTop: 8 }} onClick={addMine}>🎵 Choose a sound from your phone…</button>
      <div className="tiny muted" style={{ marginTop: 4 }}>MP3, M4A, OGG or WAV. A copy is kept in the app, so it keeps working if you move the original.</div>
      <Confirm
        open={!!del}
        icon="🎵"
        message={`Remove “${del?.name}”?`}
        confirmLabel="Remove"
        onClose={() => setDel(null)}
        onConfirm={() => {
          if (!del) return;
          void KohAlarm.deleteSound({ path: del.path }).catch(() => undefined);
          setReminders({ sounds: mine.filter((m) => m.path !== del.path) });
          if (value === del.path) onChange('default');
        }}
      />
    </>
  );
}

/** Shared editor body: style, sound, vibration, snooze, test. */
function StyleFields<T extends Pick<AlarmSettings, 'mode' | 'sound' | 'vibrate' | 'snooze'>>({ a, set, testTitle, testEmoji }: { a: T; set: (p: Partial<T>) => void; testTitle: string; testEmoji: string }) {
  return (
    <>
      <label className="lbl">Style</label>
      <div className="col" style={{ gap: 6 }}>
        {MODES.map((m) => (
          <button key={m.id} className="row" onClick={() => set({ mode: m.id, ...(m.id === 'ring' && a.sound === 'silent' ? { sound: 'alarm' } : {}) } as Partial<T>)} style={{ textAlign: 'left', border: `2px solid ${a.mode === m.id ? 'var(--ac)' : 'var(--bdr)'}`, borderRadius: 12, padding: '9px 10px', background: a.mode === m.id ? 'color-mix(in srgb, var(--ac) 10%, var(--surface))' : 'var(--surface)' }}>
            <span style={{ fontSize: 22 }}>{m.icon}</span>
            <span className="grow"><b className="small">{m.label}</b><div className="tiny muted">{m.desc}</div></span>
          </button>
        ))}
      </div>
      <label className="lbl">Sound</label>
      <SoundPicker value={a.sound} mode={a.mode} onChange={(sound) => set({ sound } as Partial<T>)} />
      <div className="row card soft" style={{ marginTop: 12, marginBottom: 0 }}>
        <div className="grow bold small">📳 Vibrate</div>
        <Switch on={a.vibrate} onChange={(vibrate) => set({ vibrate } as Partial<T>)} label="Vibrate" />
      </div>
      <label className="lbl">Snooze</label>
      <div className="chips">
        {SNOOZES.map((n) => (
          <button key={n} className={`chip${a.snooze === n ? ' on' : ''}`} onClick={() => set({ snooze: n } as Partial<T>)}>{n ? `${n} min` : 'Off'}</button>
        ))}
      </div>
      <button className="btn ghost block" style={{ marginTop: 12 }} onClick={async () => toast((await testAlarm(a, testTitle, testEmoji)) ? 'Test alarm in 5 seconds — lock your phone to see the full effect ⏰' : remindersSupported() ? 'Turn on notifications first' : 'Alarms work in the Android app', 'good')}>
        ⏱ Test it (5 seconds)
      </button>
    </>
  );
}

const blankAlarm = (): CustomAlarm => ({ id: '', on: true, mode: 'ring', time: '07:00', days: [1, 2, 3, 4, 5], sound: 'alarm', vibrate: true, snooze: 10, emoji: '⏰', label: '', message: '', date: null, createdAt: Date.now() });

function AlarmEditor({ value, builtIn, onSave, onDelete, onClose }: { value: CustomAlarm; builtIn?: (typeof BUILT_INS)[number]; onSave: (a: CustomAlarm) => void; onDelete?: () => void; onClose: () => void }) {
  const [a, setA] = useState(value);
  const [confirm, setConfirm] = useState(false);
  const set = (p: Partial<CustomAlarm>) => setA((x) => ({ ...x, ...p }));
  const once = !builtIn && !a.days.length;
  const preset = (days: number[]) => set({ days, date: null });
  return (
    <Sheet open onClose={() => { stopSoundPreview(); onClose(); }} title={builtIn ? `${builtIn.emoji} ${builtIn.label}` : value.id ? 'Edit alarm' : 'New alarm ⏰'}>
      <input className="inp" type="time" value={a.time} onChange={(e) => e.target.value && set({ time: e.target.value })} style={{ fontSize: 40, fontWeight: 800, textAlign: 'center', padding: '10px 8px' }} aria-label="Time" />
      <label className="lbl">Repeat</label>
      <div className="chips" style={{ marginBottom: 8 }}>
        <button className={`chip${a.days.length === 7 ? ' on' : ''}`} onClick={() => preset(ALL)}>Every day</button>
        <button className={`chip${[...a.days].sort().join() === '1,2,3,4,5' ? ' on' : ''}`} onClick={() => preset([1, 2, 3, 4, 5])}>Weekdays</button>
        <button className={`chip${[...a.days].sort().join() === '0,6' ? ' on' : ''}`} onClick={() => preset([0, 6])}>Weekends</button>
        {!builtIn && <button className={`chip${once ? ' on' : ''}`} onClick={() => set({ days: [], date: a.date ?? dateKey(addDays(new Date(), 1)) })}>Once</button>}
      </div>
      {once ? (
        <input className="inp" type="date" value={a.date ?? ''} onChange={(e) => set({ date: e.target.value })} aria-label="Date" />
      ) : (
        <DayPicker days={a.days} onChange={(days) => set({ days })} />
      )}
      {!builtIn ? (
        <>
          <label className="lbl">Label</label>
          <div className="row">
            <input className="inp" style={{ width: 56, textAlign: 'center', fontSize: 20 }} value={a.emoji} maxLength={4} onChange={(e) => set({ emoji: e.target.value })} aria-label="Emoji" />
            <input className="inp grow" value={a.label} onChange={(e) => set({ label: e.target.value })} placeholder="e.g. Wake up, Take vitamins" />
          </div>
          <EmojiPicker value={a.emoji} options={['⏰', '☀️', '💊', '🏋️', '🧘', '💧', '🍽️', '🐶', '👶', '💼', '📚', '🌙']} onChange={(emoji) => set({ emoji })} />
          <label className="lbl">Message (optional)</label>
          <input className="inp" value={a.message} onChange={(e) => set({ message: e.target.value })} placeholder="Shown on the alarm screen" />
        </>
      ) : (
        <div className="tiny muted" style={{ marginTop: 8 }}>{builtIn.desc}.</div>
      )}
      <StyleFields a={a} set={set} testTitle={builtIn?.label ?? (a.label || 'Alarm')} testEmoji={builtIn?.emoji ?? a.emoji} />
      <div className="btns">
        <button className="btn ghost" onClick={() => { stopSoundPreview(); onClose(); }}>Cancel</button>
        <button className="btn" disabled={!builtIn && once && !a.date} onClick={() => { stopSoundPreview(); onSave({ ...a, on: value.id || builtIn ? a.on : true }); }}>Save</button>
      </div>
      {onDelete && <button className="btn danger block" style={{ marginTop: 8 }} onClick={() => setConfirm(true)}>Delete alarm</button>}
      <Confirm open={confirm} icon={a.emoji} message={`Delete “${a.label || 'Alarm'}”?`} onClose={() => setConfirm(false)} onConfirm={() => { onDelete?.(); onClose(); }} />
    </Sheet>
  );
}

function OtherStyleEditor({ onClose }: { onClose: () => void }) {
  const r = useData((d) => d.reminders);
  const setReminders = useStore((s) => s.setReminders);
  const [o, setO] = useState(r.other);
  return (
    <Sheet open onClose={() => { stopSoundPreview(); onClose(); }} title="Chore, calendar & habit reminders">
      <div className="tiny muted">How reminders for chores, calendar events and tasks, pinned habits and growth look and sound.</div>
      <StyleFields a={o} set={(p) => setO((x) => ({ ...x, ...p }))} testTitle="Wash Dishes" testEmoji="🍽️" />
      <div className="btns">
        <button className="btn ghost" onClick={() => { stopSoundPreview(); onClose(); }}>Cancel</button>
        <button className="btn" onClick={() => { stopSoundPreview(); setReminders({ other: o }); onClose(); }}>Save</button>
      </div>
    </Sheet>
  );
}

/** The whole "Alarms & reminders" section of Settings. */
export function AlarmsSection() {
  const d = useData((x) => x);
  const r = d.reminders;
  const setReminders = useStore((s) => s.setReminders);
  const setProfile = useStore((s) => s.setProfile);
  const [perm, setPerm] = useState<'granted' | 'denied' | 'prompt'>('prompt');
  const [status, setStatus] = useState<AlarmStatus | null>(null);
  const [edit, setEdit] = useState<{ a: CustomAlarm; builtIn?: (typeof BUILT_INS)[number] } | null>(null);
  const [otherOpen, setOtherOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const refresh = () => {
    void notificationPermission().then(setPerm);
    void alarmStatus().then(setStatus);
  };
  useEffect(() => {
    refresh();
    const onVis = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const plan = planReminders(d);
  const usesFullScreen = r.other.mode !== 'notify' || [r.checkIn, r.reflection, r.streakSaver, r.weekly, ...r.custom].some((a) => a.on && a.mode !== 'notify');

  const saveBuiltIn = (key: BuiltInKey, a: CustomAlarm) => {
    const { on, mode, time, days, sound, vibrate, snooze } = a;
    setReminders({ [key]: { ...r[key], on, mode, time, days, sound, vibrate, snooze } } as Partial<ReminderSettings>);
  };
  const saveCustom = (a: CustomAlarm) => {
    const list = a.id ? r.custom.map((x) => (x.id === a.id ? a : x)) : [...r.custom, { ...a, id: 'al_' + uid(), label: a.label.trim() }];
    setReminders({ custom: list });
  };

  return (
    <>
      <div className="sec">⏰ Alarms & reminders <button className="more" onClick={() => setEdit({ a: blankAlarm() })}>+ New alarm</button></div>

      {!remindersSupported() ? (
        <div className="card soft small muted">Alarms ring in the Android app. (You’re viewing the web preview — you can still set them up.)</div>
      ) : perm !== 'granted' ? (
        <div className="card row" style={{ background: 'var(--card)' }}>
          <div className="grow small"><b>Notifications are off.</b><div className="tiny muted">{perm === 'denied' ? 'Turn them on in Android Settings → Apps → King of Home → Notifications.' : 'Allow them so alarms can reach you.'}</div></div>
          {perm === 'prompt' && <button className="btn sm" onClick={async () => { setProfile({ notifAsked: true }); setPerm((await enableReminders(d)) ? 'granted' : 'denied'); }}>Allow</button>}
        </div>
      ) : (
        <>
          {status && !status.exact && (
            <div className="card row" style={{ background: 'var(--card)' }}>
              <div className="grow small"><b>Alarms may ring late.</b><div className="tiny muted">Allow “Alarms & reminders” so they ring right on time.</div></div>
              <button className="btn sm" onClick={() => void KohAlarm.openExactSettings()}>Fix</button>
            </div>
          )}
          {status && !status.fullScreen && usesFullScreen && (
            <div className="card row" style={{ background: 'var(--card)' }}>
              <div className="grow small"><b>Full-screen alarms are blocked.</b><div className="tiny muted">Allow “Full-screen notifications” so ringing and quiet-cover alarms can take over the screen. Until then they show as a pop-up.</div></div>
              <button className="btn sm" onClick={() => void KohAlarm.openFullScreenSettings()}>Fix</button>
            </div>
          )}
        </>
      )}

      <div className="card row" style={{ padding: '10px 14px' }}>
        <div className="grow"><div className="bold small">All alarms & reminders</div><div className="tiny muted">{r.enabled ? `${plan.length} scheduled` : 'Paused'}</div></div>
        <Switch on={r.enabled} onChange={(enabled) => setReminders({ enabled })} label="All alarms and reminders" />
      </div>

      {r.enabled && (
        <>
          {r.custom.length > 0 && <div className="sec">Your alarms</div>}
          {r.custom.map((a) => (
            <AlarmCard key={a.id} emoji={a.emoji} label={a.label || 'Alarm'} sub={a.days.length ? daysLabel(a.days) : a.date ? `Once · ${new Date(a.date + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}` : 'Once'} a={a} onToggle={(on) => saveCustom({ ...a, on })} onOpen={() => setEdit({ a })} />
          ))}
          <button className="btn dashed" style={{ marginBottom: 6 }} onClick={() => setEdit({ a: blankAlarm() })}>+ New alarm</button>

          <div className="sec">Daily reminders</div>
          {BUILT_INS.map((b) => (
            <AlarmCard key={b.key} emoji={b.emoji} label={b.label} sub={daysLabel(r[b.key].days)} a={r[b.key]} onToggle={(on) => setReminders({ [b.key]: { ...r[b.key], on } } as Partial<ReminderSettings>)} onOpen={() => setEdit({ a: { ...blankAlarm(), ...r[b.key], id: b.key, label: b.label, emoji: b.emoji }, builtIn: b })} />
          ))}

          <div className="sec">Other reminders</div>
          <div className="card">
            {([['chores', '🧹 Chores', 'At each chore’s time'], ['events', '📅 Calendar', 'Events & tasks with a reminder'], ['love', '📌 Pinned habits', 'Habits with a reminder time'], ['growth', '🌀 Growth', 'Practice reminders & task due dates']] as const).map(([k, t, s]) => (
              <div key={k} className="row" style={{ padding: '8px 0', borderBottom: '1px solid color-mix(in srgb, var(--bdr) 60%, transparent)' }}>
                <div className="grow"><div className="bold small">{t}</div><div className="tiny muted">{s}</div></div>
                <Switch on={r[k]} onChange={(v) => setReminders({ [k]: v } as Partial<ReminderSettings>)} label={t} />
              </div>
            ))}
            <button className="row" style={{ width: '100%', padding: '10px 0 2px', textAlign: 'left' }} onClick={() => setOtherOpen(true)}>
              <span className="grow small"><b>Style & sound</b><div className="tiny muted">{MODES.find((m) => m.id === r.other.mode)!.icon} {MODES.find((m) => m.id === r.other.mode)!.label} · {soundName(r.other.sound, r.sounds)}{r.other.snooze ? ` · snooze ${r.other.snooze} min` : ''}</div></span>
              <span className="muted">›</span>
            </button>
          </div>
          <button className="btn ghost block" onClick={() => setListOpen(true)}>See all {plan.length} scheduled</button>
        </>
      )}

      {edit && (
        <AlarmEditor
          value={edit.a}
          builtIn={edit.builtIn}
          onClose={() => setEdit(null)}
          onSave={(a) => { if (edit.builtIn) saveBuiltIn(edit.builtIn.key, a); else saveCustom(a); setEdit(null); toast('⏰ Saved', 'good'); }}
          onDelete={!edit.builtIn && edit.a.id ? () => setReminders({ custom: r.custom.filter((x) => x.id !== edit.a.id) }) : undefined}
        />
      )}
      {otherOpen && <OtherStyleEditor onClose={() => setOtherOpen(false)} />}
      <Sheet open={listOpen} onClose={() => setListOpen(false)} title="⏰ Everything scheduled">
        {(['Alarms', 'Daily', 'Chores', 'Calendar', 'Acts of Love', 'Growth'] as const).map((g) => {
          const items = plan.filter((p) => p.group === g);
          if (!items.length) return null;
          return (
            <div key={g}>
              <div className="sec">{g}</div>
              {items.slice(0, 40).map((p) => (
                <div key={p.key} className="card row" style={{ padding: 10 }}>
                  <span style={{ width: 26 }}>{MODES.find((m) => m.id === p.style.mode)!.icon}</span>
                  <div className="grow"><div className="bold small">{p.emoji} {p.title}</div><div className="tiny muted">{p.label}</div></div>
                </div>
              ))}
              {items.length > 40 && <div className="tiny muted center">…and {items.length - 40} more</div>}
            </div>
          );
        })}
        {!plan.length && <div className="muted center">Nothing scheduled.</div>}
      </Sheet>
    </>
  );
}
