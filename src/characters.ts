import { PARTS, clamp, uid, type Look, type Part } from './model.ts';

export interface Character { id: string; name: string; category: string; look: Look; updated?: number }
export const CATEGORIES = ['Kids', 'Teens', 'Men', 'Women', 'Elderly', 'Jobs', 'Fantasy', 'Heroes', 'Animals'];

export const SKINS = ['#ffe0c2', '#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#a66a3f', '#8d5524', '#5c3a21'];
export const HAIRS = ['#111111', '#1f1308', '#4a2c14', '#a0522d', '#d4a017', '#c1440e', '#6a040f', '#cccccc', '#f8f9fa', '#7b2cbf'];
export const CLOTHES = ['#e63946', '#f4a261', '#ffca3a', '#2a9d8f', '#38b000', '#3a86ff', '#1d3557', '#9d4edd', '#ff6b9d', '#f8f9fa', '#6c757d', '#212529'];
export const FURS = ['#f4a261', '#d9a066', '#8d5524', '#adb5bd', '#f8f9fa', '#495057', '#ffcb77'];

const base: Look = { skin: '#e0ac69', hair: '#1f1308', shirt: '#3a86ff', pants: '#1d3557', hairStyle: 'short', outfit: 'shirt' };
const make = (name: string, category: string, look: Partial<Look>): Character => ({ id: `lib-${name}`, name, category, look: { ...base, ...look } });
const kid = { height: 0.78, head: 1.18, eyes: 'big' } as const;
const teen = { height: 0.9, head: 1.06 } as const;
const lady = { eyes: 'lashes', mouth: 'lips', nose: 'small', build: 0.95 } as const;

/** The ready-made characters. All artwork is drawn by this app. */
export const LIBRARY: Character[] = [
  make('Ravi', 'Men', { skin: '#c68642', shirt: '#e63946', pants: '#264653', brows: 'thick' }),
  make('Meena', 'Women', { ...lady, skin: '#d9a066', shirt: '#f4a261', pants: '#6d597a', hairStyle: 'long', outfit: 'dress', earrings: 'hoops' }),
  make('Sam', 'Teens', { ...teen, skin: '#f1c27d', hair: '#a0522d', shirt: '#2a9d8f', hairStyle: 'spiky', outfit: 'hoodie', shoes: 'sneakers', mouth: 'teeth' }),
  make('Lila', 'Teens', { ...teen, eyes: 'lashes', skin: '#8d5524', hair: '#111111', shirt: '#ffca3a', pants: '#355070', hairStyle: 'bun', outfit: 'tshirt', bottom: 'skirt' }),
  make('Arjun', 'Kids', { ...kid, skin: '#c68642', shirt: '#38b000', hairStyle: 'side', outfit: 'tshirt', bottom: 'shorts', shoes: 'sneakers', nose: 'button' }),
  make('Anu', 'Kids', { ...kid, skin: '#e0ac69', shirt: '#ff6b9d', hairStyle: 'pigtails', outfit: 'dress', shoes: 'sandals', shoeColor: '#c9184a' }),
  make('Kabir', 'Kids', { ...kid, skin: '#f1c27d', hair: '#4a2c14', shirt: '#ffca3a', pants: '#3a86ff', hairStyle: 'curly', outfit: 'tshirt', bottom: 'shorts', mouth: 'teeth' }),
  make('Dada', 'Elderly', { hair: '#cccccc', shirt: '#f8f9fa', pants: '#6c757d', hairStyle: 'bald', outfit: 'kurta', facialHair: 'mustache', glasses: 'round', nose: 'wide', height: 0.96 }),
  make('Dadi', 'Elderly', { ...lady, skin: '#d9a066', hair: '#cccccc', shirt: '#9d4edd', pants: '#3c096c', hairStyle: 'bun', outfit: 'kurta', glasses: 'round', height: 0.9, build: 1.08 }),
  make('Vikram', 'Men', { skin: '#a66a3f', shirt: '#212529', pants: '#212529', outfit: 'suit', hairStyle: 'side', face: 'square', height: 1.05 }),
  make('Zoya', 'Women', { ...lady, skin: '#ffdbac', hair: '#6a040f', shirt: '#9d4edd', pants: '#3c096c', hairStyle: 'ponytail', outfit: 'hoodie', face: 'heart' }),
  make('Teacher Priya', 'Jobs', { ...lady, skin: '#c68642', shirt: '#3a86ff', hairStyle: 'bun', outfit: 'kurta', glasses: 'square', earrings: 'studs', face: 'oval' }),
  make('Doctor Neha', 'Jobs', { ...lady, shirt: '#f8f9fa', pants: '#2a9d8f', hairStyle: 'ponytail', outfit: 'coat' }),
  make('Officer Khan', 'Jobs', { skin: '#c68642', shirt: '#8a7b52', pants: '#5c5236', outfit: 'uniform', hat: 'police', facialHair: 'mustache', shoes: 'boots', face: 'square', build: 1.08 }),
  make('Boss Maya', 'Jobs', { ...lady, skin: '#8d5524', shirt: '#1d3557', hairStyle: 'short', outfit: 'suit', bottom: 'skirt', earrings: 'studs' }),
  make('Princess', 'Fantasy', { ...lady, ...teen, skin: '#ffe0c2', hair: '#d4a017', shirt: '#ff6b9d', hairStyle: 'long', outfit: 'dress', hat: 'crown', eyes: 'big' }),
  make('King', 'Fantasy', { hair: '#4a2c14', shirt: '#7b2cbf', pants: '#3c096c', outfit: 'kurta', hat: 'crown', facialHair: 'beard', build: 1.2, shoes: 'boots', shoeColor: '#7f5539' }),
  make('Wizard', 'Fantasy', { hair: '#f8f9fa', shirt: '#3c096c', hairStyle: 'long', outfit: 'kurta', facialHair: 'beard', nose: 'pointed', face: 'long', iris: '#3a86ff' }),
  make('Captain Star', 'Heroes', { skin: '#e0ac69', shirt: '#1d4ed8', pants: '#1d4ed8', outfit: 'hero', hairStyle: 'spiky', shoes: 'boots', shoeColor: '#d00000', face: 'square', build: 1.12, height: 1.06 }),
  make('Wonder Tara', 'Heroes', { ...lady, shirt: '#c1121f', pants: '#1d3557', outfit: 'hero', hairStyle: 'ponytail', shoes: 'boots', shoeColor: '#c1121f' }),
  make('Mimi Cat', 'Animals', { species: 'cat', skin: '#f4a261', shirt: '#3a86ff', outfit: 'dress', height: 0.85, head: 1.15, iris: '#38b000' }),
  make('Bruno Dog', 'Animals', { species: 'dog', skin: '#d9a066', shirt: '#e63946', outfit: 'tshirt', bottom: 'shorts', height: 0.9, head: 1.12 }),
  make('Bholu Bear', 'Animals', { species: 'bear', skin: '#8d5524', shirt: '#ffca3a', outfit: 'tshirt', build: 1.25, head: 1.1 }),
  make('Bunny', 'Animals', { species: 'rabbit', skin: '#f8f9fa', shirt: '#9d4edd', outfit: 'hoodie', height: 0.82, head: 1.15 }),
];

