/** Understands common, simple requests without any model. Anything else is left to the model. */
import type { Action, Verb } from './actions.ts';
import { CHARACTER_WORDS } from './words.ts';
import { THINGS, VEHICLES, thingName } from '../props.ts';
import { actionIn } from '../library/actions.ts';
import { motionOf } from '../motions.ts';

type Table = Record<string, string[]>;
const POSE: Table = {
  jump: ['jump', 'jumping', 'jumps', 'దూక', 'గెంత', 'dooku', 'dookali', 'dukali', 'duku', 'gentu', 'genthu'],
  walk: ['walk', 'walks', 'walking', 'నడు', 'నడవ', 'nadu', 'nadavali'],
  run: ['run', 'runs', 'running', 'పరుగ', 'పరిగెత్త', 'parugu', 'parigettu'],
  dance: ['dance', 'dances', 'dancing', 'డాన్స్', 'నృత్య', 'నాట్య'],
  wave: ['wave', 'waves', 'waving', 'say hi', 'చేయి ఊపు', 'cheyi oopu'],
  sit: ['sit', 'sits', 'sitting', 'కూర్చ', 'kurcho', 'koorcho'],
  point: ['point', 'points', 'చూపించు'],
  nod: ['nod', 'nods', 'తల ఊపు'],
  shrug: ['shrug', 'shrugs'],
  cheer: ['cheer', 'cheers', 'celebrate', 'సంబరం'],
  turn: ['turn around', 'turns around', 'spin', 'తిరుగ', 'తిరగ', 'tirugu'],
  stand: ['stand', 'stands', 'stop', 'నిలబడ', 'nilabadu', 'switch off', 'switches off', 'turn off', 'turns off', 'close', 'closes', 'ఆఫ్', 'మూయ', 'off cheyi'],
  on: ['switch on', 'switches on', 'turn on', 'turns on', 'open', 'opens', 'ring', 'rings', 'ringing', 'ఆన్', 'తెరవ', 'తెరువ', 'on cheyi', 'మోగ'],
  clap: ['clap', 'claps', 'clapping', 'చప్పట్లు', 'chappatlu'],
  eat: ['eat', 'eats', 'eating', 'తిను', 'తినాలి', 'తింట', 'tinu', 'thinu'],
  sleep: ['sleep', 'sleeps', 'sleeping', 'నిద్ర', 'పడుకో', 'nidra', 'paduko'],
  fly: ['fly', 'flies', 'flying', 'ఎగుర', 'ఎగర', 'eguru', 'egaru'],
  swim: ['swim', 'swims', 'swimming', 'ఈత', 'eetha'],
  fall: ['fall', 'falls', 'falling', 'పడిపో', 'padipo'],
  shake: ['shake', 'shakes', 'shaking', 'vibrate', 'vibrates', 'వణుకు'],
  bounce: ['bounce', 'bounces', 'bouncing'],
};
const FACE: Table = {
  happy: ['happy', 'smile', 'smiling', 'సంతోష', 'నవ్వుతూ', 'santosham', 'santhosham'],
  sad: ['sad', 'unhappy', 'బాధ', 'విచార', 'badha'],
  angry: ['angry', 'mad', 'కోప', 'kopam', 'kopanga'],
  surprised: ['surprised', 'shocked', 'ఆశ్చర్య', 'ascharyam'],
  crying: ['cry', 'crying', 'cries', 'ఏడుపు', 'ఏడుస్తూ', 'edupu'],
  laughing: ['laugh', 'laughs', 'laughing', 'నవ్వు', 'navvu'],
  worried: ['worried', 'scared', 'భయ', 'bhayam'],
  confused: ['confused', 'అయోమయ'],
  neutral: ['normal face', 'neutral'],
};
const BACKGROUND: Table = {
  park: ['park', 'పార్క్', 'ఉద్యానవన'], garden: ['garden', 'తోట', 'thota'], room: ['room', 'house inside', 'home', 'గది', 'ఇంట్లో', 'gadi', 'intlo'],
  school: ['school', 'classroom', 'బడి', 'పాఠశాల', 'స్కూల్', 'badi'], beach: ['beach', 'sea', 'బీచ్', 'సముద్ర', 'samudram'], night: ['night', 'రాత్రి', 'ratri'],
  city: ['city', 'town', 'road', 'నగరం', 'పట్టణ'], farm: ['farm', 'పొలం', 'polam'], snow: ['snow', 'మంచు', 'manchu'], space: ['space', 'అంతరిక్ష'], plain: ['plain', 'white background'],
  village: ['village', 'పల్లె', 'గ్రామం', 'ఊరు', 'palle', 'gramam'], forest: ['forest', 'jungle', 'అడవి', 'adavi'], underwater: ['underwater', 'under water', 'ocean', 'నీటి అడుగున'],
  hospital: ['hospital', 'ఆసుపత్రి', 'ఆస్పత్రి', 'aasupatri'], kitchen: ['kitchen', 'వంటగది', 'vantagadi'], bedroom: ['bedroom', 'bed room', 'పడకగది'],
};
const BASIC: Table = {
  tree: ['tree', 'చెట్టు', 'chettu'], ball: ['ball', 'బంతి', 'banthi'], table: ['table', 'బల్ల', 'balla'], car: ['car', 'కారు'], star: ['star', 'నక్షత్ర'], flower: ['flower', 'పువ్వు', 'puvvu'],
  chair: ['chair', 'కుర్చీ', 'kurchi'], house: ['house', 'ఇల్లు', 'illu'], book: ['book', 'పుస్తక', 'pustakam'], cup: ['cup', 'కప్పు'], cake: ['cake', 'కేక్'], bus: ['bus', 'బస్సు'], cloud: ['cloud', 'మేఘ'], sign: ['sign', 'sign board', 'signboard'],
};
/** Every other thing answers to its name and its other words. */
const PROP: Table = {
  ...BASIC,
  ...Object.fromEntries(Object.entries(THINGS).map(([key, t]) => [key, [thingName(key), ...t.words]])),
  // These names are also everyday words, so only the clearer ones count.
  well: ['water well', 'బావి', 'baavi'], clock: ['clock', 'గడియారం', 'gadiyaram'], bush: ['bush', 'పొద', 'poda', 'మొక్క', 'mokka'],
};
const PLACE: Table = {
  left: ['left', 'ఎడమ', 'edama'], right: ['right', 'కుడి', 'kudi'], center: ['center', 'centre', 'middle', 'మధ్య', 'madhya'],
};
const NUMBERS: Table = {
  1: ['once', 'one', 'ఒక్కసారి', 'ఒకటి', 'okasari', 'okkasari'], 2: ['twice', 'two', 'రెండు', 'rendu'], 3: ['thrice', 'three', 'మూడు', 'moodu', 'mudu'],
  4: ['four', 'నాలుగు', 'nalugu'], 5: ['five', 'ఐదు', 'aidu', 'ayidu'], 10: ['ten', 'పది', 'padi'],
};
const ADD = ['add', 'create', 'put', 'place', 'bring', 'insert', 'make a', 'make an', 'పెట్ట', 'చేర్చ', 'తీసుకురా', 'సృష్టించు', 'pettu', 'tisukura', 'cheyyi', 'create cheyi'];
const REMOVE = ['remove', 'delete', 'తీసేయ', 'తొలగించ', 'teesey', 'thiseyi', 'tiseyi'];
const NEW_SCENE = ['new scene', 'next scene', 'another scene', 'కొత్త సీన్', 'కొత్త దృశ్య', 'kotha scene', 'kotta scene'];
const SAY = ['say', 'says', 'said', 'saying', 'చెప్పు', 'చెబు', 'అంటాడు', 'అంటుంది', 'అంటూ', 'cheppu', 'antadu', 'antundi'];
const MOVE = ['move', 'moves', 'go', 'goes', 'drive', 'drives', 'నడుపు', 'వెళ్ళ', 'వెళ్ల', 'vellu', 'vellali', 'జరుప'];
const BIGGER = ['bigger', 'larger', 'పెద్ద', 'pedda'], SMALLER = ['smaller', 'చిన్న', 'chinna'];
const PAN = ['pan', 'pans', 'panning'];
const ZOOM = ['zoom in', 'zoom', 'జూమ్'], PLAY = ['play', 'preview', 'ప్లే'], EXPORT = ['save video', 'export', 'ఎక్స్‌పోర్ట్'];
/** Words that carry no instruction. */
const FILLER = /^(look|looks|looking|feel|feels|does|do|doing|and|then|also|please|now|the|a|an|him|her|it|them|he|she|his|make|let|to|in|on|at|with|of|some|is|be|face|expression|scene|background|side|video|times?|seconds?|secs?|for|turns?|లో|చేయాలి|చెయ్యాలి|చేయి|చెయ్యి|ఉండాలి|మరియు|తర్వాత|ఇప్పుడు|ఒక|వైపు|సీన్|వీడియో|సార్లు|సెకన్లు|సెకండ్లు|sarlu|saarlu|oka|vaipu|chesi|chey|cheyi|cheyyi|cheyali|cheyyali)$/i;

