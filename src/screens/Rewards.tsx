import { useState } from 'react';
import { Bar, Confirm, Empty, PetView, Seg, Sheet } from '../components/ui';
import { ACHIEVEMENTS } from '../data/achievements';
import { ACCESSORIES, HABITATS, RARITY, TINTS, bondHearts, getSpecies, rarityWeights } from '../data/pets';
import { THEMES } from '../data/themes';
import { fmtDate, parseKey } from '../lib/dates';
import { levelInfo } from '../lib/rules';
import { uid, useData, useStore } from '../store/store';
import { useUI } from '../store/ui';
import type { Pet, Reward } from '../store/types';
import { StreaksPage } from './Streaks';

export function Rewards() {
  const sub = useUI((s) => s.sub.rewards) as 'streaks' | 'egg' | 'pets' | 'vault' | 'badges';
  const setSub = useUI((s) => s.setSub);
  const pending = useData((d) => d.pets.pending.length);
  return (
    <>
      <Seg value={sub} onChange={(v) => setSub('rewards', v)} options={[['streaks', '🔥 Streaks'], ['egg', pending ? `🥚 Egg (${pending})` : '🥚 Egg'], ['pets', '🐾 Pets'], ['vault', '🎁 Vault'], ['badges', '🏆 Badges']]} />
      {sub === 'streaks' && <StreaksPage />}
      {sub === 'egg' && <Egg />}
      {sub === 'pets' && <Pets />}
      {sub === 'vault' && <Vault />}
      {sub === 'badges' && <Badges />}
    </>
  );
}

function EggSvg({ stage }: { stage: number }) {
  const pal = [['#ffeaa7', '#fdcb6e', '#f0b800'], ['#ff9de2', '#fd79a8', '#e84393'], ['#a29bfe', '#6c5ce7', '#4b3fc7'], ['#ff7675', '#ff3d3d', '#e01010']][stage];
  return (
    <svg viewBox="0 0 120 152" width="120" height="152" aria-label="Your egg">
      <defs>
        <radialGradient id="eg" cx="38%" cy="30%">
          <stop offset="0%" stopColor={pal[0]} />
          <stop offset="60%" stopColor={pal[1]} />
          <stop offset="100%" stopColor={pal[2]} />
        </radialGradient>
      </defs>
      <path d="M60,7 C34,7 8,47 8,83 C8,119 30,147 60,147 C90,147 112,119 112,83 C112,47 86,7 60,7 Z" fill="url(#eg)" stroke={pal[2]} strokeWidth="1.5" />
      <ellipse cx="43" cy="45" rx="11" ry="17" fill="white" opacity="0.4" />
      {stage >= 1 && <path d="M50,37 L45,51 L52,56 L47,68" stroke="#5d4037" strokeWidth="2.5" fill="none" strokeLinecap="round" />}
      {stage >= 2 && <path d="M79,73 L72,80 L77,89 L69,97" stroke="#5d4037" strokeWidth="2" fill="none" strokeLinecap="round" />}
      {stage >= 3 && <path d="M34,88 L40,82 L37,76" stroke="#5d4037" strokeWidth="1.5" fill="none" strokeLinecap="round" />}
    </svg>
  );
}

