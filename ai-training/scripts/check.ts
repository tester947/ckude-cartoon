/**
 * Checks every training example against the app's own rules, so the dataset can never drift from the app.
 * Run: npm run ai:check   (Node 22 or newer, no other installs)
 */
import { newProject } from '../../src/model.ts';
import { LIBRARY } from '../../src/characters.ts';
import { validate } from '../../src/ai/actions.ts';
import { applyActions } from '../../src/ai/apply.ts';
import { systemPrompt } from '../../src/ai/prompt.ts';
import { compileStory, planPrompt, readPlan, readScene, scenePrompt, type Plan } from '../../src/ai/story.ts';
import { EDITS, STORIES, type Example } from '../../src/ai/examples.ts';
import { MODELS } from '../../src/ai/models.ts';

/** A rough count: English text is about 3.5 characters a token, JSON a little less. */
export const tokens = (text: string) => Math.ceil(text.length / 3.2);
/** Room left for the answer in the smallest model. */
export const ANSWER_ROOM = 380;

export function checkDataset(): string[] {
  const problems: string[] = [];
  const names = LIBRARY.map((c) => c.name);
  const seen = new Set<string>();
  const all: Example[] = [...EDITS, ...STORIES];
  for (const e of all) {
    const where = `${e.id ?? '(no id)'}:`;
    if (!e.id || seen.has(e.id)) problems.push(`${where} missing or repeated id`);
    seen.add(e.id);
    if (typeof e.prompt !== 'string' || !e.prompt.trim()) problems.push(`${where} missing prompt`);
    if (/[^\x00-\x7f“”‘’—–…]/.test(e.prompt)) problems.push(`${where} prompt is not English text`);
    try {
      if (e.task === 'edit') {
        const { actions, errors } = validate(e.target);
        if (errors.length) { problems.push(`${where} ${errors.join(' ')}`); continue; }
        const project = newProject('check');
        const setup = [...(e.scene?.characters ?? []).map((name) => ({ do: 'add_character', name })), ...(e.scene?.props ?? []).map((prop) => ({ do: 'add_prop', prop }))];
        const ready = applyActions(project, { index: 0 }, validate(setup).actions, LIBRARY).project;
        applyActions(ready, { index: 0 }, actions, LIBRARY);
      } else if (e.task === 'story_plan') {
        const { plan, errors } = readPlan(JSON.stringify(e.target), LIBRARY);
        if (!plan) { problems.push(`${where} ${errors.join(' ')}`); continue; }
        if (plan.cast.length !== (e.target as Plan).cast.length) problems.push(`${where} a cast name is not a known character`);
      } else if (e.task === 'scene_beats') {
        const cast = /Characters: ([^.]+)\./.exec(e.prompt)?.[1].split(', ') ?? [];
        const plan: Plan = { title: 'check', cast, scenes: [{ summary: 'check', background: 'park', seconds: 10 }] };
        const { scene, errors } = readScene(JSON.stringify(e.target), plan, LIBRARY);
        if (!scene) { problems.push(`${where} ${errors.join(' ')}`); continue; }
        const given = (e.target as { beats: unknown[] }).beats.length;
        if (scene.beats.length !== given) problems.push(`${where} ${given - scene.beats.length} beat(s) use an unknown pose, face or character`);
        const actions = compileStory(plan, [scene], true);
        applyActions(newProject('check'), { index: 0 }, actions, LIBRARY);
      } else problems.push(`${where} unknown task "${e.task}"`);
    } catch (err) {
      problems.push(`${where} ${(err as Error).message}`);
    }
  }
  // Every prompt must leave room for the answer in the smallest model.
  const small = Math.min(...MODELS.filter((m) => m.small).map((m) => m.maxTokens));
  const plan: Plan = { title: 'The Great Vegetable Friendship', cast: ['Tomato', 'Brinjal'], scenes: [{ summary: 'Brinjal appears and surprises Tomato in the garden', background: 'garden', seconds: 15 }] };
  const prompts = {
    edit: systemPrompt(names, 'Add a tomato in the garden and make it wave', true) + 'Now: scene 1 of 1, 10s, background park, contains: Tomato, Brinjal.\nRequest: make the tomato jump and say hello',
    plan: Object.values(planPrompt('Create a 2-minute funny cartoon about a tomato and brinjal becoming friends', names)).join('\n'),
    scene: Object.values(scenePrompt(plan, 0)).join('\n'),
  };
  for (const [kind, text] of Object.entries(prompts)) {
    if (tokens(text) + ANSWER_ROOM > small) problems.push(`The ${kind} prompt is about ${tokens(text)} tokens; with ${ANSWER_ROOM} for the answer it does not fit in ${small}.`);
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const problems = checkDataset();
  console.log(`${EDITS.length} edit examples, ${STORIES.length} story examples.`);
  for (const p of problems) console.log(`✗ ${p}`);
  if (problems.length) process.exit(1);
  console.log('✓ All examples match the app.');
}
