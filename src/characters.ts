import { PARTS, clamp, uid, type Look, type Part } from './model.ts';
import { SPECIES_IDS, speciesOf, type SpeciesId } from './species.ts';
import { CHARACTER_WORDS } from './ai/words.ts';

export interface Character { id: string; name: string; category: string; look: Look; updated?: number }
export const CATEGORIES = ['Kids', 'Teens', 'Men', 'Women', 'Elderly', 'Jobs', 'Fantasy', 'Heroes', 'Culture', 'Animals', 'Birds', 'Insects', 'Fruits', 'Vegetables', 'Stick'];

export const SKINS = ['#ffe0c2', '#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#a66a3f', '#8d5524', '#5c3a21'];
export const HAIRS = ['#111111', '#1f1308', '#4a2c14', '#a0522d', '#d4a017', '#c1440e', '#6a040f', '#cccccc', '#f8f9fa', '#7b2cbf'];
export const CLOTHES = ['#e63946', '#f4a261', '#ffca3a', '#2a9d8f', '#38b000', '#3a86ff', '#1d3557', '#9d4edd', '#ff6b9d', '#f8f9fa', '#6c757d', '#212529'];
export const FURS = ['#f4a261', '#d9a066', '#8d5524', '#adb5bd', '#f8f9fa', '#495057', '#ffcb77', '#e5383b', '#fb8500', '#ffd60a', '#38b000', '#2a9d8f', '#1d7ed8', '#9d4edd', '#ff8fab', '#343a40'];

const base: Look = { skin: '#e0ac69', hair: '#1f1308', shirt: '#3a86ff', pants: '#1d3557', hairStyle: 'short', outfit: 'shirt' };
const make = (name: string, category: string, look: Partial<Look>): Character => ({ id: `lib-${name}`, name, category, look: { ...base, ...look } });
const kid = { height: 0.78, head: 1.18, eyes: 'big' } as const;
const teen = { height: 0.9, head: 1.06 } as const;
const lady = { eyes: 'lashes', mouth: 'lips', nose: 'small', build: 0.95 } as const;

