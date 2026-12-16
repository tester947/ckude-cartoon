/**
 * Reusable, code-drawn movements. Every one of the 1,000 library actions (src/library/actions.ts) plays one of these,
 * so a new character kind gets the whole library for free. Nothing here is an image: each motion is a small function
 * that bends the same skeleton every character shares.
 *
 * Angles are in radians. Arms hang at 0, point sideways at about 1.6 and straight up at about 3; a negative elbow
 * bends the forearm in towards the body. `lean` tips the upper body, `spin` turns the whole body, `lift` raises it
 * and `drop` lowers it.
 */
import type { Limbs } from './person.ts';
import type { Face } from './model.ts';

/** The kinds of body the library knows about. 'thing' is a prop such as a car or a chair. */
export type BodyGroup = 'human' | 'animal' | 'bird' | 'insect' | 'food' | 'creature' | 'thing';
export const BODY_GROUPS: readonly BodyGroup[] = ['human', 'animal', 'bird', 'insect', 'food', 'creature', 'thing'];
/** What only some bodies can do: use their hands finely (wings can't), or sit on and work a vehicle or sports kit. */
export type Need = 'hands' | 'rider';
const ABLE: Record<Exclude<BodyGroup, 'thing'>, readonly Need[]> = {
  human: ['hands', 'rider'], creature: ['hands', 'rider'], animal: ['hands', 'rider'], insect: ['hands'], food: ['hands'], bird: [],
};
/** The few movements a thing can make (drawn in draw.ts). */
export type ThingMove = 'stand' | 'on' | 'spin' | 'shake' | 'bounce';

export interface Motion {
  /** Sets the limbs at time t (seconds). Leave out for standing still. */
  move?: (a: Limbs, t: number) => void;
  /** Keeps going until stopped (true) or settles into a held position (false). */
  loop: boolean;
  /** Seconds for one repeat, so "3 times" lasts the right length. */
  beat: number;
  /** A position the body stays in (sitting, lying down) until it is told to do something else. */
  stays?: boolean;
  /** Moves across the stage when given somewhere to go. */
  travels?: boolean;
  /** Legs fold as if on a seat. */
  sits?: boolean;
  /** The face it shows when the character has no other expression set. `force` shows it always. */
  face?: Face; force?: boolean;
  eyes?: 'shut' | 'blink';
  needs?: Need;
  /** What a body that lacks `needs` does instead. Birds default to pecking, the rest to bouncing. */
  alt?: string; birdAlt?: string;
  /** What a thing (a car, a chair) does instead. */
  thing: ThingMove;
}

const { sin, cos, abs, max, PI } = Math;
const sw = (t: number, speed: number) => sin(t * speed);
type M = Omit<Motion, 'loop' | 'beat' | 'thing'> & Partial<Pick<Motion, 'loop' | 'beat' | 'thing'>>;
/** A looping movement. */
const loop = (beat: number, move: Motion['move'], more: M = {}): Motion => ({ loop: true, beat, thing: 'shake', move, ...more });
/** A held position. */
const hold = (move: Motion['move'], more: M = {}): Motion => ({ loop: false, beat: 1.5, thing: 'stand', move, ...more });

// Reused bits of movement.
const legsWalk = (a: Limbs, t: number, speed = 8, size = 0.45) => { const s = sw(t, speed); a.legL = a.legR = -s * size; };
const armsSwing = (a: Limbs, t: number, speed = 8, size = 0.6) => { const s = sw(t, speed); a.armL = 0.25 + s * size; a.armR = 0.25 - s * size; };
const handToHead = (a: Limbs, side: 'L' | 'R', wiggle = 0) => { if (side === 'R') { a.armR = 0.5; a.elbowR = 2.6 + wiggle; } else { a.armL = 0.5; a.elbowL = 2.6 + wiggle; } };
const handsFront = (a: Limbs, open = 0) => { a.armL = a.armR = 0.9; a.elbowL = a.elbowR = -2.1 + open; };
const squat = (a: Limbs, depth = 40) => { a.drop = depth; a.legL = a.legR = 0.45; a.kneeL = a.kneeR = -0.9; };

