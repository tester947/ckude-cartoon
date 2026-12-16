/** Carries out actions on a copy of the project, so a failed request changes nothing. */
import {
  PARTS, THING_POSES, bodyScale, clamp, copyScene, newScene, reorder, sample, sampleCamera, setCameraKey, setKey, size, snap, uid,
  type Actor, type Face, type Look, type Part, type Pose, type Project, type Scene, type Transition,
} from '../model.ts';
import { CLOTHES, HAIRS, type Character } from '../characters.ts';
import { COLOURS, type Action } from './actions.ts';
import { findCharacter } from './words.ts';
import { SKY, VEHICLES, thingName } from '../props.ts';
import { PROPS } from '../draw.ts';
import { findAction, playFor } from '../library/actions.ts';
import { motionOf, type BodyGroup } from '../motions.ts';
import { speciesOf } from '../species.ts';

/** The kind of body an actor has, which decides how it plays a library action. */
export function bodyGroup(a: Actor): BodyGroup {
  if (a.kind !== 'person') return 'thing';
  const id = a.look?.species ?? 'human';
  if (id === 'ghost' || id === 'robot' || id === 'alien' || id === 'monster') return 'creature';
  return speciesOf(id).group;
}

export interface Speech { sceneId: string; actorId: string; text: string; start: number }
export interface Outcome {
  project: Project; index: number; selected?: string;
  summary: string[]; speech: Speech[]; sounds: { sceneId: string; name: string; start: number }[];
  after?: { do: 'play' | 'preview' | 'export'; quality?: string };
}

const X: Record<string, number> = { left: 0.22, center: 0.5, right: 0.78, off_left: -0.2, off_right: 1.2 };
/** The nearest thing a chair or a car can do. */
const AS_THING: Partial<Record<Pose, Pose>> = { turn: 'spin', jump: 'bounce', dance: 'shake' };
/** Vehicles the rider sits on top of; the rest (a car, a bus) are drawn in front of the rider, who shows through the windows. */
const OPEN_VEHICLES = new Set(['bicycle', 'motorcycle', 'cart', 'wheelchair']);
/** Things a character holds or uses up close, drawn smaller beside them. */
const HELD = new Set(['phone', 'laptop', 'book', 'pencil', 'camera', 'radio', 'cricket_bat', 'football', 'kite', 'balloon', 'gift', 'drum', 'guitar', 'medical_kit',
  'broom', 'bucket', 'trophy', 'globe', 'school_bag', 'cup', 'glass', 'plate', 'pot', 'cake', 'flower', 'mirror', 'lamp', 'ball']);
/** How high a seat is above the ground, in body units, so the rider sits on it. */
const SEAT: Record<string, number> = { bicycle: 95, motorcycle: 70, cart: 60, wheelchair: 20 };

/** How long one repeat of an action takes, in seconds. */
const BEAT: Partial<Record<Pose, number>> = { clap: 0.55, eat: 0.8, fly: 0.8, swim: 1.2, spin: 1.26, bounce: 0.52, jump: 0.63, wave: 0.8, nod: 0.63, laugh: 0.65, walk: 0.8, run: 0.55, dance: 1.05, cheer: 0.8, turn: 2.1, blink: 0.6 };

