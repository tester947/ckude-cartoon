/**
 * The AI helper's working parts, shared by the ✨ sheet in the editor and the full-screen chat:
 * understanding a request, making a whole cartoon, making missing characters, and carrying the result out.
 */
import { newClip, snap, uid, type Project } from '../model.ts';
import { LIBRARY, myCharacters, saveCharacter, type Character } from '../characters.ts';
import { SOUNDS } from '../sounds.ts';
import { decode } from '../audio.ts';
import { saveMedia } from '../store.ts';
import type { Action } from './actions.ts';
import { applyActions, type Outcome } from './apply.ts';
import { understand } from './rules.ts';
import { readReply, systemPrompt, userPrompt } from './prompt.ts';
import { localAi, onPhone, speak, type Status } from './engine.ts';
import { MODELS, type ModelInfo } from './models.ts';
import { findCharacter } from './words.ts';
import { designCharacter, lookPrompt, readLook } from './invent.ts';
import { ALL_ON, askedLength, compileStory, hasDialogue, keepEvents, literalStory, missingCast, mustShow, planPrompt, readPlan, readScene, scenePrompt, type Plan, type SceneBeats, type StoryOptions } from './story.ts';
import { everyday, readIntent } from './intent.ts';

/** Leaves out what the user switched off: sounds when audio is off, bubbles when captions are off, lines when both are. */
export function withOptions(actions: Action[], o: StoryOptions): { actions: Action[]; left: string[] } {
  const left: string[] = [];
  const kept = actions.flatMap((a): Action[] => {
    if (a.do === 'sound' && !o.audio) { left.push('sound'); return []; }
    if (a.do === 'say' && !hasDialogue(o)) { left.push('speech'); return []; }
    if (a.do === 'say' && !o.captions) return [{ ...a, bubble: false }];
    if (a.do === 'text' && !o.captions) { left.push('text'); return []; }
    return [a];
  });
  return { actions: kept, left: [...new Set(left)] };
}

export interface Understood {
  actions: Action[];
  /** Words that could not be understood, or why nothing was done. */
  note: string;
  /** Characters made for this request. They are saved to the user's characters only when it is applied. */
  created: Character[];
  story?: { plan: Plan; scenes: SceneBeats[] };
}
export type Tell = (message: string) => void;

const remember = (key: string, value?: string) => {
  try { if (value !== undefined) localStorage.setItem(key, value); return localStorage.getItem(key); } catch { return null; }
};

