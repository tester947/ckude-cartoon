import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, actionIn, findAction, suggestActions } from '../src/library/actions.ts';
import { ACTION_CATEGORIES } from '../src/library/action-names.ts';
import { BODY_GROUPS, MOTIONS, MOTION_IDS, canDo, motionFor, motionOf } from '../src/motions.ts';
import { poseAngles } from '../src/person.ts';
import { FACES, newProject, sample } from '../src/model.ts';
import { PROPS } from '../src/draw.ts';
import { SOUNDS } from '../src/sounds.ts';
import { LIBRARY } from '../src/characters.ts';
import { validate } from '../src/ai/actions.ts';
import { applyActions } from '../src/ai/apply.ts';
import { understand } from '../src/ai/rules.ts';
import { systemPrompt } from '../src/ai/prompt.ts';
import { readScene, type Plan } from '../src/ai/story.ts';

const names = LIBRARY.map((c) => c.name);
const play = (request: string) => {
  const { actions, unknown } = understand(request, names);
  assert.deepEqual(unknown, [], request);
  const checked = validate(actions);
  assert.deepEqual(checked.errors, [], request);
  return applyActions(newProject('x'), { index: 0 }, checked.actions, LIBRARY);
};

test('the library has 1,000 actions in 20 categories of 50, with fixed ids', () => {
  assert.equal(ACTION_CATEGORIES.length, 20);
  for (const c of ACTION_CATEGORIES) assert.equal(c.actions.split('|').length, 50, c.name);
  assert.equal(ACTIONS.length, 1000);
  assert.equal(ACTIONS[0].id, 'ACT_001');
  assert.equal(ACTIONS[0].name, 'Walking');
  assert.equal(ACTIONS[999].id, 'ACT_1000');
  assert.equal(ACTIONS[999].name, 'Waving goodbye to camera');
  assert.equal(new Set(ACTIONS.map((a) => a.id)).size, 1000);
});

test('every record is complete and points at things that exist', () => {
  for (const a of ACTIONS) {
    assert.ok(motionOf(a.motion), `${a.id} ${a.name}: motion ${a.motion}`);
    assert.ok(FACES.includes(a.expression), `${a.id}: face ${a.expression}`);
    assert.ok(a.seconds >= 1 && a.seconds <= 6, `${a.id}: ${a.seconds}s`);
    assert.ok(['slow', 'normal', 'fast'].includes(a.speed));
    for (const p of a.props) assert.ok(PROPS.includes(p), `${a.id}: prop ${p}`);
    if (a.sound) assert.ok(a.sound in SOUNDS, `${a.id}: sound ${a.sound}`);
    // Every kind of body can play every action, as itself or through a fallback.
    for (const g of BODY_GROUPS) {
      const m = a.bodies.includes(g) ? a.motion : a.fallbacks[g];
      assert.ok(m && canDo(m, g), `${a.id} for ${g}: ${m}`);
    }
  }
});

test('the library uses a large share of the motions, and every motion moves sensibly', () => {
  assert.ok(MOTION_IDS.length >= 100);
  assert.ok(new Set(ACTIONS.map((a) => a.motion)).size >= 200);
  for (const id of MOTION_IDS) for (const t of [0, 0.37, 1.9, 7.3]) {
    const a = poseAngles(id, t);
    for (const [k, v] of Object.entries(a)) assert.ok(Number.isFinite(v), `${id}.${k} at ${t}`);
    assert.ok(a.lift >= -5 && a.lift < 260, `${id} lift ${a.lift}`);
  }
});

test('the original poses still move exactly as before', () => {
  const wave = poseAngles('wave', 0.5);
  assert.equal(wave.armR, 2.3);
  assert.ok(Math.abs(wave.elbowR - (0.3 - Math.sin(4) * 0.6)) < 1e-9);
  assert.equal(poseAngles('sit', 1).drop, 75);
  assert.equal(poseAngles('stand', 1).spin, 0);
});

test('bodies that cannot do an action do the nearest thing', () => {
  assert.equal(motionFor('pedal', 'human'), 'pedal');
  assert.equal(motionFor('pedal', 'food'), 'roll'); // a tomato can't cycle, so it rolls
  assert.equal(motionFor('ride', 'food'), 'hop');
  assert.equal(motionFor('type', 'bird'), 'peck'); // wings can't type
  assert.equal(motionFor('thumbs_up', 'bird'), 'nod');
  assert.equal(motionFor('dance', 'thing'), 'shake');
  assert.equal(motionFor('spin', 'thing'), 'spin');
  assert.ok(canDo('walk', 'food'));
  const cycling = findAction('cycling')!;
  assert.deepEqual(cycling.props, ['bicycle']);
  assert.equal(cycling.fallbacks.food, 'roll');
});