const GROUP_NAME = { human: 'Fantasy', animal: 'Animals', bird: 'Birds', insect: 'Insects', food: 'Vegetables', creature: 'Fantasy' };
const DRESSED: Record<string, Partial<Look>> = {
  animal: { outfit: 'tshirt', bottom: 'shorts', height: 0.88, head: 1.12 },
  bird: { height: 0.82, head: 1 }, insect: { height: 0.75, head: 1.05, eyes: 'big' }, food: { height: 0.85, eyes: 'big' },
  creature: { outfit: 'tshirt', height: 0.9 }, human: { height: 0.8, head: 1.15, shirt: '#ff8fab', hair: '#d4a017', hairStyle: 'long', outfit: 'dress', eyes: 'lashes' },
};
const FRUITS = ['apple', 'orange', 'mango', 'banana', 'grapes', 'watermelon', 'pineapple', 'strawberry', 'pear', 'lemon', 'papaya', 'coconut'];
const title = (s: string) => s[0].toUpperCase() + s.slice(1);
/** The first few have their own names; every other kind is called what it is. */
const OWN: Record<string, [string, Partial<Look>]> = {
  cat: ['Mimi Cat', { skin: '#f4a261', outfit: 'dress', height: 0.85, head: 1.15, iris: '#38b000', bottom: 'pants' }],
  dog: ['Bruno Dog', { shirt: '#e63946', height: 0.9 }],
  bear: ['Bholu Bear', { shirt: '#ffca3a', build: 1.25, head: 1.1, height: 1, bottom: 'pants' }],
  rabbit: ['Bunny', { shirt: '#9d4edd', outfit: 'hoodie', height: 0.82, head: 1.15, bottom: 'pants' }],
};
const NAMED: [string, SpeciesId, string | undefined, Partial<Look>][] = SPECIES_IDS.filter((id) => id !== 'human').map((id, i) => {
  const [name, own] = OWN[id] ?? [title(id), {}];
  const extra = { ...(speciesOf(id).group === 'animal' ? { shirt: CLOTHES[i % 9] } : {}), ...own };
  const category = FRUITS.includes(id) ? 'Fruits' : id === 'dragon' || id === 'unicorn' || id === 'fairy' ? 'Fantasy' : undefined;
  return [name, id, category, extra];
});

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
  // people of different ages
  make('Baby', 'Kids', { height: 0.55, head: 1.25, eyes: 'big', skin: '#ffdbac', hair: '#4a2c14', shirt: '#90e0ef', hairStyle: 'bald', outfit: 'tshirt', bottom: 'shorts', nose: 'button', mouth: 'tiny', build: 1.1 }),
  make('Toddler', 'Kids', { height: 0.65, head: 1.22, eyes: 'big', shirt: '#ffca3a', pants: '#38b000', hairStyle: 'curly', outfit: 'tshirt', bottom: 'shorts', nose: 'button' }),
  // at work
  make('Farmer', 'Jobs', { skin: '#a66a3f', shirt: '#38b000', pants: '#f8f9fa', bottom: 'dhoti', hat: 'turban', facialHair: 'mustache', shoes: 'sandals' }),
  make('Chef', 'Jobs', { skin: '#f1c27d', shirt: '#f8f9fa', pants: '#212529', outfit: 'coat', hat: 'chef', facialHair: 'mustache' }),
  make('Nurse', 'Jobs', { ...lady, skin: '#d9a066', shirt: '#f8f9fa', pants: '#f8f9fa', hairStyle: 'bun', outfit: 'dress', hat: 'nurse' }),
  make('Firefighter', 'Jobs', { shirt: '#d00000', pants: '#7f1d1d', outfit: 'uniform', hat: 'hardhat', shoes: 'boots', build: 1.12 }),
  make('Astronaut', 'Jobs', { shirt: '#f8f9fa', pants: '#dee2e6', outfit: 'uniform', hat: 'helmet', shoes: 'boots', shoeColor: '#adb5bd' }),
  make('Engineer', 'Jobs', { skin: '#c68642', shirt: '#fb8500', pants: '#264653', hat: 'hardhat', glasses: 'square', shoes: 'boots' }),
  make('Scientist', 'Jobs', { ...lady, shirt: '#f8f9fa', pants: '#355070', hairStyle: 'curly', outfit: 'coat', glasses: 'round' }),
  make('Driver', 'Jobs', { skin: '#a66a3f', shirt: '#8a7b52', pants: '#343a40', hat: 'cap', facialHair: 'mustache' }),
  make('Shopkeeper', 'Jobs', { skin: '#d9a066', shirt: '#f8f9fa', pants: '#6c757d', outfit: 'kurta', hairStyle: 'side', glasses: 'square', build: 1.18 }),
  make('Builder', 'Jobs', { skin: '#8d5524', shirt: '#ffca3a', pants: '#3a5a78', outfit: 'tshirt', hat: 'hardhat', shoes: 'boots', shoeColor: '#7f5539', build: 1.1 }),
  make('Artist', 'Jobs', { ...teen, shirt: '#ff6b9d', pants: '#3a86ff', hair: '#7b2cbf', hairStyle: 'afro', outfit: 'hoodie' }),
  make('Player', 'Jobs', { ...teen, skin: '#a66a3f', shirt: '#1d7ed8', pants: '#f8f9fa', outfit: 'tshirt', bottom: 'shorts', shoes: 'sneakers', hat: 'cap' }),
  make('Soldier', 'Jobs', { skin: '#c68642', shirt: '#556b2f', pants: '#3f4f24', outfit: 'uniform', hat: 'hardhat', shoes: 'boots', face: 'square' }),
  // traditional clothing
  make('Lakshmi', 'Culture', { ...lady, skin: '#c68642', shirt: '#c1121f', hairStyle: 'bun', outfit: 'sari', earrings: 'hoops', shoes: 'sandals', shoeColor: '#7f5539' }),
  make('Raju', 'Culture', { skin: '#a66a3f', shirt: '#f4a261', pants: '#f8f9fa', outfit: 'kurta', bottom: 'dhoti', facialHair: 'mustache', shoes: 'sandals', shoeColor: '#7f5539' }),
  make('Aisha', 'Culture', { ...lady, skin: '#d9a066', shirt: '#2a9d8f', pants: '#1d3557', outfit: 'robe', hat: 'hijab' }),
  make('Imran', 'Culture', { skin: '#c68642', shirt: '#f8f9fa', pants: '#f8f9fa', outfit: 'kurta', facialHair: 'beard', shoes: 'sandals', shoeColor: '#495057' }),
  make('Harpreet', 'Culture', { skin: '#d9a066', shirt: '#1d7ed8', pants: '#f8f9fa', outfit: 'kurta', hat: 'turban', facialHair: 'beard' }),
  make('Mary', 'Culture', { ...lady, skin: '#f1c27d', hair: '#4a2c14', shirt: '#f8f9fa', hairStyle: 'long', outfit: 'dress' }),
  make('Tenzin', 'Culture', { skin: '#e0ac69', shirt: '#9d0208', pants: '#e85d04', outfit: 'robe', hairStyle: 'bald', shoes: 'sandals', shoeColor: '#7f5539' }),
  // fantasy
  make('Witch', 'Fantasy', { ...lady, skin: '#c7e8a0', hair: '#111111', shirt: '#3c096c', hairStyle: 'long', outfit: 'robe', hat: 'witch', nose: 'pointed' }),
  make('Vampire', 'Fantasy', { skin: '#e9ecef', hair: '#111111', shirt: '#212529', pants: '#212529', outfit: 'cape', hairStyle: 'side', iris: '#e63946', mouth: 'teeth', face: 'long' }),
  make('Elf', 'Fantasy', { ...teen, skin: '#ffe0c2', hair: '#d4a017', shirt: '#38b000', pants: '#2d6a4f', outfit: 'kurta', hairStyle: 'long', nose: 'pointed', shoes: 'boots', shoeColor: '#7f5539' }),
  make('Giant', 'Fantasy', { skin: '#d9a066', shirt: '#7f5539', pants: '#3d2b1f', outfit: 'tshirt', facialHair: 'beard', height: 1.35, head: 0.9, build: 1.15, shoes: 'boots' }),
  make('Dwarf', 'Fantasy', { hair: '#c1440e', shirt: '#2d6a4f', pants: '#3d2b1f', outfit: 'coat', facialHair: 'beard', height: 0.62, head: 1.3, build: 1.35, shoes: 'boots' }),
  // everything that is not a plain human
  ...NAMED.map(([name, species, category, extra]) => make(name, category ?? GROUP_NAME[speciesOf(species).group], { species, skin: speciesOf(species).colour, ...DRESSED[speciesOf(species).group], ...extra })),
  ...stickFigures(),
];

