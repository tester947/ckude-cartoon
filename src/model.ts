import { SPECIES_IDS } from './species.ts';
import type { MotionId } from './motions.ts';

export const FORMATS = { '9:16': [720, 1280], '16:9': [1280, 720], '1:1': [720, 720] } as const;
export type Format = keyof typeof FORMATS;
export const size = (p: { format: Format }) => ({ w: FORMATS[p.format][0], h: FORMATS[p.format][1] });

export const POSES = ['stand', 'talk', 'blink', 'wave', 'point', 'shrug', 'laugh', 'nod', 'turn', 'walk', 'run', 'sit', 'jump', 'cheer', 'gasp', 'dance', 'clap', 'eat', 'sleep', 'fly', 'swim', 'fall', 'spin', 'shake', 'bounce', 'on'] as const;
/** What things (not people) can do. 'on' opens, switches on or rings. */
export const THING_POSES: readonly string[] = ['stand', 'on', 'spin', 'shake', 'bounce'];
/** The poses shown in the editor, or any motion from the action library. */
export type Pose = (typeof POSES)[number] | MotionId;
export const FACES = ['neutral', 'happy', 'sad', 'angry', 'surprised', 'worried', 'confused', 'crying', 'laughing'] as const;
export type Face = (typeof FACES)[number];
export const EASES = ['linear', 'ease', 'hold'] as const;
export type Ease = (typeof EASES)[number];
export const TRANSITIONS = ['cut', 'fade', 'dip', 'slide'] as const;
export type Transition = (typeof TRANSITIONS)[number];
export const TRANSITION_SECONDS = 0.6;

/** Extra angles (radians) added on top of the pose. Positive arm and leg values swing outwards. */
export interface Joints { armL: number; armR: number; elbowL: number; elbowR: number; legL: number; legR: number; kneeL: number; kneeR: number; head: number; lean: number }
export const noJoints = (): Joints => ({ armL: 0, armR: 0, elbowL: 0, elbowR: 0, legL: 0, legR: 0, kneeL: 0, kneeR: 0, head: 0, lean: 0 });

/** The choices for each part of a character. The order here is the order shown in the studio. */
export const PARTS = {
  species: SPECIES_IDS,
  face: ['round', 'oval', 'square', 'heart', 'long'],
  eyes: ['round', 'oval', 'big', 'small', 'lashes'],
  brows: ['normal', 'thick', 'thin', 'curved', 'straight'],
  nose: ['small', 'round', 'pointed', 'button', 'wide'],
  mouth: ['smile', 'simple', 'lips', 'teeth', 'tiny'],
  hairStyle: ['short', 'side', 'spiky', 'curly', 'long', 'ponytail', 'pigtails', 'bun', 'afro', 'bald'],
  facialHair: ['none', 'mustache', 'beard'],
  outfit: ['shirt', 'tshirt', 'hoodie', 'dress', 'kurta', 'suit', 'coat', 'uniform', 'hero', 'sari', 'robe', 'cape'],
  bottom: ['pants', 'shorts', 'skirt', 'dhoti'],
  shoes: ['shoes', 'sneakers', 'boots', 'sandals'],
  glasses: ['none', 'round', 'square', 'sun'],
  hat: ['none', 'cap', 'hat', 'crown', 'police', 'nurse', 'bow', 'chef', 'helmet', 'hardhat', 'witch', 'turban', 'hijab'],
  earrings: ['none', 'studs', 'hoops'],
} as const;
export type Part = keyof typeof PARTS;
type Choice<K extends Part> = (typeof PARTS)[K][number];

/** Only the first six fields existed in the first version, so everything else is optional. */
export type Look = { [K in Exclude<Part, 'hairStyle' | 'outfit'>]?: Choice<K> } & {
  skin: string; hair: string; shirt: string; pants: string;
  hairStyle: Choice<'hairStyle'>; outfit: Choice<'outfit'>;
  iris?: string; shoeColor?: string; height?: number; build?: number; head?: number;
  /** 'stick' draws thin stick limbs instead of a cartoon body. */
  style?: 'stick';
  /** How far the user has moved or resized the eyes, nose and lips. Absent means untouched. */
  adjust?: Partial<Record<Feature, Adjust>>;
};
export type Feature = 'eyes' | 'nose' | 'mouth';
export interface Adjust { x: number; y: number; size: number; gap: number }
export const FEATURE_CENTRE: Record<Feature, [number, number]> = { eyes: [0, -345], nose: [0, -317], mouth: [0, -290] };
export const adjustOf = (look: Look, part: Feature): Adjust => look.adjust?.[part] ?? { x: 0, y: 0, size: 1, gap: 0 };
/** Moves or resizes one feature, kept within the face. */
export function adjustFace(look: Look, part: Feature, by: Partial<Adjust>): Look {
  const a = adjustOf(look, part);
  const next = {
    x: clamp(a.x + (by.x ?? 0), -28, 28), y: clamp(a.y + (by.y ?? 0), -32, 32),
    size: clamp(a.size * (by.size ?? 1), 0.6, 1.7), gap: clamp(a.gap + (by.gap ?? 0), -14, 22),
  };
  return { ...look, adjust: { ...look.adjust, [part]: next } };
}
/** A character's face with a moment's movement added. */
export const posedLook = (look: Look, moves: Look['adjust'] = {}): Look =>
  (Object.entries(moves) as [Feature, Adjust][]).reduce((l, [part, by]) => adjustFace(l, part, by), look);
