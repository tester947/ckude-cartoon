/**
 * The ToonMaker action library: 1,000 named actions, each a metadata record that points at one reusable motion
 * (src/motions.ts). No action has its own drawing or image; a character plays the motion with its own body, and a
 * body that can't (a tomato can't pedal a bicycle) plays the motion's fallback instead.
 */
import { BODY_GROUPS, MOTIONS, canDo, motionFor, motionOf, type BodyGroup, type MotionId } from '../motions.ts';
import { SPECIES_IDS } from '../species.ts';
import type { Face } from '../model.ts';
import { ACTION_CATEGORIES } from './action-names.ts';

export type Speed = 'slow' | 'normal' | 'fast';
export interface LibraryAction {
  /** ACT_001 to ACT_1000. Fixed forever, so saved work and datasets can name it. */
  id: string;
  number: number;
  name: string;
  /** The name in lower case, as the assistant writes it. */
  key: string;
  category: string;
  categoryName: string;
  motion: MotionId;
  /** The body kinds that play the motion as it is. */
  bodies: BodyGroup[];
  /** What every other body kind plays instead. */
  fallbacks: Partial<Record<BodyGroup, string>>;
  /** The character kind the action was written for, such as "dog" or "tomato". */
  species?: string;
  seconds: number;
  loop: boolean;
  speed: Speed;
  /** Whether it moves across the stage (and so can be told where to go). */
  travels: boolean;
  expression: Face;
  /** Things from the prop list that belong with it, such as a bicycle. Shown as a hint; never added by itself. */
  props: string[];
  /** A built-in sound effect that suits it. */
  sound?: string;
  /** Whether it is done with someone else (a hug, a handshake). */
  partner: boolean;
}

