export const W = 720;
export const H = 1280;

export const POSES = ['stand', 'wave', 'walk', 'jump', 'sit', 'cheer'] as const;
export type Pose = (typeof POSES)[number];

export interface Look {
  skin: string; hair: string; shirt: string; pants: string;
  hairStyle: 'short' | 'long' | 'spiky' | 'bun' | 'bald';
  outfit: 'shirt' | 'dress' | 'hoodie';
}
export interface Key { t: number; x: number; y: number; scale: number; rot: number; pose: Pose; flip: boolean }
export interface Actor { id: string; kind: 'person' | 'prop'; name: string; look?: Look; prop?: string; keys: Key[] }
export interface Voice { id: string; actorId: string; start: number; duration: number }
export interface Project {
  version: 1; id: string; name: string; updated: number;
  background: string; duration: number; actors: Actor[]; voices: Voice[];
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const snap = (t: number) => Math.round(t * 10) / 10;

export function newProject(name: string): Project {
  return { version: 1, id: uid(), name, updated: Date.now(), background: 'park', duration: 10, actors: [], voices: [] };
}

/** Position, size and angle move smoothly between keys; pose and facing change at the key. */
export function sample(actor: Actor, t: number): Key {
  const keys = actor.keys;
  if (t <= keys[0].t) return { ...keys[0], t };
  const i = keys.findIndex((k) => k.t > t);
  if (i < 0) return { ...keys[keys.length - 1], t };
  const a = keys[i - 1], b = keys[i];
  const f = (t - a.t) / (b.t - a.t);
  const mix = (p: number, q: number) => p + (q - p) * f;
  return { t, x: mix(a.x, b.x), y: mix(a.y, b.y), scale: mix(a.scale, b.scale), rot: mix(a.rot, b.rot), pose: a.pose, flip: a.flip };
}

/** Adds or updates the key at time t. */
export function setKey(actor: Actor, t: number, change: Partial<Omit<Key, 't'>>): void {
  const time = snap(t);
  const key: Key = { ...sample(actor, time), ...change, t: time };
  const i = actor.keys.findIndex((k) => Math.abs(k.t - time) < 0.05);
  if (i >= 0) actor.keys[i] = key;
  else { actor.keys.push(key); actor.keys.sort((a, b) => a.t - b.t); }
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