/** Sideways and up-down size of a body. */
export const bodyScale = (look?: Look): [number, number] => [(look?.build ?? 1) * (look?.height ?? 1), look?.height ?? 1];
export interface Key {
  t: number; x: number; y: number; scale: number; rot: number; pose: Pose; flip: boolean;
  face?: Face; joints?: Joints; ease?: Ease;
  /** Eye, nose and lip movement at this moment, on top of the character's own face. */
  adjust?: Look['adjust'];
}
export type FullKey = Required<Key>;
export interface Actor {
  id: string; kind: 'person' | 'prop' | 'graphic'; name: string;
  look?: Look; prop?: string; graphic?: string; image?: string; text?: string; color?: string;
  hidden?: boolean; locked?: boolean; from?: number; to?: number; keys: Key[];
}
export interface Clip {
  id: string; media: string; name: string; track: 'voice' | 'music' | 'effect'; actorId: string;
  /** Voice changer: a preset name and extra pitch in semitones. */
  voice?: string; pitch?: number;
  start: number; offset: number; duration: number; gain: number; fade: number; muted: boolean; lipSync: boolean;
}
export interface CamKey { t: number; x: number; y: number; zoom: number }
export interface Scene {
  id: string; name: string; duration: number; background: string; fit: 'fill' | 'fit';
  transition: Transition; shake: boolean; actors: Actor[]; clips: Clip[]; camera: CamKey[];
}
export interface Project { version: 2; id: string; name: string; updated: number; format: Format; fps: 24 | 30; scenes: Scene[] }

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const snap = (t: number) => Math.round(t * 10) / 10;
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function newScene(name: string, background = 'park'): Scene {
  return { id: uid(), name, duration: 10, background, fit: 'fill', transition: 'cut', shake: false, actors: [], clips: [], camera: [] };
}
export function newProject(name: string, format: Format = '9:16', fps: 24 | 30 = 30): Project {
  return { version: 2, id: uid(), name, updated: Date.now(), format, fps, scenes: [newScene('Scene 1')] };
}

/** Projects saved by the first version had one unnamed scene. Returns them in the current shape. */
export function migrate(old: any): Project {
  if (old.version === 2) return old;
  const scene = newScene('Scene 1', old.background);
  scene.duration = old.duration;
  scene.actors = old.actors;
  scene.clips = old.voices.map((v: any) => newClip(v.id, 'Recording', 'voice', v.start, v.duration, v.actorId));
  return { version: 2, id: old.id, name: old.name, updated: old.updated, format: '9:16', fps: 30, scenes: [scene] };
}

export function newClip(media: string, name: string, track: Clip['track'], start: number, duration: number, actorId = ''): Clip {
  return { id: uid(), media, name, track, actorId, start, offset: 0, duration, gain: track === 'music' ? 0.4 : 1, fade: 0, muted: false, lipSync: track === 'voice' };
}

/** A copy that can be edited without touching the original. Recordings and pictures are shared. */
export function copyScene(scene: Scene): Scene {
  const copy: Scene = structuredClone(scene);
  copy.id = uid(); copy.name = `${scene.name} copy`;
  const ids = new Map<string, string>();
  for (const a of copy.actors) { const id = uid(); ids.set(a.id, id); a.id = id; }
  for (const c of copy.clips) { c.id = uid(); c.actorId = ids.get(c.actorId) ?? ''; }
  return copy;
}

export function mediaIds(p: Project): string[] {
  return p.scenes.flatMap((s) => [
    ...s.clips.map((c) => c.media),
    ...s.actors.flatMap((a) => (a.image ? [a.image] : [])),
    ...(s.background.startsWith('image:') ? [s.background.slice(6)] : []),
  ]);
}

export const totalDuration = (p: Project) => p.scenes.reduce((sum, s) => sum + s.duration, 0);
export const sceneStart = (p: Project, index: number) => p.scenes.slice(0, index).reduce((sum, s) => sum + s.duration, 0);
/** Which scene plays at project time T, and how far into it. */
export function sceneAt(p: Project, T: number): { index: number; t: number } {
  let t = Math.max(0, T);
  for (let index = 0; index < p.scenes.length - 1; index++) {
    if (t < p.scenes[index].duration) return { index, t };
    t -= p.scenes[index].duration;
  }
  const index = p.scenes.length - 1;
  return { index, t: Math.min(t, p.scenes[index].duration) };
}

