/**
 * Makes a new character when a story asks for one the app does not have, such as "Pink Elephant",
 * "Pirate Captain" or "Grandma Owl". It is built from the app's own drawn parts, so it needs no images.
 * Words in the name decide most of it; a model can fill in a name with no known words.
 */
import { PARTS, type Look } from '../model.ts';
import { SPECIES_IDS, speciesOf, type SpeciesId } from '../species.ts';
import { SKINS, randomLook, type Character } from '../characters.ts';
import { COLOURS } from './actions.ts';

/** Other words for kinds of creature. */
const KIND_WORDS: Record<string, SpeciesId> = {
  kitten: 'cat', kitty: 'cat', puppy: 'dog', doggy: 'dog', bunny: 'rabbit', hare: 'rabbit', teddy: 'bear', eggplant: 'brinjal', aubergine: 'brinjal',
  chicken: 'hen', chick: 'hen', cock: 'rooster', bird: 'sparrow', pony: 'horse', bull: 'cow', ox: 'buffalo', lamb: 'sheep', rat: 'mouse',
  toad: 'frog', alligator: 'crocodile', croc: 'crocodile', grape: 'grapes', melon: 'watermelon', chili: 'chilli', pepper: 'capsicum',
  insect: 'ant', bug: 'ladybug', ghosty: 'ghost', droid: 'robot', dino: 'dragon', dinosaur: 'dragon', martian: 'alien',
};
/** What a job or role wears. */
const ROLES: Record<string, Partial<Look>> = {
  doctor: { outfit: 'coat', shirt: '#f8f9fa', glasses: 'round' }, nurse: { outfit: 'coat', hat: 'nurse', shirt: '#f8f9fa' },
  police: { outfit: 'uniform', hat: 'police', shirt: '#1d3557' }, policeman: { outfit: 'uniform', hat: 'police', shirt: '#1d3557' }, cop: { outfit: 'uniform', hat: 'police', shirt: '#1d3557' },
  chef: { hat: 'chef', outfit: 'coat', shirt: '#f8f9fa' }, cook: { hat: 'chef', outfit: 'coat', shirt: '#f8f9fa' },
  king: { hat: 'crown', outfit: 'robe', facialHair: 'beard', shirt: '#7b2cbf' }, queen: { hat: 'crown', outfit: 'dress', shirt: '#9d4edd' },
  prince: { hat: 'crown', outfit: 'kurta', shirt: '#3a86ff' }, princess: { hat: 'crown', outfit: 'dress', shirt: '#ff6b9d' },
  wizard: { hat: 'witch', outfit: 'robe', facialHair: 'beard', shirt: '#3c096c' }, witch: { hat: 'witch', outfit: 'robe', shirt: '#212529' },
  hero: { outfit: 'hero', shirt: '#e63946' }, superhero: { outfit: 'hero', shirt: '#3a86ff' }, super: { outfit: 'hero', shirt: '#3a86ff' },
  pirate: { hat: 'hat', outfit: 'coat', facialHair: 'beard', shirt: '#6a040f' }, captain: { hat: 'cap', outfit: 'uniform', shirt: '#1d3557' },
  farmer: { hat: 'hat', outfit: 'shirt', shirt: '#2d6a4f' }, builder: { hat: 'hardhat', outfit: 'shirt', shirt: '#f4a261' },
  engineer: { hat: 'hardhat', outfit: 'shirt', shirt: '#3a86ff' }, teacher: { glasses: 'square', outfit: 'kurta' },
  student: { outfit: 'uniform', hat: 'none' }, soldier: { outfit: 'uniform', hat: 'helmet', shirt: '#4f772d' }, astronaut: { outfit: 'hero', hat: 'helmet', shirt: '#f8f9fa' },
  singer: { outfit: 'suit', shirt: '#9d4edd' }, dancer: { outfit: 'dress', shirt: '#ff6b9d' }, magician: { outfit: 'cape', hat: 'hat', shirt: '#212529' },
  sports: { outfit: 'tshirt', bottom: 'shorts', shoes: 'sneakers' }, player: { outfit: 'tshirt', bottom: 'shorts', shoes: 'sneakers' },
};
const FEMALE = /\b(girl|woman|lady|queen|princess|grandma|granny|mother|mom|mum|aunt|aunty|sister|witch|her)\b/;
const OLD = /\b(grandpa|grandma|granny|grandfather|grandmother|old|uncle|aunty)\b/;
const SMALL = /\b(baby|little|tiny|small|kid|child|boy|girl|mini)\b/;
const BIG = /\b(big|giant|huge|fat|strong|tall)\b/;

const hash = (text: string) => [...text].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
/** A repeatable "random" so the same name always gives the same look. */
const seeded = (text: string) => { let s = hash(text) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); };

