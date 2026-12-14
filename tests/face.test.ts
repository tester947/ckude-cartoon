import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adjustFace, adjustOf } from '../src/model.ts';
import { LIBRARY, randomLook } from '../src/characters.ts';

test('features move and resize within the face, without touching the original', () => {
  const start = LIBRARY[0].look;
  let look = adjustFace(start, 'eyes', { x: 5, y: -4, gap: 6 });
  assert.deepEqual(adjustOf(look, 'eyes'), { x: 5, y: -4, size: 1, gap: 6 });
  for (let i = 0; i < 40; i++) look = adjustFace(look, 'eyes', { x: 9, size: 1.2 });
  assert.deepEqual([adjustOf(look, 'eyes').x, adjustOf(look, 'eyes').size], [28, 1.7]);
  assert.equal(start.adjust, undefined);
});

test('no ready-made character starts adjusted, and there are stick figures to choose', () => {
  assert.ok(LIBRARY.every((c) => !c.look.adjust));
  const sticks = LIBRARY.filter((c) => c.category === 'Stick');
  assert.ok(sticks.length >= 30 && sticks.every((c) => c.look.style === 'stick'));
  assert.equal(randomLook(sticks[0].look).style, 'stick');
});