export function makeBrain() {
  let status: Status | undefined;
  const characters: Character[] = [...myCharacters(), ...LIBRARY];

  const usable = () => MODELS.filter((m) => status?.installed[m.id]);
  const chosen = (): ModelInfo | undefined => usable().find((m) => m.id === remember('ai-model')) ?? usable()[0];
  const refresh = async () => { if (onPhone) status = await localAi.status(); return status; };

  /** Asks the model, giving it one chance to correct an answer that cannot be used. */
  async function generate<T>(system: string, first: string, read: (reply: string) => { value?: T; errors: string[] }): Promise<T> {
    const model = chosen();
    if (!model) throw new Error('No AI model is installed.');
    let prompt = first, problem = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      const { text } = await localAi.generate({ id: model.id, system, prompt, maxTokens: model.maxTokens });
      const { value, errors } = read(text);
      if (value !== undefined && !errors.length) return value;
      problem = errors.join(' ');
      prompt = `${first}\nYour last answer was wrong: ${problem} Reply again with only the JSON.`;
    }
    throw new Error(`The model's answer could not be used. ${problem} Try saying it more simply.`);
  }

  /** Makes any character the names ask for that does not exist yet. */
  async function ensure(names: string[], tell: Tell): Promise<Character[]> {
    const created: Character[] = [];
    for (const name of new Set(names)) {
      if (findCharacter(name, characters)) continue;
      tell(`Making a new character: ${name}…`);
      let { character, known } = designCharacter(name);
      if (!known && chosen()) {
        const ask = lookPrompt(name);
        character = await generate(ask.system, ask.prompt, (reply) => {
          const c = readLook(reply, name);
          return { value: c, errors: c ? [] : ['Use a species from the list.'] };
        }).catch(() => character);
      }
      characters.unshift(character);
      created.push(character);
    }
    return created;
  }

  /** A change to the current scene: built-in rules first, then the model for anything they did not understand. */
  async function edit(request: string, project: Project, index: number, tell: Tell, o: StoryOptions = ALL_ON): Promise<Understood> {
    const scene = project.scenes[index];
    const names = characters.map((c) => c.name);
    const simple = understand(everyday(request), names, scene.actors.filter((a) => a.kind !== 'graphic').map((a) => a.name));
    let actions = simple.actions, note = '';
    if (simple.unknown.length) {
      await refresh();
      if (chosen()) {
        tell('Thinking on your phone… the first time can take a minute.');
        actions = await generate(systemPrompt(names, request, chosen()!.small), userPrompt(request, project, index), (reply) => {
          const { actions, errors } = readReply(reply);
          return { value: actions, errors };
        });
      } else {
        note = `Not understood: “${simple.unknown.join('”, “')}”. ${onPhone ? 'Download the AI model for free-form requests.' : 'Free-form requests need the AI model, which runs only in the Android app.'}`;
      }
    }
    const switched = withOptions(actions, o);
    if (switched.left.length) note = `${note} Left out (${switched.left.join(', ')}) because ${!o.audio && !o.captions ? 'audio and captions are' : !o.audio ? 'audio is' : 'captions are'} off.`.trim();
    actions = switched.actions;
    const created = await ensure(actions.filter((a) => a.do === 'add_character').map((a) => a.name!), tell);
    return { actions, note, created };
  }

  /**
   * A whole cartoon. When the request says plainly who does what ("Ravi drives a bike to school"), the story is built
   * straight from those words, with no model and nothing added. Otherwise the model plans it, held to the request:
   * only the characters it names, and every action it names shown.
   */
  async function story(request: string, project: Project, index: number, tell: Tell, o: StoryOptions = ALL_ON): Promise<Understood> {
    const intent = readIntent(request, characters.map((c) => c.name));
    const reuse = project.scenes[index].actors.length === 0;
    if (intent.complete) {
      tell('Building your story from your words…');
      const { plan, scenes } = literalStory(intent, request, o);
      if (plan.scenes.length) {
        const created = await ensure(missingCast(plan, characters), tell);
        return { actions: compileStory(plan, scenes, reuse, o), note: '', created, story: { plan, scenes } };
      }
    }
    await refresh();
    if (!chosen()) throw new Error(onPhone ? 'A whole cartoon needs the AI model. Download it first (Qwen3 0.6B is the small one).' : 'A whole cartoon needs the AI model, which runs only in the Android app.');
    tell('Planning the story on your phone… the first time can take a minute.');
    const ask = planPrompt(request, characters.map((c) => c.name), intent);
    const plan: Plan = await generate(ask.system, ask.prompt, (reply) => {
      const { plan, errors } = readPlan(reply, characters, askedLength(request), intent.characters);
      return { value: plan, errors };
    });
    const created = await ensure(missingCast(plan, characters), tell);
    const scenes: SceneBeats[] = [];
    for (let i = 0; i < plan.scenes.length; i++) {
      tell(`Writing scene ${i + 1} of ${plan.scenes.length}: ${plan.scenes[i].summary}`);
      const s = scenePrompt(plan, i, o, mustShow(intent, plan, i));
      scenes.push(await generate(s.system, s.prompt, (reply) => {
        const { scene, errors } = readScene(reply, plan, characters, o);
        return { value: scene, errors };
      }));
    }
    keepEvents(intent, plan, scenes);
    const actions = compileStory(plan, scenes, reuse, o);
    return { actions, note: '', created, story: { plan, scenes } };
  }

  /** What would happen, without changing anything. */
  const trial = (project: Project, at: { index: number; selected?: string }, actions: Action[]) => applyActions(project, at, actions, characters);

  /** Makes the voices and sounds, saves new characters, and returns the changed project. */
  async function carryOut(project: Project, at: { index: number; selected?: string }, made: Understood, withVoice: boolean, tell: Tell, o: StoryOptions = ALL_ON): Promise<{ outcome: Outcome; silent: string }> {
    withVoice = withVoice && o.audio;
    const voices = new Map<string, { id: string; seconds: number }>();
    let silent = '';
    const lines = trial(project, at, made.actions).speech.map((s) => s.text);
    if (onPhone && withVoice && lines.length) {
      tell('Making the voices…');
      for (const text of new Set(lines)) {
        try {
          const blob = await speak(text), seconds = (await decode(blob)).duration, id = uid();
          await saveMedia(id, blob);
          voices.set(text, { id, seconds });
        } catch (e) { silent = (e as Error).message; }
      }
    }
    const outcome = applyActions(project, at, made.actions, characters, new Map([...voices].map(([text, v]) => [text, v.seconds])));
    const clip = (sceneId: string, make: (limit: number) => ReturnType<typeof newClip>) => {
      const scene = outcome.project.scenes.find((s) => s.id === sceneId);
      if (scene) scene.clips.push(make(scene.duration));
    };
    for (const line of outcome.speech) {
      const v = voices.get(line.text);
      if (v) clip(line.sceneId, (limit) => newClip(v.id, 'Voice', 'voice', line.start, snap(Math.min(v.seconds, limit - line.start)), line.actorId));
    }
    for (const effect of o.audio ? outcome.sounds : []) {
      const sound = SOUNDS[effect.name], id = uid();
      await saveMedia(id, sound.make());
      clip(effect.sceneId, (limit) => newClip(id, effect.name, sound.track, effect.start,
        sound.track === 'music' ? limit - effect.start : sound.seconds, ''));
    }
    for (const c of made.created) saveCharacter(c);
    return { outcome, silent };
  }

  return {
    characters, refresh, usable, chosen, generate, edit, story, trial, carryOut,
    get status() { return status; },
    choose: (id: string) => remember('ai-model', id),
  };
}
export type Brain = ReturnType<typeof makeBrain>;
