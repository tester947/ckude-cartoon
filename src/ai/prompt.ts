/** What the model is told, and how its answer is read. Kept short so small models cope. */
import { BACKGROUNDS, PROPS } from '../draw.ts';
import { mentioned } from './rules.ts';
import { FACES, POSES, THING_POSES, TRANSITIONS, type Project } from '../model.ts';
import { SOUNDS } from '../sounds.ts';
import { LAYER_OPS, LOOK_PARTS, PLACES, STICKERS, TEXTS, validate, type Action } from './actions.ts';

const COMMON = ['Arjun', 'Anu', 'Ravi', 'Meena', 'Dada', 'Dadi', 'King', 'Princess', 'Mimi Cat', 'Bruno Dog', 'Bunny', 'Lion', 'Elephant', 'Monkey', 'Parrot'];
const COMMON_PROPS = ['tree', 'ball', 'table', 'chair', 'house', 'car', 'bus', 'flower', 'book', 'door', 'bed', 'sun'];

/** Hundreds of names would swamp a small model, so it is told the likely ones and those asked for. */
export function systemPrompt(characters: string[], request = ''): string {
  const asked = mentioned(request, characters);
  const people = [...new Set([...asked.characters, ...COMMON.filter((n) => characters.includes(n))])].slice(0, 30);
  const props = [...new Set([...asked.props, ...COMMON_PROPS])].filter((k) => PROPS.includes(k)).slice(0, 24);
  return `You control a cartoon editor. The user writes in English or Telugu.
Reply with ONLY a JSON array of actions. No other words. Field "do" names the action.
add_character {name, at?}
add_prop {prop, at?}
move {target, to, start?, seconds?}
animate {target, pose, start?, seconds?, times?}
set_face {target, face, start?}
say {target?, text, start?}   (speech bubble and voice; keep the user's language)
text {kind, text}
set_background {background}
new_scene {background?, seconds?, transition?}
set_duration {seconds}
camera {zoom 1-4, target?, start?}
remove {target}  resize {target, by}  flip {target}  layer {target, op}
customize {target, part, value}
sticker {kind, target?}  sound {name}  shake {on}
preview {}  export {}
name: ${people.join(', ')} (many more exist: use the English name, e.g. Tiger, Farmer, Tomato)
prop: ${props.join(', ')}
background: ${BACKGROUNDS.join(', ')}
pose: ${POSES.join(', ')} (things can only: ${THING_POSES.join(', ')})
face: ${FACES.join(', ')}
at/to: ${PLACES.join(', ')}
text kind: ${TEXTS.join(', ')}; sticker kind: ${STICKERS.join(', ')}; transition: ${TRANSITIONS.join(', ')}
sound name: ${Object.keys(SOUNDS).join(', ')}; op: ${LAYER_OPS.join(', ')}; part: ${LOOK_PARTS.join(', ')}
Add a character before using it. "target" is a character's name. For a story, use new_scene between parts.
Example: "కుందేలు తోటలో మూడు సార్లు దూకాలి" ->
[{"do":"set_background","background":"garden"},{"do":"add_character","name":"Bunny"},{"do":"animate","target":"Bunny","pose":"jump","times":3}]`;
}

export function userPrompt(request: string, project: Project, index: number): string {
  const scene = project.scenes[index];
  const things = scene.actors.filter((a) => a.kind !== 'graphic').map((a) => a.name);
  return `Now: scene ${index + 1} of ${project.scenes.length}, ${scene.duration}s, background ${scene.background}, contains: ${things.join(', ') || 'nothing'}.\nRequest: ${request.slice(0, 600)}`;
}

/** Finds the JSON array in the model's answer, even inside code fences or after some words. */
export function readReply(reply: string): { actions: Action[]; errors: string[] } {
  const start = reply.indexOf('['), end = reply.lastIndexOf(']');
  if (start < 0 || end < start) return { actions: [], errors: ['The answer had no list of actions.'] };
  let raw: unknown;
  try { raw = JSON.parse(reply.slice(start, end + 1).replace(/,\s*([\]}])/g, '$1')); }
  catch { return { actions: [], errors: ['The answer was not valid JSON.'] }; }
  return validate(raw);
}