export const MOTIONS = {
  // ----- the original 26 poses, unchanged -----
  stand: hold(undefined, { thing: 'stand' }),
  talk: loop(2.1, (a, t) => { a.armR = 0.7 + sin(t * 3) * 0.2; a.elbowR = 0.9; a.head = sin(t * 3) * 0.05; }),
  blink: loop(0.6, undefined, { eyes: 'blink', thing: 'stand' }),
  wave: loop(0.8, (a, t) => { a.armR = 2.3; a.elbowR = 0.3 - sw(t, 8) * 0.6; }, { birdAlt: 'flap' }),
  point: hold((a) => { a.armR = 1.6; }),
  shrug: hold((a) => { a.armL = a.armR = 0.8; a.elbowL = a.elbowR = 1.3; a.headY = 8; a.head = 0.12; }),
  laugh: loop(0.65, (a, t) => { a.lift = abs(sin(t * 10)) * 14; a.armL = a.armR = 0.6; a.elbowL = a.elbowR = -1.4; a.head = sin(t * 5) * 0.1; }, { face: 'laughing', force: true, thing: 'shake' }),
  nod: loop(0.63, (a, t) => { a.headY = abs(sin(t * 5)) * 16; }, { thing: 'bounce' }),
  turn: loop(2.1, (a, t) => { a.turn = cos(t * 3); }, { thing: 'spin' }),
  walk: loop(0.8, (a, t) => { armsSwing(a, t); legsWalk(a, t); }, { travels: true, thing: 'bounce' }),
  run: loop(0.55, (a, t) => { const s = sw(t, 12); a.armL = 0.3 + s; a.armR = 0.3 - s; a.elbowL = a.elbowR = 1.1; a.legL = a.legR = -s * 0.75; a.lift = abs(s) * 30; a.lean = 0.12; }, { travels: true, thing: 'bounce' }),
  sit: hold((a) => { a.drop = 75; }, { stays: true, sits: true }),
  jump: loop(0.63, (a, t) => { a.lift = abs(sin(t * 5)) * 90; a.armL = a.armR = 2.4; }, { thing: 'bounce' }),
  cheer: loop(0.8, (a, t) => { a.armL = a.armR = 2.6 + sw(t, 8) * 0.2; }, { face: 'happy', thing: 'bounce' }),
  gasp: hold((a) => { a.armL = a.armR = 0.9; a.elbowL = a.elbowR = 2.1; a.headY = -6; }, { face: 'surprised', force: true, thing: 'shake' }),
  dance: loop(1.05, (a, t) => { const s = sw(t, 6); a.armL = 1.6 + s; a.armR = 1.6 - s; a.elbowL = a.elbowR = 0.6; a.legL = max(0, s) * 0.5; a.legR = max(0, -s) * 0.5; a.lean = s * 0.12; a.head = -s * 0.1; a.lift = abs(s) * 18; }, { face: 'happy', thing: 'shake' }),
  clap: loop(0.55, (a, t) => { const s = abs(sin(t * 9)); a.armL = a.armR = 0.9; a.elbowL = a.elbowR = -2.1 - s * 0.45; }, { birdAlt: 'flap', thing: 'shake' }),
  eat: loop(0.8, (a, t) => { a.armR = 0.55; a.elbowR = 2.55 + sin(t * 6) * 0.12; a.headY = abs(sin(t * 6)) * 5; }, { birdAlt: 'peck' }),
  sleep: hold((a, t) => { a.drop = 75; a.head = 0.32; a.headY = 14 + sin(t * 1.6) * 4; a.armL = a.armR = 0.15; }, { stays: true, sits: true, eyes: 'shut', loop: true }),
  fly: loop(0.8, (a, t) => { const s = sw(t, 7); a.armL = a.armR = 1.6 + s * 0.6; a.lift = 110 + sin(t * 2.5) * 24; a.legL = -0.2; a.legR = 0.2; }, { travels: true, thing: 'bounce' }),
  swim: loop(1.2, (a, t) => { const s = sw(t, 6); a.lean = 0.55; a.armL = 1.6 + s; a.armR = 1.6 - s; a.legL = 0.25 * s; a.legR = -0.25 * s; a.lift = 30 + sin(t * 3) * 14; }, { travels: true, thing: 'bounce' }),
  fall: hold((a, t) => { a.lean = 0.9; a.armL = a.armR = 2.5 + sin(t * 12) * 0.3; a.legL = 0.5; a.legR = 0.2; a.drop = 45; }, { face: 'surprised', thing: 'shake' }),
  spin: loop(1.26, (a, t) => { a.turn = cos(t * 9); }, { thing: 'spin' }),
  shake: loop(0.4, (a, t) => { const s = sin(t * 30); a.lean = s * 0.07; a.head = -s * 0.1; }, { thing: 'shake' }),
  bounce: loop(0.52, (a, t) => { a.lift = abs(sin(t * 6)) * 60; a.armL = a.armR = 0.8; }, { thing: 'bounce' }),
  on: hold(undefined, { thing: 'on' }),

  // ----- getting about -----
  walk_slow: loop(1.6, (a, t) => { armsSwing(a, t, 4, 0.35); legsWalk(a, t, 4, 0.35); a.headY = sin(t * 4) * 3; }, { travels: true, thing: 'bounce' }),
  jog: loop(0.7, (a, t) => { const s = sw(t, 9); a.armL = 0.3 + s * 0.7; a.armR = 0.3 - s * 0.7; a.elbowL = a.elbowR = 1.3; a.legL = a.legR = -s * 0.55; a.lift = abs(s) * 16; a.lean = 0.06; }, { travels: true, thing: 'bounce' }),
  sprint: loop(0.4, (a, t) => { const s = sw(t, 16); a.armL = 0.3 + s * 1.1; a.armR = 0.3 - s * 1.1; a.elbowL = a.elbowR = 1.2; a.legL = a.legR = -s * 0.9; a.lift = abs(s) * 34; a.lean = 0.25; }, { travels: true, thing: 'bounce' }),
  walk_back: loop(1, (a, t) => { armsSwing(a, t, 6, 0.4); legsWalk(a, t, 6, -0.35); a.lean = -0.08; }, { travels: true, thing: 'bounce' }),
  sneak: loop(1.3, (a, t) => { legsWalk(a, t, 5, 0.3); a.drop = 28; a.lean = 0.22; a.armL = a.armR = 1.1; a.elbowL = a.elbowR = 1.2; a.headY = sin(t * 5) * 4; }, { travels: true, face: 'worried', thing: 'shake' }),
  tiptoe: loop(1.2, (a, t) => { legsWalk(a, t, 5, 0.22); a.lift = 10 + abs(sin(t * 5)) * 6; a.armL = a.armR = 1.3; a.elbowL = a.elbowR = 0.8; }, { travels: true, thing: 'bounce' }),
  march: loop(0.8, (a, t) => { const s = sw(t, 8); a.armL = 0.15 + s * 0.9; a.armR = 0.15 - s * 0.9; a.legL = -max(0, s) * 0.9; a.legR = -max(0, -s) * 0.9; a.kneeL = max(0, s) * 1.2; a.kneeR = max(0, -s) * 1.2; }, { travels: true, thing: 'bounce' }),
  stomp: loop(0.8, (a, t) => { const s = sw(t, 7); a.legL = -max(0, s) * 0.7; a.legR = -max(0, -s) * 0.7; a.lift = abs(s) * 8; a.armL = a.armR = 0.5; a.elbowL = a.elbowR = -1; a.head = s * 0.05; }, { face: 'angry', thing: 'bounce' }),
  shuffle: loop(0.6, (a, t) => { const s = sw(t, 10); a.legL = s * 0.15; a.legR = -s * 0.15; a.lean = s * 0.04; a.armL = a.armR = 0.4; }, { travels: true, thing: 'shake' }),
  skip: loop(0.7, (a, t) => { const s = sw(t, 9); a.lift = abs(s) * 45; a.legL = -max(0, s) * 0.8; a.legR = -max(0, -s) * 0.8; a.armL = 0.3 + s * 0.8; a.armR = 0.3 - s * 0.8; }, { travels: true, face: 'happy', thing: 'bounce' }),
  hop: loop(0.5, (a, t) => { a.lift = abs(sin(t * 6.3)) * 40; a.legL = -0.5; a.kneeL = 1.4; a.armL = a.armR = 1; }, { travels: true, thing: 'bounce' }),
  crawl: loop(1, (a, t) => { const s = sw(t, 6); a.drop = 150; a.lean = 1.25; a.armL = 1.4 + s * 0.4; a.armR = 1.4 - s * 0.4; a.legL = 1 + s * 0.2; a.legR = 1 - s * 0.2; a.kneeL = a.kneeR = -1.4; }, { travels: true, thing: 'shake' }),
  climb: loop(1, (a, t) => { const s = sw(t, 6); a.armL = 2.7 + s * 0.3; a.armR = 2.7 - s * 0.3; a.elbowL = a.elbowR = 0.4; a.legL = -max(0, s) * 0.8; a.legR = -max(0, -s) * 0.8; a.kneeL = max(0, s) * 1.3; a.kneeR = max(0, -s) * 1.3; a.lift = 20 + abs(s) * 14; }, { thing: 'bounce' }),
  waddle: loop(0.7, (a, t) => { const s = sw(t, 9); a.lean = s * 0.18; a.legL = a.legR = -s * 0.18; a.armL = a.armR = 0.7; a.head = -s * 0.08; }, { travels: true, thing: 'shake' }),
  gallop: loop(0.5, (a, t) => { const s = sw(t, 12.5); a.lean = 0.3 + s * 0.12; a.lift = abs(s) * 40; a.armL = a.armR = 1.2 + s * 0.6; a.legL = -s * 0.7; a.legR = -cos(t * 12.5) * 0.7; }, { travels: true, thing: 'bounce' }),
  slither: loop(0.9, (a, t) => { const s = sw(t, 7); a.drop = 60; a.lean = s * 0.3; a.head = -s * 0.25; a.armL = a.armR = 0.1; }, { travels: true, thing: 'shake' }),
  roll: loop(0.9, (a, t) => { a.spin = t * 7; a.drop = 20; a.armL = a.armR = 1.2; a.elbowL = a.elbowR = -1.8; }, { travels: true, thing: 'spin' }),
  slide: loop(1, (a, t) => { a.lean = -0.2; a.legL = -0.35; a.legR = 0.2; a.armL = 1.9 + sin(t * 6) * 0.15; a.armR = 1.7 - sin(t * 6) * 0.15; }, { travels: true, face: 'happy', thing: 'stand' }),
  limp: loop(1.1, (a, t) => { const s = sw(t, 6); a.legL = -s * 0.35; a.legR = -s * 0.15; a.lean = abs(s) * 0.14; a.drop = abs(s) * 14; a.armL = 0.4; a.armR = 0.4; }, { travels: true, face: 'sad', thing: 'shake' }),
  moonwalk: loop(1, (a, t) => { const s = sw(t, 6); a.legL = max(0, s) * 0.4; a.legR = max(0, -s) * 0.4; a.kneeL = -max(0, s) * 0.6; a.kneeR = -max(0, -s) * 0.6; a.lean = -0.06; a.armL = a.armR = 0.5; }, { travels: true, thing: 'shake' }),

  // ----- jumping and landing -----
  jump_high: loop(0.9, (a, t) => { const s = abs(sin(t * 3.5)); a.lift = s * 170; a.armL = a.armR = 2.8; a.kneeL = a.kneeR = (1 - s) * 0.8; }, { thing: 'bounce' }),
  jump_low: loop(0.45, (a, t) => { a.lift = abs(sin(t * 7)) * 35; a.armL = a.armR = 0.9; }, { thing: 'bounce' }),
  double_jump: loop(1.1, (a, t) => { const s = abs(sin(t * 5.7)); a.lift = s * (sin(t * 2.85) > 0 ? 80 : 140); a.armL = a.armR = 2.5; a.turn = cos(t * 5.7) > 0 ? 1 : 0.6; }, { thing: 'bounce' }),
  jumping_jacks: loop(0.6, (a, t) => { const s = abs(sin(t * 5.2)); a.armL = a.armR = 0.3 + s * 2.6; a.legL = a.legR = s * 0.35; a.lift = s * 14; }, { thing: 'bounce' }),
  land: hold((a) => { squat(a, 50); a.armL = a.armR = 1.6; a.lean = 0.15; }, { thing: 'bounce' }),
  dive: loop(1.2, (a, t) => { a.spin = 0.7 + sin(t * 2.6) * 0.3; a.armL = a.armR = 2.9; a.lift = 40; }, { thing: 'spin' }),
  flip: loop(1, (a, t) => { a.spin = t * 6.3; a.lift = abs(sin(t * 3.15)) * 120; a.kneeL = a.kneeR = 1; a.legL = a.legR = -0.6; }, { thing: 'spin' }),

  // ----- body positions -----
  kneel: hold((a) => { a.drop = 62; a.legL = -0.9; a.kneeL = 1.6; a.legR = 0.1; a.kneeR = 1.5; }, { stays: true }),
  squat: hold((a) => { squat(a); a.armL = a.armR = 1.4; }, { stays: true }),
  lie: hold((a, t) => { a.spin = -1.45; a.drop = 125; a.headY = sin(t * 1.6) * 2; }, { stays: true, loop: true }),
  bend: hold((a) => { a.lean = 0.7; a.armL = a.armR = 0.6; a.drop = 10; }),
  bend_back: hold((a) => { a.lean = -0.45; a.armL = a.armR = 2.2; a.head = -0.2; }),
  bend_side: loop(1.6, (a, t) => { const s = sw(t, 4); a.lean = s * 0.4; a.armL = 1 + max(0, s) * 1.8; a.armR = 1 + max(0, -s) * 1.8; }),
  stretch: loop(2, (a, t) => { const s = abs(sin(t * 3)); a.armL = a.armR = 2.4 + s * 0.6; a.lift = s * 12; a.lean = sin(t * 1.5) * 0.06; }, { eyes: 'shut', thing: 'bounce' }),
  balance: loop(2, (a, t) => { a.armL = 1.6 + sin(t * 3) * 0.2; a.armR = 1.6 - sin(t * 3) * 0.2; a.legL = -0.6; a.kneeL = 1.6; a.lean = sin(t * 3) * 0.08; }, { thing: 'shake' }),
  freeze: hold((a) => { a.armL = 1.2; a.armR = 2.1; a.elbowR = 0.4; a.legL = -0.25; a.legR = 0.25; }, { face: 'surprised', thing: 'stand' }),
  hide: loop(0.6, (a, t) => { squat(a, 55); a.armL = a.armR = 0.4; a.elbowL = a.elbowR = -2.9; a.lean = 0.3 + sin(t * 25) * 0.02; }, { face: 'worried', thing: 'shake' }),
  peek: loop(2, (a, t) => { a.lean = 0.35 + sin(t * 3) * 0.12; a.head = 0.2; a.armR = 1.3; a.elbowR = 1.2; }, { face: 'confused', thing: 'shake' }),
  stand_up: hold((a) => { a.armL = a.armR = 0.3; a.lift = 4; }),
  reach: hold((a, t) => { a.armR = 1.45; a.elbowR = -0.3 + sin(t * 4) * 0.05; a.lean = 0.08; }, { birdAlt: 'peck', thing: 'on' }),

  // ----- falling and comedy -----
  fall_back: hold((a, t) => { a.lean = -0.9; a.armL = a.armR = 2.5 + sin(t * 12) * 0.3; a.legL = -0.4; a.legR = -0.1; a.drop = 45; }, { face: 'surprised', thing: 'shake' }),
  slip: loop(0.9, (a, t) => { const s = sw(t, 7); a.lean = -0.35 + s * 0.2; a.legL = -0.9 - s * 0.3; a.legR = 0.4; a.armL = a.armR = 2.4 + s * 0.4; a.lift = abs(s) * 20; }, { face: 'surprised', thing: 'shake' }),
  trip: loop(0.9, (a, t) => { const s = sw(t, 7); a.lean = 0.6 + s * 0.2; a.legR = 0.6; a.legL = -0.3; a.armL = a.armR = 1.8 + s * 0.6; }, { face: 'surprised', thing: 'shake' }),
  dizzy: loop(1.4, (a, t) => { a.lean = sin(t * 4.5) * 0.25; a.head = cos(t * 4.5) * 0.25; a.armL = 0.6 + sin(t * 4.5) * 0.3; a.armR = 0.6 - sin(t * 4.5) * 0.3; a.legL = -0.15; a.legR = 0.15; }, { face: 'confused', thing: 'spin' }),
  faint: hold((a) => { a.spin = 1.45; a.drop = 125; a.armL = a.armR = 1.2; }, { stays: true, eyes: 'shut', thing: 'stand' }),
  bump: loop(0.8, (a, t) => { const s = abs(sin(t * 8)); a.lean = -0.4 * s; a.armL = a.armR = 0.7; a.head = -0.2 * s; }, { face: 'surprised', thing: 'shake' }),
  startle: loop(0.6, (a, t) => { const s = abs(sin(t * 5.3)); a.lift = s * 60; a.armL = a.armR = 2.4; a.elbowL = a.elbowR = 0.8; a.legL = -0.2; a.legR = 0.2; }, { face: 'surprised', force: true, thing: 'bounce' }),
  silly: loop(0.9, (a, t) => { const s = sw(t, 7); a.armL = 2.4 + s * 0.4; a.elbowL = 1.4; a.armR = 0.4 - s * 0.3; a.elbowR = -1.8; a.legL = -0.5; a.kneeL = 1.2; a.head = s * 0.2; a.lean = -s * 0.1; }, { face: 'laughing', thing: 'shake' }),
  robot: loop(1, (a, t) => { const step = Math.floor(t * 4) % 4; a.armL = [0.2, 1.6, 1.6, 0.2][step]; a.armR = [1.6, 1.6, 0.2, 0.2][step]; a.elbowL = a.elbowR = step % 2 ? 1.57 : 0; a.head = [0, 0.15, 0, -0.15][step]; }, { thing: 'shake' }),
  zombie: loop(1.4, (a, t) => { legsWalk(a, t, 4.5, 0.25); a.armL = a.armR = 1.5; a.head = 0.3; a.lean = sin(t * 4.5) * 0.08; }, { travels: true, eyes: 'blink', thing: 'shake' }),
  slow_motion: loop(3, (a, t) => { const s = sw(t, 2); a.armL = 0.3 + s; a.armR = 0.3 - s; a.elbowL = a.elbowR = 1.1; a.legL = a.legR = -s * 0.7; a.lift = abs(s) * 24; a.lean = 0.12; }, { travels: true, thing: 'bounce' }),
  tangle: loop(0.7, (a, t) => { const s = sw(t, 9); a.armL = 2.2 + s * 0.4; a.armR = 2 - s * 0.4; a.elbowL = -2; a.elbowR = 1.8; a.legL = 0.3; a.legR = -0.3; a.lean = s * 0.15; }, { face: 'worried', thing: 'shake' }),
  overact: loop(1.2, (a, t) => { const s = sw(t, 5); a.armR = 2.8; a.elbowR = 0.3; a.armL = 0.6; a.elbowL = -2.4; a.lean = -0.2 + s * 0.1; a.head = -0.25; }, { face: 'crying', thing: 'shake' }),

  // ----- hands and arms -----
  wave_both: loop(0.8, (a, t) => { const s = sw(t, 8); a.armL = a.armR = 2.4; a.elbowL = 0.3 + s * 0.6; a.elbowR = 0.3 - s * 0.6; }, { face: 'happy', birdAlt: 'flap' }),
  raise_hand: hold((a, t) => { a.armR = 2.9; a.elbowR = sin(t * 3) * 0.08; }, { birdAlt: 'flap' }),
  raise_both: hold((a) => { a.armL = a.armR = 2.8; }, { thing: 'bounce' }),
  snap: loop(0.5, (a, t) => { a.armR = 0.9; a.elbowR = 1.8 + abs(sin(t * 12.5)) * 0.3; a.head = sin(t * 6.3) * 0.06; }, { needs: 'hands' }),
  point_up: hold((a) => { a.armR = 2.95; }),
  point_down: hold((a) => { a.armR = 0.7; a.head = 0.15; }),
  thumbs_up: hold((a) => { a.armR = 0.9; a.elbowR = 1.4; }, { face: 'happy', needs: 'hands', birdAlt: 'nod' }),
  thumbs_down: hold((a) => { a.armR = 0.9; a.elbowR = -0.4; }, { face: 'sad', needs: 'hands', birdAlt: 'shake_head' }),
  count: loop(1, (a, t) => { a.armL = a.armR = 0.9; a.elbowL = 1.5; a.elbowR = 1.5 + sin(t * 6.3) * 0.25; a.head = 0.12; }, { needs: 'hands', birdAlt: 'nod' }),
  cross_arms: hold((a) => { a.armL = a.armR = 0.6; a.elbowL = a.elbowR = -2.3; }, { birdAlt: 'stand' }),
  hands_on_hips: hold((a) => { a.armL = a.armR = 0.75; a.elbowL = a.elbowR = -1.7; a.lean = -0.04; }),
  arms_open: hold((a) => { a.armL = a.armR = 1.9; a.elbowL = a.elbowR = 0.2; }, { face: 'happy' }),
  hug: loop(1.5, (a, t) => { a.armL = a.armR = 1.3; a.elbowL = a.elbowR = -1.9 - abs(sin(t * 4)) * 0.2; a.head = 0.1; a.lean = 0.06; }, { face: 'happy', eyes: 'shut' }),
  cover_face: loop(0.6, (a, t) => { a.armL = a.armR = 0.45; a.elbowL = a.elbowR = -2.75; a.head = 0.15; a.lean = sin(t * 10) * 0.03; }, { face: 'sad', thing: 'shake' }),
  cover_ears: hold((a) => { a.armL = a.armR = 0.9; a.elbowL = a.elbowR = 2.3; a.head = 0.05; }, { eyes: 'shut', face: 'worried', thing: 'shake' }),
  scratch_head: loop(0.4, (a, t) => { handToHead(a, 'R', sin(t * 16) * 0.12); a.head = -0.1; }, { face: 'confused' }),
  think: loop(2.5, (a, t) => { a.armR = 0.8; a.elbowR = 2.3; a.armL = 0.6; a.elbowL = -2.1; a.head = -0.12 + sin(t * 2.5) * 0.04; }, { face: 'confused', thing: 'stand' }),
  rub_hands: loop(0.4, (a, t) => { handsFront(a, sin(t * 16) * 0.12); }, { face: 'happy', needs: 'hands' }),
  pray: hold((a) => { a.armL = a.armR = 0.7; a.elbowL = a.elbowR = -2.4; a.head = 0.08; }, { eyes: 'shut' }),
  bow: hold((a) => { a.lean = 0.55; a.armL = a.armR = 0.15; a.head = 0.15; }, { thing: 'bounce' }),
  salute: hold((a) => { a.armR = 1.3; a.elbowR = 2.1; }),
  high_five: loop(0.8, (a, t) => { a.armR = 2.5 + abs(sin(t * 8)) * 0.3; a.elbowR = 0.2; a.lean = 0.08; }, { face: 'happy' }),
  shake_hands: loop(0.5, (a, t) => { a.armR = 0.9; a.elbowR = 0.5 + sin(t * 12.5) * 0.15; a.lean = 0.05; }, { face: 'happy' }),
  fist_bump: loop(0.8, (a, t) => { a.armR = 1.2 + abs(sin(t * 8)) * 0.3; a.elbowR = 0.6; }, { face: 'happy' }),
  carry: loop(0.8, (a, t) => { legsWalk(a, t, 7, 0.3); a.armL = a.armR = 1; a.elbowL = a.elbowR = -1.6; a.lean = -0.08; }, { travels: true }),
  pick_up: loop(1.8, (a, t) => { const s = abs(sin(t * 1.75)); a.lean = s * 0.8; a.drop = s * 20; a.armL = a.armR = 0.3 + s * 0.3; }, { thing: 'bounce' }),
  push: loop(1, (a, t) => { legsWalk(a, t, 6, 0.3); a.lean = 0.35; a.armL = a.armR = 1.5; a.elbowL = a.elbowR = 0.3; }, { travels: true, thing: 'shake' }),
  pull: loop(1, (a, t) => { legsWalk(a, t, 6, 0.25); a.lean = -0.3; a.armL = a.armR = 1.4; a.elbowL = a.elbowR = 0.2 + sin(t * 6) * 0.1; }, { travels: true, thing: 'shake' }),
  lift: loop(1.6, (a, t) => { const s = abs(sin(t * 2)); squat(a, (1 - s) * 40); a.armL = a.armR = 1.6 + s * 1.2; a.elbowL = a.elbowR = -0.6 * (1 - s); }, { thing: 'bounce' }),
  throw: loop(1, (a, t) => { const p = (t % 1); a.armR = p < 0.6 ? 2.6 : 1.2; a.elbowR = p < 0.6 ? 1.2 : 0; a.lean = p < 0.6 ? -0.15 : 0.2; a.armL = 1.2; }, { thing: 'shake' }),
  catch: loop(1, (a, t) => { a.armL = a.armR = 2.1 + sin(t * 6.3) * 0.2; a.elbowL = a.elbowR = -0.6; a.lift = abs(sin(t * 3.1)) * 12; }, { face: 'happy' }),
  swing_arms: loop(0.9, (a, t) => { const s = sw(t, 7); a.armL = 1 + s * 1.4; a.armR = 1 - s * 1.4; }),
  rotate_arms: loop(0.8, (a, t) => { a.armL = a.armR = 1.6 + sin(t * 8) * 1.2; a.elbowL = a.elbowR = cos(t * 8) * 0.4; }),
  wipe: loop(0.6, (a, t) => { a.armR = 1.1 + sin(t * 10) * 0.35; a.elbowR = -1.2 + cos(t * 10) * 0.35; a.armL = 0.9; a.elbowL = -1.6; }, { needs: 'hands' }),

  // ----- daily life and work -----
  type: loop(0.4, (a, t) => { a.armL = a.armR = 0.8; a.elbowL = -1.6 + sin(t * 16) * 0.12; a.elbowR = -1.6 - sin(t * 16) * 0.12; a.head = 0.12; }, { needs: 'hands' }),
  write: loop(0.8, (a, t) => { a.armR = 0.8; a.elbowR = -1.5 + sin(t * 10) * 0.12; a.armL = 0.7; a.elbowL = -1.7; a.head = 0.16; }, { needs: 'hands' }),
  read: loop(3, (a, t) => { a.armL = a.armR = 0.85; a.elbowL = a.elbowR = -1.9; a.head = 0.18 + sin(t * 2) * 0.03; }, { needs: 'hands', thing: 'stand' }),
  phone: loop(2, (a, t) => { a.armR = 0.9; a.elbowR = 2.35; a.head = 0.1; a.armL = 0.3 + sin(t * 3) * 0.2; a.elbowL = 0.8; }, { needs: 'hands' }),
  drink: loop(1.6, (a, t) => { const s = abs(sin(t * 2)); a.armR = 0.55; a.elbowR = 2.2 + s * 0.4; a.head = -s * 0.2; }, { birdAlt: 'peck' }),
  brush: loop(0.3, (a, t) => { a.armR = 0.6; a.elbowR = 2.35 + sin(t * 20) * 0.12; }, { needs: 'hands' }),
  comb: loop(0.6, (a, t) => { handToHead(a, 'R', sin(t * 10) * 0.25); a.head = 0.08; }, { needs: 'hands' }),
  wash: loop(0.5, (a, t) => { handsFront(a, sin(t * 12) * 0.25); a.armL = a.armR = 0.75 + sin(t * 12) * 0.1; a.head = 0.15; }, { needs: 'hands' }),
  dress_up: loop(1.2, (a, t) => { const s = sw(t, 5); a.armL = 1.5 + s * 0.8; a.armR = 1.5 - s * 0.8; a.elbowL = a.elbowR = -1.2; a.head = s * 0.08; }, { needs: 'hands' }),
  mirror: loop(2, (a, t) => { a.armR = 0.9; a.elbowR = -1.8; a.head = sin(t * 3) * 0.15; a.turn = 0.75 + sin(t * 3) * 0.25; }, { face: 'happy', thing: 'stand' }),
  sweep: loop(0.9, (a, t) => { const s = sw(t, 7); a.lean = 0.25; a.armL = a.armR = 0.6 + s * 0.35; a.elbowL = a.elbowR = -0.8; }, { needs: 'hands' }),
  mop: loop(1.2, (a, t) => { const s = sw(t, 5); a.lean = 0.2 + s * 0.08; a.armL = a.armR = 0.8 + s * 0.4; a.elbowL = a.elbowR = -1; legsWalk(a, t, 5, 0.1); }, { needs: 'hands' }),
  hammer: loop(0.5, (a, t) => { const s = abs(sin(t * 6.3)); a.armR = 1 + s * 1.6; a.elbowR = s * 0.6; a.lean = 0.2; a.armL = 0.8; a.elbowL = -1.4; }, { needs: 'hands', thing: 'shake' }),
  dig: loop(1, (a, t) => { const s = abs(sin(t * 3.15)); a.lean = 0.3 + s * 0.35; a.armL = a.armR = 0.4 + s * 0.5; a.elbowL = a.elbowR = -0.9; }, { needs: 'hands', birdAlt: 'peck' }),
  stir: loop(0.7, (a, t) => { a.armR = 0.9 + sin(t * 9) * 0.25; a.elbowR = -1.5 + cos(t * 9) * 0.25; a.armL = 0.8; a.elbowL = -1.7; a.head = 0.18; }, { needs: 'hands' }),
  chop: loop(0.4, (a, t) => { const s = abs(sin(t * 7.8)); a.armR = 0.9 + s * 0.6; a.elbowR = -1.3; a.armL = 0.8; a.elbowL = -1.8; a.head = 0.18; }, { needs: 'hands' }),
  knead: loop(0.6, (a, t) => { const s = abs(sin(t * 5.2)); a.armL = a.armR = 0.8 + s * 0.2; a.elbowL = a.elbowR = -1.6 + s * 0.4; a.lean = 0.15 + s * 0.1; }, { needs: 'hands' }),
  saw: loop(0.6, (a, t) => { const s = sw(t, 10.5); a.armR = 1 + s * 0.4; a.elbowR = -0.8 - s * 0.5; a.lean = 0.25; a.armL = 0.9; a.elbowL = -1.6; }, { needs: 'hands' }),
  paint: loop(1, (a, t) => { const s = sw(t, 6.3); a.armR = 1.6 + s * 0.9; a.elbowR = 0.4; a.armL = 0.5; }, { needs: 'hands' }),
  draw: loop(1.2, (a, t) => { a.armR = 1.2 + sin(t * 5) * 0.2; a.elbowR = -0.6 + cos(t * 5) * 0.3; a.head = 0.15; }, { needs: 'hands' }),
  water_plants: loop(2, (a, t) => { a.armR = 1.3; a.elbowR = -0.3 + sin(t * 3) * 0.2; a.lean = 0.12; a.head = 0.2; }, { needs: 'hands' }),
  plant: loop(1.4, (a, t) => { squat(a, 50); a.lean = 0.45; a.armL = a.armR = 0.5 + abs(sin(t * 4.5)) * 0.3; }, { needs: 'hands', birdAlt: 'peck' }),
  harvest: loop(1, (a, t) => { const s = abs(sin(t * 3.15)); a.lean = 0.5 * s; a.armR = 0.4 + s * 0.4; a.elbowR = -0.4; a.armL = 1; a.elbowL = -1.6; }, { needs: 'hands' }),
  serve: loop(1.4, (a, t) => { legsWalk(a, t, 5, 0.2); a.armR = 1.4; a.elbowR = 1.5; a.armL = 0.3; }, { needs: 'hands', travels: true, face: 'happy' }),
  give: loop(1.6, (a, t) => { const s = abs(sin(t * 2)); a.armL = a.armR = 0.9 + s * 0.4; a.elbowL = a.elbowR = -1.6 + s * 0.6; a.lean = s * 0.12; }, { face: 'happy' }),
  feed: loop(1, (a, t) => { a.armR = 1.3 + sin(t * 6.3) * 0.2; a.elbowR = 0.6; a.lean = 0.1; a.armL = 0.3; }, { face: 'happy', birdAlt: 'peck' }),
  cook: loop(0.9, (a, t) => { a.armR = 1 + sin(t * 7) * 0.2; a.elbowR = -1.2 + abs(sin(t * 7)) * 0.4; a.armL = 0.8; a.elbowL = -1.4; a.head = 0.15; }, { needs: 'hands' }),
  taste: loop(1.2, (a, t) => { a.armR = 0.55; a.elbowR = 2.4; a.head = -0.1 + sin(t * 5) * 0.05; }, { face: 'happy', birdAlt: 'peck' }),
  blow: loop(1, (a, t) => { a.armL = a.armR = 0.7; a.elbowL = a.elbowR = -2.3; a.lean = 0.1 + abs(sin(t * 3.15)) * 0.08; }, { face: 'surprised' }),
  phone_photo: loop(2, (a, t) => { a.armL = a.armR = 1.7; a.elbowL = a.elbowR = -1.6; a.head = sin(t * 3) * 0.04; }, { face: 'happy', needs: 'hands' }),
  selfie: loop(2, (a, t) => { a.armR = 2.4; a.elbowR = 0.5; a.head = 0.15; a.armL = 0.75; a.elbowL = -1.7; a.lean = sin(t * 3) * 0.04; }, { face: 'happy', needs: 'hands' }),
  present: loop(2, (a, t) => { a.armR = 1.6 + sin(t * 3) * 0.3; a.elbowR = 0.3; a.armL = 0.6; a.head = sin(t * 3) * 0.06; }, { face: 'happy' }),
  examine: loop(2, (a, t) => { a.lean = 0.25; a.armR = 1; a.elbowR = -1.2; a.armL = 0.9; a.elbowL = -1.4; a.head = 0.2 + sin(t * 3) * 0.04; }, { needs: 'hands', thing: 'stand' }),
  medicine: loop(1.6, (a, t) => { a.armR = 0.55; a.elbowR = 2.3 + abs(sin(t * 2)) * 0.2; a.head = -0.12; }, { face: 'sad', birdAlt: 'peck' }),
  in_pain: loop(0.8, (a, t) => { a.armL = a.armR = 0.7; a.elbowL = a.elbowR = -2.2; a.lean = 0.3 + sin(t * 8) * 0.04; a.drop = 15; }, { face: 'crying', thing: 'shake' }),
  headache: loop(0.8, (a, t) => { a.armL = a.armR = 0.6; a.elbowL = a.elbowR = 2.5; a.head = sin(t * 8) * 0.06; }, { face: 'sad', eyes: 'shut', thing: 'shake' }),

  // ----- riding and driving -----
  drive: hold((a, t) => { a.drop = 75; a.armL = a.armR = 1.1; a.elbowL = a.elbowR = -1.3 + sin(t * 3) * 0.15; a.lean = sin(t * 3) * 0.04; }, { stays: true, sits: true, loop: true, needs: 'rider', alt: 'roll', birdAlt: 'fly', thing: 'shake' }),
  pedal: loop(0.7, (a, t) => { a.drop = 50; a.legL = -0.7 + sin(t * 9) * 0.5; a.legR = -0.7 - sin(t * 9) * 0.5; a.kneeL = 1.4 + cos(t * 9) * 0.4; a.kneeR = 1.4 - cos(t * 9) * 0.4; a.armL = a.armR = 1.3; a.elbowL = a.elbowR = -0.8; a.lean = 0.2; }, { travels: true, needs: 'rider', alt: 'roll', birdAlt: 'fly', thing: 'shake' }),
  ride: hold((a, t) => { a.drop = 75; a.legL = a.legR = 0.6; a.armL = a.armR = 1.2; a.elbowL = a.elbowR = -1; a.lift = abs(sin(t * 8)) * 16; a.lean = 0.12; }, { stays: true, sits: true, loop: true, travels: true, needs: 'rider', alt: 'hop', birdAlt: 'fly', thing: 'bounce' }),
  row: loop(1.3, (a, t) => { const s = sw(t, 5); a.drop = 75; a.lean = s * 0.35; a.armL = a.armR = 1.5 - s * 0.4; a.elbowL = a.elbowR = -0.6 - s * 0.6; }, { sits: true, needs: 'rider', alt: 'roll', birdAlt: 'swim', thing: 'shake' }),
  skate: loop(1.2, (a, t) => { const s = sw(t, 5); a.lean = 0.15 + s * 0.08; a.legL = s * 0.4; a.legR = -0.1; a.armL = 1 + s * 0.6; a.armR = 1 - s * 0.6; a.lift = 6; }, { travels: true, needs: 'rider', alt: 'roll', birdAlt: 'slide', thing: 'stand' }),
  surf: loop(1.6, (a, t) => { const s = sw(t, 4); a.drop = 20; a.legL = -0.35; a.legR = 0.35; a.armL = a.armR = 1.6 + s * 0.3; a.lean = s * 0.15; a.lift = 20 + s * 15; }, { travels: true, needs: 'rider', alt: 'bounce', thing: 'bounce' }),
  steer_bike: hold((a, t) => { a.drop = 60; a.legL = a.legR = -0.5; a.kneeL = a.kneeR = 1.2; a.armL = a.armR = 1.3; a.elbowL = a.elbowR = -0.7; a.lean = 0.2; a.lift = abs(sin(t * 10)) * 4; }, { stays: true, sits: true, loop: true, travels: true, needs: 'rider', alt: 'roll', birdAlt: 'fly', thing: 'shake' }),

  // ----- sport and fitness -----
  kick: loop(0.9, (a, t) => { const p = t % 0.9; a.legR = p < 0.45 ? -0.2 : -1.2; a.kneeR = p < 0.45 ? 0.8 : 0; a.armL = 1.2; a.armR = 0.5; a.lean = -0.1; }, { thing: 'bounce' }),
  punch: loop(0.5, (a, t) => { const s = sw(t, 12.5); a.armL = 1.5; a.armR = 1.5; a.elbowL = max(0, s) > 0.5 ? -0.2 : -1.9; a.elbowR = max(0, -s) > 0.5 ? -0.2 : -1.9; a.legL = -0.3; a.legR = 0.3; a.lean = s * 0.06; }, { face: 'angry', thing: 'shake' }),
  martial: loop(1, (a, t) => { const p = t % 1; a.legL = -0.3; a.legR = p < 0.5 ? 0.3 : -1.4; a.armL = 1.5; a.elbowL = -1.6; a.armR = p < 0.5 ? 1.6 : 0.6; a.elbowR = p < 0.5 ? 0 : -1.6; a.drop = 15; }, { face: 'angry', thing: 'shake' }),
  fight_stance: loop(0.9, (a, t) => { a.legL = -0.35; a.legR = 0.35; a.drop = 18 + abs(sin(t * 7)) * 6; a.armL = a.armR = 1.1; a.elbowL = a.elbowR = -2; }, { face: 'angry', thing: 'shake' }),
  block: hold((a) => { a.armL = a.armR = 1.5; a.elbowL = a.elbowR = -2.4; a.lean = -0.1; a.legL = -0.3; a.legR = 0.3; }, { face: 'worried', thing: 'shake' }),
  dodge: loop(0.8, (a, t) => { const s = sw(t, 8); a.lean = s * 0.4; a.drop = abs(s) * 20; a.armL = a.armR = 1.2; a.elbowL = a.elbowR = -1.5; }, { face: 'surprised', thing: 'shake' }),
  bat: loop(1.2, (a, t) => { const p = (t % 1.2) / 1.2; const sw2 = p < 0.6 ? 0 : 1; a.armL = a.armR = 1.2 + sw2 * 1.2; a.elbowL = a.elbowR = -1.8 + sw2 * 1.4; a.lean = -0.1 + sw2 * 0.25; a.legL = -0.35; a.legR = 0.35; a.turn = sw2 ? 0.8 : 1; }, { needs: 'hands', birdAlt: 'peck', thing: 'shake' }),
  bowl: loop(1.2, (a, t) => { const p = (t % 1.2) / 1.2; a.armR = 0.3 + p * 2.8; a.lean = -0.1 + p * 0.35; legsWalk(a, t, 5, 0.3); }, { travels: true }),
  dribble: loop(0.5, (a, t) => { a.armR = 0.8; a.elbowR = -0.4 + abs(sin(t * 6.3)) * 0.6; a.lean = 0.15; a.drop = 12; legsWalk(a, t, 6.3, 0.2); }, { travels: true, needs: 'hands', birdAlt: 'hop' }),
  shoot: loop(1.2, (a, t) => { const s = abs(sin(t * 2.6)); a.armL = a.armR = 1.5 + s * 1.4; a.elbowL = a.elbowR = 1.2 - s * 1.2; a.lift = s * 50; }, { needs: 'hands', birdAlt: 'jump', thing: 'bounce' }),
  serve_ball: loop(1.2, (a, t) => { const p = (t % 1.2) / 1.2; a.armL = 2.6 - p * 0.6; a.armR = p < 0.5 ? 2.8 : 1.6; a.elbowR = p < 0.5 ? 1.4 : 0; a.lift = p > 0.4 && p < 0.7 ? 30 : 0; }, { needs: 'hands', birdAlt: 'jump' }),
  swing_racket: loop(0.9, (a, t) => { const s = sw(t, 7); a.armR = 1.5 + s * 0.9; a.elbowR = -0.4 + s * 0.5; a.turn = 0.8 + s * 0.2; a.legL = -0.3; a.legR = 0.3; }, { needs: 'hands', birdAlt: 'flap' }),
  goalkeep: loop(1.2, (a, t) => { const s = sw(t, 5); a.lean = s * 0.5; a.armL = a.armR = 2.3 + abs(s) * 0.4; a.drop = 20; a.legL = -0.4; a.legR = 0.4; }, { thing: 'shake' }),
  yoga: hold((a, t) => { a.armL = a.armR = 3; a.elbowL = a.elbowR = -0.25; a.legL = -0.8; a.kneeL = 2; a.lean = sin(t * 2) * 0.03; }, { eyes: 'shut', loop: true, thing: 'stand' }),
  meditate: hold((a, t) => { a.drop = 75; a.armL = a.armR = 0.55; a.elbowL = a.elbowR = -0.6; a.headY = sin(t * 1.5) * 3; }, { stays: true, sits: true, loop: true, eyes: 'shut', thing: 'stand' }),
  pushup: loop(1.2, (a, t) => { const s = abs(sin(t * 2.6)); a.spin = -1.35; a.drop = 110 - s * 25; a.armL = a.armR = 1.6; a.elbowL = a.elbowR = (1 - s) * 1.2; }, { thing: 'bounce' }),
  situp: loop(1.4, (a, t) => { const s = abs(sin(t * 2.25)); a.drop = 75; a.lean = -1.2 + s * 1.2; a.armL = a.armR = 0.6; a.elbowL = a.elbowR = 2.4; }, { sits: true, thing: 'bounce' }),
  squats: loop(1.2, (a, t) => { const s = abs(sin(t * 2.6)); squat(a, s * 60); a.armL = a.armR = 1.5; }, { thing: 'bounce' }),
  weights: loop(1.4, (a, t) => { const s = abs(sin(t * 2.25)); a.armL = a.armR = 1.6 + s * 1.3; a.elbowL = a.elbowR = (1 - s) * 1.4; a.drop = (1 - s) * 15; }, { face: 'angry', needs: 'hands', birdAlt: 'flap', thing: 'bounce' }),
  skip_rope: loop(0.55, (a, t) => { a.lift = abs(sin(t * 5.7)) * 35; a.armL = a.armR = 0.7 + sin(t * 11.4) * 0.3; a.elbowL = a.elbowR = 0.6; }, { needs: 'hands', birdAlt: 'hop', thing: 'bounce' }),
  gymnastics: loop(1.4, (a, t) => { a.spin = sin(t * 2.25) > 0 ? t * 4.5 : 0; a.armL = a.armR = 2.9; a.legL = -0.4; a.legR = 0.4; a.lift = abs(sin(t * 2.25)) * 60; }, { thing: 'spin' }),

  // ----- feelings -----
  cry: loop(0.7, (a, t) => { a.armL = a.armR = 0.5; a.elbowL = a.elbowR = 2.55; a.head = 0.18; a.headY = 8 + abs(sin(t * 9)) * 6; }, { face: 'crying', force: true, thing: 'shake' }),
  sob: loop(1, (a, t) => { a.head = 0.3; a.headY = 12 + abs(sin(t * 6)) * 8; a.armL = a.armR = 0.15; a.lean = 0.12; }, { face: 'crying', thing: 'shake' }),
  giggle: loop(0.5, (a, t) => { a.lift = abs(sin(t * 12.5)) * 6; a.armR = 0.6; a.elbowR = -2.6; a.head = sin(t * 6) * 0.08; }, { face: 'laughing', thing: 'shake' }),
  rofl: loop(0.8, (a, t) => { a.spin = -1.45 + sin(t * 8) * 0.25; a.drop = 125; a.armL = a.armR = 0.9; a.elbowL = a.elbowR = -2; a.legL = -0.6 + sin(t * 8) * 0.4; }, { face: 'laughing', force: true, thing: 'spin' }),
  angry: loop(0.5, (a, t) => { a.armL = a.armR = 0.45; a.elbowL = a.elbowR = -0.7; a.lean = 0.08; a.lift = abs(sin(t * 12.5)) * 6; a.head = sin(t * 25) * 0.03; }, { face: 'angry', force: true, thing: 'shake' }),
  scared: loop(0.3, (a, t) => { const s = sin(t * 40); a.armL = a.armR = 0.8; a.elbowL = a.elbowR = -2.2; a.drop = 20; a.lean = -0.08 + s * 0.04; a.head = s * 0.06; a.legL = -0.12; a.legR = 0.12; }, { face: 'worried', force: true, thing: 'shake' }),
  shiver: loop(0.25, (a, t) => { const s = sin(t * 50); a.armL = a.armR = 0.6; a.elbowL = a.elbowR = -2.4; a.lean = s * 0.03; a.head = -s * 0.04; }, { face: 'worried', thing: 'shake' }),
  sad: hold((a, t) => { a.head = 0.25; a.headY = 10; a.armL = a.armR = 0.1; a.lean = 0.1; a.drop = 6 + sin(t * 1.5) * 2; }, { face: 'sad', loop: true, thing: 'stand' }),
  happy: loop(0.9, (a, t) => { const s = sw(t, 7); a.lift = abs(s) * 12; a.armL = a.armR = 0.7 + abs(s) * 0.4; a.head = s * 0.08; }, { face: 'happy', force: true, thing: 'bounce' }),
  excited: loop(0.5, (a, t) => { const s = abs(sin(t * 6.3)); a.lift = s * 50; a.armL = a.armR = 2.2 + s * 0.6; a.elbowL = a.elbowR = 0.8; }, { face: 'happy', force: true, thing: 'bounce' }),
  shy: loop(2, (a, t) => { const s = sw(t, 3); a.turn = 0.8; a.head = 0.25; a.armL = a.armR = 0.4; a.elbowL = a.elbowR = -2.2; a.lean = s * 0.05; a.legL = -0.1 + max(0, s) * 0.15; }, { face: 'happy', thing: 'shake' }),
  proud: hold((a, t) => { a.armL = a.armR = 0.75; a.elbowL = a.elbowR = -1.7; a.lean = -0.1; a.head = -0.15; a.lift = 4 + sin(t * 2) * 2; }, { face: 'happy', loop: true, thing: 'bounce' }),
  bored: hold((a, t) => { a.drop = 75; a.head = 0.3; a.armR = 0.6; a.elbowR = 2.5; a.headY = sin(t * 1) * 3; }, { stays: true, sits: true, loop: true, face: 'neutral', eyes: 'blink', thing: 'stand' }),
  nervous: loop(0.5, (a, t) => { handsFront(a, sin(t * 14) * 0.15); a.legL = -0.05 + sin(t * 6) * 0.06; a.legR = 0.05 + sin(t * 6) * 0.06; a.head = sin(t * 4) * 0.06; }, { face: 'worried', thing: 'shake' }),
  curious: loop(2, (a, t) => { a.lean = 0.2; a.head = 0.25 + sin(t * 3) * 0.15; a.armR = 0.6; a.elbowR = 2.1; }, { face: 'confused', thing: 'shake' }),
  suspicious: loop(2, (a, t) => { a.lean = sin(t * 3) * 0.15; a.head = -sin(t * 3) * 0.12; a.armL = a.armR = 0.6; a.elbowL = a.elbowR = -2.3; }, { face: 'angry', thing: 'shake' }),
  mischief: loop(0.8, (a, t) => { a.armL = a.armR = 0.75; a.elbowL = a.elbowR = -2.1 + sin(t * 16) * 0.1; a.head = 0.12; a.lean = 0.1; a.lift = abs(sin(t * 8)) * 6; }, { face: 'happy', thing: 'shake' }),
  love: loop(1.6, (a, t) => { a.armL = a.armR = 0.7; a.elbowL = a.elbowR = -2.3; a.head = sin(t * 4) * 0.12; a.lift = abs(sin(t * 4)) * 10; }, { face: 'happy', eyes: 'blink', thing: 'bounce' }),
  wink: loop(1.2, (a, t) => { a.armR = 0.9; a.elbowR = 1.4; a.head = 0.1 + sin(t * 5) * 0.03; }, { face: 'happy', eyes: 'blink' }),
  shake_head: loop(0.6, (a, t) => { a.head = sin(t * 10.5) * 0.18; }, { face: 'sad', thing: 'shake' }),
  yawn: loop(2.4, (a, t) => { const s = abs(sin(t * 1.3)); a.armL = a.armR = 0.5 + s * 2.3; a.elbowL = a.elbowR = s * 0.8; a.head = -s * 0.2; a.lean = -s * 0.06; }, { face: 'surprised', eyes: 'shut', thing: 'stand' }),
  sneeze: loop(1.2, (a, t) => { const p = (t % 1.2) / 1.2; a.head = p < 0.6 ? -0.25 : 0.35; a.lean = p < 0.6 ? -0.12 : 0.3; a.armR = 0.6; a.elbowR = -2.5; }, { face: 'surprised', eyes: 'shut', thing: 'shake' }),
  cough: loop(0.8, (a, t) => { const s = abs(sin(t * 7.8)); a.lean = 0.15 + s * 0.15; a.armR = 0.6; a.elbowR = -2.6; a.head = s * 0.1; }, { face: 'sad', thing: 'shake' }),
  hiccup: loop(1, (a, t) => { const p = t % 1; a.lift = p < 0.12 ? 22 : 0; a.armL = a.armR = 0.4; a.elbowL = a.elbowR = -2; }, { face: 'surprised', thing: 'bounce' }),
  snore: loop(2, (a, t) => { a.drop = 75; a.head = 0.35; a.headY = 14 + sin(t * 3) * 7; a.lean = sin(t * 3) * 0.03; a.armL = a.armR = 0.15; }, { stays: true, sits: true, eyes: 'shut', thing: 'shake' }),
  daydream: loop(3, (a, t) => { a.head = -0.2 + sin(t * 2) * 0.08; a.armR = 0.6; a.elbowR = 2.3; a.lean = sin(t * 2) * 0.05; }, { face: 'happy', thing: 'stand' }),
  whisper: loop(1, (a, t) => { a.lean = 0.2; a.armR = 0.7; a.elbowR = 2.3 + sin(t * 6) * 0.05; a.head = 0.15; }, { thing: 'stand' }),
  shout: loop(0.6, (a, t) => { a.lean = 0.12; a.armL = a.armR = 0.8; a.elbowL = a.elbowR = 2.25; a.lift = abs(sin(t * 10.5)) * 6; }, { face: 'angry', thing: 'shake' }),
  sing: loop(1.2, (a, t) => { a.armR = 1.6 + sin(t * 5) * 0.4; a.elbowR = 0.4; a.head = -0.15 + sin(t * 5) * 0.08; a.lean = -0.05; }, { face: 'happy', birdAlt: 'nod' }),
  mic: loop(1.2, (a, t) => { a.armR = 0.6; a.elbowR = 2.25; a.armL = 1.4 + sin(t * 5) * 0.5; a.head = -0.1 + sin(t * 5) * 0.06; }, { face: 'happy', needs: 'hands', birdAlt: 'sing' }),

  // ----- music -----
  guitar: loop(0.5, (a, t) => { a.armL = 1.1; a.elbowL = -1.4; a.armR = 0.9 + sin(t * 12.5) * 0.2; a.elbowR = -1.6; a.head = sin(t * 6) * 0.08; }, { face: 'happy', needs: 'hands', birdAlt: 'sing' }),
  violin: loop(0.9, (a, t) => { a.armL = 1.4; a.elbowL = 1.9; a.armR = 1.3 + sin(t * 7) * 0.4; a.elbowR = -1.4; a.head = 0.25; }, { needs: 'hands', birdAlt: 'sing' }),
  piano: loop(0.5, (a, t) => { a.drop = 75; a.armL = a.armR = 0.9; a.elbowL = -1.5 + sin(t * 12.5) * 0.2; a.elbowR = -1.5 - sin(t * 12.5) * 0.2; a.head = sin(t * 3) * 0.08; }, { sits: true, needs: 'hands', birdAlt: 'peck' }),
  drums: loop(0.4, (a, t) => { const s = sw(t, 15.7); a.armL = 0.9 + max(0, s) * 0.8; a.armR = 0.9 + max(0, -s) * 0.8; a.elbowL = a.elbowR = -1.2; a.headY = abs(s) * 6; }, { face: 'happy', needs: 'hands', birdAlt: 'peck', thing: 'bounce' }),
  flute: loop(1.4, (a, t) => { a.armL = 1.2; a.elbowL = 2; a.armR = 0.9; a.elbowR = -2.1 + sin(t * 9) * 0.06; a.head = 0.1 + sin(t * 4.5) * 0.05; }, { needs: 'hands', birdAlt: 'sing' }),
  trumpet: loop(1, (a, t) => { a.armL = a.armR = 1.1; a.elbowL = 1.8; a.elbowR = -1.9 + sin(t * 6) * 0.08; a.head = -0.2; a.lean = -0.08; }, { needs: 'hands', birdAlt: 'sing' }),
  conduct: loop(1, (a, t) => { a.armR = 1.8 + sin(t * 6.3) * 0.7; a.elbowR = cos(t * 6.3) * 0.5; a.armL = 1.4 + sin(t * 3.15) * 0.3; a.head = sin(t * 3.15) * 0.08; }, { birdAlt: 'flap' }),
  tambourine: loop(0.4, (a, t) => { a.armR = 2.4 + sin(t * 15.7) * 0.3; a.elbowR = 0.4; a.lift = abs(sin(t * 7.8)) * 10; }, { face: 'happy', needs: 'hands', birdAlt: 'flap', thing: 'shake' }),

  // ----- dances -----
  dance_classical: loop(1.6, (a, t) => { const s = sw(t, 4); a.drop = 22; a.legL = -0.4; a.legR = 0.4; a.kneeL = a.kneeR = -0.6; a.armL = 1.6 + s * 0.3; a.armR = 1.6 - s * 0.3; a.elbowL = 1.2 + s * 0.5; a.elbowR = 1.2 - s * 0.5; a.head = sin(t * 8) * 0.07; }, { face: 'happy', thing: 'shake' }),
  dance_folk: loop(1, (a, t) => { const s = sw(t, 6.3); a.turn = cos(t * 3.15); a.armL = a.armR = 2.7; a.elbowL = a.elbowR = -0.9 + abs(s) * 0.3; a.legL = max(0, s) * 0.5; a.legR = max(0, -s) * 0.5; a.lift = abs(s) * 16; }, { face: 'happy', thing: 'spin' }),
  dance_bhangra: loop(0.7, (a, t) => { const s = sw(t, 9); a.armL = a.armR = 2.6 + s * 0.2; a.elbowL = a.elbowR = 0.3; a.lift = abs(s) * 26; a.legL = -max(0, s) * 0.8; a.kneeL = max(0, s) * 1.3; a.head = s * 0.08; }, { face: 'happy', thing: 'bounce' }),
  dance_hiphop: loop(0.8, (a, t) => { const s = sw(t, 8); a.drop = 18 + abs(s) * 14; a.armL = 1.3 + s * 0.8; a.elbowL = -1.4; a.armR = 1.3 - s * 0.8; a.elbowR = 1.4; a.lean = s * 0.15; a.legL = -0.35; a.legR = 0.35; a.head = abs(s) * 0.1; }, { face: 'happy', thing: 'shake' }),
  breakdance: loop(1.2, (a, t) => { a.spin = t * 5.2; a.drop = 70; a.armL = 1.6; a.armR = 2.8; a.legL = -1.1 + sin(t * 10) * 0.4; a.legR = 1.1 - sin(t * 10) * 0.4; }, { face: 'happy', thing: 'spin' }),
  ballet: loop(1.6, (a, t) => { a.turn = cos(t * 4); a.armL = a.armR = 2.85; a.elbowL = a.elbowR = -0.5; a.lift = 14; a.legL = -0.6; a.kneeL = 1.5; }, { face: 'happy', thing: 'spin' }),
  dance_sway: loop(2, (a, t) => { const s = sw(t, 3); a.lean = s * 0.12; a.armL = 1 + s * 0.3; a.armR = 1 - s * 0.3; a.elbowL = a.elbowR = -1; a.legL = max(0, s) * 0.2; a.legR = max(0, -s) * 0.2; }, { face: 'happy', eyes: 'blink', thing: 'shake' }),
  dance_funny: loop(0.8, (a, t) => { const s = sw(t, 8); a.armL = 2.6 * abs(s); a.armR = 2.6 * abs(cos(t * 8)); a.legL = -max(0, s) * 1; a.kneeL = max(0, s) * 1.8; a.lean = s * 0.25; a.head = -s * 0.3; a.lift = abs(s) * 20; }, { face: 'laughing', thing: 'shake' }),
  dance_steps: loop(0.8, (a, t) => { const s = sw(t, 8); a.legL = -0.3 + max(0, s) * 0.5; a.legR = 0.3 - max(0, -s) * 0.5; a.armL = a.armR = 0.9; a.elbowL = a.elbowR = -1.5; a.lean = s * 0.08; a.lift = abs(s) * 8; }, { face: 'happy', travels: true, thing: 'bounce' }),
  dance_hands: loop(0.9, (a, t) => { const s = sw(t, 7); a.armL = 2 + s * 0.6; a.armR = 2 - s * 0.6; a.elbowL = 1 - s; a.elbowR = 1 + s; a.head = s * 0.1; }, { face: 'happy' }),

  // ----- animals -----
  bark: loop(0.6, (a, t) => { const p = (t % 0.6) / 0.6; a.head = p < 0.3 ? -0.25 : 0; a.lean = p < 0.3 ? 0.1 : 0; a.lift = p < 0.3 ? 8 : 0; a.armL = a.armR = 0.4; }, { face: 'surprised', thing: 'shake' }),
  roar: loop(1.4, (a, t) => { const s = abs(sin(t * 2.25)); a.lean = 0.25 * s; a.armL = a.armR = 1.4 + s * 0.8; a.elbowL = a.elbowR = 1 * s; a.head = -0.3 * s; }, { face: 'angry', force: true, thing: 'shake' }),
  peck: loop(0.5, (a, t) => { const s = abs(sin(t * 6.3)); a.lean = s * 0.55; a.head = s * 0.3; a.armL = a.armR = 0.5; }, { thing: 'bounce' }),
  flap: loop(0.4, (a, t) => { const s = sw(t, 15.7); a.armL = a.armR = 1.6 + s * 0.9; a.lift = abs(s) * 18; }, { thing: 'bounce' }),
  graze: loop(1.6, (a, t) => { a.lean = 0.7; a.head = 0.3; a.headY = abs(sin(t * 4)) * 8; a.armL = a.armR = 0.5; }, { thing: 'stand' }),
  sniff: loop(0.5, (a, t) => { a.lean = 0.25; a.head = 0.1 + sin(t * 12.5) * 0.06; a.headY = abs(sin(t * 12.5)) * 4; }, { face: 'confused', thing: 'shake' }),
  wag: loop(0.35, (a, t) => { const s = sw(t, 18); a.lean = s * 0.06; a.lift = abs(sin(t * 9)) * 6; a.armL = a.armR = 0.6; }, { face: 'happy', thing: 'shake' }),
  lick: loop(0.6, (a, t) => { a.armR = 0.6; a.elbowR = 2.3 + sin(t * 10) * 0.12; a.head = 0.2 + sin(t * 10) * 0.05; }, { face: 'happy', eyes: 'blink' }),
  scratch: loop(0.3, (a, t) => { a.armR = 0.7 + sin(t * 21) * 0.1; a.elbowR = 2.2 + sin(t * 21) * 0.2; a.legR = -0.4; a.kneeR = 1.1 + sin(t * 21) * 0.3; a.head = 0.15; }, { face: 'happy', eyes: 'blink', thing: 'shake' }),
  swing_tree: loop(1.4, (a, t) => { const s = sw(t, 4.5); a.armR = 3; a.armL = 1.8 + s * 0.5; a.lean = s * 0.4; a.legL = s * 0.4; a.legR = s * 0.3; a.lift = 80 + abs(s) * 30; }, { face: 'happy', thing: 'bounce' }),
  spray: loop(1.2, (a, t) => { const s = abs(sin(t * 2.6)); a.head = -0.35 * s; a.lean = -0.1 * s; a.armL = a.armR = 0.4; }, { face: 'happy', thing: 'shake' }),

  // ----- fantasy and power -----
  hover: loop(2, (a, t) => { a.lift = 70 + sin(t * 3) * 18; a.armL = a.armR = 0.9 + sin(t * 3) * 0.1; a.legL = -0.1; a.legR = 0.1; a.kneeL = a.kneeR = 0.2; }, { thing: 'bounce' }),
  super_fly: loop(1, (a, t) => { a.lean = 1.1; a.armR = 3; a.armL = 0.3; a.lift = 130 + sin(t * 3) * 10; a.legL = 0.05; a.legR = -0.05; }, { travels: true, thing: 'bounce' }),
  super_land: hold((a) => { squat(a, 65); a.armR = 0.5; a.armL = 1.9; a.lean = 0.3; a.head = -0.2; }, { thing: 'bounce' }),
  hero_pose: hold((a, t) => { a.armL = a.armR = 0.75; a.elbowL = a.elbowR = -1.7; a.legL = -0.25; a.legR = 0.25; a.lean = -0.06; a.head = -0.1; a.lift = sin(t * 2) * 2; }, { face: 'happy', loop: true, thing: 'bounce' }),
  power_up: loop(0.3, (a, t) => { const s = sin(t * 40); a.drop = 25; a.legL = -0.4; a.legR = 0.4; a.armL = a.armR = 0.9; a.elbowL = a.elbowR = -1.2; a.lean = s * 0.03; a.lift = abs(s) * 4; }, { face: 'angry', force: true, thing: 'shake' }),
  blast: loop(0.8, (a, t) => { a.armL = a.armR = 1.55; a.elbowL = a.elbowR = 0; a.lean = -0.12 + sin(t * 20) * 0.03; a.legL = -0.35; a.legR = 0.35; }, { face: 'angry', thing: 'shake' }),
  cast_spell: loop(1, (a, t) => { a.armR = 2.2 + sin(t * 6.3) * 0.4; a.elbowR = sin(t * 12.6) * 0.3; a.armL = 1; a.elbowL = 1.2; a.lift = abs(sin(t * 3.15)) * 10; }, { face: 'happy' }),
  vanish: loop(0.6, (a, t) => { a.turn = cos(t * 21); a.lift = abs(sin(t * 5.2)) * 30; a.armL = a.armR = 2.8; }, { thing: 'spin' }),
  transform: loop(1.2, (a, t) => { a.turn = cos(t * 10.5); a.lift = 20 + abs(sin(t * 2.6)) * 40; a.armL = a.armR = 1.6 + sin(t * 5.2) * 1.2; }, { face: 'surprised', thing: 'spin' }),
  grow: loop(1.4, (a, t) => { const s = abs(sin(t * 2.25)); a.armL = a.armR = 1 + s * 1.8; a.lift = s * 20; a.lean = -0.08 * s; }, { face: 'surprised', thing: 'bounce' }),
  shrink: hold((a, t) => { squat(a, 55); a.armL = a.armR = 0.4; a.elbowL = a.elbowR = -2.6; a.head = 0.2 + sin(t * 20) * 0.03; }, { loop: true, face: 'worried', thing: 'shake' }),
  victory: loop(0.8, (a, t) => { a.armR = 2.9; a.elbowR = 0.2; a.armL = 0.75; a.elbowL = -1.7; a.lift = abs(sin(t * 7.8)) * 30; }, { face: 'happy', force: true, thing: 'bounce' }),
  rescue: loop(0.8, (a, t) => { legsWalk(a, t, 8, 0.4); a.armL = a.armR = 1.2; a.elbowL = a.elbowR = -1.8; a.lean = 0.1; a.lift = abs(sin(t * 8)) * 12; }, { travels: true, face: 'happy', thing: 'bounce' }),

  // ----- small toys and play -----
  bounce_ball: loop(0.6, (a, t) => { a.armR = 0.8; a.elbowR = -0.5 + abs(sin(t * 5.2)) * 0.6; a.lean = 0.1; }, { needs: 'hands', birdAlt: 'peck' }),
  swing_ride: loop(1.6, (a, t) => { const s = sw(t, 4); a.drop = 70; a.lean = s * 0.35; a.legL = a.legR = -s * 0.6; a.armL = a.armR = 2.6; a.elbowL = a.elbowR = -0.2; a.lift = 40 + abs(s) * 30; }, { sits: true, face: 'happy', thing: 'shake' }),
  slide_down: loop(1.2, (a, t) => { a.drop = 70; a.lean = -0.3; a.armL = a.armR = 2.5; a.legL = a.legR = -0.9; a.lift = 80 - ((t * 60) % 80); }, { sits: true, face: 'happy', thing: 'stand' }),
  rock: loop(1.6, (a, t) => { const s = sw(t, 4); a.drop = 75; a.lean = s * 0.18; a.armL = a.armR = 0.4; }, { sits: true, face: 'happy', eyes: 'blink', thing: 'shake' }),
  kite: loop(1.6, (a, t) => { a.armR = 2.5 + sin(t * 4) * 0.2; a.elbowR = 0.3; a.armL = 1.6; a.elbowL = 1.3; a.head = -0.25; a.lean = -0.06 + sin(t * 4) * 0.04; }, { face: 'happy', needs: 'hands', birdAlt: 'fly' }),
  bubbles: loop(1.2, (a, t) => { a.armR = 0.7; a.elbowR = -2.2; a.lean = abs(sin(t * 2.6)) * 0.08; a.head = -0.1; }, { face: 'happy' }),
} satisfies Record<string, Motion>;

