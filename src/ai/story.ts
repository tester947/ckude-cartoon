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
import { findAction, suggestActions, type LibraryAction } from '../library/actions.ts';
import { motionOf } from '../motions.ts';
import type { Intent, StoryEvent } from './intent.ts';

export interface PlanScene { summary: string; background: string; seconds: number }
export interface Plan { title: string; cast: string[]; music?: string; scenes: PlanScene[] }
/** `action` is a library action, used when the pose is not one of the basic poses. */
export interface Beat {
  who: string; pose?: string; action?: string; face?: string; say?: string;
  /** Where on the stage the action ends, for actions that travel (riding, walking). */
  to?: string;
  seconds?: number;
  /** Starts with the beat before it instead of after it (two characters playing together). */
  together?: boolean;
}
export interface SceneBeats { cast: { name: string; at?: string }[]; beats: Beat[]; camera?: { zoom: number; target?: string }; pan?: string }

export const TUNES = Object.keys(SOUNDS).filter((k) => SOUNDS[k].track === 'music');

/** What the user switched on in the chat. Audio: voices, music and sound effects. Captions: speech bubbles and titles. */
export interface StoryOptions { audio: boolean; captions: boolean }
export const ALL_ON: StoryOptions = { audio: true, captions: true };
/** With both off there is nobody to hear or read a line, so the story is told with actions alone. */
export const hasDialogue = (o: StoryOptions) => o.audio || o.captions;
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
export function readPlan(reply: string, characters: Character[], length?: number,
  /** The characters the request names. When given, the cast is exactly these: the model may not add its own. */
  only: string[] = []): { plan?: Plan; errors: string[] } {
  const { value, error } = readObject(reply);
  if (error) return { errors: [error] };
  const errors: string[] = [];
  // Characters the app does not have are kept, so they can be made; see invent.ts.
  let cast = [...new Set((Array.isArray(value.cast) ? value.cast : []).map((n: unknown) => findCharacter(String(n), characters)?.name ?? cleanName(String(n ?? ''))).filter(Boolean) as string[])].slice(0, MAX_CAST);
  if (only.length) cast = only.slice(0, MAX_CAST);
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
export function readScene(reply: string, plan: Plan, characters: Character[], o: StoryOptions = ALL_ON): { scene?: SceneBeats; errors: string[] } {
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
    const beat: Beat = { who, pose, action, face: one(b.face, FACES), say: hasDialogue(o) ? text(b.say, 160) : undefined };
    if (!beat.action) delete beat.action;
    if (!beat.say) delete beat.say;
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
/** Faces strong enough for a close-up. */
const BIG_FEELINGS = new Set(['surprised', 'crying', 'angry', 'worried', 'laughing']);
const SIDE: Record<string, number> = { off_left: -1, left: 0.22, center: 0.5, right: 0.78, off_right: 1.2 };
/** Whether a library action moves across the stage, or is a ride that should. */
const travels = (a: LibraryAction) => a.travels || motionOf(a.motion)?.needs === 'rider';

/**
 * The actions that build the cartoon. `reuseFirst`: the current scene is empty, so the first scene goes there
 * instead of after it.
 *
 * The camera is directed here, not by the model: each scene opens on a wide shot, moving characters are followed,
 * the camera moves in on whoever speaks or has a big feeling, and goes back to wide when the action needs room.
 */
export function compileStory(plan: Plan, scenes: SceneBeats[], reuseFirst: boolean, o: StoryOptions = ALL_ON): Action[] {
  const out: Record<string, unknown>[] = [{ do: 'rename_project', name: plan.title }];
  const talk = hasDialogue(o);
  plan.scenes.forEach((p, i) => {
    const s = scenes[i];
    if (!s) return;
    if (i === 0 && reuseFirst) out.push({ do: 'set_background', background: p.background }, { do: 'set_duration', seconds: p.seconds });
    else out.push({ do: 'new_scene', background: p.background, seconds: p.seconds, transition: 'fade' });
    if (i === 0 && o.captions) out.push({ do: 'text', kind: 'title', text: plan.title, start: 0, end: 3 });
    if (plan.music && o.audio) out.push({ do: 'sound', name: plan.music });
    // Staging: where everyone stands. Two characters who stay put face each other.
    const where = new Map<string, string>();
    for (const c of s.cast) {
      out.push({ do: 'add_character', name: c.name, ...(c.at ? { at: c.at } : {}) });
      if (c.at) where.set(c.name, c.at);
    }
    const moves = (name: string) => s.beats.some((b) => b.who === name && (b.to || (b.action && travels(findAction(b.action)!))));
    if (s.cast.length > 1) for (const c of s.cast) if ((c.at === 'right' || c.at === 'off_right') && !moves(c.name)) out.push({ do: 'flip', target: c.name });

    let t = i === 0 && o.captions ? 1 : 0.5;
    let shot = 'wide';
    const frame = (next: string, start: number, target?: string, zoom = 1) => {
      if (next === shot) return;
      shot = next;
      out.push({ do: 'camera', zoom, start: tenth(start), ...(target ? { target } : {}) });
    };
    if (i === 0 && reuseFirst) out.push({ do: 'camera', zoom: 1, start: 0 }); // an earlier zoom must not carry over
    // One beat after another: the face changes, then the action, then the line (talking has its own pose).
    let began = t, ended = t;
    for (const b of s.beats) {
      if (b.together) t = began; else { t = Math.max(t, ended); began = t; }
      const from = t;
      if (b.face) out.push({ do: 'set_face', target: b.who, face: b.face, start: t });
      if (b.face && BIG_FEELINGS.has(b.face) && !b.action && (!b.pose || b.pose === 'stand')) frame(`close ${b.who}`, t, b.who, 1.8);
      const entry = b.action ? findAction(b.action) : undefined;
      if (entry) {
        const moving = travels(entry);
        // Something that travels goes somewhere: to the place asked, or across to the other side.
        const here = where.get(b.who) ?? 'center';
        const to = b.to ?? (moving ? ((SIDE[here] ?? 0.5) < 0.5 ? 'right' : 'left') : undefined);
        const seconds = b.seconds ?? (moving ? 4 : talk ? 2 : 3);
        if (moving) {
          frame('wide', t); // room to see the journey
          const a0 = SIDE[here] ?? 0.5, a1 = SIDE[to ?? here] ?? 0.5;
          if (to?.startsWith('off') && Math.abs(a1 - a0) >= 1 && s.cast.length === 1) {
            // Across the whole stage: the camera follows the rider.
            shot = `follow ${b.who}`;
            out.push({ do: 'camera', zoom: 1.4, start: tenth(t), target: b.who }, { do: 'pan', to: a1 > a0 ? 'right' : 'left', start: tenth(t), seconds });
          }
        } else if (s.cast.length > 1 && !b.say) frame('wide', t);
        out.push({ do: 'act', target: b.who, action: entry.key, start: t, seconds, ...(to ? { to } : {}) });
        if (to) where.set(b.who, to);
        t = tenth(t + seconds);
      } else if (b.pose && b.pose !== 'talk') {
        const seconds = b.seconds ?? (b.pose === 'stand' ? 1 : 2);
        out.push({ do: 'animate', target: b.who, pose: b.pose, start: t, seconds });
        t = tenth(t + seconds);
      }
      if (b.say && talk) {
        // Who is speaking is shown close; a second speaker gets their own shot.
        if (s.cast.length > 1 || s.beats.filter((x) => x.say).length > 1) frame(`speaker ${b.who}`, t, b.who, 1.5);
        out.push({ do: 'say', target: b.who, text: b.say, start: t, ...(o.captions ? {} : { bubble: false }) });
        t = tenth(t + lineSeconds(b.say));
      }
      if (t === from) t = tenth(t + 1);
      t = tenth(t + 0.3); // a breath between beats
      ended = Math.max(ended, t);
    }
    t = Math.max(t, ended);
    // The model's own camera wishes are used only when the scene needed no directing.
    if (shot === 'wide' && s.camera) out.push({ do: 'camera', zoom: s.camera.zoom, start: Math.min(2, t), ...(s.camera.target ? { target: s.camera.target } : {}) });
    if (shot === 'wide' && s.pan) out.push({ do: 'pan', to: s.pan, start: 0, seconds: Math.min(4, p.seconds) });
    else if (shot !== 'wide' && !shot.startsWith('follow')) frame('wide', t); // end on the whole picture
  });
  const { actions, errors } = validate(out, STORY_STEPS);
  if (errors.length) throw new Error(errors.join(' '));
  return actions;
}

// ----- a story straight from the user's words -----

/** Where an action most likely happens, when the request does not say. */
const USUAL_PLACE: Record<string, string> = {
  school: 'school', food: 'kitchen', home: 'room', personal: 'bedroom', sports: 'park', outdoor: 'park', animals: 'forest', vehicles: 'city',
  health: 'hospital', work: 'city', festivals: 'village', music: 'room', produce: 'garden', fantasy: 'forest',
};
const titleCase = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 40).replace(/(^|\s)([a-z])/g, (_, sp, c) => sp + c.toUpperCase())
  .replace(/\s(A|An|The|To|In|On|At|Of|And|With|For)\b/g, (m) => m.toLowerCase());
const SPOTS = [['center'], ['left', 'right'], ['left', 'center', 'right'], ['left', 'center', 'right', 'off_right']];

/**
 * The whole story built from the request itself, when every part of it was understood. Nothing is added that was not
 * asked for, apart from what film grammar needs: a journey "to school" is shown on the way, then arriving.
 */
export function literalStory(intent: Intent, request: string, o: StoryOptions = ALL_ON): { plan: Plan; scenes: SceneBeats[] } {
  const plan: Plan = { title: titleCase(intent.events.length > 1 ? intent.events[0].text : intent.core) || 'My cartoon', cast: intent.characters.slice(0, MAX_CAST), scenes: [] };
  if (o.audio) plan.music = /funny|comedy|silly|joke/i.test(request) ? 'funny tune' : /adventure|brave|fight|race|chase/i.test(request) ? 'adventure tune' : /sleep|calm|night|peace/i.test(request) ? 'calm tune' : 'happy tune';
  const scenes: SceneBeats[] = [];
  const open = (summary: string, background: string) => {
    plan.scenes.push({ summary: summary.slice(0, 160), background, seconds: 4 });
    scenes.push({ cast: [], beats: [] });
    return scenes.length - 1;
  };
  const join = (i: number, who: string[]) => {
    const { cast, beats } = scenes[i];
    for (const name of who) if (!cast.some((c) => c.name === name)) cast.push({ name });
    // Everyone gets their own spot: those who rode in stop at theirs, the rest stand at the others.
    const spots = [...(SPOTS[Math.min(cast.length, 4) - 1] ?? [])];
    for (const c of cast) {
      const arrive = beats.filter((b) => b.who === c.name && b.to && !b.to.startsWith('off')).pop();
      const spot = spots.shift();
      if (arrive) arrive.to = spot; else c.at = spot;
    }
  };
  let current = -1;
  for (const ev of intent.events) {
    const who = ev.who.filter((n) => plan.cast.includes(n));
    if (!who.length) continue;
    const a = ev.action;
    if (ev.to && (!a || travels(a))) {
      const action = a ?? findAction('walking')!;
      // On the way: the whole journey, left to right.
      const road = ev.place && ev.place !== ev.to ? ev.place : ev.to === 'city' ? 'village' : 'city';
      const way = open(capital(ev.text), road);
      scenes[way].cast = who.map((name) => ({ name, at: 'off_left' }));
      for (const name of who) scenes[way].beats.push({ who: name, action: action.key, to: 'off_right', seconds: 5 });
      // Arriving: in from the side, stop in the middle, get off.
      current = open(`${who.join(' and ')} reach${who.length > 1 ? '' : 'es'} the ${ev.to}`, ev.to);
      scenes[current].cast = who.map((name) => ({ name, at: 'off_left' }));
      who.forEach((name, k) => scenes[current].beats.push({ who: name, action: action.key, to: who.length > 1 ? (k ? 'right' : 'left') : 'center', seconds: 3 }));
      for (const name of who) scenes[current].beats.push({ who: name, pose: 'stand' });
      if (ev.say) scenes[current].beats.push({ who: who[0], say: ev.say });
      continue;
    }
    const background = ev.place ?? (current >= 0 ? plan.scenes[current].background : undefined) ?? (a ? USUAL_PLACE[a.category] : undefined) ?? 'park';
    if (current < 0 || plan.scenes[current].background !== background) current = open(capital(ev.text), background);
    else plan.scenes[current].summary = `${plan.scenes[current].summary}, then ${ev.text}`.slice(0, 160);
    join(current, who);
    // Everyone named does it at the same time.
    if (a) who.forEach((name, k) => scenes[current].beats.push({ who: name, action: a.key, seconds: Math.max(3, a.seconds), ...(k ? { together: true } : {}) }));
    if (ev.say) scenes[current].beats.push({ who: who[0], say: ev.say });
  }
  // Each scene lasts as long as its beats, with a moment to take in the end.
  scenes.forEach((s, i) => {
    const busy = s.beats.reduce((n, b) => n + (b.together ? 0 : (b.seconds ?? (b.pose === 'stand' ? 1 : 2)) + (b.say ? lineSeconds(b.say) : 0) + 0.3), i === 0 && o.captions ? 1 : 0.5);
    plan.scenes[i].seconds = clamp(Math.ceil(busy + 1), 4, 60);
  });
  return { plan, scenes };
}
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Makes sure the model's scenes show every action the request named. "Ravi drives a bike" must have Ravi riding,
 * not just talking about it: a missing action is put at the start of the scene that best matches it.
 */
export function keepEvents(intent: Intent, plan: Plan, scenes: SceneBeats[]): void {
  for (const ev of intent.events) {
    const a = ev.action, who = ev.who.find((n) => plan.cast.includes(n));
    if (!a || !who) continue;
    if (scenes.some((s) => s.beats.some((b) => b.action === a.key || (b.who === who && b.pose === a.motion)))) continue;
    const words = new Set(ev.text.toLowerCase().split(/\W+/).filter((w) => w.length > 2));
    let best = 0, score = -1;
    plan.scenes.forEach((p, i) => {
      const n = p.summary.toLowerCase().split(/\W+/).filter((w) => words.has(w)).length + (ev.to === p.background || ev.place === p.background ? 2 : 0);
      if (n > score) { score = n; best = i; }
    });
    const s = scenes[best];
    if (!s) continue;
    if (!s.cast.some((c) => c.name === who)) s.cast.push({ name: who, at: travels(a) ? 'off_left' : undefined });
    s.beats.unshift({ who, action: a.key, ...(travels(a) ? { to: 'right' } : {}) });
    s.beats = s.beats.slice(0, MAX_BEATS);
  }
}
/** What each scene must show, from the request, for the scene prompt. */
export function mustShow(intent: Intent | undefined, plan: Plan, index: number): string[] {
  if (!intent) return [];
  const summary = plan.scenes[index].summary.toLowerCase();
  return intent.events.filter((e) => e.action && e.who.some((n) => summary.includes(n.toLowerCase()))
    && e.text.toLowerCase().split(/\W+/).some((w) => w.length > 3 && summary.includes(w)))
    .map((e) => `${e.who.join(' and ')}: ${e.action!.key}${e.props.length ? ` (with the ${e.props.join(', ')})` : ''}`);
}

// ----- what the model is told -----

/** Well-known characters to suggest, besides any the request names. */
const FAVOURITES = ['Bunny', 'Mimi Cat', 'Bruno Dog', 'Lion', 'Elephant', 'Monkey', 'Tomato', 'Brinjal', 'Mango', 'Arjun', 'Anu', 'Teacher Priya', 'King', 'Robot'];

export function planPrompt(request: string, all: string[], intent?: Intent): { system: string; prompt: string } {
  const named = intent?.characters ?? [];
  const names = [...new Set([...named, ...mentioned(request, all).characters, ...(named.length ? [] : FAVOURITES.filter((n) => all.includes(n)))])].slice(0, 20);
  const length = askedLength(request) ?? 60;
  const example = closest(request, STORIES.filter((e) => e.task === 'story_plan'), 1).map(shown)[0];
  return {
    system: `You plan short cartoons. Reply with ONLY one JSON object, no other words:
{"title": text, "cast": [character names], "music": tune, "scenes": [{"summary": one short sentence, "background": background, "seconds": number}]}
Rules: tell ONLY the story in the request. Keep its characters, places and events, in the same order. Do not add new characters or new events.
${named.length ? `cast: exactly ${named.join(', ')}` : `Use 1 to ${MAX_CAST} characters.`}
Use 1 to ${MAX_SCENES} scenes, only as many as the request needs. Each summary says who does what, with an action verb.
Character names (many more exist; use simple English names like Tiger, Carrot, Doctor; a new character is made for any other name): ${names.join(', ')}
background: ${BACKGROUNDS.join(', ')}
tune: ${TUNES.join(', ')}
Example:
${example}`,
    prompt: `Write the plan in English. Total length about ${length} seconds.\nRequest: ${request.slice(0, 400)}`,
  };
}

export function scenePrompt(plan: Plan, index: number, o: StoryOptions = ALL_ON, must: string[] = []): { system: string; prompt: string } {
  const p = plan.scenes[index];
  const ask = `Story: ${plan.title}. Scene ${index + 1} of ${plan.scenes.length}: ${p.summary} Background: ${p.background}. Length: ${p.seconds} seconds. Characters: ${plan.cast.join(', ')}.${must.length ? ` Must show: ${must.join('; ')}.` : ''}`;
  const talk = hasDialogue(o);
  const example = closest(`${ask}${talk ? '' : ' no talking'}`, STORIES.filter((e) => e.task === 'scene_beats' && (talk || !/"say"/.test(JSON.stringify(e.target)))), 1).map(shown)[0];
  const more = suggestActions(`${p.summary} ${must.join(' ')}`, 8).map((a) => a.key);
  return {
    system: `You direct one scene of a cartoon. Reply with ONLY one JSON object, no other words:
{"cast": [{"name", "at"}], "beats": [{"who", "pose", "face"${talk ? ', "say"' : ''}}]}
"beats" happen in order: 2 to ${MAX_BEATS} short steps. Show the summary with actions: the characters DO what it says, they do not talk about it.
${talk ? '"say" is optional: a short line in English, at most one or two in a scene.' : 'No talking at all: tell it with actions and faces only.'}
pose: ${POSES.join(', ')}${more.length ? `, or an action such as: ${more.join(', ')}` : ''}
face: ${FACES.join(', ')}
at: ${PLACES.join(', ')}
Example:
${example}`,
    prompt: ask,
  };
}
