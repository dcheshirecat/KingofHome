// Avatar art: DiceBear (https://www.dicebear.com). Only styles that are CC0 or
// explicitly free for personal & commercial use are offered.
import { createAvatar, type Style } from '@dicebear/core';
import { avataaars, bottts, lorelei, notionists, openPeeps, pixelArt, thumbs } from '@dicebear/collection';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyStyle = Style<any>;

export interface AvatarStyleInfo {
  id: string;
  label: string;
  style: AnyStyle;
  license: string;
  creator: string;
}

export const AVATAR_STYLES: AvatarStyleInfo[] = [
  { id: 'lorelei', label: 'Lorelei', style: lorelei, license: 'CC0 1.0', creator: 'Lisa Wischofsky' },
  { id: 'notionists', label: 'Notionists', style: notionists, license: 'CC0 1.0', creator: 'Zoish' },
  { id: 'openPeeps', label: 'Open Peeps', style: openPeeps, license: 'CC0 1.0', creator: 'Pablo Stanley' },
  { id: 'avataaars', label: 'Avataaars', style: avataaars, license: 'Free for personal & commercial use', creator: 'Pablo Stanley' },
  { id: 'pixelArt', label: 'Pixel Art', style: pixelArt, license: 'CC0 1.0', creator: 'DiceBear' },
  { id: 'thumbs', label: 'Thumbs', style: thumbs, license: 'CC0 1.0', creator: 'DiceBear' },
  { id: 'bottts', label: 'Robots', style: bottts, license: 'Free for personal & commercial use', creator: 'Pablo Stanley' },
];

export const getAvatarStyle = (id: string) => AVATAR_STYLES.find((s) => s.id === id) ?? AVATAR_STYLES[0];

export const AVATAR_BGS = ['f2c14e', 'ffd6e7', 'c7f9cc', 'b6e3f4', 'd1d4f9', 'ffdfbf', 'e8e8e8', '5b3cc4'];

/** Variant options a style exposes (e.g. hair, eyes, mouth), read from its JSON schema. */
export function styleParts(styleId: string): { key: string; label: string; values: string[] }[] {
  const s = getAvatarStyle(styleId).style;
  const props = (s.schema?.properties ?? {}) as Record<string, { type?: string; items?: { enum?: string[] } }>;
  return Object.entries(props)
    .filter(([, p]) => p.type === 'array' && Array.isArray(p.items?.enum) && p.items.enum.length > 1)
    .filter(([k]) => !/color|Probability|rotate|flip|scale|radius|translate|clip|size/i.test(k))
    .map(([key, p]) => ({
      key,
      label: key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()),
      values: p.items!.enum!,
    }));
}

const cache = new Map<string, string>();

export function avatarDataUri(cfg: { style: string; seed: string; backgroundColor: string; options: Record<string, string> }): string {
  const key = JSON.stringify(cfg);
  const hit = cache.get(key);
  if (hit) return hit;
  const opts: Record<string, unknown> = { seed: cfg.seed, backgroundColor: [cfg.backgroundColor], radius: 50 };
  for (const [k, v] of Object.entries(cfg.options)) {
    opts[k] = [v];
    // Make picked optional parts actually show up.
    opts[`${k}Probability`] = 100;
  }
  const uri = createAvatar(getAvatarStyle(cfg.style).style, opts).toDataUri();
  cache.set(key, uri);
  return uri;
}
