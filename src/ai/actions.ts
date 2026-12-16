/** Everything the assistant may do. The model and the phrase rules can only produce these. */
import { FACES, PARTS, POSES, TRANSITIONS, type Part } from '../model.ts';
import { BACKGROUNDS, PROPS } from '../draw.ts';
import { SOUNDS } from '../sounds.ts';
import { findAction } from '../library/actions.ts';

export const PLACES = ['left', 'center', 'right', 'off_left', 'off_right'] as const;
export const TEXTS = ['caption', 'title', 'thought'] as const;
export const STICKERS = ['heart', 'burst', 'sweat', 'speed', 'question', 'exclaim'] as const;
export const LAYER_OPS = ['front', 'back', 'hide', 'show', 'lock', 'unlock'] as const;
export const COLOURS: Record<string, string> = {
  red: '#e63946', orange: '#f4a261', yellow: '#ffca3a', green: '#38b000', blue: '#3a86ff', navy: '#1d3557', purple: '#9d4edd', pink: '#ff6b9d', white: '#f8f9fa', black: '#212529', grey: '#6c757d', brown: '#7f5539',
};
export const LOOK_PARTS = [...Object.keys(PARTS), 'shirt', 'pants', 'hair', 'shoeColor'];

/** 'action' is any of the 1,000 library actions, by name, close wording or id. */
type Rule = 'text' | 'seconds' | 'number' | 'flag' | 'action' | readonly string[];
/** For each verb: the fields it needs, and the fields it may have. */
export const VERBS = {
  add_character: [{ name: 'text' }, { at: PLACES }],
  add_prop: [{ prop: PROPS }, { at: PLACES }],
  remove: [{ target: 'text' }, {}],
  move: [{ target: 'text', to: PLACES }, { start: 'seconds', seconds: 'seconds' }],
  resize: [{ target: 'text', by: 'number' }, {}],
  flip: [{ target: 'text' }, {}],
  set_face: [{ target: 'text', face: FACES }, { start: 'seconds' }],
  animate: [{ target: 'text', pose: POSES }, { start: 'seconds', seconds: 'seconds', times: 'number' }],
  act: [{ target: 'text', action: 'action' }, { start: 'seconds', seconds: 'seconds', times: 'number', to: PLACES }],
  set_background: [{ background: BACKGROUNDS }, {}],
  say: [{ text: 'text' }, { target: 'text', start: 'seconds', bubble: 'flag' }],
  text: [{ kind: TEXTS, text: 'text' }, { start: 'seconds', end: 'seconds' }],
  sticker: [{ kind: STICKERS }, { target: 'text', start: 'seconds' }],
  new_scene: [{}, { background: BACKGROUNDS, seconds: 'seconds', transition: TRANSITIONS }],
  copy_scene: [{}, {}],
  delete_scene: [{}, { scene: 'number' }],
  go_scene: [{ scene: 'number' }, {}],
  set_duration: [{ seconds: 'seconds' }, {}],
  transition: [{ kind: TRANSITIONS }, {}],
  camera: [{ zoom: 'number' }, { target: 'text', start: 'seconds' }],
  pan: [{ to: PLACES }, { start: 'seconds', seconds: 'seconds', zoom: 'number' }],
  shake: [{ on: 'flag' }, {}],
  sound: [{ name: Object.keys(SOUNDS) }, { start: 'seconds' }],
  layer: [{ target: 'text', op: LAYER_OPS }, {}],
  customize: [{ target: 'text', part: LOOK_PARTS, value: 'text' }, {}],
  rename_project: [{ name: 'text' }, {}],
  play: [{}, {}],
  preview: [{}, {}],
  export: [{}, { quality: ['720', '1080'] }],
} as const satisfies Record<string, readonly [Record<string, Rule>, Record<string, Rule>]>;

export type Verb = keyof typeof VERBS;
export interface Action {
  do: Verb; target?: string; action?: string; name?: string; prop?: string; at?: string; to?: string; face?: string; pose?: string; background?: string; kind?: string; text?: string;
  op?: string; part?: string; value?: string; transition?: string; quality?: string; start?: number; end?: number; seconds?: number; times?: number; by?: number; zoom?: number; scene?: number; on?: boolean; bubble?: boolean;
}

function check(value: unknown, rule: Rule): unknown {
  if (rule === 'text') return typeof value === 'string' && value.trim() ? value.trim().slice(0, 160) : undefined;
  if (rule === 'flag') return typeof value === 'boolean' ? value : undefined;
  if (rule === 'action') return findAction(value)?.key;
  if (rule === 'number' || rule === 'seconds') {
    const n = typeof value === 'string' && value.trim() ? Number(value) : value;
    if (typeof n !== 'number' || !Number.isFinite(n)) return undefined;
    return rule === 'seconds' ? Math.min(60, Math.max(0, n)) : n;
  }
  const s = String(value).trim().toLowerCase();
  return rule.find((o) => o.toLowerCase() === s);
}

/** The most steps in one request, and in a whole story built from a plan (up to 10 scenes of 8 beats). */
export const EDIT_STEPS = 60, STORY_STEPS = 500;

/** Rejects anything unknown. If there is any error, the caller must change nothing. */
export function validate(raw: unknown, max = EDIT_STEPS): { actions: Action[]; errors: string[] } {
  const list = Array.isArray(raw) ? raw : [];
  const errors: string[] = [], actions: Action[] = [];
  if (!list.length) errors.push('No actions were found.');
  if (list.length > max) errors.push(max < STORY_STEPS ? 'That is too many changes at once. For a whole story, tick “Make a whole new cartoon”.' : 'That story is too long. Ask for fewer scenes.');
  list.slice(0, max).forEach((item: any, i) => {
    // A library action written as a pose ("pose": "brushing teeth") is read as one.
    if (item?.do === 'animate' && typeof item.pose === 'string' && !check(item.pose, POSES) && findAction(item.pose)) item = { ...item, do: 'act', action: item.pose, pose: undefined };
    const verb = item?.do as Verb;
    if (!Object.hasOwn(VERBS, verb)) return errors.push(`Step ${i + 1}: unknown action "${String(verb)}".`);
    const [needed, optional] = VERBS[verb] as readonly [Record<string, Rule>, Record<string, Rule>];
    const action: Record<string, unknown> = { do: verb };
    for (const [key, rule] of Object.entries({ ...optional, ...needed })) {
      if (item[key] === undefined || item[key] === null || item[key] === '') {
        if (key in needed) errors.push(`Step ${i + 1} (${verb}): "${key}" is missing.`);
        continue;
      }
      const value = check(item[key], rule);
      if (value !== undefined) action[key] = value;
      else if (key in needed) errors.push(`Step ${i + 1} (${verb}): "${String(item[key])}" is not a valid ${key}.`);
    }
    actions.push(action as unknown as Action);
  });
  return { actions, errors };
}

export type { Part };