function Egg() {
  const xp = useData((d) => d.progress.xp);
  const pending = useData((d) => d.pets.pending[0]);
  const hatch = useStore((s) => s.hatch);
  const [name, setName] = useState('');
  const li = levelInfo(xp);

  if (pending) {
    const sp = getSpecies(pending.speciesId);
    const r = RARITY[pending.rarity];
    return (
      <div className="center" style={{ paddingTop: 6 }}>
        <div style={{ height: 40, position: 'relative', overflow: 'hidden' }}>
          {['🌟', '✨', '🎊', '💫', '🌈', '⭐', '🎉', '🥳'].map((e, i) => (
            <span key={i} style={{ position: 'absolute', left: `${6 + i * 12}%`, top: 0, fontSize: 16, animation: `conffall ${0.7 + i * 0.12}s ease-out ${i * 0.08}s both` }}>{e}</span>
          ))}
        </div>
        <img src={sp.img} alt={sp.name} width={130} height={130} style={{ margin: '0 auto 10px', animation: 'hatchPop .65s cubic-bezier(.17,.67,.35,1.4)' }} />
        <div style={{ fontFamily: 'var(--brand)', fontSize: 22, color: r.color }}>A new friend hatched!</div>
        <div className="small muted" style={{ margin: '4px 0 14px' }}>{'⭐'.repeat(pending.rarity)} {r.label} {sp.name} · Level {pending.level}</div>
        <label className="lbl">Give them a name</label>
        <input className="inp" style={{ textAlign: 'center', fontSize: 17, marginBottom: 14 }} value={name} onChange={(e) => setName(e.target.value)} placeholder={sp.name} />
        <button className="btn" style={{ padding: '13px 30px', borderRadius: 30 }} onClick={() => { hatch(name || sp.name); setName(''); }}>Welcome home! 🎉</button>
      </div>
    );
  }
  const stage = li.pct < 30 ? 0 : li.pct < 60 ? 1 : li.pct < 85 ? 2 : 3;
  const msg = ['Resting quietly…', 'Something stirs inside 🌀', 'Cracks are forming! ✨', 'Any moment now! 🥚'][stage];
  const w = rarityWeights(li.lvl);
  return (
    <>
      <div className="center">
        <div style={{ fontFamily: 'var(--brand)', fontSize: 18, color: 'var(--ac)' }}>{li.name}</div>
        <div className="small muted">Level {li.lvl}</div>
        <div style={{ margin: '8px 30px 4px' }}><Bar pct={li.pct} /></div>
        <div className="small bold muted">{li.progress}/{li.needed} XP to next level — and a new egg</div>
        <div className={stage === 3 ? 'wobble' : 'float'} style={{ display: 'inline-block', margin: '14px 0 6px' }}>
          <EggSvg stage={stage} />
        </div>
        <div className="small bold muted" style={{ marginBottom: 12 }}>{msg}</div>
      </div>
      <div className="card soft">
        <div className="tiny bold muted" style={{ textTransform: 'uppercase', marginBottom: 8 }}>Rarity chances at level {li.lvl}</div>
        {([1, 2, 3, 4] as const).map((r, i) => (
          <div key={r} className="row" style={{ marginBottom: 6 }}>
            <span className="tiny bold" style={{ width: 120, color: RARITY[r].color }}>{'⭐'.repeat(r)} {RARITY[r].label}</span>
            <div className="grow"><Bar thin pct={w[i]} color={RARITY[r].color} /></div>
            <b className="tiny" style={{ width: 30, textAlign: 'right' }}>{w[i]}%</b>
          </div>
        ))}
        <div className="tiny muted" style={{ marginTop: 4 }}>Earn XP from chores, acts of love, reflections, tasks and promises.</div>
      </div>
    </>
  );
}

