/**
 * What the user actually asked for, read without the model: who is in it, what each of them does, where, and with what.
 * The story is built from this so the cartoon follows the user's words. The model only fills gaps the words leave open.
 */
import { BACKGROUNDS } from '../draw.ts';
import { ACTIONS, actionIn, type LibraryAction } from '../library/actions.ts';
import { mentioned } from './rules.ts';
import { CHARACTER_WORDS } from './words.ts';

export interface StoryEvent {
  /** The words of this part of the request. */
  text: string;
  who: string[];
  action?: LibraryAction;
  /** Where it happens, as a background. */
  place?: string;
  /** Where the character is going ("to school"), as a background. */
  to?: string;
  /** Words the user wrote in quotes for the character to say. */
  say?: string;
  props: string[];
}
export interface Intent {
  /** The request without "make a cartoon about" and the length. */
  core: string;
  characters: string[];
  /** Names the app has no character for yet ("Kiran"), to be made. */
  newCharacters: string[];
  events: StoryEvent[];
  /** Every part of the request was understood, so no model is needed for the story. */
  complete: boolean;
}

/** Everyday words people use for vehicles, rewritten to the library's names. In Indian English a "bike" has an engine. */
const VEHICLE_WORDS: [RegExp, string][] = [
  [/\b(?:rides?|riding|rode|drives?|driving|drove|goes|going|went)\s+(?:on\s+)?(?:a|an|the|his|her|their|my)?\s*(?:bicycle|cycle)\b/gi, 'riding bicycle'],
  [/\b(?:cycles|cycling|cycled)\b/gi, 'riding bicycle'],
  [/\b(?:rides?|riding|rode|drives?|driving|drove|goes|going|went)\s+(?:on\s+)?(?:a|an|the|his|her|their|my)?\s*(?:motor\s*bike|motorbike|motorcycle|bike|scooty|scooter)\b/gi, 'riding motorcycle'],
  [/\b(?:drives?|driving|drove|goes|going|went)\s+(?:in\s+)?(?:a|an|the|his|her|their|my)?\s*car\b/gi, 'driving a car'],
  [/\b(?:drives?|driving|drove)\s+(?:a|an|the|his|her|their|my)?\s*(bus|truck|tractor|jeep|taxi|ambulance|auto(?:-rickshaw)?)\b/gi, 'driving $1'],
  [/\b(?:rides?|riding|rode)\s+(?:on\s+)?(?:a|an|the|his|her|their|my)?\s*(horse|camel|elephant|boat)\b/gi, 'riding a $1'],
  [/\b(?:goes|going|went|travels?|travell?ing)\s+(?:by|on|in)\s+(?:a|the)?\s*(bus|train)\b/gi, 'boarding a $1'],
  [/\b(?:flies|flying|flew)\s+(?:a|an|the)?\s*(?:aeroplane|airplane|plane)\b/gi, 'flying an airplane'],
];
/** Plain verbs a person uses that the library names differently. */
const VERB_WORDS: [RegExp, string][] = [
  [/\b(walks?|walked|goes|going|went|comes|coming|came)\s+(?=to\b)/gi, 'walking '],
  [/\b(runs?|ran)\b/gi, 'running'],
];

const PLACE_WORDS: [RegExp, string][] = [
  [/\b(school|class\s*room|classroom|class)\b/, 'school'], [/\b(park|playground)\b/, 'park'], [/\bgarden\b/, 'garden'],
  [/\b(beach|sea\s*side|seashore)\b/, 'beach'], [/\b(city|town|road|street|market|traffic|office|shop)\b/, 'city'],
  [/\b(farm|field)\b/, 'farm'], [/\b(snow|snowy|ice)\b/, 'snow'], [/\b(space|moon|planet|stars)\b/, 'space'], [/\bvillage\b/, 'village'],
  [/\b(forest|jungle|woods)\b/, 'forest'], [/\b(underwater|ocean|under the sea)\b/, 'underwater'], [/\b(hospital|clinic)\b/, 'hospital'],
  [/\bkitchen\b/, 'kitchen'], [/\bbed\s*room\b/, 'bedroom'], [/\b(home|house|room)\b/, 'room'], [/\bnight\b/, 'night'],
];
const placeIn = (text: string) => PLACE_WORDS.find(([re]) => re.test(text.toLowerCase()))?.[1];

/** Words that start with a capital letter but are not names. */
const NOT_NAMES = new Set(['a', 'an', 'the', 'then', 'he', 'she', 'they', 'it', 'his', 'her', 'their', 'i', 'we', 'you', 'create', 'make', 'write', 'generate',
  'tell', 'show', 'after', 'later', 'finally', 'first', 'next', 'and', 'but', 'so', 'when', 'one', 'once', 'there', 'this', 'that', 'in', 'on', 'at', 'with',
  'cartoon', 'story', 'video', 'animation', 'film', 'movie', 'please', 'english', 'telugu', 'hindi', 'india', 'monday', 'sunday']);

/** "Create a 1-minute cartoon where Ravi drives a bike" -> "Ravi drives a bike". */
export function coreOf(request: string): string {
  return request
    .replace(/\b(?:about\s+)?\d+(?:\.\d+)?\s*-?\s*(?:minutes?|mins?|seconds?|secs?)(?:\s+long)?\b/gi, ' ')
    .replace(/^\s*(?:please\s+)?(?:create|make|write|generate|tell|show)(?:\s+me)?\s+(?:a|an|one)?\s*(?:[a-z-]+\s+){0,3}?(?:story|cartoon|video|animation|film|movie|episode)\s*(?:about|where|in which|of|on|that shows|showing|:)?\s*/i, '')
    .replace(/^\s*(?:a|an|one)?\s*(?:story|cartoon|video|film)\s+(?:about|where|of)\s+/i, '')
    .replace(/\s+/g, ' ').replace(/^[\s,.:-]+|[\s,.]+$/g, '').trim();
}

