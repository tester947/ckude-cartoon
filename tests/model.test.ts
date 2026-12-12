import { test } from 'node:test';
import assert from 'node:assert/strict';
import { History, copyScene, migrate, newClip, newProject, reorder, sample, sampleCamera, sceneAt, setCameraKey, setKey, visibleAt, type Actor } from '../src/model.ts';

const actor = (): Actor => ({ id: 'a', kind: 'person', name: 'A', keys: [{ t: 0, x: 0, y: 0, scale: 1, rot: 0, pose: 'stand', flip: false }] });

test('moves smoothly between keyframes, pose changes at the keyframe', () => {
  const a = actor();
  setKey(a, 2, { x: 100, pose: 'wave' });
  assert.equal(sample(a, 1).x, 50);
  assert.equal(sample(a, 1.9).pose, 'stand');
  assert.equal(sample(a, 2).pose, 'wave');
  assert.equal(sample(a, 9).x, 100);
});

test('hold and ease change how a move is made', () => {
  const a = actor();
  setKey(a, 2, { x: 100 });
  a.keys[0].ease = 'hold';
  assert.equal(sample(a, 1.9).x, 0);
  a.keys[0].ease = 'ease';
  assert.ok(sample(a, 0.5).x < 25);
});

test('editing the same moment updates one keyframe', () => {
  const a = actor();
  setKey(a, 1, { x: 10 });
  setKey(a, 1.02, { x: 20 });
  assert.equal(a.keys.length, 2);
  assert.equal(a.keys[1].x, 20);
});

test('a project from the first version keeps its scene and recordings', () => {
  const p = migrate({ version: 1, id: 'p', name: 'Old', updated: 1, background: 'beach', duration: 15, actors: [actor()], voices: [{ id: 'v', actorId: 'a', start: 2, duration: 3 }] });
  assert.equal(p.format, '9:16');
  assert.equal(p.scenes[0].background, 'beach');
  assert.equal(p.scenes[0].duration, 15);
  assert.deepEqual([p.scenes[0].clips[0].media, p.scenes[0].clips[0].start, p.scenes[0].clips[0].lipSync], ['v', 2, true]);
  assert.equal(migrate(p), p);
});

test('film time finds the right scene', () => {
  const p = newProject('x');
  p.scenes.push(copyScene(p.scenes[0]));
  assert.deepEqual(sceneAt(p, 9), { index: 0, t: 9 });
  assert.deepEqual(sceneAt(p, 12), { index: 1, t: 2 });
  assert.deepEqual(sceneAt(p, 99), { index: 1, t: 10 });
});

test('a copied scene is independent and keeps who is speaking', () => {
  const p = newProject('x'), s = p.scenes[0];
  s.actors.push(actor());
  s.clips.push(newClip('m', 'r', 'voice', 0, 1, 'a'));
  const c = copyScene(s);
  assert.notEqual(c.actors[0].id, 'a');
  assert.equal(c.clips[0].actorId, c.actors[0].id);
  c.actors[0].keys[0].x = 5;
  assert.equal(s.actors[0].keys[0].x, 0);
});

test('a camera move made later starts from the full view', () => {
  const s = newProject('x').scenes[0];
  setCameraKey(s, 4, { zoom: 2 }, 720, 1280);
  assert.equal(sampleCamera(s, 0, 720, 1280).zoom, 1);
  assert.equal(sampleCamera(s, 2, 720, 1280).zoom, 1.5);
});

test('layers and timed items', () => {
  const list = [1, 2, 3];
  reorder(list, 0, 2);
  assert.deepEqual(list, [2, 3, 1]);
  const a = { ...actor(), from: 2, to: 4 };
  assert.deepEqual([1, 3, 5].map((t) => visibleAt(a, t)), [false, true, false]);
});

test('undo and redo', () => {
  const h = new History();
  let p = newProject('x');
  h.push(p); p.scenes[0].background = 'beach';
  p = h.undo(p)!;
  assert.equal(p.scenes[0].background, 'park');
  p = h.redo(p)!;
  assert.equal(p.scenes[0].background, 'beach');
  assert.equal(h.redo(p), null);
});
