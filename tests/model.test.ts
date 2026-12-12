import { test } from 'node:test';
import assert from 'node:assert/strict';
import { History, newProject, sample, setKey, type Actor } from '../src/model.ts';

const actor = (): Actor => ({ id: 'a', kind: 'person', name: 'A', keys: [{ t: 0, x: 0, y: 0, scale: 1, rot: 0, pose: 'stand', flip: false }] });

test('moves smoothly between keyframes, pose changes at the keyframe', () => {
  const a = actor();
  setKey(a, 2, { x: 100, pose: 'wave' });
  assert.equal(sample(a, 1).x, 50);
  assert.equal(sample(a, 1.9).pose, 'stand');
  assert.equal(sample(a, 2).pose, 'wave');
  assert.equal(sample(a, 9).x, 100);
});

test('editing the same moment updates one keyframe', () => {
  const a = actor();
  setKey(a, 1, { x: 10 });
  setKey(a, 1.02, { x: 20 });
  assert.equal(a.keys.length, 2);
  assert.equal(a.keys[1].x, 20);
});

test('undo and redo', () => {
  const h = new History();
  let p = newProject('x');
  h.push(p); p.background = 'beach';
  p = h.undo(p)!;
  assert.equal(p.background, 'park');
  p = h.redo(p)!;
  assert.equal(p.background, 'beach');
  assert.equal(h.redo(p), null);
});
