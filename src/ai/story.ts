/**
 * A whole cartoon from one request. A small model cannot write a long story in one answer, so it works in steps:
 * 1. a short plan (title, cast, one line per scene), then
 * 2. the beats of each scene, one scene per answer.
 * This file checks both and turns them into ordinary actions. The model never writes project data.
 */
import { BACKGROUNDS } from '../draw.ts';
import { FACES, POSES } from '../model.ts';
import { SOUNDS } from '../sounds.ts';
import type { Character } from '../characters.ts';
import { PLACES, STORY_STEPS, validate, type Action } from './actions.ts';
import { findCharacter } from './words.ts';
import { mentioned } from './rules.ts';
import { cleanName } from './invent.ts';
import { STORIES, closest, shown } from './examples.ts';
import { findAction, suggestActions } from '../library/actions.ts';

export interface PlanScene { summary: string; background: string; seconds: number }
export interface Plan { title: string; cast: string[]; music?: string; scenes: PlanScene[] }
/** `action` is a library action, used when the pose is not one of the basic poses. */
export interface Beat { who: string; pose?: string; action?: string; face?: string; say?: string }
export interface SceneBeats { cast: { name: string; at?: string }[]; beats: Beat[]; camera?: { zoom: number; target?: string }; pan?: string }

export const TUNES = Object.keys(SOUNDS).filter((k) => SOUNDS[k].track === 'music');
const MAX_SCENES = 10, MAX_CAST = 4, MAX_BEATS = 8;
const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
const one = (v: unknown, list: readonly string[]) => list.find((x) => x === String(v ?? '').trim().toLowerCase());
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Words like "2-minute" or "90 seconds" in the request, as seconds. */
export function askedLength(request: string): number | undefined {
  const m = /(\d+(?:\.\d+)?)\s*-?\s*(minutes?|mins?|seconds?|secs?)\b/i.exec(request);
  if (!m) return undefined;
  const n = Number(m[1]) * (/^m/i.test(m[2]) ? 60 : 1);
  return clamp(Math.round(n), 10, 600);
}

/** Should this request make a whole cartoon rather than change the current scene? */
export const looksLikeStory = (request: string) =>
  (/\b(create|make|write|generate|tell)\b/i.test(request) && /\b(story|cartoon|video|animation|film|movie|episode)\b/i.test(request))
  || /\b(story|cartoon|film|movie|episode)\s+(about|where|of|in which)\b/i.test(request);

/** The first {...} in an answer, even inside code fences or after some words. */
function readObject(reply: string): { value?: any; error?: string } {
  const start = reply.indexOf('{'), end = reply.lastIndexOf('}');
  if (start < 0 || end < start) return { error: 'The answer had no JSON object.' };
  try { return { value: JSON.parse(reply.slice(start, end + 1).replace(/,\s*([\]}])/g, '$1')) }; }
  catch { return { error: 'The answer was not valid JSON.' }; }
}

/** Checks a plan. Unknown characters are dropped; scene lengths are stretched to the asked length. */
export function readPlan(reply: string, characters: Character[], length?: number): { plan?: Plan; errors: string[] } {
  const { value, error } = readObject(reply);
  if (error) return { errors: [error] };
  const errors: string[] = [];
  // Characters the app does not have are kept, so they can be made; see invent.ts.
  const cast = [...new Set((Array.isArray(value.cast) ? value.cast : []).map((n: unknown) => findCharacter(String(n), characters)?.name ?? cleanName(String(n ?? ''))).filter(Boolean) as string[])].slice(0, MAX_CAST);
  if (!cast.length) errors.push('"cast" must name at least one character.');
  const scenes: PlanScene[] = (Array.isArray(value.scenes) ? value.scenes : []).slice(0, MAX_SCENES).map((s: any, i: number) => {
    const background = one(s?.background, BACKGROUNDS);
    if (!background) errors.push(`Scene ${i + 1}: "${String(s?.background)}" is not a background.`);
    const summary = text(s?.summary, 160);
    if (!summary) errors.push(`Scene ${i + 1}: "summary" is missing.`);
    const seconds = Number(s?.seconds);
    return { summary: summary ?? '', background: background ?? 'plain', seconds: Number.isFinite(seconds) ? clamp(seconds, 4, 60) : 10 };
  });
  if (!scenes.length) errors.push('"scenes" must list at least one scene.');
  if (errors.length) return { errors };
  if (length) { // the model is poor at sums, so the lengths are scaled to what was asked
    const total = scenes.reduce((n, s) => n + s.seconds, 0), k = length / total;
    for (const s of scenes) s.seconds = clamp(Math.round(s.seconds * k), 4, 60);
  }
  return { plan: { title: text(value.title, 40) ?? 'My cartoon', cast, music: one(value.music, TUNES), scenes }, errors };
}

