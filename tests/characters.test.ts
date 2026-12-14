import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PARTS, bodyScale, type Part } from '../src/model.ts';
import { CATEGORIES, LIBRARY, deleteCharacter, myCharacters, randomLook, saveCharacter, search, toggleFavourite } from '../src/characters.ts';

const store = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) };

test('every ready-made character uses known parts and a known category', () => {
  assert.equal(new Set(LIBRARY.map((c) => c.id)).size, LIBRARY.length);
  for (const c of LIBRARY) {
    assert.ok(CATEGORIES.includes(c.category), c.name);
    for (const part of Object.keys(PARTS) as Part[]) if (c.look[part]) assert.ok((PARTS[part] as readonly string[]).includes(c.look[part]!), `${c.name} ${part}`);
  }
  for (const category of CATEGORIES) assert.ok(LIBRARY.some((c) => c.category === category), category);
});

test('saving a ready-made character makes a copy and leaves the original alone', () => {
  const original = structuredClone(LIBRARY[0]);
  saveCharacter({ ...LIBRARY[0], name: 'Mine', look: { ...LIBRARY[0].look, shirt: '#000000' } });
  assert.deepEqual(LIBRARY[0], original);
  const [mine] = myCharacters();
  assert.notEqual(mine.id, original.id);
  saveCharacter({ ...mine, name: 'Renamed' });
  assert.deepEqual(myCharacters().map((c) => c.name), ['Renamed']);
  deleteCharacter(mine.id);
  assert.equal(myCharacters().length, 0);
});

test('search, categories and favourites', () => {
  assert.deepEqual(search(LIBRARY, 'doctor', 'All').map((c) => c.name), ['Doctor Neha', 'Stick Doctor']);
  assert.ok(search(LIBRARY, '', 'Animals').every((c) => c.look.species !== undefined));
  toggleFavourite(LIBRARY[2].id);
  assert.deepEqual(search(LIBRARY, '', 'Favourites').map((c) => c.name), [LIBRARY[2].name]);
});

test('random characters are always valid and keep their kind and size', () => {
  for (const chance of [() => 0, () => 0.999999, Math.random]) {
    const look = randomLook({ ...LIBRARY[0].look, species: 'cat', height: 0.8 }, chance);
    assert.equal(look.species, 'cat');
    assert.equal(bodyScale(look)[1], 0.8);
    for (const part of Object.keys(PARTS) as Part[]) assert.ok((PARTS[part] as readonly unknown[]).includes(look[part]), part);
  }
});
