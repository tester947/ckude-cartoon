import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newProject, sample } from '../src/model.ts';
import { LIBRARY } from '../src/characters.ts';
import { applyActions } from '../src/ai/apply.ts';
import { understand } from '../src/ai/rules.ts';
import { everyday, readIntent } from '../src/ai/intent.ts';
import { compileStory, keepEvents, literalStory, readPlan, readScene, scenePrompt, type Plan } from '../src/ai/story.ts';
import { withOptions } from '../src/ai/brain.ts';
import { validate } from '../src/ai/actions.ts';

const names = LIBRARY.map((c) => c.name);
const build = (request: string, o = { audio: true, captions: true }) => {
  const intent = readIntent(request, names);
  const { plan, scenes } = literalStory(intent, request, o);
  const actions = compileStory(plan, scenes, true, o);
  return { intent, plan, scenes, actions, out: applyActions(newProject('x'), { index: 0 }, actions, LIBRARY) };
};

test('"Ravi drives a bike to school" is read as Ravi riding a motorcycle to the school', () => {
  const i = readIntent('Create a cartoon where Ravi drives a bike to school', names);
  assert.equal(i.core, 'Ravi drives a bike to school');
  assert.deepEqual(i.characters, ['Ravi']);
  assert.equal(i.events.length, 1);
  assert.equal(i.events[0].action?.motion, 'steer_bike');
  assert.equal(i.events[0].to, 'school');
  assert.deepEqual(i.events[0].props, ['motorcycle']);
  assert.ok(i.complete);
});

test('the story keeps to the words: only Ravi, on the way and arriving, no invented lines', () => {
  const { plan, scenes, out } = build('Ravi drives a bike to school');
  assert.deepEqual(plan.cast, ['Ravi']);
  assert.deepEqual(plan.scenes.map((s) => s.background), ['city', 'school']);
  assert.ok(scenes.every((s) => s.beats.every((b) => !b.say)));
  assert.equal(out.speech.length, 0);
  // The bike is there, Ravi is on it, and it travels with him.
  for (const scene of out.project.scenes) {
    const ravi = scene.actors.find((a) => a.name === 'Ravi')!, bike = scene.actors.find((a) => a.prop === 'motorcycle')!;
    assert.ok(bike, 'a motorcycle in every scene');
    assert.ok(scene.actors.indexOf(bike) < scene.actors.indexOf(ravi), 'the bike is drawn behind its rider');
    const mid = 2;
    assert.equal(sample(ravi, mid).pose, 'steer_bike');
    assert.ok(Math.abs(sample(ravi, mid).x - sample(bike, mid).x) < 1);
    assert.ok(sample(ravi, mid).y < sample(bike, mid).y, 'the rider sits up on the seat');
  }
});

test('several parts happen in order, and "with Anu" plays together', () => {
  const { plan, scenes, out } = build('Ravi rides a cycle to the park then plays football with Anu');
  assert.deepEqual(plan.cast, ['Ravi', 'Anu']);
  assert.deepEqual(plan.scenes.map((s) => s.background), ['city', 'park']);
  const play = scenes[1].beats.filter((b) => b.action === 'playing football');
  assert.deepEqual(play.map((b) => b.who), ['Ravi', 'Anu']);
  const acts = out.summary.filter((s) => /playing football/.test(s));
  assert.equal(acts.length, 2);
  assert.equal(acts[0].replace(/^\w+/, ''), acts[1].replace(/^\w+/, ''), 'same start and end');
  assert.ok(out.project.scenes[0].actors.some((a) => a.prop === 'bicycle'));
  assert.ok(out.project.scenes[1].actors.some((a) => a.prop === 'football'));
});

test('a character the app does not have is named for making, and words in quotes are said', () => {
  const i = readIntent('Kiran reads a book in the bedroom. He says "I love stories"', names);
  assert.deepEqual(i.newCharacters, ['Kiran']);
  assert.equal(i.events[0].place, 'bedroom');
  assert.equal(i.events[1].say, 'I love stories');
  assert.deepEqual(i.events[1].who, ['Kiran']);
});