/** Cast members the app has no character for yet. */
export const missingCast = (plan: Plan, characters: Character[]) => plan.cast.filter((n) => !findCharacter(n, characters));

/** Checks one scene. Beats for unknown characters, and unknown poses or faces, are dropped. */
export function readScene(reply: string, plan: Plan, characters: Character[]): { scene?: SceneBeats; errors: string[] } {
  const { value, error } = readObject(reply);
  if (error) return { errors: [error] };
  const name = (n: unknown) => { const c = findCharacter(String(n ?? ''), characters)?.name; return c && plan.cast.includes(c) ? c : undefined; };
  const cast = (Array.isArray(value.cast) ? value.cast : []).flatMap((c: any) => {
    const n = name(typeof c === 'string' ? c : c?.name);
    return n ? [{ name: n, at: one(c?.at, PLACES) }] : [];
  }).filter((c: { name: string }, i: number, all: { name: string }[]) => all.findIndex((x) => x.name === c.name) === i).slice(0, MAX_CAST);
  const beats: Beat[] = (Array.isArray(value.beats) ? value.beats : []).slice(0, MAX_BEATS).flatMap((b: any) => {
    const who = name(b?.who);
    if (!who) return [];
    const pose = one(b.pose, POSES), action = pose ? undefined : findAction(b.pose)?.key;
    const beat: Beat = { who, pose, action, face: one(b.face, FACES), say: text(b.say, 160) };
    if (!beat.action) delete beat.action;
    return beat.pose || beat.action || beat.face || beat.say ? [beat] : [];
  });
  if (!beats.length) return { errors: ['"beats" must have at least one step for a character in the cast.'] };
  for (const b of beats) if (!cast.some((c: { name: string }) => c.name === b.who)) cast.push({ name: b.who, at: undefined });
  const zoom = Number(value.camera?.zoom);
  return {
    scene: {
      cast, beats,
      camera: Number.isFinite(zoom) && zoom > 1 ? { zoom: clamp(zoom, 1, 4), target: name(value.camera?.target) } : undefined,
      pan: one(value.pan, PLACES),
    },
    errors: [],
  };
}

/** About how long a line takes to say, before the real voice is made. */
const lineSeconds = (line: string) => Math.max(1.8, line.split(/\s+/).length * 0.45);
const tenth = (n: number) => Math.round(n * 10) / 10;

/**
 * The actions that build the cartoon. `reuseFirst`: the current scene is empty, so the first scene goes there
 * instead of after it.
 */