/** The words of a clause that nothing recognised. */
function leftover(clause: string, used: string[]): string[] {
  let rest = ` ${clause} `.replace(/§\d+|\d+/g, ' ');
  for (const word of [...used].sort((a, b) => b.length - a.length)) {
    if (/^[\x00-\x7f]+$/.test(word)) rest = rest.replace(new RegExp(`(?<![a-z])${word}(?![a-z])`, 'g'), ' ');
    else while (rest.includes(word)) { // drop the whole Telugu word, with its endings
      const at = rest.indexOf(word);
      rest = rest.slice(0, rest.lastIndexOf(' ', at)) + rest.slice(rest.indexOf(' ', at + word.length));
    }
  }
  return rest.split(/\s+/).filter((w) => w && !FILLER.test(w));
}

/** English words match whole words only; Telugu matches inside a word, because endings are joined on. */
function findIn(clause: string, word: string): number {
  if (/^[\x00-\x7f]+$/.test(word)) {
    const m = new RegExp(`(^|[^a-z])${word}($|[^a-z])`).exec(clause);
    return m ? m.index + m[1].length : -1;
  }
  return clause.indexOf(word);
}
function match(clause: string, table: Table): { key: string; word: string; at: number } | undefined {
  let best: { key: string; word: string; at: number } | undefined;
  for (const [key, words] of Object.entries(table)) for (const word of words) {
    const at = findIn(clause, word.toLowerCase());
    if (at >= 0 && (!best || word.length > best.word.length)) best = { key, word, at };
  }
  return best;
}
const has = (clause: string, words: string[]) => words.some((w) => findIn(clause, w) >= 0);

