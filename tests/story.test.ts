import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newProject, sample, sampleCamera, size } from '../src/model.ts';
import { LIBRARY } from '../src/characters.ts';
import { validate } from '../src/ai/actions.ts';
import { applyActions } from '../src/ai/apply.ts';
import { understand } from '../src/ai/rules.ts';
import { systemPrompt } from '../src/ai/prompt.ts';
import { SOUNDS } from '../src/sounds.ts';
import { MODELS } from '../src/ai/models.ts';
import { askedLength, missingCast, compileStory, looksLikeStory, planPrompt, readPlan, readScene, scenePrompt, type Plan } from '../src/ai/story.ts';
import { checkDataset } from '../ai-training/scripts/check.ts';

const names = LIBRARY.map((c) => c.name);
const plan: Plan = {
  title: 'Veggie Friends', cast: ['Tomato', 'Brinjal'], music: 'funny tune',
  scenes: [{ summary: 'They meet', background: 'garden', seconds: 10 }, { summary: 'They play', background: 'park', seconds: 12 }],
};

test('every training example matches the app, and prompts fit the small model', () => {
  assert.deepEqual(checkDataset(), []);
});

test('a plan: names resolved, unknown characters kept to be made, lengths scaled to the asked length', () => {
  const reply = 'Sure! ```json\n{"title":"Friends","cast":["tomato","brinjal","Dinosaur Rex"],"music":"funny tune","scenes":[{"summary":"a","background":"garden","seconds":10},{"summary":"b","background":"Park","seconds":30},]}\n```';
  const { plan: p, errors } = readPlan(reply, LIBRARY, 80);
  assert.deepEqual(errors, []);
  assert.deepEqual(p!.cast, ['Tomato', 'Brinjal', 'Dinosaur Rex']);
  assert.deepEqual(missingCast(p!, LIBRARY), ['Dinosaur Rex']);
  assert.equal(p!.scenes[1].background, 'park');
  assert.deepEqual(p!.scenes.map((s) => s.seconds), [20, 60]);
});

test('a plan with a made-up background is sent back', () => {
  const { plan: p, errors } = readPlan('{"title":"x","cast":["Lion"],"scenes":[{"summary":"a","background":"volcano","seconds":10}]}', LIBRARY);
  assert.equal(p, undefined);
  assert.match(errors.join(), /volcano/);
});

test('a scene: bad poses and strangers are dropped, the rest kept', () => {
  const reply = '{"cast":[{"name":"Tomato","at":"left"}],"beats":[{"who":"Tomato","pose":"moonwalk","face":"happy","say":"Hi!"},{"who":"Ravi","pose":"jump"},{"who":"Brinjal","pose":"wave"}],"camera":{"zoom":9,"target":"Tomato"}}';
  const { scene, errors } = readScene(reply, plan, LIBRARY);
  assert.deepEqual(errors, []);
  assert.deepEqual(scene!.beats.map((b) => [b.who, b.pose, b.face]), [['Tomato', undefined, 'happy'], ['Brinjal', 'wave', undefined]]);
  assert.deepEqual(scene!.cast.map((c) => c.name), ['Tomato', 'Brinjal']);
  assert.equal(scene!.camera!.zoom, 4);
});

test('a whole story becomes scenes with characters, lines, music and a title, in one change', () => {
  const beats = [
    readScene('{"cast":[{"name":"Tomato","at":"left"},{"name":"Brinjal","at":"right"}],"beats":[{"who":"Tomato","pose":"walk","face":"happy","say":"Hello, my friend!"},{"who":"Brinjal","pose":"wave","face":"surprised","say":"Where are you going?"}]}', plan, LIBRARY).scene!,
    readScene('{"cast":["Tomato","Brinjal"],"beats":[{"who":"Brinjal","pose":"dance"},{"who":"Tomato","pose":"laugh","say":"Ha ha!"}],"pan":"right"}', plan, LIBRARY).scene!,
  ];
  const source = newProject('x'), before = JSON.stringify(source);
  const out = applyActions(source, { index: 0 }, compileStory(plan, beats, true), LIBRARY);
  assert.equal(JSON.stringify(source), before);
  const [one, two] = out.project.scenes;
  assert.equal(out.project.name, 'Veggie Friends');
  assert.equal(out.project.scenes.length, 2);
  assert.equal(one.background, 'garden');
  assert.equal(two.background, 'park');
  assert.equal(two.transition, 'fade');
  assert.deepEqual(one.actors.filter((a) => a.kind === 'person').map((a) => a.name), ['Tomato', 'Brinjal']);
  assert.ok(one.actors.some((a) => a.graphic === 'title' && a.text === 'Veggie Friends'));
  assert.deepEqual(out.speech.map((s) => s.text), ['Hello, my friend!', 'Where are you going?', 'Ha ha!']);
  assert.deepEqual(out.sounds.map((s) => s.name), ['funny tune', 'funny tune']);
  // Lines do not overlap: Brinjal speaks after Tomato has finished.
  assert.ok(out.speech[1].start >= out.speech[0].start + 1.8);
  const tomato = one.actors.find((a) => a.name === 'Tomato')!;
  assert.equal(sample(tomato, 1.5).pose, 'walk');
  assert.equal(sample(tomato, 3.2).pose, 'talk');
  // Directed camera: wide to start, in close on Tomato's line, wide again at the end.
  const wh = Object.values(size(out.project)) as [number, number];
  const line = out.speech.find((s) => s.text === 'Ha ha!')!;
  assert.equal(sampleCamera(two, 0, ...wh).zoom, 1);
  assert.ok(sampleCamera(two, line.start + 0.5, ...wh).zoom > 1.3);
  assert.equal(sampleCamera(two, two.duration, ...wh).zoom, 1);
});

