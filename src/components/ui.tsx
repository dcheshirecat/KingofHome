import { useEffect, useState, type ReactNode } from 'react';
import { avatarDataUri } from '../data/avatars';
import { ACCESSORIES, HABITATS, getSpecies } from '../data/pets';
import { dateKey } from '../lib/dates';
import { useUI } from '../store/ui';
import type { AvatarConfig, Pet } from '../store/types';

/** Today's date key; re-renders at midnight and when the app comes back to the foreground. */
export function useToday(): string {
  const [k, setK] = useState(dateKey());
  useEffect(() => {
    const tick = () => setK(dateKey());
    const id = setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return k;
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-ov" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="handle" />
        {title && <h2>{title}</h2>}
        {children}
      </div>
    </div>
  );
}

export function Toasts() {
  const toasts = useUI((s) => s.toasts);
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="tablist">
      {options.map(([k, label]) => (
        <button key={k} role="tab" aria-selected={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return <button className={`switch${on ? ' on' : ''}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function Bar({ pct, thin, color }: { pct: number; thin?: boolean; color?: string }) {
  return (
    <div className={`bar${thin ? ' thin' : ''}`}>
      <div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
    </div>
  );
}

export function Empty({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <div className="empty">
      <div className="big">{icon}</div>
      <div>{children}</div>
    </div>
  );
}

export function Avatar({ cfg, size = 44 }: { cfg: AvatarConfig; size?: number }) {
  return <img src={avatarDataUri(cfg)} width={size} height={size} alt="Your avatar" style={{ borderRadius: '50%' }} />;
}

export function PetView({ pet, size = 72, habitat = true, anim }: { pet: Pet; size?: number; habitat?: boolean; anim?: 'float' }) {
  const sp = getSpecies(pet.speciesId);
  const acc = ACCESSORIES.find((a) => a.id === pet.accessory);
  const hab = HABITATS.find((h) => h.id === pet.habitat) ?? HABITATS[0];
  return (
    <div className="pet-stage" style={{ background: habitat ? hab.grad : 'transparent', width: habitat ? '100%' : size, height: habitat ? size * 1.35 : size }}>
      <img src={sp.img} alt={sp.name} width={size} height={size} className={anim} style={{ filter: pet.hue ? `hue-rotate(${pet.hue}deg)` : undefined }} />
      {acc && acc.img && <img className="acc" src={acc.img} alt={acc.label} style={{ width: size * 0.42, right: habitat ? '8%' : -4, top: habitat ? '6%' : -6 }} />}
    </div>
  );
}

export function EmojiPicker({ value, options, onChange }: { value: string; options: string[]; onChange: (e: string) => void }) {
  return (
    <div className="grid-pick">
      {options.map((e) => (
        <button key={e} type="button" className={e === value ? 'on' : ''} onClick={() => onChange(e)}>
          {e}
        </button>
      ))}
    </div>
  );
}

export function DayPicker({ days, onChange }: { days: number[]; onChange: (d: number[]) => void }) {
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return (
    <div className="days">
      {names.map((n, i) => (
        <button key={n} type="button" className={days.includes(i) ? 'on' : ''} onClick={() => onChange(days.includes(i) ? days.filter((x) => x !== i) : [...days, i])}>
          {n}
        </button>
      ))}
    </div>
  );
}

export function Confirm({ open, icon, message, confirmLabel = 'Delete', onConfirm, onClose }: { open: boolean; icon?: string; message: string; confirmLabel?: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose}>
      <div className="center" style={{ padding: '6px 0 2px' }}>
        <div style={{ fontSize: 40 }}>{icon ?? '🗑️'}</div>
        <div className="bold" style={{ fontSize: 16, margin: '8px 0 4px' }}>
          {message}
        </div>
        <div className="muted small">This cannot be undone.</div>
      </div>
      <div className="btns">
        <button className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button
          className="btn"
          style={{ background: 'var(--bad)' }}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}
