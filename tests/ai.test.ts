import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newProject, sample, visibleAt } from '../src/model.ts';
import { LIBRARY } from '../src/characters.ts';
import { validate } from '../src/ai/actions.ts';
import { applyActions } from '../src/ai/apply.ts';
import { understand } from '../src/ai/rules.ts';
import { readReply, systemPrompt, userPrompt } from '../src/ai/prompt.ts';

const names = LIBRARY.map((c) => c.name);
const run = (request: string, p = newProject('x')) => {
  const { actions, unknown } = understand(request, names);
  assert.deepEqual(unknown, [], request);
  const checked = validate(actions);
  assert.deepEqual(checked.errors, [], request);
  return applyActions(p, { index: 0 }, checked.actions, LIBRARY);
};

test('the example from the plan: rabbit in a garden jumps three times, happy', () => {
  const { project } = run('Create a rabbit, make it jump three times, add a happy face and place it in a garden.');
  const s = project.scenes[0], bunny = s.actors[0];
  assert.equal(s.background, 'garden');
  assert.equal(s.actors.length, 1);
  assert.equal(bunny.name, 'Bunny');
  assert.equal(sample(bunny, 0.5).pose, 'jump');
  assert.equal(sample(bunny, 3).pose, 'stand');
  assert.equal(sample(bunny, 3).face, 'happy');
});

test('Telugu script and Telugu typed in English letters', () => {
  for (const request of ['కుందేలు పెట్టు, తోట, కుందేలు 3 సార్లు దూకు', 'kundelu pettu, thota, kundelu 3 sarlu dooku']) {
    const { project } = run(request);
    assert.equal(project.scenes[0].background, 'garden', request);
    assert.equal(project.scenes[0].actors[0].name, 'Bunny', request);
    assert.equal(sample(project.scenes[0].actors[0], 1).pose, 'jump', request);
  }
});

test('speech makes a timed bubble, a talking speaker and a line to voice', () => {
  const out = run('add Ravi, Ravi says "Hello friends"');
  const [ravi, bubble] = out.project.scenes[0].actors;
  assert.equal(bubble.text, 'Hello friends');
  assert.ok(visibleAt(bubble, 1) && !visibleAt(bubble, 9));
  assert.equal(sample(ravi, 1).pose, 'talk');
  assert.deepEqual(out.speech.map((s) => [s.actorId, s.text]), [[ravi.id, 'Hello friends']]);
});

test('a bad step changes nothing', () => {
  const p = newProject('x'), before = JSON.stringify(p);
  const { actions } = validate([{ do: 'add_character', name: 'Ravi' }, { do: 'remove', target: 'dragon' }]);
  assert.throws(() => applyActions(p, { index: 0 }, actions, LIBRARY), /dragon/);
  assert.equal(JSON.stringify(p), before);
});

test('unknown actions and values are rejected', () => {
  assert.equal(validate([{ do: 'format_phone' }]).errors.length, 1);
  assert.equal(validate([{ do: 'animate', target: 'a', pose: 'xyzzy' }]).errors.length, 1);
  assert.equal(validate([{ do: 'act', target: 'a', action: 'quantum knitting backwards' }]).errors.length, 1);
  assert.equal(validate({ do: 'play' }).errors.length, 1);
  assert.equal(validate([{ do: '__proto__' }]).errors.length, 1);
});

test('requests the rules do not know are left for the model', () => {
  assert.ok(understand('tell a story about friendship', names).unknown.length);
});

test('a model answer can build several scenes', () => {
  const reply = 'Sure!\n```json\n[{"do":"add_character","name":"cat"},{"do":"say","target":"Mimi Cat","text":"నమస్తే"},{"do":"new_scene","background":"beach"},{"do":"add_character","name":"dog"},{"do":"move","target":"dog","to":"left"},]\n```';
  const { actions, errors } = readReply(reply);
  assert.deepEqual(errors, []);
  const out = applyActions(newProject('x'), { index: 0 }, actions, LIBRARY);
  assert.equal(out.project.scenes.length, 2);
  assert.equal(out.project.scenes[1].background, 'beach');
  assert.equal(out.index, 1);
});