/** "the pink elephant!" -> "Pink Elephant". Empty if nothing usable is left. */
export function cleanName(name: string): string {
  return name.replace(/[^A-Za-z' -]/g, ' ').replace(/^\s*(the|a|an)\s+/i, '').trim().replace(/\s+/g, ' ').slice(0, 24)
    .split(' ').map((w) => w && w[0].toUpperCase() + w.slice(1)).join(' ');
}

/** A look for the name from its words. `known` is false when no word was recognised, so a model may do better. */
export function designCharacter(name: string): { character: Character; known: boolean } {
  const clean = cleanName(name) || 'New Friend', words = clean.toLowerCase();
  const list = words.split(' ');
  const species = (list.map((w) => (SPECIES_IDS as string[]).includes(w) ? w as SpeciesId : KIND_WORDS[w] ?? (w.endsWith('s') ? KIND_WORDS[w.slice(0, -1)] ?? ((SPECIES_IDS as string[]).includes(w.slice(0, -1)) ? w.slice(0, -1) as SpeciesId : undefined) : undefined)).find(Boolean) ?? 'human') as SpeciesId;
  const role = list.map((w) => ROLES[w]).find(Boolean);
  const colour = list.map((w) => COLOURS[w]).find(Boolean);
  const group = speciesOf(species).group;
  const known = species !== 'human' || !!role || FEMALE.test(words) || OLD.test(words) || SMALL.test(words) || /\b(man|boy|person|friend)\b/.test(words);
  const chance = seeded(words);
  const base = randomLook({ species, skin: speciesOf(species).colour } as Look, chance);
  const look: Look = {
    ...base,
    // Animals and food are their own colour unless the name gives one; people get a skin tone.
    skin: group === 'human' ? SKINS[Math.floor(chance() * SKINS.length)] : colour ?? speciesOf(species).colour,
    hair: OLD.test(words) ? '#cccccc' : base.hair,
    shirt: group === 'human' && colour ? colour : base.shirt,
    glasses: 'none', earrings: 'none', facialHair: 'none', hat: 'none',
    ...(group === 'food' ? { outfit: 'tshirt', bottom: 'shorts' } : {}),
    ...(FEMALE.test(words) ? { eyes: 'lashes', mouth: 'lips', hairStyle: OLD.test(words) ? 'bun' : 'long', outfit: 'dress', earrings: 'studs' } : { hairStyle: OLD.test(words) ? 'bald' : base.hairStyle === 'long' || base.hairStyle === 'pigtails' || base.hairStyle === 'ponytail' ? 'short' : base.hairStyle }),
    ...(OLD.test(words) ? { glasses: 'round', height: 0.94 } : {}),
    ...(SMALL.test(words) ? { height: 0.78, head: 1.18, eyes: 'big' } : {}),
    ...(BIG.test(words) ? { height: 1.12, build: 1.2 } : {}),
    ...(group !== 'human' ? { height: SMALL.test(words) ? 0.75 : BIG.test(words) ? 1.1 : 0.88, head: 1.12 } : {}),
    ...role,
  };
  return { character: { id: `ai-${hash(words).toString(36)}`, name: clean, category: 'Mine', look }, known };
}

// ----- asking the model, for names with no known words ("Zorko the space hero" is fine, "Blip" needs help) -----

export function lookPrompt(name: string): { system: string; prompt: string } {
  return {
    system: `You design cartoon characters. Reply with ONLY one JSON object, no other words:
{"species", "colour", "outfit", "hat", "hairStyle", "female", "size"}
species: ${SPECIES_IDS.join(', ')}
colour: ${Object.keys(COLOURS).join(', ')}
outfit: ${PARTS.outfit.join(', ')}
hat: ${PARTS.hat.join(', ')}
hairStyle: ${PARTS.hairStyle.join(', ')}
female: true or false; size: small, normal, big
Example: "Captain Meow" -> {"species":"cat","colour":"orange","outfit":"uniform","hat":"cap","hairStyle":"short","female":false,"size":"normal"}`,
    prompt: `Design a character called "${cleanName(name)}".`,
  };
}

/** Builds the look from the model's answer, or returns undefined if it cannot be used. */
export function readLook(reply: string, name: string): Character | undefined {
  const start = reply.indexOf('{'), end = reply.lastIndexOf('}');
  if (start < 0 || end < start) return undefined;
  let v: Record<string, unknown>;
  try { v = JSON.parse(reply.slice(start, end + 1)); } catch { return undefined; }
  const pick = <T extends string>(value: unknown, list: readonly T[]) => list.find((x) => x === String(value ?? '').toLowerCase().trim());
  const species = pick(v.species, SPECIES_IDS);
  if (!species) return undefined;
  const clean = cleanName(name) || 'New Friend';
  // Start from the name's own design so anything the model left out is still sensible.
  const words = [v.female === true ? 'lady' : '', v.size === 'small' ? 'little' : v.size === 'big' ? 'big' : '', pick(v.colour, Object.keys(COLOURS)) ?? '', species].join(' ');
  const { character } = designCharacter(words);
  const look: Look = { ...character.look };
  const outfit = pick(v.outfit, PARTS.outfit), hat = pick(v.hat, PARTS.hat), hairStyle = pick(v.hairStyle, PARTS.hairStyle);
  if (outfit) look.outfit = outfit;
  if (hat) look.hat = hat;
  if (hairStyle) look.hairStyle = hairStyle;
  return { ...character, id: `ai-${hash(clean.toLowerCase()).toString(36)}`, name: clean, look };
}

