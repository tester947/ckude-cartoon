import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIBRARY } from '../src/characters.ts';
import { PROPS } from '../src/draw.ts';
import { understand } from '../src/ai/rules.ts';
import { THINGS, findThings, groupOf, GROUPS, thingName } from '../src/props.ts';

test('every thing has a group and a unique name', () => {
  assert.equal(new Set(PROPS).size, PROPS.length);
  for (const p of PROPS) assert.ok(GROUPS.includes(groupOf(p)), p);
});

test('search finds things by English and Telugu words', () => {
  assert.ok(findThings(PROPS, 'గుడి', 'Home').includes('temple'));
  assert.ok(findThings(PROPS, 'couch', 'Home').includes('sofa'));
  assert.deepEqual(findThings(PROPS, '', 'Tech').filter((p) => !THINGS[p]), []);
});

test('every ready-made character and thing can be asked for by name', () => {
  const names = LIBRARY.map((c) => c.name);
  const missed = [
    ...names.filter((n) => !understand(`add ${n}`, names).actions.some((a) => a.do === 'add_character' && a.name === n)),
    ...PROPS.filter((p) => !['well'].includes(p) && !understand(`add a ${thingName(p)}`, names).actions.some((a) => a.do === 'add_prop' && a.prop === p)),
  ];
  assert.deepEqual(missed, []);
});