type Rule = [RegExp, MotionId];
/** The first rule whose words appear in an action's name picks its motion. Specific phrases come before general ones. */
const RULES: Rule[] = [
  // comedy and falls first, because they reuse everyday words
  [/banana peel|slipping|slip\b/, 'slip'], [/falling from chair|falling backward/, 'fall_back'], [/falling forward|^falling$/, 'fall'],
  [/tripping|stumbling|dropping everything/, 'trip'], [/into a wall|bumping/, 'bump'], [/startled|jumping in fear|popping out|escaping from a box/, 'startle'],
  [/rolling on floor laughing/, 'rofl'], [/laughing uncontrollably|fake laughing|^laughing|tomato laughing|brinjal laughing/, 'laugh'],
  [/crying dramatically|overacting|pretending to be sick/, 'overact'], [/silent crying/, 'sob'], [/crying/, 'cry'],
  [/funny faces|silly pose|sticking out tongue/, 'silly'], [/rolling eyes/, 'shake_head'], [/elevator|escalator/, 'stand_up'], [/reversing a car/, 'drive'], [/presentation/, 'present'], [/rolling chapati/, 'knead'], [/raising eyebrows/, 'gasp'], [/^eating|ice cream/, 'eat'], [/speech|instructions/, 'talk'], [/blood/, 'examine'], [/trumpeting/, 'roar'], [/drying hands/, 'wipe'], [/dancing awkwardly|funny dancing/, 'dance_funny'],
  [/robot danc|like a robot/, 'robot'], [/like a penguin|waddling/, 'waddle'], [/zombie|sleepwalking/, 'zombie'], [/slow motion/, 'slow_motion'],
  [/fast motion|super speed|super running|sprinting/, 'sprint'], [/until dizzy/, 'dizzy'], [/tangled|getting stuck/, 'tangle'],
  [/statue|freezing in place/, 'freeze'], [/snoring/, 'snore'], [/sleeping while standing|falling asleep|dog sleeping|tomato sleeping|brinjal sleeping|^dreaming/, 'sleep'],
  [/sleeping in bed|resting in bed|hospital bed|lying down/, 'lie'], [/daydream|drooling|watching (sunrise|sunset|clouds)|looking at stars/, 'daydream'],
  [/peeking|looking in wrong direction/, 'peek'], [/hiding/, 'hide'], [/chasing own tail/, 'spin'], [/celebrating too early/, 'cheer'],
  [/embarrass|shy/, 'shy'], [/sneez|blowing nose/, 'sneeze'], [/cough|spitting/, 'cough'], [/hiccup|burping/, 'hiccup'], [/yawn|sleepy/, 'yawn'],
  // music before talking, so "singing" and "playing keyboard" win
  [/holding microphone|performing on stage|lip-sync/, 'mic'], [/cheering/, 'cheer'], [/\bsing|choir|anthem/, 'sing'],
  [/taking a bow|bowing|apologi|receiving blessings/, 'bow'],
  [/guitar|sitar|veena/, 'guitar'], [/violin/, 'violin'], [/piano|playing keyboard|harmonium/, 'piano'],
  [/drums|tabla|dhol|mridangam|cymbals/, 'drums'], [/flute/, 'flute'], [/trumpet|saxophone|trumpeting/, 'trumpet'],
  [/tambourine/, 'tambourine'], [/conducting music/, 'conduct'],
  [/classical danc|kuchipudi|bharatanatyam/, 'dance_classical'], [/folk danc|garba|circle danc|teenmaar|bathukamma|bonalu/, 'dance_folk'],
  [/hip-hop/, 'dance_hiphop'], [/breakdanc/, 'breakdance'], [/ballet|spinning dance/, 'ballet'], [/contemporary|slow danc|couple danc/, 'dance_sway'],
  [/bollywood|hand movement dance/, 'dance_hands'], [/bhangra/, 'dance_bhangra'], [/side-step|footwork/, 'dance_steps'],
  [/jump danc/, 'jump'], [/danc|aerobics/, 'dance'],
  // fantasy
  [/hovering|cape waving/, 'hover'], [/super landing|hero entry/, 'super_land'], [/hero exit/, 'super_fly'], [/hero pose|arms akimbo/, 'hero_pose'],
  [/power charging|squeezing expression/, 'power_up'], [/energy blast|laser|magic stars|controlling (fire|water|wind|earth)/, 'blast'],
  [/shield|defensive pose/, 'block'], [/portal|a spell|magic wand|summoning|freezing objects|melting ice|floating objects|duplicates|magical celebration/, 'cast_spell'],
  [/teleport|disappear|reappear|invisible/, 'vanish'], [/transform|turning into|glowing/, 'transform'], [/growing bigger/, 'grow'], [/shrinking/, 'shrink'],
  [/super strength|lifting heavy|weightlifting/, 'weights'], [/fighting pose|wrestling/, 'fight_stance'], [/dodging/, 'dodge'],
  [/victory pose/, 'victory'], [/saving someone|rescuing/, 'rescue'], [/wall climbing|rock climbing|climbing/, 'climb'],
  // animals
  [/barking|meowing|mooing|neighing|clucking|crowing/, 'bark'], [/roaring|growling/, 'roar'], [/purring|romantic|blowing a kiss|flying kiss/, 'love'],
  [/licking/, 'lick'], [/wagging/, 'wag'], [/twitching nose|smelling/, 'sniff'], [/monkey scratching/, 'scratch'], [/monkey swinging|mango swinging/, 'swing_tree'],
  [/spraying water/, 'spray'], [/grazing|chewing grass/, 'graze'], [/slithering/, 'slither'], [/galloping/, 'gallop'], [/turtle walking/, 'walk_slow'],
  [/dolphin jumping|high jumping|hurdle|long jumping|super jumping|trampoline/, 'jump_high'],
  // getting about
  [/rolling|rolling escape/, 'roll'], [/sliding down a slide/, 'slide_down'], [/sliding|sledging/, 'slide'], [/double jumping/, 'double_jump'],
  [/low jumping|puddles/, 'jump_low'], [/jumping jacks/, 'jumping_jacks'], [/skipping rope/, 'skip_rope'], [/jumping/, 'jump'],
  [/\bhopping/, 'hop'], [/skipping/, 'skip'], [/crawling/, 'crawl'], [/kneeling/, 'kneel'], [/standing up|getting up|bear standing|standing in assembly|checking (weight|height)|measuring height|riding an elevator|climbing an escalator/, 'stand_up'],
  [/sitting|sitting down|at desk/, 'sit'], [/bending forward/, 'bend'], [/bending backward/, 'bend_back'], [/bending sideways/, 'bend_side'],
  [/squats exercise/, 'squats'], [/squatting/, 'squat'], [/stretching arms/, 'stretch'], [/stretching|recovering/, 'stretch'], [/walking on toes|tiptoe/, 'tiptoe'],
  [/marching|parade|procession|carrying a flag/, 'march'], [/stomping/, 'stomp'], [/shuffling|sideways walking/, 'shuffle'],
  [/spinning|turning around|walking in circles/, 'spin'], [/balancing|crossing a stream/, 'balance'], [/backward walking|reversing/, 'walk_back'],
  [/slow walking|walking on a slope|descending stairs/, 'walk_slow'], [/fast walking|jogging/, 'jog'], [/sneaking/, 'sneak'],
  [/crutches/, 'limp'], [/wheelchair/, 'drive'],
  // sport
  [/cycling|bicycle racing|mountain biking|riding bicycle|pedalling/, 'pedal'], [/motorcycle|scooter/, 'steer_bike'],
  [/swimming|floating in water/, 'swim'], [/diving/, 'dive'], [/surfing/, 'surf'], [/skating|skateboard/, 'skate'],
  [/goalkeeping/, 'goalkeep'], [/kicking|passing football|playing football/, 'kick'], [/batting|playing cricket/, 'bat'], [/bowling cricket/, 'bowl'],
  [/fielding|catching|fetching/, 'catch'], [/dribbling|playing basketball/, 'dribble'], [/shooting basketball/, 'shoot'],
  [/volleyball/, 'serve_ball'], [/badminton|tennis/, 'swing_racket'], [/boxing/, 'punch'], [/karate|kung fu|judo|taekwondo/, 'martial'],
  [/yoga/, 'yoga'], [/meditat|breathing/, 'meditate'], [/push-ups/, 'pushup'], [/sit-ups/, 'situp'], [/gymnastics/, 'gymnastics'],
  [/running|chasing|escaping|treadmill|exercising/, 'run'],
  // hands and greetings
  [/waving both|throwing hands up|raising both/, 'raise_both'], [/waving|hand greeting|hand farewell|greeting someone|saying goodbye/, 'wave'],
  [/namaste|folding hands|traditional greeting|thanking|begging|forgiving/, 'pray'], [/raising (one )?hand|giving blessings|releasing a balloon|holding an umbrella/, 'raise_hand'],
  [/clapping|praising/, 'clap'], [/snapping|ringing bicycle bell/, 'snap'], [/pointing upward/, 'point_up'], [/pointing downward/, 'point_down'], [/pointing/, 'point'],
  [/thumbs up/, 'thumbs_up'], [/thumbs down/, 'thumbs_down'], [/fingers|counting/, 'count'],
  [/shaking hands|handshake|holding hands|congratulating/, 'shake_hands'], [/high-five/, 'high_five'], [/fist bump/, 'fist_bump'],
  [/crossing arms|jealous|pouting/, 'cross_arms'], [/opening arms|feeling the breeze|enjoying snowfall/, 'arms_open'],
  [/hug|comforting|consoling|gathering with family/, 'hug'], [/swinging arms/, 'swing_arms'], [/rotating arms/, 'rotate_arms'],
  [/covering (face|eyes|mouth)/, 'cover_face'], [/covering ears/, 'cover_ears'], [/scratching head|confused/, 'scratch_head'],
  [/touching|thinking/, 'think'], [/rubbing hands/, 'rub_hands'], [/wringing hands|nervous|biting lips/, 'nervous'],
  // daily life
  [/brushing teeth|dentist/, 'brush'], [/comb|brushing hair|oil to hair|drying hair|tying hair|untying hair|brushing eyebrows/, 'comb'],
  [/looking in mirror|makeup|lipstick|shaving/, 'mirror'],
  [/wearing|removing clothes|removing shoes|changing clothes|buttoning|zipping|adjusting clothes|getting ready|tying shoelaces|seatbelt/, 'dress_up'],
  [/washing (face|hands)|bath|shower|cream|sunscreen|ointment|perfume|cleaning ears/, 'wash'],
  [/washing (clothes|dishes|fruits|a wound)|washing machine/, 'wash'], [/sweeping/, 'sweep'], [/mopping|vacuum/, 'mop'],
  [/cleaning|dusting|wiping|cutting nails|ironing|folding|bandage|first aid|making a bed|arranging pillows/, 'wipe'],
  [/\bhanging|decorating/, 'paint'],
  // food
  [/drinking|syrup|straw/, 'drink'], [/medicine|inhaler/, 'medicine'], [/tasting|chewing|swallowing/, 'taste'],
  [/blowing (hot|birthday)|inflating|blowing bubbles|puffing cheeks/, 'blow'], [/\beating|spoon|fork|chopsticks/, 'eat'],
  [/cutting|peeling|chop/, 'chop'], [/kneading|rolling chapati|origami|folding paper/, 'knead'],
  [/mixing|frying|cooking|baking|making sandwiches|preparing festival sweets|roasting/, 'cook'],
  [/serving/, 'serve'], [/feeding/, 'feed'], [/sharing|giving|distributing|offering|exchanging garlands|helping|delivering/, 'give'],
  // home and work
  [/watering/, 'water_plants'], [/planting|sowing|rangoli|sandcastle|playing with sand|snowman|building blocks|toy house/, 'plant'],
  [/digging|ploughing|farming|gardening/, 'dig'], [/harvesting|selling|picking flowers/, 'harvest'],
  [/reading|newspaper|textbook|question paper|listening carefully|learning/, 'read'],
  [/writing|notes|\bsigning|notebook|exam paper|alphabet|solving|erasing/, 'write'],
  [/typing|keyboard|laptop|computer|programming|emails|mouse|online meeting|remote|drone|machinery|billing|working in a shop|managing office|calculator|printing|scanning|photocopying|filing/, 'type'],
  [/whiteboard|blackboard|painting a wall/, 'paint'], [/drawing|colouring|crayons|design|artwork|ruler/, 'draw'],
  [/selfie/, 'selfie'], [/photograph|photo|recording a video|video call/, 'phone_photo'],
  [/\bphone|telephone|mobile|calls/, 'phone'], [/television/, 'sit'], [/headphones|listening to music/, 'dance_sway'],
  [/hammering|drilling|welding|building a house|laying bricks|repairing|fixing|setting up a tent/, 'hammer'], [/sawing|cutting wood/, 'saw'],
  [/examining|checking|stethoscope|thermometer|blood pressure|x-ray|microscope|globe|experiment|eyesight|dental|blood sample|donating blood|visiting a doctor/, 'examine'],
  [/injection|vaccination|scared/, 'scared'], [/headache|holding head/, 'headache'], [/stomach in pain/, 'in_pain'],
  // vehicles
  [/\browing|sailing/, 'row'], [/riding (a|an) (horse|camel|elephant|bullock|roller|merry|boat|ship)/, 'ride'],
  [/driving|starting a car|stopping a car|parking|operating a train|flying an airplane|flying helicopter/, 'drive'],
  [/boarding|exiting|entering|leaving|visiting|walking|hiking|trekking|exploring|answering a doorbell|bear walking|lion walking|buffalo walking/, 'walk'],
  [/pushing|stroller|shopping cart|hospital trolley/, 'push'], [/pulling/, 'pull'], [/carrying|moving a (chair|table)|arranging/, 'carry'],
  [/lifting/, 'lift'], [/throwing|paper plane|colours|holi/, 'throw'], [/picking|grabbing|collecting|packing|unpacking|putting down|releasing|organizing/, 'pick_up'],
  [/bouncing a ball|playing with a ball/, 'bounce_ball'], [/balloon/, 'catch'], [/swinging on a swing/, 'swing_ride'], [/rocking/, 'rock'],
  [/kite|fishing/, 'kite'], [/bubbles/, 'bubbles'], [/butterflies/, 'catch'],
  [/opening|closing|switching|locking|unlocking|charging|lighting|ringing/, 'reach'],
  // feelings
  [/shouting|arguing|complaining/, 'shout'], [/whispering/, 'whisper'], [/winking/, 'wink'], [/blinking|closing mouth/, 'blink'],
  [/rolling eyes|disappoint/, 'shake_head'], [/smirking|mischiev/, 'mischief'], [/angry|frowning|growl/, 'angry'],
  [/feeling sad|sad about|guilty/, 'sad'], [/surprised|shocked|opening mouth|raising eyebrows/, 'gasp'], [/curious|watching birds/, 'curious'],
  [/excited|celebrat|victory|award|medal|trophy|certificate|good marks|new year|confetti|festival|diwali|christmas|eid|ugadi|sankranti|dussehra/, 'cheer'],
  [/proud/, 'proud'], [/bored/, 'bored'], [/suspicious/, 'suspicious'], [/worried/, 'nervous'],
  [/giggl/, 'giggle'], [/smil|happy|relaxed|showing teeth|changing expression|receiving/, 'happy'],
  [/talking|explaining|teaching|asking|answering|introducing|storytelling|debating|negotiating|discussion|requesting|speaking|pronunciation|reciting|spelling|speech|quiz|presentation|instructions|interview|meeting/, 'talk'],
  [/playing (together|during break|school sports|traditional)/, 'skip'], [/shaking/, 'shake'], [/bouncing/, 'bounce'], [/flying/, 'fly'],
];
/** The motion for a category when no rule matches. */
const BY_CATEGORY: Record<string, MotionId> = {
  movement: 'walk', hands: 'wave', emotions: 'happy', sports: 'jumping_jacks', personal: 'dress_up', food: 'eat', home: 'wipe', social: 'talk',
  music: 'dance', vehicles: 'drive', work: 'type', school: 'write', outdoor: 'walk', animals: 'walk', produce: 'bounce', fantasy: 'cast_spell',
  comedy: 'silly', health: 'examine', festivals: 'cheer', objects: 'pick_up',
};

