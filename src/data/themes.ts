export interface Theme {
  id: string;
  name: string;
  desc: string;
  cost: number;
  grad: string;
  bg: string;
  card: string;
  bdr: string;
  ac: string;
  tx: string;
  sub: string;
  nav: string;
  dark?: boolean;
}

export const THEMES: Theme[] = [
  { id: 'royal', name: 'Royal Court', desc: 'Purple & gold. The house default.', cost: 0, grad: 'linear-gradient(135deg,#5b3cc4,#9b5de5 55%,#f2c14e)', bg: '#faf7ff', card: '#f1ebff', bdr: '#d9c9ff', ac: '#6a45d6', tx: '#24123f', sub: '#6d5a91', nav: '#ffffff' },
  { id: 'sunny', name: 'Sunny Day', desc: 'The original Good Partner glow.', cost: 0, grad: 'linear-gradient(135deg,#ff6fb8,#ffb347 50%,#ffe066)', bg: '#fffbf0', card: '#fff7e0', bdr: '#ffd166', ac: '#e8559f', tx: '#3a2a0a', sub: '#9a6236', nav: '#ffffff' },
  { id: 'berry', name: 'Berry Pop', desc: 'Purple & pink vibes.', cost: 80, grad: 'linear-gradient(135deg,#b44fff,#ff6fb8 50%,#ff9de2)', bg: '#fdf0ff', card: '#f3e5ff', bdr: '#d98cff', ac: '#a23ee8', tx: '#2d1040', sub: '#7d4a9c', nav: '#fdf0ff' },
  { id: 'ocean', name: 'Ocean Splash', desc: 'Teal & green cool-down.', cost: 80, grad: 'linear-gradient(135deg,#00b4d8,#43e97b 50%,#b2f3e8)', bg: '#f0f9ff', card: '#ddf3fb', bdr: '#7dd9f5', ac: '#0089ad', tx: '#0a2d3a', sub: '#2f7591', nav: '#f0f9ff' },
  { id: 'candy', name: 'Candy Shop', desc: 'Hot pink & orange energy.', cost: 120, grad: 'linear-gradient(135deg,#ff4e8c,#ff914d 50%,#ffc94a)', bg: '#fff5f8', card: '#ffe8f0', bdr: '#ffaec8', ac: '#e23a77', tx: '#3a0a1a', sub: '#a8455d', nav: '#fff5f8' },
  { id: 'midnight', name: 'Midnight Throne', desc: 'A dark theme for late nights.', cost: 150, grad: 'linear-gradient(135deg,#2b1d5c,#4a2f8f 55%,#c9a227)', bg: '#141022', card: '#211a38', bdr: '#3b2f63', ac: '#f2c14e', tx: '#f1ecff', sub: '#a99cc9', nav: '#1a1430', dark: true },
];

export const getTheme = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[0];