function Pets() {
  const pets = useData((d) => d.pets.list);
  const companion = useData((d) => d.pets.companion);
  const [open, setOpen] = useState<string | null>(null);
  if (!pets.length)
    return (
      <Empty icon="🥚">
        <div style={{ fontFamily: 'var(--brand)', fontSize: 17, color: 'var(--ac)', marginBottom: 4 }}>Your nursery is empty</div>
        Level up to hatch your first pet!
      </Empty>
    );
  return (
    <>
      <div className="tiny muted" style={{ marginBottom: 8 }}>Your companion 💞 grows closer every time you complete something. Tap a pet to dress them up.</div>
      <div className="pet-grid">
        {pets.map((p) => {
          const r = RARITY[p.rarity];
          return (
            <button key={p.id} onClick={() => setOpen(p.id)} style={{ borderRadius: 14, overflow: 'hidden', border: `2px solid ${p.id === companion ? 'var(--ac)' : r.color + '55'}`, textAlign: 'left', background: 'var(--surface)' }}>
              <PetView pet={p} size={64} />
              <div style={{ padding: '6px 8px' }}>
                <div className="bold small ellipsis">{p.id === companion ? '💞 ' : ''}{p.name}</div>
                <div className="tiny" style={{ color: r.color }}>{'⭐'.repeat(p.rarity)} · {'❤️'.repeat(bondHearts(p.bond)) || '🤍'}</div>
              </div>
            </button>
          );
        })}
      </div>
      {open && <PetSheet id={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function PetSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const pet = useData((d) => d.pets.list.find((p) => p.id === id));
  const companion = useData((d) => d.pets.companion);
  const { setPet, setCompanion } = useStore();
  if (!pet) return null;
  const sp = getSpecies(pet.speciesId);
  const r = RARITY[pet.rarity];
  const set = (p: Partial<Pet>) => setPet(id, p);
  const opt = (on: boolean) => ({ border: `2px solid ${on ? r.color : 'var(--bdr)'}`, background: on ? r.color + '1c' : 'var(--surface)' });
  return (
    <Sheet open onClose={onClose}>
      <PetView pet={pet} size={110} anim="float" />
      <input className="inp" style={{ textAlign: 'center', fontSize: 17, marginTop: 10 }} value={pet.name} onChange={(e) => set({ name: e.target.value })} aria-label="Pet name" />
      <div className="center small muted" style={{ marginTop: 6 }}>
        <span style={{ color: r.color }} className="bold">{'⭐'.repeat(pet.rarity)} {r.label} {sp.name}</span> · hatched {fmtDate(parseKey(pet.hatchedOn))}
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <span className="tiny bold muted" style={{ width: 50 }}>Bond</span>
        <div className="grow"><Bar thin pct={pet.bond} color="#ff4f8b" /></div>
        <span className="tiny">{'❤️'.repeat(bondHearts(pet.bond)) || '🤍'}</span>
      </div>
      {companion === id ? (
        <div className="center small bold" style={{ color: 'var(--ac)', marginTop: 10 }}>💞 This is your companion</div>
      ) : (
        <button className="btn ghost block" style={{ marginTop: 10 }} onClick={() => setCompanion(id)}>Make companion 💞</button>
      )}
      <label className="lbl">Accessory</label>
      <div className="row wrap" style={{ gap: 6 }}>
        {ACCESSORIES.map((a) => (
          <button key={a.id} onClick={() => set({ accessory: a.id })} style={{ ...opt(pet.accessory === a.id), width: 46, height: 46, borderRadius: 11, display: 'grid', placeItems: 'center', fontSize: 10, fontWeight: 800 }} aria-label={a.label}>
            {a.img ? <img src={a.img} width={30} height={30} alt="" /> : 'None'}
          </button>
        ))}
      </div>
      <label className="lbl">Habitat</label>
      <div className="row wrap" style={{ gap: 6 }}>
        {HABITATS.map((h) => (
          <button key={h.id} className="chip" onClick={() => set({ habitat: h.id })} style={opt(pet.habitat === h.id)}>{h.label}</button>
        ))}
      </div>
      <label className="lbl">Tint</label>
      <div className="row wrap" style={{ gap: 6 }}>
        {TINTS.map((t) => (
          <button key={t.hue} className="chip" onClick={() => set({ hue: t.hue })} style={opt(pet.hue === t.hue)}>{t.label}</button>
        ))}
      </div>
      <button className="btn block" style={{ marginTop: 16 }} onClick={onClose}>Done</button>
    </Sheet>
  );
}

function Vault() {
  const crowns = useData((d) => d.progress.crowns);
  const rewards = useData((d) => d.rewards);
  const theme = useData((d) => d.profile.theme);
  const owned = useData((d) => d.profile.ownedThemes);
  const { redeem, buyTheme, applyTheme, saveReward, deleteReward } = useStore();
  const [edit, setEdit] = useState<Reward | null>(null);
  const [del, setDel] = useState<Reward | null>(null);
  const [confirm, setConfirm] = useState<Reward | null>(null);
  return (
    <>
      <div className="card center" style={{ background: 'var(--grad)', color: '#fff', border: 'none' }}>
        <div className="tiny bold" style={{ textTransform: 'uppercase', letterSpacing: '.12em', opacity: 0.9 }}>Your treasury</div>
        <div style={{ fontFamily: 'var(--brand)', fontSize: 34 }}>{crowns} <span style={{ fontSize: 18 }}>👑</span></div>
      </div>
      <div className="sec">🎁 Rewards <button className="more" onClick={() => setEdit({ id: '', em: '🎁', title: '', desc: '', cost: 50 })}>+ Add</button></div>
      {rewards.map((r) => (
        <div key={r.id} className="card row">
          <div style={{ fontSize: 24 }}>{r.em}</div>
          <div className="grow" onClick={() => setEdit(r)}>
            <div className="bold small">{r.title}</div>
            <div className="tiny muted">{r.desc}</div>
          </div>
          <button className="btn sm" disabled={crowns < r.cost} onClick={() => setConfirm(r)}>{r.cost} 👑</button>
        </div>
      ))}
      <div className="sec">🎨 App themes</div>
      {THEMES.map((t) => {
        const has = owned.includes(t.id);
        const active = theme === t.id;
        return (
          <div key={t.id} className="card row" style={{ borderColor: active ? 'var(--ac)' : undefined }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: t.grad, flexShrink: 0 }} />
            <div className="grow">
              <div className="bold small">{t.name}</div>
              <div className="tiny muted">{t.desc}</div>
            </div>
            <button className={`btn sm${active || has ? ' ghost' : ''}`} disabled={!has && crowns < t.cost} onClick={() => (has ? applyTheme(t.id) : buyTheme(t.id))}>
              {active ? 'On' : has ? 'Use' : `${t.cost} 👑`}
            </button>
          </div>
        );
      })}
      {edit && <RewardForm value={edit} onClose={() => setEdit(null)} onSave={(r) => { saveReward({ ...r, id: r.id || 'r_' + uid() }); setEdit(null); }} onDelete={edit.id ? () => { setDel(edit); setEdit(null); } : undefined} />}
      <Confirm open={!!del} icon={del?.em} message={`Delete "${del?.title}"?`} onClose={() => setDel(null)} onConfirm={() => del && deleteReward(del.id)} />
      <Confirm open={!!confirm} icon={confirm?.em} message={`Spend ${confirm?.cost} 👑 on "${confirm?.title}"?`} confirmLabel="Redeem" onClose={() => setConfirm(null)} onConfirm={() => confirm && redeem(confirm.id)} />
    </>
  );
}

function RewardForm({ value, onSave, onClose, onDelete }: { value: Reward; onSave: (r: Reward) => void; onClose: () => void; onDelete?: () => void }) {
  const [r, setR] = useState(value);
  return (
    <Sheet open onClose={onClose} title={value.id ? 'Edit reward' : 'New reward 🎁'}>
      <div className="row">
        <input className="inp" style={{ width: 56, textAlign: 'center', fontSize: 20 }} value={r.em} maxLength={4} onChange={(e) => setR({ ...r, em: e.target.value })} aria-label="Emoji" />
        <input className="inp grow" value={r.title} onChange={(e) => setR({ ...r, title: e.target.value })} placeholder="e.g. Coffee date" autoFocus />
      </div>
      <input className="inp" style={{ marginTop: 8 }} value={r.desc} onChange={(e) => setR({ ...r, desc: e.target.value })} placeholder="Short description (optional)" />
      <label className="lbl">Cost in crowns</label>
      <input className="inp" type="number" min={5} max={5000} value={r.cost} onChange={(e) => setR({ ...r, cost: Number(e.target.value) })} />
      <div className="btns">
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn" disabled={!r.title.trim() || !(r.cost > 0)} onClick={() => onSave({ ...r, title: r.title.trim(), em: r.em || '🎁', cost: Math.round(r.cost) })}>Save</button>
      </div>
      {onDelete && <button className="btn danger block" style={{ marginTop: 8 }} onClick={onDelete}>Delete reward</button>}
    </Sheet>
  );
}

function Badges() {
  const d = useData((x) => x);
  const unlocked = d.progress.achievements;
  const done = ACHIEVEMENTS.filter((a) => unlocked[a.id]);
  const todo = ACHIEVEMENTS.filter((a) => !unlocked[a.id]);
  return (
    <>
      <div className="card soft center bold">🏆 {done.length}/{ACHIEVEMENTS.length} unlocked</div>
      {done.map((a) => (
        <div key={a.id} className="card row" style={{ background: 'color-mix(in srgb, var(--good) 10%, var(--surface))', borderColor: 'color-mix(in srgb, var(--good) 40%, transparent)' }}>
          <div style={{ fontSize: 22 }}>{a.icon}</div>
          <div className="grow">
            <div className="bold small" style={{ color: 'var(--good)' }}>{a.title}</div>
            <div className="tiny muted">{a.desc} · {fmtDate(unlocked[a.id])}</div>
          </div>
          ✅
        </div>
      ))}
      {todo.map((a) => {
        const p = a.progress?.(d);
        return (
          <div key={a.id} className="card row" style={{ opacity: 0.7 }}>
            <div style={{ fontSize: 22, filter: 'grayscale(1)' }}>{a.icon}</div>
            <div className="grow">
              <div className="bold small">{a.title}</div>
              <div className="tiny muted">{a.desc}</div>
              {p && <div style={{ marginTop: 5 }}><Bar thin pct={(p[0] / p[1]) * 100} /></div>}
            </div>
            {p ? <span className="tiny bold muted">{p[0]}/{p[1]}</span> : '🔒'}
          </div>
        );
      })}
    </>
  );
}