const full = (k: Key, t: number): FullKey => ({ ...k, t, face: k.face ?? 'neutral', joints: { ...noJoints(), ...k.joints }, ease: k.ease ?? 'linear', adjust: k.adjust ?? {} });
const smooth = (f: number) => f * f * (3 - 2 * f);

/** Position, size, angle and limbs move between keys; pose, face and facing change at the key. */
export function sample(actor: Actor, t: number): FullKey {
  const keys = actor.keys;
  if (t <= keys[0].t) return full(keys[0], t);
  const i = keys.findIndex((k) => k.t > t);
  if (i < 0) return full(keys[keys.length - 1], t);
  const a = full(keys[i - 1], t), b = full(keys[i], t);
  const raw = (t - keys[i - 1].t) / (keys[i].t - keys[i - 1].t);
  const f = a.ease === 'hold' ? 0 : a.ease === 'ease' ? smooth(raw) : raw;
  const mix = (p: number, q: number) => p + (q - p) * f;
  const joints = noJoints();
  for (const j of Object.keys(joints) as (keyof Joints)[]) joints[j] = mix(a.joints[j], b.joints[j]);
  const adjust: NonNullable<Look['adjust']> = {};
  for (const part of ['eyes', 'nose', 'mouth'] as const) {
    if (!a.adjust[part] && !b.adjust[part]) continue;
    const p = adjustOf({ adjust: a.adjust } as Look, part), q = adjustOf({ adjust: b.adjust } as Look, part);
    adjust[part] = { x: mix(p.x, q.x), y: mix(p.y, q.y), size: mix(p.size, q.size), gap: mix(p.gap, q.gap) };
  }
  return { ...a, x: mix(a.x, b.x), y: mix(a.y, b.y), scale: mix(a.scale, b.scale), rot: mix(a.rot, b.rot), joints, adjust };
}

/** Adds or updates the key at time t. */
export function setKey(actor: Actor, t: number, change: Partial<Omit<Key, 't'>>): void {
  const time = snap(t);
  const key: Key = { ...sample(actor, time), ...change, t: time };
  const i = actor.keys.findIndex((k) => Math.abs(k.t - time) < 0.05);
  if (i >= 0) actor.keys[i] = key;
  else { actor.keys.push(key); actor.keys.sort((a, b) => a.t - b.t); }
}

export function sampleCamera(scene: Scene, t: number, w: number, h: number): CamKey {
  const keys = scene.camera;
  if (!keys.length) return { t, x: w / 2, y: h / 2, zoom: 1 };
  if (t <= keys[0].t) return { ...keys[0], t };
  const i = keys.findIndex((k) => k.t > t);
  if (i < 0) return { ...keys[keys.length - 1], t };
  const a = keys[i - 1], b = keys[i], f = smooth((t - a.t) / (b.t - a.t));
  return { t, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, zoom: a.zoom + (b.zoom - a.zoom) * f };
}
export function setCameraKey(scene: Scene, t: number, change: Partial<Omit<CamKey, 't'>>, w: number, h: number) {
  const time = snap(t);
  // The first move made later in a scene should start from the full view.
  if (!scene.camera.length && time > 0) scene.camera.push({ t: 0, x: w / 2, y: h / 2, zoom: 1 });
  const key = { ...sampleCamera(scene, time, w, h), ...change, t: time };
  const i = scene.camera.findIndex((k) => Math.abs(k.t - time) < 0.05);
  if (i >= 0) scene.camera[i] = key;
  else { scene.camera.push(key); scene.camera.sort((a, b) => a.t - b.t); }
}

export const visibleAt = (a: Actor, t: number) => !a.hidden && t >= (a.from ?? 0) - 0.001 && t <= (a.to ?? Infinity) + 0.001;

/** Moves an item in the drawing order. The last item is in front. */
export function reorder<T>(list: T[], index: number, to: number) {
  const [item] = list.splice(index, 1);
  list.splice(clamp(to, 0, list.length), 0, item);
}

export class History {
  private past: string[] = [];
  private future: string[] = [];
  /** Call before changing the project. */
  push(p: Project) {
    this.past.push(JSON.stringify(p));
    if (this.past.length > 100) this.past.shift();
    this.future = [];
  }
  undo(current: Project): Project | null {
    const prev = this.past.pop();
    if (!prev) return null;
    this.future.push(JSON.stringify(current));
    return JSON.parse(prev);
  }
  redo(current: Project): Project | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push(JSON.stringify(current));
    return JSON.parse(next);
  }
}