const FACE_WORDS: [RegExp, Face][] = [
  [/crying|onion crying|fake crying/, 'crying'], [/laugh/, 'laughing'], [/angry|frown|arguing|complain|growl|roar/, 'angry'],
  [/sad|disappoint|guilty|\bpain\b|headache|sick|injur|apologi/, 'sad'], [/scared|fear|worried|nervous|injection|vaccination|startled/, 'worried'],
  [/surprise|shock|startle|eyebrows|opening mouth/, 'surprised'], [/confus|wrong direction|curious|suspicious|thinking|dizzy/, 'confused'],
  [/celebrat|happy|smil|excited|birthday|gift|victory|award|trophy|medal|festival|proud|romantic|kiss|cheer|congratulat|thank|praising|playing|danc|singing|enjoy|giggl|wedding|good marks|recovery|selfie|photo/, 'happy'],
];
const PROP_WORDS: [RegExp, string][] = [
  [/bicycle|cycling|biking|pedalling/, 'bicycle'], [/motorcycle|scooter/, 'motorcycle'], [/\bcar\b|taxi|jeep|parking|seatbelt/, 'car'], [/school bus/, 'bus'], [/\bbus\b/, 'bus'],
  [/truck/, 'truck'], [/tractor|ploughing/, 'tractor'], [/ambulance/, 'ambulance'], [/fire engine/, 'firetruck'], [/police car/, 'police_car'], [/\btrain/, 'train'],
  [/auto-rickshaw/, 'auto'], [/airplane|aeroplane/, 'aeroplane'], [/helicopter/, 'helicopter'], [/boat|ship|sailing|\browing/, 'boat'], [/rocket/, 'rocket'],
  [/wheelchair/, 'wheelchair'], [/trolley|shopping cart|stroller|bullock cart/, 'cart'],
  [/\bphone|telephone|mobile|calls|video call|selfie/, 'phone'], [/laptop|computer|typing|emails|programming|online meeting|using a mouse/, 'laptop'],
  [/television|remote control/, 'television'], [/camera|photograph|photo|recording a video/, 'camera'], [/radio|listening to music/, 'radio'],
  [/book|reading|textbook|newspaper|documents/, 'book'], [/pencil|writing|notebook|notes|\bexam\b|drawing|colouring|crayons|sharpening/, 'pencil'],
  [/blackboard|whiteboard/, 'blackboard'], [/desk|classroom/, 'desk'], [/globe/, 'globe'], [/school bag|packing a bag|unpacking a bag|backpack/, 'school_bag'],
  [/trophy|award|medal|certificate/, 'trophy'], [/cricket|batting|bowling/, 'cricket_bat'], [/football|kicking a ball|playing with a ball|bouncing a ball|throwing a ball|catching a ball|basketball|volleyball|fetching a ball/, 'football'],
  [/kite/, 'kite'], [/balloon/, 'balloon'], [/gift/, 'gift'], [/drums|dhol|tabla|mridangam/, 'drum'], [/guitar|sitar|veena/, 'guitar'],
  [/first aid|bandage|medicine|thermometer|stethoscope|injection|vaccination|ointment|wound/, 'medical_kit'],
  [/sweeping/, 'broom'], [/mopping|washing clothes by hand|bucket/, 'bucket'], [/bed\b|pillows|blankets|sleeping in bed|resting in bed/, 'bed'],
  [/chair|rocking chair/, 'chair'], [/\btable\b(?! tennis)/, 'table'], [/sofa/, 'sofa'], [/cupboard/, 'cupboard'], [/door/, 'door'], [/window|curtain/, 'window'],
  [/lights/, 'lamp'], [/\bfan\b/, 'fan'], [/mirror|makeup|lipstick|shaving/, 'mirror'], [/refrigerator/, 'fridge'], [/frying|cooking|cooking rice/, 'stove'],
  [/pot\b/, 'pot'], [/plate|serving food|dishes/, 'plate'], [/drinking (water|milk|juice)/, 'glass'], [/drinking (tea|coffee)/, 'cup'],
  [/cake|birthday/, 'cake'], [/flower|garden/, 'flower'], [/tree/, 'tree'], [/campfire/, 'fire'], [/\brain\b|umbrella/, 'rain'], [/mountain/, 'mountain'],
  [/temple|offering flowers/, 'temple'], [/hospital/, 'hospital_building'], [/shop|selling|billing/, 'shop'], [/diya|candles/, 'lamp'],
];
const SOUND_WORDS: [RegExp, string][] = [
  [/bell|doorbell/, 'bell'], [/drum|tabla|dhol|mridangam|boxing/, 'drum'], [/pop|bubble|balloon|confetti/, 'pop'],
  [/jump|hop|bounc|trampoline|landing/, 'boing'], [/spin|fly|teleport|disappear|reappear|throw|kick|super speed|blast|laser|swing|whoosh|portal|vanish/, 'whoosh'],
];
const PARTNER = /hug|shaking hands|handshake|high-five|fist bump|holding hands|together|someone|friend|couple|duet|group|feeding|helping|comforting|consoling|arguing|debating|interview|customers|patient|injured|exchanging|teacher|blessings|family/;
const FAST = /fast|sprint|super speed|super running|race|racing|chasing|escaping|quickly|repeatedly|too fast/;
const SLOW = /slow|tiptoe|sneak|turtle|meditat|yoga|daydream/;

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
/** A rough English stem, enough to match "brushes", "brushing" and "brush". */
const IRREGULAR: Record<string, string> = {
  lying: 'lie', lies: 'lie', lay: 'lie', tying: 'tie', ties: 'tie', ran: 'run', rode: 'ride', ate: 'eat', drank: 'drink', sang: 'sing', swam: 'swim',
  flew: 'fly', flies: 'fly', flying: 'fly', sat: 'sit', fell: 'fall', threw: 'throw', caught: 'catch', wrote: 'write', drove: 'drive', dug: 'dig',
  swung: 'swing', slid: 'slide', hid: 'hide', cried: 'cry', cries: 'cry', crying: 'cry', dying: 'die', teeth: 'tooth', feet: 'foot', children: 'child',
};
export function stem(word: string): string {
  let w = IRREGULAR[word.toLowerCase()] ?? word.toLowerCase();
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ies')) w = w.slice(0, -3) + 'y';
  else if (w.length > 4 && /(sh|ch|ss|x)es$/.test(w)) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  if (w.length > 3 && /([b-df-hj-np-tv-z])\1$/.test(w)) w = w.slice(0, -1); // running -> runn -> run
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1); // dance, dancing -> danc
  return w;
}
const IGNORE = new Set(['a', 'an', 'the', 'on', 'in', 'at', 'of', 'to', 'with', 'into', 'from', 'up', 'down', 'one', 'some', 'someth', 'someone', 'object', 'is', 'are', 'and', 'his', 'her', 'their', 'own', 'by', 'for', 'it', 'him', 'them', 'make', 'do', 'doe', 'now', 'then', 'please', 'can', 'will', 'should', 'scene', 'character', 'feel']);
const stems = (s: string) => words(s).filter((w) => !IGNORE.has(w)).map(stem).filter((w) => w && !IGNORE.has(w));