export type MotionId = keyof typeof MOTIONS;
export const MOTION_IDS = Object.keys(MOTIONS) as MotionId[];
export const motionOf = (id: string): Motion | undefined => (MOTIONS as Record<string, Motion>)[id];
export const isMotion = (id: unknown): id is MotionId => typeof id === 'string' && Object.hasOwn(MOTIONS, id);

/** Whether a body of this group can play the motion as it is. */
export function canDo(id: string, group: BodyGroup): boolean {
  const m = motionOf(id);
  if (!m) return false;
  if (group === 'thing') return id === m.thing;
  return !m.needs || ABLE[group].includes(m.needs);
}

/**
 * The motion this body really plays: the motion itself, or its fallback.
 * A tomato asked to cycle rolls; a parrot asked to type pecks; a car asked to dance shakes.
 */
export function motionFor(id: string, group: BodyGroup): string {
  const m = motionOf(id) ?? MOTIONS.stand;
  if (group === 'thing') return m.thing;
  if (canDo(id, group)) return id;
  const alt = group === 'bird' ? m.birdAlt ?? 'peck' : m.alt ?? 'bounce';
  return canDo(alt, group) ? alt : 'bounce';
}

/** Applies a motion to resting limbs. Unknown names stand still. */
export function moveLimbs(id: string, a: Limbs, t: number) { motionOf(id)?.move?.(a, t); }
export const sits = (id: string) => !!motionOf(id)?.sits;