/** Stick-style characters: thin limbs in one colour, with the same faces and movements. */
function stickFigures(): Character[] {
  const ink = '#212529';
  const stick = (name: string, look: Partial<Look>) => make(`Stick ${name}`, 'Stick', { style: 'stick', shirt: ink, ...look });
  const other = (species: SpeciesId, color = ink, extra: Partial<Look> = {}) =>
    stick(title(species), { species, skin: speciesOf(species).colour, shirt: color, eyes: 'big', height: 0.9, ...extra });
  return [
    stick('Boy', { ...kid, hairStyle: 'spiky', shirt: '#1d4ed8' }),
    stick('Girl', { ...kid, hairStyle: 'pigtails', outfit: 'dress', shirt: '#c9184a' }),
    stick('Man', { skin: '#c68642', hairStyle: 'short', facialHair: 'mustache' }),
    stick('Woman', { ...lady, skin: '#d9a066', hairStyle: 'long', outfit: 'dress', shirt: '#7b2cbf' }),
    stick('Grandpa', { hair: '#cccccc', hairStyle: 'bald', glasses: 'round', facialHair: 'mustache' }),
    stick('Grandma', { ...lady, hair: '#cccccc', hairStyle: 'bun', outfit: 'dress', glasses: 'round', shirt: '#6d597a', height: 0.9 }),
    stick('Teacher', { ...lady, skin: '#c68642', hairStyle: 'bun', glasses: 'square', shirt: '#1d4ed8' }),
    stick('Doctor', { hairStyle: 'side', hat: 'nurse', shirt: '#2a9d8f' }),
    stick('Chef', { hat: 'chef', facialHair: 'mustache' }),
    stick('Police', { skin: '#c68642', hat: 'police', shirt: '#5c5236' }),
    stick('Farmer', { skin: '#a66a3f', hat: 'turban', shirt: '#2d6a4f', facialHair: 'mustache' }),
    stick('King', { hat: 'crown', facialHair: 'beard', shirt: '#7b2cbf' }),
    ...(['apple', 'banana', 'mango', 'orange', 'strawberry', 'watermelon', 'tomato', 'carrot', 'brinjal', 'pumpkin', 'corn', 'onion'] as const).map((f) => other(f)),
    ...(['cat', 'dog', 'rabbit', 'lion', 'elephant', 'monkey', 'panda', 'frog', 'parrot', 'penguin', 'owl', 'bee', 'butterfly', 'alien', 'robot'] as const).map((s) => other(s)),
  ];
}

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
    && (!q || `${c.name} ${c.category} ${(CHARACTER_WORDS[c.name] ?? []).join(' ')}`.toLowerCase().includes(q)));
}

/** A random but sensible combination: accessories stay occasional. */
export function randomLook(keep: Look, chance: () => number = Math.random): Look {
  const pick = <T>(list: readonly T[]) => list[Math.min(list.length - 1, Math.floor(chance() * list.length))];
  const part = <K extends Part>(k: K) => pick<(typeof PARTS)[K][number]>(PARTS[k]);
  const sometimes = <K extends 'glasses' | 'hat' | 'earrings' | 'facialHair'>(k: K) => (chance() < 0.25 ? part(k) : 'none' as const);
  const group = speciesOf(keep.species).group, animal = group !== 'human';
  return {
    species: keep.species, ...(keep.style && { style: keep.style }), height: keep.height, head: keep.head, build: clamp((keep.build ?? 1) + (chance() - 0.5) * 0.2, 0.8, 1.3),
    skin: group === 'food' || group === 'creature' ? keep.skin : pick(animal ? FURS : SKINS), hair: pick(HAIRS), shirt: pick(CLOTHES), pants: pick(CLOTHES), shoeColor: pick(CLOTHES),
    face: part('face'), eyes: part('eyes'), brows: part('brows'), nose: part('nose'), mouth: part('mouth'),
    hairStyle: part('hairStyle'), outfit: part('outfit'), bottom: part('bottom'), shoes: part('shoes'),
    glasses: sometimes('glasses'), hat: sometimes('hat'), earrings: sometimes('earrings'), facialHair: sometimes('facialHair'),
  };
}