function pick<T>(name: string, table: [RegExp, T][]): T | undefined {
  return table.find(([re]) => re.test(name))?.[1];
}

function build(): LibraryAction[] {
  const out: LibraryAction[] = [];
  for (const cat of ACTION_CATEGORIES) for (const name of cat.actions.split('|')) {
    const number = out.length + 1, key = name.toLowerCase();
    // "Dog barking" and "Tomato walking" are written for one kind of character.
    const first = key.split(' ')[0].replace('chicken', 'hen');
    const species = (cat.id === 'animals' || cat.id === 'produce') && (SPECIES_IDS as string[]).includes(first) ? first : undefined;
    const motion = pick(key, RULES) ?? BY_CATEGORY[cat.id];
    const m = motionOf(motion)!;
    const bodies = BODY_GROUPS.filter((g) => canDo(motion, g));
    const fallbacks = Object.fromEntries(BODY_GROUPS.filter((g) => !bodies.includes(g)).map((g) => [g, motionFor(motion, g)]));
    out.push({
      id: `ACT_${String(number).padStart(3, '0')}`, number, name, key, category: cat.id, categoryName: cat.name, motion, bodies, fallbacks, species,
      seconds: m.loop ? (m.travels ? 3 : Math.min(4, Math.max(2, Math.round(m.beat * 4 * 10) / 10))) : 2,
      loop: m.loop, travels: !!m.travels,
      speed: FAST.test(key) ? 'fast' : SLOW.test(key) ? 'slow' : 'normal',
      expression: pick(key, FACE_WORDS) ?? m.face ?? 'neutral',
      props: [...new Set(PROP_WORDS.filter(([re]) => re.test(key)).map(([, p]) => p))],
      sound: pick(key, SOUND_WORDS),
      partner: PARTNER.test(key),
    });
  }
  return out;
}