test('a story after an existing scene is added after it, not over it', () => {
  const p = applyActions(newProject('x'), { index: 0 }, validate([{ do: 'add_character', name: 'Ravi' }]).actions, LIBRARY).project;
  const beats = plan.scenes.map(() => readScene('{"beats":[{"who":"Tomato","pose":"jump"}]}', plan, LIBRARY).scene!);
  const out = applyActions(p, { index: 0 }, compileStory(plan, beats, false), LIBRARY);
  assert.equal(out.project.scenes.length, 3);
  assert.equal(out.project.scenes[0].actors[0].name, 'Ravi');
});

test('story requests are recognised, with their length', () => {
  assert.ok(looksLikeStory('Create a 2-minute cartoon about a tomato and brinjal becoming friends'));
  assert.ok(!looksLikeStory('make the rabbit jump'));
  assert.equal(askedLength('Create a 2-minute cartoon'), 120);
  assert.equal(askedLength('a 45 second video'), 45);
  assert.equal(askedLength('a cartoon'), undefined);
});

test('camera pan from plain words; "add a pan" is still the kitchen pan', () => {
  const pan = understand('pan the camera to the left', names);
  assert.deepEqual(pan.unknown, []);
  assert.deepEqual(pan.actions, [{ do: 'pan', to: 'left' }]);
  assert.deepEqual(understand('add a pan', names).actions, [{ do: 'add_prop', prop: 'pan' }]);
  const out = applyActions(newProject('x'), { index: 0 }, validate(pan.actions).actions, LIBRARY);
  assert.ok(out.project.scenes[0].camera.length >= 2);
});

test('there are several built-in tunes, all made on the phone', () => {
  const tunes = Object.keys(SOUNDS).filter((k) => SOUNDS[k].track === 'music');
  assert.ok(tunes.length >= 4);
});