test('Audio and Captions switches', () => {
  const said = 'Anu dances in the park. She says "Look at me"';
  const all = build(said);
  assert.ok(all.actions.some((a) => a.do === 'sound') && all.actions.some((a) => a.do === 'text'));
  // Captions off: the line is spoken, its bubble hidden, no title.
  const quiet = build(said, { audio: true, captions: false });
  assert.ok(!quiet.actions.some((a) => a.do === 'text'));
  assert.ok(quiet.out.project.scenes[0].actors.filter((a) => a.graphic === 'speech').every((a) => a.hidden));
  assert.equal(quiet.out.speech.length, 1);
  // Audio off: no music; bubbles still shown.
  const mute = build(said, { audio: false, captions: true });
  assert.ok(!mute.actions.some((a) => a.do === 'sound'));
  assert.ok(mute.out.project.scenes[0].actors.some((a) => a.graphic === 'speech' && !a.hidden));
  // Both off: action only.
  const action = build(said, { audio: false, captions: false });
  assert.ok(!action.actions.some((a) => a.do === 'say' || a.do === 'sound' || a.do === 'text'));
  assert.ok(action.actions.some((a) => a.do === 'act'));
  // Edits follow the same switches.
  const edit = validate([{ do: 'say', target: 'Anu', text: 'Hi' }, { do: 'sound', name: 'boing' }]).actions;
  assert.deepEqual(withOptions(edit, { audio: false, captions: false }).actions, []);
  assert.equal(withOptions(edit, { audio: true, captions: false }).actions[0].bubble, false);
});

test('the model may not add characters the request did not name', () => {
  const { plan } = readPlan('{"title":"x","cast":["Ravi","Teacher Priya","Dog"],"scenes":[{"summary":"Ravi rides","background":"city","seconds":8}]}', LIBRARY, undefined, ['Ravi']);
  assert.deepEqual(plan!.cast, ['Ravi']);
});

test('a named action the model left out (talking about driving instead) is put back', () => {
  const intent = readIntent('a funny story where Ravi drives a bike', names);
  const plan: Plan = { title: 'x', cast: ['Ravi'], scenes: [{ summary: 'Ravi talks about driving his bike', background: 'city', seconds: 8 }] };
  const scenes = [readScene('{"cast":["Ravi"],"beats":[{"who":"Ravi","pose":"talk","say":"I love driving!"}]}', plan, LIBRARY).scene!];
  keepEvents(intent, plan, scenes);
  assert.equal(scenes[0].beats[0].action, 'motorcycle riding');
  const out = applyActions(newProject('x'), { index: 0 }, compileStory(plan, scenes, true), LIBRARY);
  assert.ok(out.project.scenes[0].actors.some((a) => a.prop === 'motorcycle'));
});

test('with audio and captions off the model is told not to write lines, and any it writes are dropped', () => {
  const plan: Plan = { title: 'x', cast: ['Ravi'], scenes: [{ summary: 'Ravi rides', background: 'city', seconds: 8 }] };
  const p = scenePrompt(plan, 0, { audio: false, captions: false }, ['Ravi: riding motorcycle']);
  assert.match(p.system, /No talking/);
  assert.doesNotMatch(p.system, /"say"/);
  assert.match(p.prompt, /Must show: Ravi: riding motorcycle/);
  const { scene } = readScene('{"beats":[{"who":"Ravi","pose":"jump","say":"Hi"}]}', plan, LIBRARY, { audio: false, captions: false });
  assert.equal(scene!.beats[0].say, undefined);
});

test('plain edits understand everyday vehicle words', () => {
  const r = understand(everyday('Ravi drives a bike'), names);
  assert.deepEqual(r.unknown, []);
  assert.ok(r.actions.some((a) => a.do === 'act' && a.action === 'motorcycle riding'));
});