/** All 1,000 actions, in order. ACTIONS[0] is ACT_001. */
export const ACTIONS: readonly LibraryAction[] = build();
const BY_KEY = new Map(ACTIONS.map((a) => [a.key, a]));
const STEMS = ACTIONS.map((a) => new Set(stems(a.name)));

/**
 * The action a name, an id ("ACT_042") or a motion ("roll") stands for. Close wordings count too:
 * "brushes her teeth" finds "Brushing teeth". Returns undefined when nothing fits well.
 */
export function findAction(text: unknown): LibraryAction | undefined {
  if (typeof text !== 'string' || !text.trim()) return undefined;
  const q = text.trim().toLowerCase().replace(/_/g, ' ');
  const id = /^act\s*0*(\d{1,4})$/.exec(q);
  if (id) return ACTIONS[Number(id[1]) - 1];
  const exact = BY_KEY.get(q);
  if (exact) return exact;
  const motion = q.replace(/\s+/g, '_');
  const asked = new Set(stems(q));
  if (!asked.size) return Object.hasOwn(MOTIONS, motion) ? virtual(motion as MotionId) : undefined;
  let best: { a: LibraryAction; score: number } | undefined;
  ACTIONS.forEach((a, i) => {
    const mine = STEMS[i];
    if (!mine.size) return;
    const hits = [...mine].filter((w) => asked.has(w)).length;
    if (!hits) return;
    // Every word of the action's name should be asked for; extra words in the request cost a little.
    const score = hits / mine.size - (asked.size - hits) * 0.01 - (a.species ? 0.001 : 0);
    if (!best || score > best.score) best = { a, score };
  });
  if (best && best.score >= 0.99) return best.a;
  // A motion's own name, such as "roll" or "dance_bhangra", plays as the first action that uses it.
  if (Object.hasOwn(MOTIONS, motion)) return ACTIONS.find((a) => a.motion === motion) ?? virtual(motion as MotionId);
  return best && best.score >= 0.5 ? best.a : undefined;
}