export function compileStory(plan: Plan, scenes: SceneBeats[], reuseFirst: boolean): Action[] {
  const out: Record<string, unknown>[] = [{ do: 'rename_project', name: plan.title }];
  plan.scenes.forEach((p, i) => {
    const s = scenes[i];
    if (!s) return;
    if (i === 0 && reuseFirst) out.push({ do: 'set_background', background: p.background }, { do: 'set_duration', seconds: p.seconds });
    else out.push({ do: 'new_scene', background: p.background, seconds: p.seconds, transition: 'fade' });
    if (i === 0) out.push({ do: 'text', kind: 'title', text: plan.title, start: 0, end: 3 });
    if (plan.music) out.push({ do: 'sound', name: plan.music });
    for (const c of s.cast) out.push({ do: 'add_character', name: c.name, ...(c.at ? { at: c.at } : {}) });
    let t = i === 0 ? 1 : 0.5;
    // One beat after another: the face changes, then the action, then the line (talking has its own pose).
    for (const b of s.beats) {
      const from = t;
      if (b.face) out.push({ do: 'set_face', target: b.who, face: b.face, start: t });
      if (b.pose && b.pose !== 'stand' && b.pose !== 'talk') { out.push({ do: 'animate', target: b.who, pose: b.pose, start: t, seconds: 2 }); t = tenth(t + 2); }
      else if (b.action) { out.push({ do: 'act', target: b.who, action: b.action, start: t, seconds: 2 }); t = tenth(t + 2); }
      if (b.say) { out.push({ do: 'say', target: b.who, text: b.say, start: t }); t = tenth(t + lineSeconds(b.say)); }
      if (t === from) t = tenth(t + 1);
    }
    if (s.camera) out.push({ do: 'camera', zoom: s.camera.zoom, start: Math.min(2, t), ...(s.camera.target ? { target: s.camera.target } : {}) });
    if (s.pan) out.push({ do: 'pan', to: s.pan, start: 0, seconds: Math.min(4, p.seconds) });
  });
  const { actions, errors } = validate(out, STORY_STEPS);
  if (errors.length) throw new Error(errors.join(' '));
  return actions;
}

// ----- what the model is told -----

/** Well-known characters to suggest, besides any the request names. */
const FAVOURITES = ['Bunny', 'Mimi Cat', 'Bruno Dog', 'Lion', 'Elephant', 'Monkey', 'Tomato', 'Brinjal', 'Mango', 'Arjun', 'Anu', 'Teacher Priya', 'King', 'Robot'];

export function planPrompt(request: string, all: string[]): { system: string; prompt: string } {
  const names = [...new Set([...mentioned(request, all).characters, ...FAVOURITES.filter((n) => all.includes(n))])].slice(0, 20);
  const length = askedLength(request) ?? 60;
  const example = closest(request, STORIES.filter((e) => e.task === 'story_plan'), 1).map(shown)[0];
  return {
    system: `You plan short cartoons. Reply with ONLY one JSON object, no other words:
{"title": text, "cast": [character names], "music": tune, "scenes": [{"summary": one short sentence, "background": background, "seconds": number}]}
Use 2 to ${MAX_CAST} characters and 3 to ${MAX_SCENES} scenes.
Character names (many more exist; use simple English names like Tiger, Carrot, Doctor; a new character is made for any other name): ${names.join(', ')}
background: ${BACKGROUNDS.join(', ')}
tune: ${TUNES.join(', ')}
Example:
${example}`,
    prompt: `Write the plan in English. Total length about ${length} seconds.\nRequest: ${request.slice(0, 400)}`,
  };
}

export function scenePrompt(plan: Plan, index: number): { system: string; prompt: string } {
  const p = plan.scenes[index];
  const ask = `Story: ${plan.title}. Scene ${index + 1} of ${plan.scenes.length}: ${p.summary} Background: ${p.background}. Length: ${p.seconds} seconds. Characters: ${plan.cast.join(', ')}.`;
  const example = closest(ask, STORIES.filter((e) => e.task === 'scene_beats'), 1).map(shown)[0];
  const more = suggestActions(p.summary, 8).map((a) => a.key);
  return {
    system: `You direct one scene of a cartoon. Reply with ONLY one JSON object, no other words:
{"cast": [{"name", "at"}], "beats": [{"who", "pose", "face", "say"}], "camera": {"zoom", "target"}, "pan": place}
"beats" happen in order: 2 to ${MAX_BEATS} short steps. "say" is a short funny line in English. "camera" and "pan" are optional.
pose: ${POSES.join(', ')}${more.length ? `, or an action such as: ${more.join(', ')}` : ''}
face: ${FACES.join(', ')}
at/pan: ${PLACES.join(', ')}
Example:
${example}`,
    prompt: ask,
  };
}