// ---------- the user's own characters, kept on this phone ----------
function read<T>(key: string, empty: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? empty; } catch { return empty; }
}
function write(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export function myCharacters(): Character[] {
  const saved = read<Character[] | null>('characters', null);
  if (saved) return saved;
  // Looks saved by the previous version become the first entries.
  return read<{ name: string; look: Look }[]>('looks', []).map((l) => ({ id: uid(), name: l.name, category: 'Mine', look: l.look }));
}
/** Adds or updates one of the user's characters. Library characters are never changed. */
export function saveCharacter(c: Character): boolean {
  const own = c.id.startsWith('lib-') ? { ...c, id: uid() } : c;
  return write('characters', [{ ...own, updated: Date.now() }, ...myCharacters().filter((x) => x.id !== own.id)]);
}
export const deleteCharacter = (id: string) => write('characters', myCharacters().filter((c) => c.id !== id));

export const favourites = () => new Set(read<string[]>('favourites', []));
export function toggleFavourite(id: string) {
  const all = favourites();
  if (!all.delete(id)) all.add(id);
  write('favourites', [...all]);
}

export function search(list: Character[], words: string, category: string): Character[] {
  const q = words.trim().toLowerCase(), fav = favourites();
  return list.filter((c) => (category === 'All' || (category === 'Favourites' ? fav.has(c.id) : c.category === category))
    && (!q || `${c.name} ${c.category}`.toLowerCase().includes(q)));
}

/** A random but sensible combination: accessories stay occasional. */
export function randomLook(keep: Look, chance: () => number = Math.random): Look {
  const pick = <T>(list: readonly T[]) => list[Math.min(list.length - 1, Math.floor(chance() * list.length))];
  const part = <K extends Part>(k: K) => pick<(typeof PARTS)[K][number]>(PARTS[k]);
  const sometimes = <K extends 'glasses' | 'hat' | 'earrings' | 'facialHair'>(k: K) => (chance() < 0.25 ? part(k) : 'none' as const);
  const animal = (keep.species ?? 'human') !== 'human';
  return {
    species: keep.species, height: keep.height, head: keep.head, build: clamp((keep.build ?? 1) + (chance() - 0.5) * 0.2, 0.8, 1.3),
    skin: pick(animal ? FURS : SKINS), hair: pick(HAIRS), shirt: pick(CLOTHES), pants: pick(CLOTHES), shoeColor: pick(CLOTHES),
    face: part('face'), eyes: part('eyes'), brows: part('brows'), nose: part('nose'), mouth: part('mouth'),
    hairStyle: part('hairStyle'), outfit: part('outfit'), bottom: part('bottom'), shoes: part('shoes'),
    glasses: sometimes('glasses'), hat: sometimes('hat'), earrings: sometimes('earrings'), facialHair: sometimes('facialHair'),
  };
}