export function applyActions(source: Project, at: { index: number; selected?: string }, actions: Action[], characters: Character[],
  /** How long each spoken line really lasts, when a voice has been made for it. */
  spoken: ReadonlyMap<string, number> = new Map()): Outcome {
  const project: Project = structuredClone(source);
  const { w, h } = size(project);
  const out: Outcome = { project, index: at.index, selected: at.selected, summary: [], speech: [], sounds: [] };
  let scene: Scene = project.scenes[out.index];
  const busyUntil = new Map<string, number>(); // when each character finishes its last move
  let talkUntil = 0;
  let last: string | undefined = at.selected;

  const need = (seconds: number) => { if (seconds > scene.duration) scene.duration = Math.min(60, Math.ceil(seconds)); };
  const enter = (i: number) => { out.index = i; scene = project.scenes[i]; busyUntil.clear(); talkUntil = 0; last = undefined; out.selected = undefined; };
  const scale = Math.min(1, h / 850);

  function find(name: string | undefined): Actor {
    const wanted = (name ?? '').trim().toLowerCase();
    const people = scene.actors.filter((a) => a.kind !== 'graphic');
    let a = !wanted || ['it', 'them', 'him', 'her', 'selected'].includes(wanted) ? scene.actors.find((x) => x.id === last) ?? people[people.length - 1] : undefined;
    a ??= [...scene.actors].reverse().find((x) => x.name.toLowerCase() === wanted || x.id === name);
    if (!a) { const c = findCharacter(wanted, characters); if (c) a = scene.actors.find((x) => x.name === c.name); }
    a ??= scene.actors.find((x) => x.name.toLowerCase().includes(wanted) || x.graphic === wanted || x.prop === wanted);
    if (!a) throw new Error(name ? `There is no "${name}" in this scene.` : 'Nothing is in this scene yet.');
    last = a.id;
    return a;
  }

  function place(a: Omit<Actor, 'id' | 'keys'>, x: number, y: number, s: number, flip = false): Actor {
    if (scene.actors.length >= 60) throw new Error('This scene is full.');
    const actor: Actor = { ...a, id: uid(), keys: [{ t: 0, x, y, scale: s, rot: 0, pose: 'stand', flip }] };
    scene.actors.push(actor);
    return actor;
  }
  function spot(where: string | undefined) {
    const n = scene.actors.filter((a) => a.kind !== 'graphic').length;
    return { x: w * (where ? X[where] : [0.27, 0.73, 0.5][n % 3]), y: h * 0.86 - (where ? 0 : (Math.floor(n / 3) % 3) * 90) };
  }
  const xOf = (a: Actor, t: number) => sample(a, t).x;
  /** Where each rider's seat lifts them, so they can be put back on the ground when they do something else. */
  const riding = new Map<string, { vehicle: string; ground: number }>();

  /** Puts the things an action uses into the scene, if they are not there already. A vehicle carries its rider. */
  function bring(a: Actor, props: string[], rides: boolean, start: number, end: number, to: number | undefined, from: number) {
    const k = sample(a, start);
    const vehicle = rides ? props.find((p) => VEHICLES.includes(p)) : undefined;
    if (vehicle) {
      let v = scene.actors.find((x) => x.kind === 'prop' && x.prop === vehicle && !x.hidden);
      const facing = to !== undefined && to !== from ? to < from : k.flip;
      if (!v) {
        v = place({ kind: 'prop', name: vehicle, prop: vehicle }, k.x, k.y, k.scale * (OPEN_VEHICLES.has(vehicle) ? 1 : 1.4), facing); // a car must fit its driver
        out.summary.push(`Add ${thingName(vehicle)} for ${a.name}`);
      }
      // Open vehicles go behind the rider, closed ones in front.
      scene.actors = scene.actors.filter((x) => x !== v);
      const i = scene.actors.indexOf(a);
      scene.actors.splice(OPEN_VEHICLES.has(vehicle) ? i : i + 1, 0, v);
      setKey(v, start, { x: k.x, y: k.y, flip: facing });
      if (to !== undefined) setKey(v, end, { x: to, flip: facing });
      for (const key of v.keys) if (key.t > end && to !== undefined) key.x = to;
      const lift = (SEAT[vehicle] ?? 0) * k.scale;
      if (lift) {
        const ground = riding.get(a.id)?.ground ?? k.y;
        setKey(a, start, { y: ground - lift });
        for (const key of a.keys) if (key.t > start) key.y = ground - lift;
        riding.set(a.id, { vehicle, ground });
      }
      return;
    }
    for (const prop of props) {
      if (VEHICLES.includes(prop) || !PROPS.includes(prop) || scene.actors.some((x) => x.prop === prop)) continue;
      const toward = k.x < w / 2 ? 1 : -1, held = HELD.has(prop), sky = SKY[prop];
      const thing = place({ kind: 'prop', name: prop, prop }, clamp(k.x + toward * (held ? 120 : 210) * k.scale, 60, w - 60),
        sky ? Math.max(h * sky, 320 * scale) : k.y, k.scale * (held ? 0.55 : 0.9));
      if (start > 0) thing.from = start;
      out.summary.push(`Add ${thingName(prop)} for ${a.name}`);
    }
  }
  /** A rider who does something else gets off first. */
  function dismount(a: Actor, start: number) {
    const r = riding.get(a.id);
    if (!r) return;
    riding.delete(a.id);
    setKey(a, start, { y: r.ground });
    for (const key of a.keys) if (key.t > start) key.y = r.ground;
  }

  for (const act of actions) {
    switch (act.do) {
      case 'add_character': {
        const c = findCharacter(act.name!, characters);
        if (!c) throw new Error(`I don't have a character called "${act.name}".`);
        const p = spot(act.at);
        const a = place({ kind: 'person', name: c.name, look: structuredClone(c.look) }, p.x, p.y, scale);
        last = out.selected = a.id;
        out.summary.push(`Add ${c.name}`);
        break;
      }
      case 'add_prop': {
        const p = spot(act.at), sky = SKY[act.prop!];
        last = out.selected = place({ kind: 'prop', name: act.prop!, prop: act.prop }, p.x, sky ? Math.max(h * sky, 320 * scale) : p.y, scale).id;
        out.summary.push(`Add ${thingName(act.prop!)}`);
        break;
      }
      case 'remove': {
        const a = find(act.target);
        scene.actors = scene.actors.filter((x) => x !== a);
        scene.clips = scene.clips.filter((c) => c.actorId !== a.id);
        last = out.selected = undefined;
        out.summary.push(`Remove ${a.name}`);
        break;
      }
      case 'move': {
        const a = find(act.target);
        const start = snap(act.start ?? busyUntil.get(a.id) ?? 0), seconds = act.seconds || 2, end = snap(start + seconds);
        need(end);
        dismount(a, start);
        const walking = a.kind === 'person', from = xOf(a, start), to = w * X[act.to!];
        setKey(a, start, walking ? { pose: 'walk', flip: to < from } : {});
        setKey(a, end, walking ? { x: to, pose: 'stand' } : { x: to });
        busyUntil.set(a.id, end);
        out.summary.push(`${a.name} moves ${act.to!.replace('_', ' ')} (${start}s to ${end}s)`);
        break;
      }
      case 'animate': {
        const a = find(act.target);
        const person = a.kind === 'person';
        const pose = person ? (act.pose as Pose) : AS_THING[act.pose as Pose] ?? (act.pose as Pose);
        if (person ? pose === 'on' : !THING_POSES.includes(pose)) throw new Error(`${a.name} cannot ${act.pose}.`);
        const start = snap(act.start ?? busyUntil.get(a.id) ?? 0);
        const seconds = act.times ? clamp(act.times, 1, 20) * (BEAT[pose] ?? 1) : act.seconds || 2;
        const end = snap(start + seconds);
        // Switched on stays on, unless a length was asked for.
        if (pose === 'on' && !act.seconds) {
          need(start + 2);
          setKey(a, start, { pose });
          for (const k of a.keys) if (k.t > start) k.pose = pose;
          out.summary.push(`${a.name}: on from ${start}s`);
          break;
        }
        need(end);
        dismount(a, start);
        setKey(a, start, { pose });
        setKey(a, end, { pose: 'stand' });
        busyUntil.set(a.id, end);
        out.summary.push(`${a.name}: ${pose}${act.times ? ` ${act.times} times` : ''} (${start}s to ${end}s)`);
        break;
      }
      case 'act': {
        const a = find(act.target);
        if (a.kind === 'graphic') throw new Error(`${a.name} cannot move like that.`);
        const entry = findAction(act.action);
        if (!entry) throw new Error(`I don't know the action "${act.action}".`);
        // A body that can't do it plays the nearest thing it can: a tomato rolls instead of cycling.
        let motion = playFor(entry, bodyGroup(a));
        if (a.kind !== 'person' && motion === 'stand' && entry.motion !== 'stand') motion = 'bounce';
        const m = motionOf(motion)!;
        const start = snap(act.start ?? busyUntil.get(a.id) ?? 0);
        if (riding.has(a.id) && !(motionOf(entry.motion)?.needs === 'rider' && entry.props.includes(riding.get(a.id)!.vehicle))) dismount(a, start);
        // Held positions (sitting, lying down) stay until something else happens, unless a length was asked for.
        const stays = !!m.stays && !act.seconds && !act.times;
        const seconds = act.times ? clamp(act.times, 1, 20) * m.beat : act.seconds || entry.seconds;
        const end = snap(start + seconds);
        need(end);
        const before = sample(a, start);
        const face = a.kind === 'person' && entry.expression !== 'neutral' && before.face === 'neutral' ? entry.expression : undefined;
        const from = xOf(a, start), to = act.to ? w * X[act.to] : undefined;
        setKey(a, start, { pose: motion as Pose, ...(face ? { face } : {}), ...(to !== undefined && to !== from ? { flip: to < from } : {}) });
        if (stays) {
          for (const k of a.keys) if (k.t > start) k.pose = motion as Pose;
          if (to !== undefined) setKey(a, end, { x: to });
        } else setKey(a, end, { pose: 'stand', ...(face ? { face: before.face } : {}), ...(to !== undefined ? { x: to } : {}) });
        busyUntil.set(a.id, end);
        // The action brings its things: "riding motorcycle" brings a motorcycle that moves with the rider.
        if (a.kind === 'person' && motion === entry.motion) bring(a, entry.props, motionOf(entry.motion)?.needs === 'rider', start, end, to, from);
        const instead = motion !== entry.motion ? ` (as ${motion.replace(/_/g, ' ')})` : '';
        // "Potato rolling" played by a tomato reads as plain rolling.
        const label = entry.species && entry.species !== a.look?.species ? entry.motion.replace(/_/g, ' ') : entry.name.toLowerCase();
        out.summary.push(`${a.name}: ${label}${instead} (${start}s${stays ? ' on' : ` to ${end}s`})`);
        break;
      }
      case 'set_face': {
        const a = find(act.target);
        if (a.kind !== 'person') throw new Error(`${a.name} has no face.`);
        const start = snap(act.start ?? 0), face = act.face as Face;
        setKey(a, start, { face });
        for (const k of a.keys) if (k.t > start) k.face = face;
        out.summary.push(`${a.name} looks ${face}`);
        break;
      }
      case 'resize': {
        const a = find(act.target), by = clamp(act.by!, 0.3, 3);
        for (const k of a.keys) k.scale = clamp(k.scale * by, 0.2, 4);
        out.summary.push(`${a.name} ${by > 1 ? 'bigger' : 'smaller'}`);
        break;
      }
      case 'flip': {
        const a = find(act.target);
        for (const k of a.keys) k.flip = !k.flip;
        out.summary.push(`Flip ${a.name}`);
        break;
      }
      case 'set_background':
        scene.background = act.background!;
        out.summary.push(`Background: ${act.background}`);
        break;
      case 'say': {
        const speaker = act.target || last ? find(act.target) : undefined;
        const person = speaker?.kind === 'person' ? speaker : undefined;
        const start = snap(act.start ?? talkUntil), seconds = snap(spoken.get(act.text!) ?? Math.max(1.8, act.text!.split(/\s+/).length * 0.45)), end = snap(start + seconds);
        need(end);
        talkUntil = end;
        if (person) {
          const x = xOf(person, start), y = sample(person, start).y - (430 * sample(person, start).scale * bodyScale(person.look)[1]) - 140;
          const bubble = place({ kind: 'graphic', graphic: 'speech', name: 'speech', text: act.text }, clamp(x, w * 0.3, w * 0.7), Math.max(120, y), Math.min(1, w / 720) * 0.9, x > w / 2);
          bubble.from = start; bubble.to = end;
          // Captions off: the line is still spoken, but its bubble is hidden (it can be shown again in the editor).
          if (act.bubble === false) bubble.hidden = true;
          dismount(person, start);
          setKey(person, start, { pose: 'talk' });
          setKey(person, end, { pose: 'stand' });
          busyUntil.set(person.id, end);
          last = person.id;
        } else {
          const caption = place({ kind: 'graphic', graphic: 'caption', name: 'caption', text: act.text }, w / 2, h * 0.84, Math.min(1, w / 720));
          caption.from = start; caption.to = end;
          if (act.bubble === false) caption.hidden = true;
        }
        out.speech.push({ sceneId: scene.id, actorId: person?.id ?? '', text: act.text!, start });
        out.summary.push(`${person?.name ?? 'Narrator'} says “${act.text}”`);
        break;
      }
      case 'text': {
        const kind = act.kind!;
        const a = place({ kind: 'graphic', graphic: kind, name: kind, text: act.text }, w / 2, h * (kind === 'caption' ? 0.84 : kind === 'title' ? 0.2 : 0.3), Math.min(1, w / 720));
        if (act.start !== undefined) a.from = act.start;
        if (act.end !== undefined) a.to = act.end;
        need(Math.max(act.start ?? 0, act.end ?? 0));
        out.summary.push(`${kind}: “${act.text}”`);
        break;
      }
      case 'sticker': {
        const beside = act.target ? find(act.target) : undefined;
        const k = beside ? sample(beside, act.start ?? 0) : undefined;
        const a = place({ kind: 'graphic', graphic: act.kind, name: act.kind! }, k ? k.x + 90 * k.scale : w / 2, k ? k.y - 440 * k.scale : h * 0.3, Math.min(1, w / 720));
        if (act.start !== undefined) a.from = act.start;
        out.summary.push(`Add ${act.kind} sticker`);
        break;
      }
      case 'new_scene': {
        if (project.scenes.length >= 20) throw new Error('A video can have at most 20 scenes.');
        const next = newScene(`Scene ${project.scenes.length + 1}`, act.background ?? scene.background);
        next.duration = clamp(act.seconds || 6, 2, 60);
        next.transition = (act.transition ?? 'fade') as Transition;
        project.scenes.splice(out.index + 1, 0, next);
        enter(out.index + 1);
        out.summary.push(`New scene ${out.index + 1}`);
        break;
      }
      case 'copy_scene':
        project.scenes.splice(out.index + 1, 0, copyScene(scene));
        enter(out.index + 1);
        out.summary.push('Copy this scene');
        break;
      case 'delete_scene': {
        const i = act.scene ? Math.round(act.scene) - 1 : out.index;
        if (!project.scenes[i] || project.scenes.length < 2) throw new Error('That scene cannot be deleted.');
        project.scenes.splice(i, 1);
        enter(Math.min(out.index, project.scenes.length - 1));
        out.summary.push(`Delete scene ${i + 1}`);
        break;
      }
      case 'go_scene': {
        const i = Math.round(act.scene!) - 1;
        if (!project.scenes[i]) throw new Error(`There is no scene ${act.scene}.`);
        enter(i);
        break;
      }
      case 'set_duration':
        scene.duration = clamp(act.seconds!, 2, 60);
        out.summary.push(`Scene lasts ${scene.duration}s`);
        break;
      case 'transition':
        scene.transition = act.kind as Transition;
        out.summary.push(`Transition: ${act.kind}`);
        break;
      case 'camera': {
        const zoom = clamp(act.zoom!, 1, 4), start = snap(act.start ?? 0);
        const focus = act.target ? sample(find(act.target), start) : undefined;
        const x = focus?.x ?? w / 2, y = focus ? focus.y - 250 * focus.scale : h / 2;
        setCameraKey(scene, start, { zoom, x: clamp(x, w / 2 / zoom, w - w / 2 / zoom), y: clamp(y, h / 2 / zoom, h - h / 2 / zoom) }, w, h);
        out.summary.push(`Camera zoom ${zoom}× at ${start}s`);
        break;
      }
      case 'pan': {
        // Panning needs a zoomed-in view; a full view has nowhere to move.
        const start = snap(act.start ?? 0), end = snap(start + (act.seconds || 3));
        const zoom = clamp(act.zoom ?? Math.max(sampleCamera(scene, start, w, h).zoom, 1.6), 1.2, 4);
        const fit = (x: number) => clamp(x, w / 2 / zoom, w - w / 2 / zoom);
        need(end);
        setCameraKey(scene, start, { zoom }, w, h);
        const from = sampleCamera(scene, start, w, h);
        setCameraKey(scene, start, { x: fit(from.x), y: clamp(from.y, h / 2 / zoom, h - h / 2 / zoom) }, w, h);
        setCameraKey(scene, end, { zoom, x: fit(w * X[act.to!]) }, w, h);
        out.summary.push(`Camera pans ${act.to!.replace('_', ' ')} (${start}s to ${end}s)`);
        break;
      }
      case 'shake':
        scene.shake = act.on!;
        out.summary.push(`Camera shake ${act.on ? 'on' : 'off'}`);
        break;
      case 'sound':
        out.sounds.push({ sceneId: scene.id, name: act.name!, start: snap(act.start ?? 0) });
        out.summary.push(`Sound: ${act.name}`);
        break;
      case 'layer': {
        const a = find(act.target), i = scene.actors.indexOf(a);
        if (act.op === 'front') reorder(scene.actors, i, scene.actors.length - 1);
        if (act.op === 'back') reorder(scene.actors, i, 0);
        if (act.op === 'hide' || act.op === 'show') a.hidden = act.op === 'hide';
        if (act.op === 'lock' || act.op === 'unlock') a.locked = act.op === 'lock';
        out.summary.push(`${a.name}: ${act.op}`);
        break;
      }
      case 'customize': {
        const a = find(act.target);
        if (!a.look) throw new Error(`${a.name} has no look to change.`);
        const part = act.part!, value = act.value!.toLowerCase();
        if (part === 'shirt' || part === 'pants' || part === 'hair' || part === 'shoeColor') {
          const colour = COLOURS[value] ?? (/^#[0-9a-f]{6}$/.test(value) ? value : [...CLOTHES, ...HAIRS].includes(value) ? value : undefined);
          if (!colour) throw new Error(`I don't know the colour "${act.value}".`);
          a.look[part] = colour;
        } else {
          const choices = PARTS[part as Part] as readonly string[];
          if (!choices.includes(value)) throw new Error(`"${act.value}" is not a choice for ${part}.`);
          a.look = { ...a.look, [part]: value } as Look;
        }
        out.summary.push(`${a.name}: ${part} ${value}`);
        break;
      }
      case 'rename_project':
        project.name = act.name!.slice(0, 40);
        out.summary.push(`Rename to “${project.name}”`);
        break;
      case 'play': case 'preview': case 'export':
        out.after = { do: act.do, quality: act.quality };
        out.summary.push(act.do === 'export' ? 'Open export' : 'Play the video');
        break;
    }
  }
  return out;
}