/** The parts of a request, in the order they happen. */
function clauses(core: string): string[] {
  return core.split(/[.!?;]+\s*|\s*,?\s*\b(?:and then|after that|then|later|finally|next)\b\s*,?\s*/i).map((s) => s.trim()).filter(Boolean)
    // "Ravi rides a bike and Anu waves" is two parts; "Ravi and Anu dance" is one.
    .flatMap((part) => {
      const halves = part.split(/\s+and\s+/i);
      if (halves.length < 2) return [part];
      const out: string[] = [];
      for (const h of halves) {
        const prev = out[out.length - 1];
        if (prev && actionOf(prev) && actionOf(h)) out.push(h); else if (prev) out[out.length - 1] = `${prev} and ${h}`; else out.push(h);
      }
      return out;
    });
}

/** The request with everyday vehicle words in the library's words: "drives a bike" -> "riding motorcycle". */
export function everyday(text: string): string {
  let t = text;
  for (const [re, to] of VEHICLE_WORDS) t = t.replace(re, to);
  return t;
}

/** Library action named in a part of the request, after everyday words are rewritten. */
function actionOf(text: string): LibraryAction | undefined {
  let t = ` ${text} `;
  for (const [re, to] of [...VEHICLE_WORDS, ...VERB_WORDS]) t = t.replace(re, to);
  // "to school" and "in the park" name places, not actions ("Driving school bus").
  t = t.replace(/\b(to|in|at|into|towards?|near|from)\s+(the\s+|a\s+|his\s+|her\s+)?[a-z]+\b/gi, ' ');
  const found = actionIn(t);
  if (!found || found.size < 1) return undefined;
  // "Anu dances" is not "Peacock dancing": an action written for an animal is swapped for a general one with the same motion.
  const a = found.action;
  if (a.species && !new RegExp(`\\b${a.species}`, 'i').test(text)) return ACTIONS.find((x) => x.motion === a.motion && !x.species) ?? a;
  return a;
}

export function readIntent(request: string, names: string[]): Intent {
  const core = coreOf(request) || request.trim();
  const known = (text: string) => mentioned(text, names).characters
    // "man" in "snowman" or "ice cream man" is not Ravi: only plain words for a character count.
    .filter((n) => new RegExp(`\\b(${[n, ...(CHARACTER_WORDS[n] ?? [])].map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})s?\\b`, 'i').test(text));
  const fresh = (text: string) => [...text.matchAll(/(?:^|[^A-Za-z])([A-Z][a-z]{2,})\b/g)].map((m) => m[1])
    .filter((w) => !NOT_NAMES.has(w.toLowerCase()) && !names.some((n) => n.toLowerCase() === w.toLowerCase()) && !placeIn(w) && !actionOf(w));
  const characters: string[] = [], newCharacters: string[] = [];
  const events: StoryEvent[] = [];
  let lastWho: string[] = [], lastPlace: string | undefined;
  for (const text of clauses(core)) {
    const say = /["“]([^"”]{2,80})["”]/.exec(text)?.[1];
    // Words in quotes are a line to say, not names or actions.
    const plain = text.replace(/["“][^"”]*["”]/g, ' ');
    // "Ravi's dog" is the dog, not Ravi.
    const owners = plain.replace(/\b[\w-]+['’]s\b/g, ' ');
    const names1 = known(owners), names2 = fresh(owners);
    for (const n of names1) if (!characters.includes(n)) characters.push(n);
    for (const n of names2) if (!characters.includes(n)) { characters.push(n); newCharacters.push(n); }
    const named = [...names1, ...names2];
    // "plays football with Anu" is done by the last character too; "He swims" is done by the last character.
    const subject = /^(?:the\s+|a\s+|an\s+)?[A-Za-z]+(?:\s+[A-Z][a-z]+)?\s/.exec(text)?.[0].trim().toLowerCase() ?? '';
    const startsWithName = named.some((n) => subject.includes(n.toLowerCase())) || (named.length > 0 && !lastWho.length)
      || named.some((n) => (CHARACTER_WORDS[n] ?? []).some((w) => subject.endsWith(w)));
    const who = !named.length ? lastWho : startsWithName ? named : [...new Set([...lastWho, ...named])];
    const action = actionOf(plain);
    const to = /\b(?:to|towards?|into)\s+(?:the\s+|a\s+|his\s+|her\s+|their\s+|[\w-]+['’]s\s+)?(\w+(?:\s\w+)?)/i.exec(plain)?.[1];
    const toPlace = to ? placeIn(to) : undefined;
    const at = /\b(?:in|at|on|near|inside)\s+(?:the\s+|a\s+|his\s+|her\s+|their\s+)?(\w+(?:\s\w+)?)/i.exec(plain)?.[1];
    const place = (at ? placeIn(at) : undefined) ?? (toPlace ? undefined : placeIn(plain.replace(/\b(school bus)\b/i, '')));
    // The action's own things win: "drives a bike" is a motorcycle, even though "bike" can also mean a bicycle.
    const props = action?.props.length ? [...action.props] : mentioned(text, []).props;
    events.push({ text, who, action, place: place ?? lastPlace, to: toPlace, say, props });
    if (who.length) lastWho = who;
    lastPlace = toPlace ?? place ?? lastPlace;
  }
  const complete = events.length > 0 && events.length <= 8 && characters.length > 0 && characters.length <= 4
    && events.every((e) => e.who.length && (e.action || e.say || e.to));
  return { core, characters, newCharacters, events, complete };
}

/** Every background name, for checks. */
export const PLACES_KNOWN = BACKGROUNDS;