test('the small model is first, pinned and checked; the prompt is English', () => {
  const qwen = MODELS[0];
  assert.equal(qwen.id, 'qwen3-0.6b');
  assert.match(qwen.url!, /\/resolve\/[0-9a-f]{40}\//);
  assert.match(qwen.sha256!, /^[0-9a-f]{64}$/);
  assert.ok(qwen.maxTokens <= 1280 && qwen.small);
  const text = systemPrompt(names, 'add a lion', true);
  assert.match(text, /writes in English/);
  assert.doesNotMatch(text, /Telugu|[ఀ-౿]/);
  assert.ok(planPrompt('make a cartoon', names).system.length < 2600);
  assert.ok(scenePrompt(plan, 0).system.length < 2000);
});

test('the phone benchmark scores an answer by the steps it must contain', async () => {
  const { BENCH, scoreEdit } = await import('../src/ai/bench.ts');
  assert.equal(BENCH.filter((b) => b.task === 'edit').length, 30);
  const want = [{ do: 'add_character', name: 'Tomato' }, { do: 'animate', pose: 'jump' }];
  assert.ok(scoreEdit(want, validate([{ do: 'add_character', name: 'tomato' }, { do: 'animate', target: 'Tomato', pose: 'jump', times: 2 }]).actions));
  assert.ok(!scoreEdit(want, validate([{ do: 'add_character', name: 'Tomato' }]).actions));
  // Every expected step names a real action with real values.
  for (const b of BENCH) for (const step of b.expect ?? []) {
    const filled = { target: 'x', name: 'x', text: 'x', to: 'left', zoom: 2, by: 1.2, seconds: 5, part: 'shirt', value: 'red', pose: 'jump', face: 'happy', prop: 'car', background: 'park', kind: 'title', ...step };
    assert.deepEqual(validate([filled]).errors, [], `${b.id} ${JSON.stringify(step)}`);
  }
});

test('a missing character is made from its name, drawn from the app parts', async () => {
  const { designCharacter, readLook, cleanName } = await import('../src/ai/invent.ts');
  assert.equal(cleanName('the pink elephant!'), 'Pink Elephant');
  const pink = designCharacter('Pink Elephant');
  assert.ok(pink.known);
  assert.equal(pink.character.look.species, 'elephant');
  assert.equal(pink.character.look.skin, '#ff6b9d');
  const pirate = designCharacter('Pirate Captain').character.look;
  assert.equal(pirate.species, 'human');
  assert.equal(pirate.facialHair, 'beard');
  assert.equal(designCharacter('Grandma Owl').character.look.species, 'owl');
  assert.equal(designCharacter('Little Red Dinosaur').character.look.species, 'dragon');
  // The same name always gives the same character.
  assert.deepEqual(designCharacter('Blip').character, designCharacter('Blip').character);
  assert.equal(designCharacter('Blip').known, false);
  // A model's answer fills in a name with no known words; nonsense is refused.
  const blip = readLook('{"species":"alien","colour":"green","outfit":"hero","hat":"helmet","hairStyle":"bald","female":false,"size":"small"}', 'Blip')!;
  assert.equal(blip.look.species, 'alien');
  assert.equal(blip.look.outfit, 'hero');
  assert.equal(readLook('{"species":"spaceship"}', 'Blip'), undefined);
  // A story can use it straight away.
  const characters = [pink.character, ...LIBRARY];
  const p: Plan = { title: 'Dance', cast: ['Pink Elephant'], scenes: [{ summary: 'She dances', background: 'park', seconds: 8 }] };
  const beats = readScene('{"beats":[{"who":"Pink Elephant","pose":"dance","say":"Look at me!"}]}', p, characters).scene!;
  const out = applyActions(newProject('x'), { index: 0 }, compileStory(p, [beats], true), characters);
  assert.equal(out.project.scenes[0].actors.find((a) => a.kind === 'person')!.look!.species, 'elephant');
});

test('the helper works without a phone: simple requests, nothing saved until applied', async () => {
  const { makeBrain } = await import('../src/ai/brain.ts');
  const brain = makeBrain();
  const made = await brain.edit('add Ravi and make him wave', newProject('x'), 0, () => {});
  assert.deepEqual(made.actions.map((a) => a.do), ['add_character', 'animate']);
  assert.deepEqual(made.created, []);
  await assert.rejects(brain.story('make a cartoon about a cat', newProject('x'), 0, () => {}), /AI model/);
});

test('a long story (10 scenes of 8 beats) is not refused as too many steps', () => {
  const big: Plan = { title: 'Long', cast: ['Tomato', 'Brinjal'], scenes: Array.from({ length: 10 }, (_, i) => ({ summary: `Part ${i + 1}`, background: 'garden', seconds: 6 })) };
  const beats = JSON.stringify({ cast: [{ name: 'Tomato' }, { name: 'Brinjal' }], beats: Array.from({ length: 8 }, (_, i) => ({ who: i % 2 ? 'Brinjal' : 'Tomato', pose: 'dance', face: 'happy', say: 'La la la!' })), camera: { zoom: 1.5 }, pan: 'right' });
  const scenes = big.scenes.map(() => readScene(beats, big, LIBRARY).scene!);
  const actions = compileStory(big, scenes, true);
  assert.ok(actions.length > 60);
  const out = applyActions(newProject('x'), { index: 0 }, actions, LIBRARY);
  assert.equal(out.project.scenes.length, 10);
  // A single change is still kept small, and says how to make a story instead.
  assert.match(validate(Array.from({ length: 61 }, () => ({ do: 'play' }))).errors[0], /whole new cartoon/);
});

test('story requests are recognised however they are worded', () => {
  assert.ok(looksLikeStory('Create a 1-minute story about a pink elephant who learns to dance in a garden with a rabbit.'));
  assert.ok(looksLikeStory('A story about a lion and a mouse'));
  assert.ok(looksLikeStory('cartoon where a cat flies'));
  assert.ok(!looksLikeStory('make the elephant dance'));
  assert.ok(!looksLikeStory('add a scene at the beach'));
});