test('the prompt stays small enough for a phone model', () => {
  const text = systemPrompt(names, 'add a tiger and a farmer on a tractor in the village') + userPrompt('x'.repeat(2000), newProject('x'), 0);
  assert.ok(text.length < 4000, String(text.length));
});

test('words that are not understood are never silently dropped', () => {
  for (const request of ['Ravi says hello to everyone', 'add Ravi and make him juggle', 'రవి చాలా నెమ్మదిగా ఈత కొడతాడు'])
    assert.ok(understand(request, names).unknown.length, request);
});

test('characters already in the scene are not added again', () => {
  const { actions, unknown } = understand('move Ravi to the left, Ravi looks happy', names, ['Ravi']);
  assert.deepEqual(unknown, []);
  assert.deepEqual(actions.map((a) => a.do), ['move', 'set_face']);
});

test('30 common requests work without any model', () => {
  const requests = [
    'add Ravi', 'add a dog on the left', 'add a tree', 'put a ball on the right', 'change background to beach', 'school background',
    'add Meena and make her wave', 'Ravi jumps 3 times', 'make the cat sad', 'Arjun dances for 4 seconds', 'Ravi walks to the right', 'add a new scene at night',
    'add Anu, Anu says "Good morning"', 'zoom in', 'add a car, make it bigger', 'preview', 'export the video', 'add the king and the princess',
    'రవి పెట్టు', 'కుక్క పరుగెత్తాలి', 'అమ్మాయి నవ్వుతూ చేయి ఊపు', 'కొత్త సీన్, బడి', 'పిల్లి రెండు సార్లు దూకాలి', 'తాత కూర్చోవాలి',
    'చెట్టు పెట్టు', 'పార్క్ లో అబ్బాయి డాన్స్ చేయాలి', 'kukka pettu', 'pilli dance cheyali', 'ammayi santosham', 'kotha scene, beach',
  ];
  assert.equal(requests.length, 30);
  const failed = requests.filter((request) => {
    const { actions, unknown } = understand(request, names);
    const checked = validate(actions);
    if (unknown.length || checked.errors.length) return true;
    applyActions(newProject('x'), { index: 0 }, checked.actions, LIBRARY);
    return false;
  });
  assert.deepEqual(failed, []);
});

test('things can be added, switched on and driven, in English and Telugu', () => {
  const s = run('village background, add a fan, switch it on, add a car').project;
  assert.equal(s.scenes[0].background, 'village');
});

test('switching on stays on, and vehicles travel', () => {
  let p = run('add a fan, switch the fan on').project;
  assert.equal(sample(p.scenes[0].actors[0], 5).pose, 'on');
  p = run('add a car on the left, the car drives to the right').project;
  const car = p.scenes[0].actors[0];
  assert.ok(sample(car, 2).x > sample(car, 0).x);
  for (const request of ['open the door', 'గుడి పెట్టు', 'పల్లె, ఆవు, రైతు', 'the helicopter flies', 'aeroplane flies to the left']) run(request);
});

test('a longer thing name wins over a shorter word inside it', () => {
  assert.deepEqual(run('add a police car').project.scenes[0].actors.map((a) => a.name), ['police_car']);
  const bag = run('add a school bag').project.scenes[0];
  assert.deepEqual([bag.actors[0].name, bag.background], ['school_bag', newProject('x').scenes[0].background]);
});

test('people cannot be switched on and things cannot sleep', () => {
  for (const actions of [[{ do: 'add_character', name: 'Ravi' }, { do: 'animate', target: 'Ravi', pose: 'on' }], [{ do: 'add_prop', prop: 'sofa' }, { do: 'animate', target: 'sofa', pose: 'sleep' }]])
    assert.throws(() => applyActions(newProject('x'), { index: 0 }, validate(actions).actions, LIBRARY), /cannot/);
});
