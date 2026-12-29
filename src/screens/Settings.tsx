import { useEffect, useRef, useState } from 'react';
import { Avatar, Confirm, Sheet, Switch } from '../components/ui';
import { AVATAR_BGS, AVATAR_STYLES, styleParts } from '../data/avatars';
import { DAY_NAMES } from '../data/catalog';
import { exportBackup, parseBackup } from '../lib/backup';
import { enableReminders, exactAlarmStatus, notificationPermission, openExactAlarmSettings, planReminders, remindersSupported, sendTestNotification } from '../lib/reminders';
import { useData, useStore } from '../store/store';
import { toast } from '../store/ui';
import type { AppData, AvatarConfig } from '../store/types';

export function AvatarBuilder({ value, onChange }: { value: AvatarConfig; onChange: (a: AvatarConfig) => void }) {
  const parts = styleParts(value.style);
  const cycle = (key: string, values: string[], dir: number) => {
    const cur = value.options[key];
    const i = cur ? values.indexOf(cur) : -1;
    const next = values[(i + dir + values.length) % values.length];
    onChange({ ...value, options: { ...value.options, [key]: next } });
  };
  return (
    <div>
      <div className="center" style={{ marginBottom: 10 }}>
        <div style={{ display: 'inline-block' }}><Avatar cfg={value} size={120} /></div>
      </div>
      <div className="row" style={{ gap: 8, marginBottom: 6 }}>
        <button className="btn ghost grow" onClick={() => onChange({ ...value, seed: Math.random().toString(36).slice(2, 8), options: {} })}>🎲 Surprise me</button>
        {Object.keys(value.options).length > 0 && <button className="btn ghost" onClick={() => onChange({ ...value, options: {} })}>Reset parts</button>}
      </div>
      <label className="lbl">Style</label>
      <div className="row" style={{ gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
        {AVATAR_STYLES.map((st) => (
          <button key={st.id} onClick={() => onChange({ ...value, style: st.id, options: {} })} style={{ flexShrink: 0, borderRadius: 14, padding: 3, border: `2px solid ${value.style === st.id ? 'var(--ac)' : 'var(--bdr)'}`, background: 'var(--surface)' }} aria-label={st.label}>
            <Avatar cfg={{ ...value, style: st.id, options: {} }} size={52} />
            <div className="tiny bold muted" style={{ marginTop: 2 }}>{st.label}</div>
          </button>
        ))}
      </div>
      <label className="lbl">Background</label>
      <div className="row wrap" style={{ gap: 6 }}>
        {AVATAR_BGS.map((c) => (
          <button key={c} onClick={() => onChange({ ...value, backgroundColor: c })} aria-label={`Background ${c}`} style={{ width: 32, height: 32, borderRadius: '50%', background: '#' + c, border: value.backgroundColor === c ? '3px solid var(--tx)' : '2px solid var(--bdr)' }} />
        ))}
      </div>
      {parts.length > 0 && <label className="lbl">Customise</label>}
      {parts.map((p) => (
        <div key={p.key} className="row" style={{ marginBottom: 6 }}>
          <button className="icon-btn" onClick={() => cycle(p.key, p.values, -1)} aria-label={`Previous ${p.label}`}>◀</button>
          <div className="grow center small bold">{p.label} <span className="tiny muted">{value.options[p.key] ? `${p.values.indexOf(value.options[p.key]) + 1}/${p.values.length}` : 'random'}</span></div>
          <button className="icon-btn" onClick={() => cycle(p.key, p.values, 1)} aria-label={`Next ${p.label}`}>▶</button>
        </div>
      ))}
    </div>
  );
}

function Row({ title, sub, children, onClick }: { title: string; sub?: string; children?: React.ReactNode; onClick?: () => void }) {
  return (
    <div className="row" style={{ padding: '10px 0', borderBottom: '1px solid color-mix(in srgb, var(--bdr) 60%, transparent)', cursor: onClick ? 'pointer' : undefined }} onClick={onClick}>
      <div className="grow">
        <div className="bold small">{title}</div>
        {sub && <div className="tiny muted">{sub}</div>}
      </div>
      {children}
    </div>
  );
}

export function Settings() {
  const d = useData((x) => x);
  const { setProfile, setAvatar, setReminders, replaceAll, resetAll } = useStore();
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [draftAvatar, setDraftAvatar] = useState(d.profile.avatar);
  const [perm, setPerm] = useState<'granted' | 'denied' | 'prompt'>('prompt');
  const [listOpen, setListOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<AppData | null>(null);
  const [reset, setReset] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const r = d.reminders;
  const plan = planReminders(d);

  const [exact, setExact] = useState<'granted' | 'denied' | 'unknown'>('unknown');
  useEffect(() => {
    notificationPermission().then(setPerm);
    exactAlarmStatus().then(setExact);
  }, []);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      setPendingImport(parseBackup(await f.text()));
    } catch (e) {
      toast((e as Error).message, 'warn');
    }
    if (file.current) file.current.value = '';
  };

  return (
    <>
      {/* Profile */}
      <div className="sec">👤 Profile</div>
      <div className="card">
        <div className="row" style={{ gap: 12 }}>
          <button onClick={() => { setDraftAvatar(d.profile.avatar); setAvatarOpen(true); }} aria-label="Edit avatar">
            <Avatar cfg={d.profile.avatar} size={64} />
          </button>
          <div className="grow">
            <label className="lbl" style={{ marginTop: 0 }}>Your name</label>
            <input className="inp" value={d.profile.name} onChange={(e) => setProfile({ name: e.target.value })} placeholder="Your name" />
          </div>
        </div>
        <button className="btn ghost block" style={{ marginTop: 10 }} onClick={() => { setDraftAvatar(d.profile.avatar); setAvatarOpen(true); }}>🎨 Edit avatar</button>
      </div>

      {/* Reminders */}
      <div className="sec">🔔 Reminders</div>
      <div className="card">
        {!remindersSupported() ? (
          <div className="small muted">Reminders work in the Android app. (You’re viewing the web preview.)</div>
        ) : perm !== 'granted' ? (
          <div className="row">
            <div className="grow small"><b>Notifications are off.</b><div className="tiny muted">{perm === 'denied' ? 'Enable them in Android Settings → Apps → King of Home → Notifications.' : 'Allow them so reminders can reach you.'}</div></div>
            {perm === 'prompt' && <button className="btn sm" onClick={async () => { setProfile({ notifAsked: true }); setPerm((await enableReminders(d)) ? 'granted' : 'denied'); }}>Allow</button>}
          </div>
        ) : null}
        <Row title="All reminders" sub={r.enabled ? `${plan.length} scheduled` : 'Paused'}><Switch on={r.enabled} onChange={(enabled) => setReminders({ enabled })} label="All reminders" /></Row>
        {r.enabled && (
          <>
            <Row title="☀️ Morning check-in" sub="Get today’s acts of love and keep your streak">
              <input className="inp" type="time" style={{ width: 124, padding: '6px 6px', fontSize: 13 }} value={r.checkIn.time} onChange={(e) => setReminders({ checkIn: { ...r.checkIn, time: e.target.value } })} />
              <Switch on={r.checkIn.on} onChange={(on) => setReminders({ checkIn: { ...r.checkIn, on } })} label="Morning check-in" />
            </Row>
            <Row title="🌙 Evening reflection" sub="Journal and log a good moment">
              <input className="inp" type="time" style={{ width: 124, padding: '6px 6px', fontSize: 13 }} value={r.reflection.time} onChange={(e) => setReminders({ reflection: { ...r.reflection, time: e.target.value } })} />
              <Switch on={r.reflection.on} onChange={(on) => setReminders({ reflection: { ...r.reflection, on } })} label="Evening reflection" />
            </Row>
            <Row title="🔥 Streak saver" sub="An evening nudge listing what’s still left today — only if something is">
              <input className="inp" type="time" style={{ width: 124, padding: '6px 6px', fontSize: 13 }} value={r.streakSaver.time} onChange={(e) => setReminders({ streakSaver: { ...r.streakSaver, time: e.target.value } })} />
              <Switch on={r.streakSaver.on} onChange={(on) => setReminders({ streakSaver: { ...r.streakSaver, on } })} label="Streak saver" />
            </Row>
            <Row title="📋 Weekly check-in">
              <select className="inp" style={{ width: 82, padding: '6px 4px' }} value={r.weekly.weekday} onChange={(e) => setReminders({ weekly: { ...r.weekly, weekday: Number(e.target.value) } })}>
                {DAY_NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}
              </select>
              <input className="inp" type="time" style={{ width: 124, padding: '6px 6px', fontSize: 13 }} value={r.weekly.time} onChange={(e) => setReminders({ weekly: { ...r.weekly, time: e.target.value } })} />
              <Switch on={r.weekly.on} onChange={(on) => setReminders({ weekly: { ...r.weekly, on } })} label="Weekly check-in" />
            </Row>
            <Row title="🧹 Chore reminders" sub="At each chore’s time (toggle per chore in its editor)"><Switch on={r.chores} onChange={(chores) => setReminders({ chores })} label="Chore reminders" /></Row>
            <Row title="📅 Calendar reminders" sub="For events and tasks you’ve set a reminder on"><Switch on={r.events} onChange={(events) => setReminders({ events })} label="Calendar reminders" /></Row>
            <Row title="📌 Pinned habit reminders" sub="For pinned habits with a reminder time"><Switch on={r.love} onChange={(love) => setReminders({ love })} label="Pinned habit reminders" /></Row>
            <Row title="🌀 Growth reminders" sub="Practice reminders and task due dates"><Switch on={r.growth} onChange={(growth) => setReminders({ growth })} label="Growth reminders" /></Row>
            {exact === 'denied' && perm === 'granted' && (
              <div className="row card soft" style={{ marginTop: 10 }}>
                <div className="grow small"><b>Reminders may arrive a few minutes late.</b><div className="tiny muted">Allow “Alarms & reminders” so they ring right on time.</div></div>
                <button className="btn sm" onClick={async () => { await openExactAlarmSettings(); setExact(await exactAlarmStatus()); }}>Fix</button>
              </div>
            )}
            <div className="row" style={{ gap: 8, marginTop: 10 }}>
              <button className="btn ghost grow" onClick={() => setListOpen(true)}>See all {plan.length}</button>
              {remindersSupported() && perm === 'granted' && (
                <button className="btn ghost grow" onClick={async () => toast((await sendTestNotification()) ? 'Test notification in a few seconds… 🔔' : 'Notifications are off', 'good')}>🔔 Send a test</button>
              )}
            </div>
          </>
        )}
      </div>

      {/* Backup */}
      <div className="sec">💾 Backup & restore</div>
      <div className="card">
        <div className="small muted" style={{ marginBottom: 10, lineHeight: 1.5 }}>
          Your data stays on this phone and is included in Android’s automatic Google backup. For an extra copy, export a backup file and keep it in Drive or email it to yourself.
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn grow" onClick={() => exportBackup(d).catch((e) => toast('Export failed: ' + (e as Error).message, 'warn'))}>⬆️ Export</button>
          <button className="btn ghost grow" onClick={() => file.current?.click()}>⬇️ Import</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
      </div>

      {/* About */}
      <div className="sec">ℹ️ About</div>
      <div className="card small" style={{ lineHeight: 1.6 }}>
        <b>King of Home</b> brings together Good Partner, Chore Champion and Echo.
        <div className="tiny muted" style={{ marginTop: 8 }}>
          Pet & accessory art: <b>Microsoft Fluent Emoji</b> (MIT License).<br />
          Avatars: <b>DiceBear</b> — Lorelei (Lisa Wischofsky), Notionists (Zoish), Pixel Art, Thumbs (DiceBear) — CC0 1.0; Open Peeps, Avataaars & Bottts (Pablo Stanley) — free for personal & commercial use.<br />
          Fonts: Nunito & Pacifico (SIL Open Font License).
        </div>
      </div>
      <button className="btn danger block" style={{ marginTop: 6 }} onClick={() => setReset(true)}>Erase all data</button>

      {/* Sheets */}
      <Sheet open={avatarOpen} onClose={() => setAvatarOpen(false)} title="Your avatar">
        <AvatarBuilder value={draftAvatar} onChange={setDraftAvatar} />
        <div className="btns">
          <button className="btn ghost" onClick={() => setAvatarOpen(false)}>Cancel</button>
          <button className="btn" onClick={() => { setAvatar(draftAvatar); setAvatarOpen(false); }}>Save</button>
        </div>
      </Sheet>
      <Sheet open={listOpen} onClose={() => setListOpen(false)} title="🔔 All reminders">
        {(['Daily', 'Chores', 'Calendar', 'Acts of Love', 'Growth'] as const).map((g) => {
          const items = plan.filter((p) => p.group === g);
          if (!items.length) return null;
          return (
            <div key={g}>
              <div className="sec">{g}</div>
              {items.map((p) => (
                <div key={p.key} className="card row" style={{ padding: 10 }}>
                  <div className="grow"><div className="bold small">{p.title}</div><div className="tiny muted">{p.label}</div></div>
                </div>
              ))}
            </div>
          );
        })}
        {!plan.length && <div className="muted center">No reminders scheduled.</div>}
      </Sheet>
      <Confirm
        open={!!pendingImport}
        icon="⬇️"
        message="Replace everything on this phone with the backup?"
        confirmLabel="Restore"
        onClose={() => setPendingImport(null)}
        onConfirm={() => {
          if (pendingImport) replaceAll(pendingImport);
          toast('Backup restored ✅', 'good');
        }}
      />
      <Confirm open={reset} icon="⚠️" message="Erase all King of Home data?" confirmLabel="Erase" onClose={() => setReset(false)} onConfirm={() => { resetAll(); toast('All data erased'); }} />
    </>
  );
}

export function Onboarding() {
  const data = useData((d) => d);
  const avatar = data.profile.avatar;
  const { setProfile, setAvatar } = useStore();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [a, setA] = useState(avatar);
  if (step === 2)
    return (
      <div className="onboard">
        <div style={{ fontSize: 64 }} className="float">🔔</div>
        <div style={{ fontFamily: 'var(--brand)', fontSize: 30 }}>Stay on track</div>
        <div style={{ maxWidth: 320, lineHeight: 1.55, opacity: 0.95 }}>
          King of Home can remind you to check in, nudge you at chore time, and warn you in the evening before a streak breaks. It never pings you about things you’ve already done.
        </div>
        <button className="btn" onClick={async () => { await enableReminders(data); setProfile({ notifAsked: true, onboarded: true }); }}>Turn on reminders</button>
        <button style={{ color: '#fff', opacity: 0.85, fontWeight: 800, padding: 10 }} onClick={() => setProfile({ notifAsked: true, onboarded: true })}>Maybe later</button>
      </div>
    );
  if (step === 0)
    return (
      <div className="onboard">
        <img src="assets/fluent/crown.png" width={110} height={110} alt="" className="float" />
        <div style={{ fontFamily: 'var(--brand)', fontSize: 34 }}>King of Home</div>
        <div style={{ maxWidth: 320, lineHeight: 1.55, opacity: 0.95 }}>Chores, acts of love and personal growth — all in one place, with crowns to earn, eggs to hatch and pets to raise.</div>
        <input className="inp" value={name} onChange={(e) => setName(e.target.value)} placeholder="What should we call you?" style={{ marginTop: 10 }} />
        <button className="btn" onClick={() => { setProfile({ name: name.trim() }); setStep(1); }}>Next ➜</button>
      </div>
    );
  return (
    <div className="sheet-ov" style={{ alignItems: 'stretch', background: 'var(--grad)' }}>
      <div className="sheet" style={{ maxHeight: '100%', borderRadius: 0, paddingTop: 'calc(env(safe-area-inset-top) + 16px)' }}>
        <h2 className="center">Make your avatar ✨</h2>
        <AvatarBuilder value={a} onChange={setA} />
        <button className="btn block" style={{ marginTop: 14 }} onClick={() => { setAvatar(a); if (remindersSupported()) setStep(2); else setProfile({ onboarded: true }); }}>Next ➜</button>
      </div>
    </div>
  );
}

/** Card on Today asking (once) to turn on reminders, for people who skipped it during setup. */
export function ReminderPrompt() {
  const d = useData((x) => x);
  const setProfile = useStore((s) => s.setProfile);
  const [perm, setPerm] = useState<'granted' | 'denied' | 'prompt' | null>(null);
  useEffect(() => {
    notificationPermission().then(setPerm);
  }, []);
  if (!remindersSupported() || perm !== 'prompt' || d.profile.notifAsked) return null;
  return (
    <div className="card row" style={{ background: 'var(--card)' }}>
      <span style={{ fontSize: 28 }}>🔔</span>
      <div className="grow">
        <div className="bold small">Turn on reminders?</div>
        <div className="tiny muted">Check-in, chore-time and streak-saver nudges.</div>
      </div>
      <button className="btn sm" onClick={async () => { setProfile({ notifAsked: true }); setPerm((await enableReminders(d)) ? 'granted' : 'denied'); }}>Allow</button>
      <button className="tiny muted" style={{ padding: 6 }} aria-label="Not now" onClick={() => setProfile({ notifAsked: true })}>✕</button>
    </div>
  );
}