/** A motion with no action of its own (such as "on"), wrapped as an action so it plays the same way. */
function virtual(motion: MotionId): LibraryAction {
  const m = motionOf(motion)!;
  return {
    id: motion, number: 0, name: motion.replace(/_/g, ' '), key: motion, category: 'motion', categoryName: 'Motion', motion,
    bodies: BODY_GROUPS.filter((g) => canDo(motion, g)), fallbacks: {}, seconds: 2, loop: m.loop, speed: 'normal', travels: !!m.travels,
    expression: m.face ?? 'neutral', props: [], partner: false,
  };
}

/**
 * The actions whose names best match a request, for the assistant's short list of choices.
 * Only actions with at least one word in the request are offered.
 */
export function suggestActions(request: string, count = 10): LibraryAction[] {
  const asked = new Set(stems(request));
  if (!asked.size) return [];
  return ACTIONS
    .map((a, i) => {
      const mine = STEMS[i], hits = [...mine].filter((w) => asked.has(w)).length;
      return { a, hits, score: hits / Math.max(1, mine.size) + hits * 0.2 };
    })
    .filter((x) => x.hits > 0)
    .sort((x, y) => y.score - x.score || x.a.number - y.a.number)
    .slice(0, count)
    .map((x) => x.a);
}

/** The motion a body of this group plays for the action. */
export const playFor = (action: LibraryAction, group: BodyGroup): string => motionFor(action.motion, group);

/**
 * The most specific action every word of which (apart from a character kind, like "dog") appears in the text,
 * and the words of the text it used. Used to understand plain requests without the model.
 */
export function actionIn(text: string): { action: LibraryAction; words: string[]; size: number } | undefined {
  const all = words(text), asked = new Set(stems(text));
  let best: { action: LibraryAction; size: number; rank: number } | undefined;
  ACTIONS.forEach((a, i) => {
    const need = [...STEMS[i]].filter((w) => !a.species || w !== stem(a.species));
    if (!need.length || !need.every((w) => asked.has(w))) return;
    // More words matched wins; then an action for this kind of character, then a general one.
    const rank = need.length * 10 + (!a.species ? 1 : asked.has(stem(a.species)) ? 2 : 0);
    if (!best || rank > best.rank) best = { action: a, size: need.length, rank };
  });
  if (!best) return undefined;
  const mine = new Set(STEMS[best.action.number - 1]);
  return { action: best.action, size: best.size, words: all.filter((w) => mine.has(stem(w)) || IGNORE.has(w)) };
}