/**
 * `actions` is what was understood; `unknown` lists the parts that were not, so a model can be asked instead.
 * `names` are the characters that can be used; `present` are the ones already in the scene.
 */
export function understand(request: string, names: string[], present: string[] = []): { actions: Action[]; unknown: string[] } {
  const people: Table = Object.fromEntries(names.map((n) => [n, [n, ...(CHARACTER_WORDS[n] ?? [])]]));
  const quotes: string[] = [];
  const text = request.replace(/["“”]([^"“”]+)["“”]/g, (_, q) => ` §${quotes.push(q) - 1} `)
    // "switch the fan on" and "turn it off" read the same as "switch on the fan".
    .replace(/\b(?:switch|turn)(?:es|s)? (it|them|the [a-z]+) (on|off)\b/gi, 'switch $2 $1');
  const clauses = text.toLowerCase().split(/[,.:;!\n]|\band then\b|\bthen\b|\band\b|మరియు|తర్వాత|ఆ తరువాత|\btarvata\b|\bmariyu\b/).map((c) => c.trim()).filter(Boolean);
  const actions: Action[] = [], unknown: string[] = [];
  const here = new Set(present);
  let subject: string | undefined;

  for (const clause of clauses) {
    const used: string[] = [];
    const find = (table: Table, within = clause) => {
      const m = match(within, table);
      if (m) used.push(m.word.toLowerCase());
      return m;
    };
    const any = (words: string[]) => {
      const found = words.filter((w) => findIn(clause, w) >= 0);
      used.push(...found);
      return found.length > 0;
    };
    const push = (action: Verb, fields: object = {}) => actions.push({ do: action, ...fields } as Action);
    const before = actions.length;
    const newScene = any(NEW_SCENE);
    const quote = /§(\d+)/.exec(clause);
    let prop = match(clause, PROP), who = match(clause, people);
    // "police car" is a car, not a police officer; "school bag" is a bag, not a school.
    const inside = (m?: { word: string }) => !!m && !!prop && prop.word !== m.word && prop.word.includes(m.word.toLowerCase());
    const bare = prop ? clause.replace(prop.word.toLowerCase(), ' ') : clause;
    if (inside(who)) who = match(bare, people);
    if (who) { used.push(who.word.toLowerCase()); subject = who.key; prop = undefined; }
    // "zoom the camera" and "shake the camera" mean the view, not a camera in the picture.
    // "pan the camera left" moves the view; "add a pan" is the kitchen pan.
    const view = /camera|కెమెరా/.test(clause) && (has(clause, ZOOM) || has(clause, POSE.shake) || has(clause, PAN));
    if (view) { prop = undefined; used.push('camera', 'కెమెరా'); }
    let rest = who ? clause.replace(who.word.toLowerCase(), ' ') : clause;
    if (inside(match(rest, BACKGROUND))) rest = bare;
    const place = find(PLACE)?.key;
    const count = Number(/(\d+)\s*(times|సార్లు|sarlu|saarlu)/.exec(clause)?.[1] ?? find(NUMBERS)?.key) || undefined;
    const seconds = Number(/(\d+)\s*(seconds?|secs?|సెకన్ల|సెకండ్ల)/.exec(clause)?.[1]) || undefined;
    const background = find(BACKGROUND, rest);
    if (newScene) push('new_scene', { background: background?.key, seconds });

    if (any(REMOVE)) {
      const target = who?.key ?? prop?.key;
      if (prop) used.push(prop.word.toLowerCase());
      if (target) { push('remove', { target }); here.delete(target); }
    } else {
      // A longer action from the library ("flies a kite", "eats an apple") beats a single pose word inside it.
      // Only for characters: switching a fan on or driving a car keep their own rules.
      const library = subject && !prop && names.includes(subject) && !quote && !/camera|కెమెరా/.test(clause) ? actionIn(rest) : undefined;
      const specific = !!library && library.size > 1;
      const face = find(FACE, rest), pose = specific ? undefined : find(POSE, rest), adding = any(ADD), moving = any(MOVE);
      if (quote) any(SAY);
      const walking = (pose && (pose.key === 'walk' || pose.key === 'run')) || (!!library && (library.action.travels || motionOf(library.action.motion)?.needs === 'rider') && (specific || (!pose && !face)));
      // Added when asked to, or the first time someone is mentioned.
      const added = !!who && (!here.has(who.key) || (adding && !face && !pose && !quote));
      if (who && added) {
        // Someone walking to one side comes in from the other.
        const at = walking && place ? (place === 'left' ? 'right' : 'left') : place;
        push('add_character', { name: who.key, at });
        here.add(who.key);
      }
      let thing = false; // whether a thing was added just now
      if (prop) {
        used.push(prop.word.toLowerCase());
        subject = prop.key;
        thing = !here.has(prop.key) || (adding && !face && !pose && !moving);
      }
      const vehicle = !!subject && VEHICLES.includes(subject);
      if (background) any(['change', 'set', 'మార్చ']);
      if (background && !newScene) push('set_background', { background: background.key });
      if (prop && thing) {
        const travels = place && (moving || walking);
        push('add_prop', { prop: prop.key, at: travels ? (place === 'left' ? 'right' : 'left') : place });
        here.add(prop.key);
      }

      if (quote) push(subject ? 'say' : 'text', subject ? { target: subject, text: quotes[Number(quote[1])] } : { kind: 'caption', text: quotes[Number(quote[1])] });
      if (face) push('set_face', { target: subject ?? 'it', face: face.key });
      // Vehicles travel rather than walk or fly.
      const travel = vehicle && (moving || walking || pose?.key === 'fly');
      // Anything else a character does is looked up in the action library ("Ravi brushes his teeth").
      if (library && (specific || (!pose && !face && !travel))) { used.push(...library.words); push('act', { target: subject, action: library.action.key, times: count, seconds, to: place }); }
      else if (view && pose?.key === 'shake') push('shake', { on: true });
      else if (pose && !quote && !travel) {
        if (walking && place) push('move', { target: subject ?? 'it', to: place, seconds });
        else push('animate', { target: subject ?? 'it', pose: pose.key, times: count, seconds });
      } else if (travel) push('move', { target: subject ?? 'it', to: place ?? 'off_right', seconds });
      else if (place && moving && !added && !thing) push('move', { target: subject ?? 'it', to: place, seconds });
      if (any(BIGGER)) push('resize', { target: subject ?? 'it', by: 1.3 });
      if (any(SMALLER)) push('resize', { target: subject ?? 'it', by: 0.75 });
      if (view && any(PAN)) push('pan', { to: place ?? 'right', seconds });
      if (any(ZOOM)) push('camera', { zoom: 1.6, target: who?.key ?? prop?.key });
      if (seconds && !newScene && /scene|సీన్/.test(clause)) push('set_duration', { seconds });
    }
    if (any(PLAY)) push('preview');
    if (any(EXPORT)) push('export');
    if (leftover(clause, used).length || (actions.length === before && !background && !who)) unknown.push(clause.replace(/§(\d+)/g, (_, i) => `"${quotes[Number(i)]}"`));
  }
  return { actions: actions.map((a) => JSON.parse(JSON.stringify(a))), unknown };
}

/** The characters and things a request talks about, to keep the model's instructions short. */
export function mentioned(request: string, names: string[]): { characters: string[]; props: string[] } {
  const text = request.toLowerCase();
  const said = (words: string[]) => words.some((w) => findIn(text, w.toLowerCase()) >= 0);
  return {
    characters: names.filter((n) => said([n, ...(CHARACTER_WORDS[n] ?? [])])),
    props: Object.keys(PROP).filter((key) => said(PROP[key])),
  };
}
