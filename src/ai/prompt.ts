/** What the model is told, and how its answer is read. Kept short so small models cope. */
import { BACKGROUNDS, PROPS } from '../draw.ts';
import { mentioned } from './rules.ts';
import { FACES, POSES, THING_POSES, TRANSITIONS, type Project } from '../model.ts';
import { SOUNDS } from '../sounds.ts';
import { EDITS, closest, shown } from './examples.ts';
import { suggestActions } from '../library/actions.ts';
import { LAYER_OPS, LOOK_PARTS, PLACES, STICKERS, TEXTS, validate, type Action } from './actions.ts';

const COMMON = ['Arjun', 'Anu', 'Ravi', 'Meena', 'Dada', 'Dadi', 'King', 'Princess', 'Mimi Cat', 'Bruno Dog', 'Bunny', 'Lion', 'Elephant', 'Monkey', 'Parrot'];
const COMMON_PROPS = ['tree', 'ball', 'table', 'chair', 'house', 'car', 'bus', 'flower', 'book', 'door', 'bed', 'sun'];

/**
 * Hundreds of names would swamp a small model, so it is told the likely ones and those asked for.
 * `small` models (about 1,280 tokens for prompt and answer together) get fewer names, fewer actions and one example.
 */
export function systemPrompt(characters: string[], request = '', small = false): string {
  const asked = mentioned(request, characters);
  const people = [...new Set([...asked.characters, ...COMMON.filter((n) => characters.includes(n))])].slice(0, small ? 16 : 30);
  const props = [...new Set([...asked.props, ...COMMON_PROPS])].filter((k) => PROPS.includes(k)).slice(0, small ? 14 : 24);
  const examples = closest(request, EDITS, small ? 1 : 3).map(shown).join('\n');
  // The library has 1,000 actions; only the ones closest to the request are listed.
  const library = suggestActions(request, small ? 6 : 12).map((a) => a.key);
  return `You control a cartoon editor. The user writes in English.
Reply with ONLY a JSON array of actions. No other words. Field "do" names the action.
add_character {name, at?}
add_prop {prop, at?}
move {target, to, start?, seconds?}
animate {target, pose, start?, seconds?, times?}
${library.length ? 'act {target, action, to?, seconds?, times?}   (an action from the library list)\n' : ''}set_face {target, face, start?}
say {target?, text, start?}   (speech bubble and voice, in English)
${small ? '' : 'text {kind, text}\n'}set_background {background}
new_scene {background?, seconds?, transition?}
set_duration {seconds}
camera {zoom 1-4, target?, start?}   pan {to, seconds?}
remove {target}  resize {target, by}  flip {target}${small ? '' : '  layer {target, op}\ncustomize {target, part, value}\nsticker {kind, target?}  shake {on}  preview {}  export {}'}
sound {name}
name: ${people.join(', ')} (many more exist: use the English name, e.g. Tiger, Farmer, Tomato)
prop: ${props.join(', ')}
background: ${BACKGROUNDS.join(', ')}
pose: ${POSES.join(', ')} (things can only: ${THING_POSES.join(', ')})
face: ${FACES.join(', ')}
${library.length ? `action: ${library.join(', ')} (or any everyday action in a few words)\n` : ''}at/to: ${PLACES.join(', ')}
${small ? '' : `text kind: ${TEXTS.join(', ')}; sticker kind: ${STICKERS.join(', ')}; transition: ${TRANSITIONS.join(', ')}; op: ${LAYER_OPS.join(', ')}; part: ${LOOK_PARTS.join(', ')}\n`}sound name: ${Object.keys(SOUNDS).join(', ')}
Add a character before using it. "target" is a character's name. For a story, use new_scene between parts.
Example${small ? '' : 's'}:
${examples}`;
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
