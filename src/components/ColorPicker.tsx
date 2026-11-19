import { COLOR_PRESETS } from '../data/catalog';

export function hslToHex(h: number, s: number, l: number) {
  s /= 100;
  l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * c).toString(16).padStart(2, '0');
  };
  return '#' + f(0) + f(8) + f(4);
}

export function hexToHsl(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

/** Preset swatches + hue / saturation / brightness sliders (from Chore Champion). */
export function ColorPicker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const [h, s, l] = hexToHsl(value);
  const slider = (label: string, val: number, min: number, max: number, bg: string, set: (v: number) => void) => (
    <div className="row" style={{ marginTop: 8 }}>
      <span className="tiny bold muted" style={{ width: 70 }}>
        {label}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={val}
        onChange={(e) => set(Number(e.target.value))}
        aria-label={label}
        style={{ flex: 1, height: 22, borderRadius: 11, appearance: 'none', background: bg, accentColor: value }}
      />
    </div>
  );
  return (
    <div>
      <div className="row wrap" style={{ gap: 6 }}>
        {COLOR_PRESETS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Colour ${c}`}
            onClick={() => onChange(c)}
            style={{ width: 30, height: 30, borderRadius: 9, background: c, border: c.toLowerCase() === value.toLowerCase() ? '3px solid var(--tx)' : '3px solid transparent' }}
          />
        ))}
        <div style={{ width: 30, height: 30, borderRadius: 9, background: value, marginLeft: 'auto', border: '2px solid var(--bdr)' }} />
      </div>
      {slider('Hue', h, 0, 360, 'linear-gradient(to right,hsl(0,85%,58%),hsl(60,85%,58%),hsl(120,85%,58%),hsl(180,85%,58%),hsl(240,85%,58%),hsl(300,85%,58%),hsl(360,85%,58%))', (v) => onChange(hslToHex(v, s, l)))}
      {slider('Saturation', s, 0, 100, `linear-gradient(to right,${hslToHex(h, 0, l)},${hslToHex(h, 100, l)})`, (v) => onChange(hslToHex(h, v, l)))}
      {slider('Brightness', l, 15, 85, `linear-gradient(to right,${hslToHex(h, s, 15)},${hslToHex(h, s, 85)})`, (v) => onChange(hslToHex(h, s, v)))}
    </div>
  );
}