test('actions are found by id, name, close wording or motion', () => {
  assert.equal(findAction('ACT_201')?.name, 'Brushing teeth');
  assert.equal(findAction('act_5')?.name, 'Slow walking');
  assert.equal(findAction('Brushing teeth')?.id, 'ACT_201');
  assert.equal(findAction('brushes her teeth')?.name, 'Brushing teeth');
  assert.equal(findAction('plays the guitar')?.name, 'Playing guitar');
  assert.equal(findAction('dance_bhangra')?.motion, 'dance_bhangra');
  assert.equal(findAction('on')?.motion, 'on');
  assert.equal(findAction('quantum knitting backwards'), undefined);
  assert.equal(findAction(''), undefined);
  assert.equal(actionIn('ravi flies a kite')?.action.name, 'Flying a kite');
});

test('the assistant is offered the actions closest to the request', () => {
  assert.ok(suggestActions('the cat cycles to school').some((a) => a.name === 'Cycling'));
  const prompt = systemPrompt(names, 'Ravi brushes his teeth');
  assert.match(prompt, /act \{target, action/);
  assert.match(prompt, /brushing teeth/);
  // Nothing in the request matches: no action list, so small models keep their room.
  assert.doesNotMatch(systemPrompt(names, 'xyz'), /act \{/);
  assert.ok(systemPrompt(names, 'Ravi brushes his teeth', true).length < 3600);
});

test('a model answer may name a library action as a pose', () => {
  const { actions, errors } = validate([{ do: 'animate', target: 'Ravi', pose: 'brushing teeth' }]);
  assert.deepEqual(errors, []);
  assert.deepEqual(actions, [{ do: 'act', target: 'Ravi', action: 'brushing teeth' }]);
});

test('plain requests play library actions without any model', () => {
  const { project, summary } = play('Ravi brushes his teeth');
  const ravi = project.scenes[0].actors[0];
  assert.equal(sample(ravi, 1).pose, 'brush');
  assert.equal(sample(ravi, 9).pose, 'stand');
  assert.match(summary.join(' '), /brushing teeth/);
});

test('a tomato told to ride a bicycle rolls across instead', () => {
  const { project, summary } = play('Tomato rides a bicycle to the right');
  const tomato = project.scenes[0].actors[0];
  assert.equal(sample(tomato, 0.5).pose, 'roll');
  assert.ok(sample(tomato, 0).x < sample(tomato, 3).x);
  assert.match(summary.join(' '), /as roll/);
});

test('held positions stay, and the action sets its expression', () => {
  const lying = play('Arjun lies down').project.scenes[0].actors[0];
  assert.equal(sample(lying, 5).pose, 'lie');
  const sad = applyActions(newProject('x'), { index: 0 }, validate([{ do: 'add_character', name: 'Anu' }, { do: 'act', target: 'Anu', action: 'feeling sad', seconds: 2 }]).actions, LIBRARY).project.scenes[0].actors[0];
  assert.equal(sample(sad, 1).face, 'sad');
  assert.equal(sample(sad, 3).face, 'neutral');
});

test('things play the movement a thing can make', () => {
  const steps = validate([{ do: 'add_prop', prop: 'car' }, { do: 'act', target: 'car', action: 'freestyle dancing', times: 2 }]).actions;
  const car = applyActions(newProject('x'), { index: 0 }, steps, LIBRARY).project.scenes[0].actors[0];
  assert.equal(sample(car, 0.5).pose, 'shake');
});

test('a scene plan can use library actions', () => {
  const plan: Plan = { title: 'T', cast: ['Ravi'], scenes: [{ summary: 's', background: 'park', seconds: 6 }] };
  const { scene } = readScene(JSON.stringify({ cast: ['Ravi'], beats: [{ who: 'Ravi', pose: 'playing guitar' }] }), plan, LIBRARY);
  assert.equal(scene?.beats[0].action, 'playing guitar');
  assert.ok(Object.keys(MOTIONS).includes('guitar'));
});
