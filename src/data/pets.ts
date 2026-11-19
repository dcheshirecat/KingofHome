// Pet & accessory art: Microsoft Fluent Emoji 3D (MIT License).
// https://github.com/microsoft/fluentui-emoji — see public/assets/fluent/LICENSE

export type Rarity = 1 | 2 | 3 | 4;
export interface Species {
  id: string;
  name: string;
  img: string;
  rarity: Rarity;
}

const art = (file: string) => `assets/fluent/${file}.png`;

export const SPECIES: Species[] = [
  // Common
  { id: 'cat', name: 'Kitty', img: art('cat_face'), rarity: 1 },
  { id: 'dog', name: 'Puppy', img: art('dog_face'), rarity: 1 },
  { id: 'bunny', name: 'Bunny', img: art('rabbit_face'), rarity: 1 },
  { id: 'chick', name: 'Chick', img: art('hatching_chick'), rarity: 1 },
  { id: 'hamster', name: 'Hamster', img: art('hamster'), rarity: 1 },
  { id: 'frog', name: 'Frog', img: art('frog'), rarity: 1 },
  { id: 'pig', name: 'Piglet', img: art('pig_face'), rarity: 1 },
  { id: 'mouse', name: 'Mouse', img: art('mouse_face'), rarity: 1 },
  { id: 'bear', name: 'Bear Cub', img: art('bear'), rarity: 1 },
  // Uncommon
  { id: 'fox', name: 'Fox', img: art('fox'), rarity: 2 },
  { id: 'panda', name: 'Panda', img: art('panda'), rarity: 2 },
  { id: 'penguin', name: 'Penguin', img: art('penguin'), rarity: 2 },
  { id: 'koala', name: 'Koala', img: art('koala'), rarity: 2 },
  { id: 'turtle', name: 'Turtle', img: art('turtle'), rarity: 2 },
  { id: 'hedgehog', name: 'Hedgehog', img: art('hedgehog'), rarity: 2 },
  { id: 'otter', name: 'Otter', img: art('otter'), rarity: 2 },
  { id: 'raccoon', name: 'Raccoon', img: art('raccoon'), rarity: 2 },
  { id: 'seal', name: 'Seal', img: art('seal'), rarity: 2 },
  { id: 'llama', name: 'Llama', img: art('llama'), rarity: 2 },
  // Rare
  { id: 'owl', name: 'Owl', img: art('owl'), rarity: 3 },
  { id: 'lion', name: 'Lion', img: art('lion'), rarity: 3 },
  { id: 'tiger', name: 'Tiger', img: art('tiger_face'), rarity: 3 },
  { id: 'sloth', name: 'Sloth', img: art('sloth'), rarity: 3 },
  { id: 'flamingo', name: 'Flamingo', img: art('flamingo'), rarity: 3 },
  { id: 'parrot', name: 'Parrot', img: art('parrot'), rarity: 3 },
  { id: 'dolphin', name: 'Dolphin', img: art('dolphin'), rarity: 3 },
  { id: 'polarbear', name: 'Polar Bear', img: art('polar_bear'), rarity: 3 },
  { id: 'swan', name: 'Swan', img: art('swan'), rarity: 3 },
  // Legendary
  { id: 'dragon', name: 'Dragon', img: art('dragon'), rarity: 4 },
  { id: 'unicorn', name: 'Unicorn', img: art('unicorn'), rarity: 4 },
  { id: 'peacock', name: 'Royal Peacock', img: art('peacock'), rarity: 4 },
  { id: 'fairy', name: 'Crystal Fairy', img: art('butterfly'), rarity: 4 },
  { id: 'stardeer', name: 'Star Deer', img: art('deer'), rarity: 4 },
  { id: 'dodo', name: 'Ancient Dodo', img: art('dodo'), rarity: 4 },
];

export const getSpecies = (id: string) => SPECIES.find((s) => s.id === id) ?? SPECIES[0];

export const RARITY = {
  1: { label: 'Common', color: '#f0a030' },
  2: { label: 'Uncommon', color: '#2f8fe0' },
  3: { label: 'Rare', color: '#9a3fc0' },
  4: { label: 'Legendary', color: '#ff4fa3' },
} as const;

/** Rarity odds (%) improve as the player levels up. */
export function rarityWeights(level: number): [number, number, number, number] {
  if (level >= 7) return [25, 30, 28, 17];
  if (level >= 5) return [35, 30, 25, 10];
  if (level >= 3) return [45, 30, 18, 7];
  return [55, 28, 13, 4];
}

export function rollSpecies(level: number, rand: () => number = Math.random): Species {
  const w = rarityWeights(level);
  const roll = rand() * 100;
  const r: Rarity = roll < w[0] ? 1 : roll < w[0] + w[1] ? 2 : roll < w[0] + w[1] + w[2] ? 3 : 4;
  const pool = SPECIES.filter((s) => s.rarity === r);
  return pool[Math.floor(rand() * pool.length)] ?? SPECIES[0];
}

export const ACCESSORIES = [
  { id: 'none', label: 'None', img: '' },
  { id: 'crown', label: 'Crown', img: art('crown') },
  { id: 'bow', label: 'Bow', img: art('ribbon') },
  { id: 'flower', label: 'Blossom', img: art('cherry_blossom') },
  { id: 'hibiscus', label: 'Hibiscus', img: art('hibiscus') },
  { id: 'hat', label: 'Top hat', img: art('top_hat') },
  { id: 'cap', label: 'Grad cap', img: art('graduation_cap') },
  { id: 'shades', label: 'Shades', img: art('sunglasses') },
  { id: 'star', label: 'Star', img: art('glowing_star') },
  { id: 'gem', label: 'Gem', img: art('gem_stone') },
];

export const HABITATS = [
  { id: 'meadow', label: '🌿 Meadow', grad: 'linear-gradient(135deg,#a8e6cf,#dcedc1)' },
  { id: 'ocean', label: '🌊 Ocean', grad: 'linear-gradient(135deg,#89f7fe,#66a6ff)' },
  { id: 'space', label: '🌌 Space', grad: 'linear-gradient(135deg,#1a1a2e,#0f3460)' },
  { id: 'sunset', label: '🌅 Sunset', grad: 'linear-gradient(135deg,#f9c74f,#f3722c)' },
  { id: 'forest', label: '🌲 Forest', grad: 'linear-gradient(135deg,#1e5631,#81c784)' },
  { id: 'pastel', label: '🍬 Pastel', grad: 'linear-gradient(135deg,#ffd6e7,#c7f9cc)' },
  { id: 'castle', label: '🏰 Castle', grad: 'linear-gradient(135deg,#5b3cc4,#f2c14e)' },
];

export const TINTS = [
  { hue: 0, label: 'Natural' },
  { hue: 30, label: 'Warm' },
  { hue: 90, label: 'Mint' },
  { hue: 180, label: 'Cool' },
  { hue: 220, label: 'Blue' },
  { hue: 270, label: 'Purple' },
  { hue: 320, label: 'Pink' },
];

/** Bond hearts (0–5) from bond points. */
export const bondHearts = (bond: number) => Math.min(5, Math.floor(bond / 20));
