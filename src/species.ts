/** Every kind of character that is not a plain human, and the drawings that make it what it is. */
import { box, dot, line, oval, poly, type C } from './shapes.ts';

export type Group = 'human' | 'animal' | 'bird' | 'insect' | 'food' | 'creature';
type Ears = 'point' | 'round' | 'long' | 'fan' | 'floppy' | 'side';
export interface Species {
  group: Group; colour: string;
  ears?: Ears; tail?: boolean; nose?: 'dot' | 'trunk' | 'snout' | 'long' | 'jaws'; muzzle?: string;
  horns?: 'small' | 'curved' | 'antlers' | 'knobs' | 'one';
  mane?: string; stripes?: string; eyePatch?: string; wool?: boolean; frogEyes?: boolean;
  beak?: 'short' | 'hook' | 'flat' | 'long'; beakColour?: string; crest?: 'comb' | 'tuft' | 'fan'; disc?: string;
  antennae?: boolean; wings?: 'butterfly' | 'bee' | 'bat' | 'fairy'; spots?: boolean; extraLegs?: boolean;
  shape?: 'round' | 'oval' | 'pear' | 'long' | 'banana' | 'heart' | 'grapes' | 'pepper' | 'onion';
  top?: 'stem' | 'leaf' | 'crown' | 'calyx' | 'greens' | 'florets'; bodyMarks?: 'melon' | 'pine' | 'corn' | 'cabbage' | 'seeds';
}

const animal = (colour: string, more: Partial<Species> = {}): Species => ({ group: 'animal', colour, tail: true, nose: 'dot', ...more });
const bird = (colour: string, more: Partial<Species> = {}): Species => ({ group: 'bird', colour, beak: 'short', beakColour: '#f77f00', ...more });
const food = (colour: string, shape: Species['shape'], more: Partial<Species> = {}): Species => ({ group: 'food', colour, shape, top: 'stem', ...more });

export const SPECIES = {
  human: { group: 'human', colour: '#e0ac69' } as Species,
  cat: animal('#f4a261', { ears: 'point' }),
  dog: animal('#d9a066', { ears: 'floppy' }),
  bear: animal('#8d5524', { ears: 'round' }),
  rabbit: animal('#f8f9fa', { ears: 'long' }),
  lion: animal('#f4b860', { ears: 'round', mane: '#a0522d' }),
  tiger: animal('#f77f00', { ears: 'round', stripes: '#212529' }),
  elephant: animal('#adb5bd', { ears: 'fan', nose: 'trunk' }),
  monkey: animal('#8d5524', { ears: 'side', muzzle: '#f1c27d' }),
  cow: animal('#f8f9fa', { ears: 'side', horns: 'small', muzzle: '#ffafcc', nose: 'snout', stripes: undefined }),
  buffalo: animal('#495057', { ears: 'side', horns: 'curved', nose: 'snout', muzzle: '#6c757d' }),
  goat: animal('#e9ecef', { ears: 'side', horns: 'small' }),
  sheep: animal('#d9a066', { ears: 'side', wool: true }),
  horse: animal('#a0522d', { ears: 'point', nose: 'long', mane: '#3d2b1f' }),
  donkey: animal('#adb5bd', { ears: 'long', nose: 'long', mane: '#495057' }),
  camel: animal('#d9a066', { ears: 'side', nose: 'long' }),
  deer: animal('#c68642', { ears: 'side', horns: 'antlers' }),
  giraffe: animal('#ffca3a', { ears: 'side', horns: 'knobs', stripes: '#8d5524', nose: 'long' }),
  zebra: animal('#f8f9fa', { ears: 'point', nose: 'long', mane: '#212529', stripes: '#212529' }),
  fox: animal('#e85d04', { ears: 'point', muzzle: '#ffffff' }),
  wolf: animal('#6c757d', { ears: 'point', muzzle: '#dee2e6' }),
  panda: animal('#f8f9fa', { ears: 'round', eyePatch: '#212529' }),
  pig: animal('#ffafcc', { ears: 'point', nose: 'snout' }),
  kangaroo: animal('#c68642', { ears: 'long' }),
  squirrel: animal('#bc6c25', { ears: 'point' }),
  mouse: animal('#ced4da', { ears: 'fan' }),
  frog: animal('#70e000', { tail: false, frogEyes: true }),
  crocodile: animal('#588157', { nose: 'jaws' }),

  parrot: bird('#38b000', { beak: 'hook', beakColour: '#e63946' }),
  crow: bird('#343a40', { beakColour: '#495057' }),
  pigeon: bird('#8d99ae'),
  sparrow: bird('#a47148', { crest: 'tuft' }),
  peacock: bird('#1d7ed8', { crest: 'fan' }),
  eagle: bird('#7f5539', { beak: 'hook', beakColour: '#ffb703' }),
  owl: bird('#a0785a', { beak: 'hook', disc: '#f2e8cf' }),
  duck: bird('#ffd60a', { beak: 'flat' }),
  swan: bird('#f8f9fa', { beak: 'flat' }),
  hen: bird('#f2e8cf', { crest: 'comb' }),
  rooster: bird('#c1440e', { crest: 'comb' }),
  penguin: bird('#212529', { disc: '#ffffff' }),
  flamingo: bird('#ff8fab', { beak: 'long', beakColour: '#343a40' }),

  butterfly: { group: 'insect', colour: '#9d4edd', antennae: true, wings: 'butterfly' } as Species,
  bee: { group: 'insect', colour: '#ffca3a', antennae: true, wings: 'bee', stripes: '#212529' } as Species,
  ladybug: { group: 'insect', colour: '#e63946', antennae: true, spots: true } as Species,
  ant: { group: 'insect', colour: '#7f2d12', antennae: true } as Species,
  spider: { group: 'insect', colour: '#3c096c', extraLegs: true } as Species,

  apple: food('#e63946', 'round', { top: 'leaf' }),
  orange: food('#fb8500', 'round', { top: 'leaf' }),
  mango: food('#ffb703', 'oval', { top: 'leaf' }),
  banana: food('#ffe14d', 'banana'),
  grapes: food('#7b2cbf', 'grapes', { top: 'leaf' }),
  watermelon: food('#2d9a3e', 'round', { bodyMarks: 'melon' }),
  pineapple: food('#f4a800', 'oval', { top: 'crown', bodyMarks: 'pine' }),
  strawberry: food('#ef233c', 'heart', { top: 'calyx', bodyMarks: 'seeds' }),
  pear: food('#b5e48c', 'pear'),
  lemon: food('#f9e547', 'oval'),
  papaya: food('#f8961e', 'pear'),
  coconut: food('#8d5524', 'round'),
  tomato: food('#e5383b', 'round', { top: 'calyx' }),
  brinjal: food('#6a1b9a', 'pear', { top: 'calyx' }),
  potato: food('#cb9b6a', 'oval', { top: undefined }),
  onion: food('#b5487a', 'onion'),
  carrot: food('#f77f00', 'long', { top: 'greens' }),
  pumpkin: food('#f3722c', 'pepper'),
  chilli: food('#d00000', 'long'),
  capsicum: food('#38a832', 'pepper'),
  cabbage: food('#95d5b2', 'round', { top: undefined, bodyMarks: 'cabbage' }),
  cauliflower: food('#d8f3b0', 'round', { top: 'florets' }),
  corn: food('#ffd60a', 'oval', { top: 'greens', bodyMarks: 'corn' }),
  cucumber: food('#4f9d3a', 'long', { top: undefined }),

  ghost: { group: 'creature', colour: '#f1f5ff' } as Species,
  monster: { group: 'creature', colour: '#80b918', horns: 'curved', tail: true } as Species,
  alien: { group: 'creature', colour: '#90ee90', antennae: true } as Species,
  robot: { group: 'creature', colour: '#aab4c4' } as Species,
  dragon: { group: 'animal', colour: '#2a9d8f', tail: true, nose: 'long', horns: 'curved', wings: 'bat', ears: 'point' } as Species,
  unicorn: animal('#f8f0ff', { ears: 'point', nose: 'long', mane: '#ff6b9d', horns: 'one' }),
  fairy: { group: 'human', colour: '#ffe0c2', wings: 'fairy' } as Species,
} satisfies Record<string, Species>;

export type SpeciesId = keyof typeof SPECIES;
export const SPECIES_IDS = Object.keys(SPECIES) as SpeciesId[];
export const speciesOf = (id?: string): Species => (SPECIES as Record<string, Species>)[id ?? 'human'] ?? SPECIES.human;

const darker = (hex: string, by = 0.75) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * by).toString(16).padStart(2, '0')).join('');

/** Wings, fans and extra legs that sit behind the whole body. */
export function drawBehind(c: C, s: Species, colour: string, t: number) {
  const flap = Math.sin(t * 9) * 0.08;
  if (s.wings) for (const side of [-1, 1]) {
    c.save(); c.translate(side * 45, -225); c.rotate(side * flap);
    if (s.wings === 'butterfly') { oval(c, side * 105, -55, 95, 80, '#ff8fab'); oval(c, side * 85, 55, 70, 60, '#ffb703'); dot(c, side * 120, -65, 24, '#fff'); dot(c, side * 95, 60, 16, '#fff'); }
    else if (s.wings === 'bat') poly(c, darker(colour), [0, 0, side * 170, -130, side * 150, -30, side * 190, 30, side * 115, 20, side * 90, 80, side * 45, 30]);
    else { oval(c, side * 85, -35, 80, 48, '#dff6ffcc'); oval(c, side * 65, 35, 55, 34, '#dff6ffaa'); }
    c.restore();
  }
  if (s.crest === 'fan') for (let i = 0; i < 11; i++) {
    const a = Math.PI * (1.05 + i * 0.09), x = Math.cos(a) * 190, y = -200 + Math.sin(a) * 230;
    line(c, '#2d6a4f', 14, 0, -190, x, y); oval(c, x, y, 34, 40, '#2a9d8f'); dot(c, x, y, 18, '#1d4ed8'); dot(c, x, y, 8, '#ffca3a');
  }
  if (s.extraLegs) for (const side of [-1, 1]) for (const [dy, out] of [[-60, 150], [-10, 165], [40, 140]]) {
    line(c, colour, 16, side * 40, -200, side * (out - 35), -200 + dy - 35); line(c, colour, 16, side * (out - 35), -200 + dy - 35, side * out, -200 + dy + 35);
  }
}

/** Ears, mane, horns and crests, drawn before the face. `top` is the top of the head. */
export function drawHeadBack(c: C, s: Species, colour: string, w: number, top: number) {
  if (s.mane && s === SPECIES.lion) for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; dot(c, Math.cos(a) * (w + 8), -335 + Math.sin(a) * (w + 8), 30, s.mane); }
  if (s.wool) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; dot(c, Math.cos(a) * (w + 6), -340 + Math.sin(a) * (w + 4), 34, '#adb5bd'); dot(c, Math.cos(a) * (w + 6), -340 + Math.sin(a) * (w + 4), 30, '#fdfcf7'); }
  for (const side of [-1, 1]) {
    if (s.ears === 'point') { poly(c, colour, [side * 74, -365, side * 82, top - 45, side * 18, top + 8]); poly(c, '#ffafcc', [side * 64, -385, side * 70, top - 20, side * 34, top + 8]); }
    if (s.ears === 'round') { dot(c, side * 62, top + 14, 34, colour); dot(c, side * 62, top + 14, 17, s.eyePatch ?? '#ffafcc'); if (s.eyePatch) dot(c, side * 62, top + 14, 34, s.eyePatch); }
    if (s.ears === 'long') { oval(c, side * 36, top - 40, 23, 78, colour); oval(c, side * 36, top - 40, 10, 56, '#ffafcc'); }
    if (s.ears === 'fan') { const big = s.nose === 'trunk' ? 1.25 : 1; oval(c, side * (w + 22 * big), -350, 52 * big, 66 * big, colour); oval(c, side * (w + 24 * big), -350, 32 * big, 44 * big, '#ffafcc'); }
    if (s.ears === 'side') { c.save(); c.translate(side * (w + 16), -368); c.rotate(side * 0.3); oval(c, 0, 0, 38, 18, colour); oval(c, side * 4, 0, 24, 9, '#ffafcc'); c.restore(); }
    if (s.horns === 'small') poly(c, '#e9d8a6', [side * 24, top + 10, side * 50, top - 38, side * 56, top + 18]);
    if (s.horns === 'curved') { c.strokeStyle = '#e9d8a6'; c.lineWidth = 20; c.lineCap = 'round'; c.beginPath(); c.moveTo(side * 35, top + 18); c.quadraticCurveTo(side * 105, top + 5, side * 95, top - 45); c.stroke(); }
    if (s.horns === 'antlers') { line(c, '#7f5539', 12, side * 28, top + 10, side * 62, top - 70); line(c, '#7f5539', 10, side * 48, top - 40, side * 90, top - 48); line(c, '#7f5539', 10, side * 56, top - 55, side * 45, top - 92); }
    if (s.horns === 'knobs') { line(c, colour, 12, side * 28, top + 12, side * 34, top - 40); dot(c, side * 34, top - 42, 13, '#7f5539'); }
    if (s.frogEyes) dot(c, side * 31, -362, 40, colour);
    if (s.antennae) { line(c, darker(colour), 7, side * 22, top + 10, side * 55, top - 62); dot(c, side * 55, top - 62, 13, darker(colour)); }
  }
  if (s.horns === 'one') { poly(c, '#ffd60a', [-18, top + 12, 0, top - 95, 18, top + 12]); for (const y of [-10, -38]) line(c, '#e09f00', 5, -12, top + y + 6, 12, top + y - 6); }
  if (s.crest === 'comb') for (const [x, y, r] of [[-22, 0, 20], [0, -14, 24], [24, 0, 20]]) dot(c, x, top + y, r, '#e63946');
  if (s.crest === 'tuft' || s.crest === 'fan') for (const x of [-22, 0, 22]) { line(c, darker(colour), 8, x * 0.4, top + 8, x, top - 34); dot(c, x, top - 36, 8, s.crest === 'fan' ? '#2a9d8f' : darker(colour)); }
}

/** Markings on the face, drawn under the eyes. */
export function drawMarkings(c: C, s: Species, w: number, top: number) {
  if (s.disc) for (const side of [-1, 1]) oval(c, side * 32, -335, 44, 52, s.disc);
  if (s.eyePatch) for (const side of [-1, 1]) { c.save(); c.translate(side * 34, -340); c.rotate(side * 0.5); oval(c, 0, 0, 25, 33, s.eyePatch); c.restore(); }
  if (s.stripes) {
    for (const x of [-22, 0, 22]) line(c, s.stripes, 10, x, top + 8, x * 0.7, top + 36);
    for (const side of [-1, 1]) for (const y of [-330, -305]) line(c, s.stripes, 9, side * (w - 5), y, side * (w - 28), y + 6);
  }
  if (s.mane && s !== SPECIES.lion) poly(c, s.mane, [-40, top + 12, -18, top - 25, 0, top + 5, 20, top - 22, 40, top + 12, 0, top + 42]);
}

/** Nose, snout, trunk or beak. Returns true if the usual mouth should not be drawn. */
export function drawMuzzle(c: C, s: Species, colour: string, open: number): boolean {
  if (s.beak) {
    const b = s.beakColour!, gap = open * 14;
    if (s.beak === 'flat') { oval(c, 0, -309, 46, 17, b); oval(c, 0, -293 + gap, 36, 10, darker(b)); }
    else if (s.beak === 'long') { poly(c, '#ffc2d1', [-16, -322, 16, -322, 6, -270]); poly(c, b, [-4, -290, 12, -290, 2, -250 + gap]); }
    else {
      poly(c, darker(b), [-20, -304 + gap, 20, -304 + gap, 0, -278 + gap]);
      poly(c, b, [-26, -318, 26, -318, 0, s.beak === 'hook' ? -276 : -294]);
    }
    return true;
  }
  if (s.group !== 'animal') return false;
  if (s.nose === 'jaws') {
    box(c, -55, -325, 110, 62 + open * 10, colour, 30); for (const x of [-18, 18]) dot(c, x, -312, 7, '#212529');
    line(c, darker(colour, 0.5), 6, -46, -288 + open * 6, 46, -288 + open * 6); for (const x of [-34, -12, 10, 32]) poly(c, '#fff', [x, -288, x + 12, -288, x + 6, -275]);
    return true;
  }
  if (s.nose === 'long') { oval(c, 0, -292, 46, 40, s.muzzle ?? darker(colour, 1)); oval(c, 0, -292, 46, 40, '#ffffff55'); for (const x of [-17, 17]) oval(c, x, -303, 6, 9, '#2b1b10'); line(c, '#7a1022', 6, -18, -272 + open * 8, 18, -272 + open * 8); return true; }
  if (s.nose === 'trunk') {
    c.strokeStyle = colour; c.lineCap = 'round'; c.lineWidth = 36; c.beginPath(); c.moveTo(0, -320); c.quadraticCurveTo(-6, -250, 42, -228); c.stroke();
    for (const y of [-290, -268]) line(c, darker(colour), 4, -14, y, 16, y + 4);
    for (const side of [-1, 1]) poly(c, '#fff', [side * 20, -300, side * 42, -262, side * 30, -302]);
    return true;
  }
  oval(c, 0, -303, 42, 30, s.muzzle ?? '#ffffffaa');
  if (s.nose === 'snout') { oval(c, 0, -310, 30, 21, darker(s.muzzle ?? colour, 0.9)); for (const x of [-11, 11]) oval(c, x, -310, 5, 8, '#5c2a2a'); }
  else oval(c, 0, -318, 13, 9, s.ears === 'long' ? '#ff5d8f' : '#2b1b10');
  if (s.ears === 'point' || s.ears === 'long') for (const side of [-1, 1]) for (const d of [-10, 4]) line(c, '#2b1b1066', 3, side * 40, -305, side * 98, -305 + d);
  return false;
}

/** How far the arms move outwards to sit on the sides of a wide body. */
export function armShift(id?: string): number {
  const s = speciesOf(id);
  if (s.group !== 'food') return 0;
  return ({ round: 48, oval: 30, pear: 40, long: 0, banana: 0, heart: 36, grapes: 38, pepper: 50, onion: 42 } as const)[s.shape!];
}

/** The whole body of a fruit or vegetable. The face goes in the middle, around y = -240. */
export function drawFood(c: C, s: Species, colour: string) {
  const dark = darker(colour), shape = s.shape!;
  c.fillStyle = colour; c.strokeStyle = dark; c.lineWidth = 7; c.lineJoin = 'round';
  const draw = () => { c.fill(); c.stroke(); };
  const ellipse = (x: number, y: number, rx: number, ry: number) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); draw(); };
  let top = -360;
  if (shape === 'round') ellipse(0, -235, 118, 118);
  if (shape === 'oval') { ellipse(0, -240, 94, 135); top = -378; }
  if (shape === 'pear') { c.beginPath(); c.moveTo(-42, -340); c.bezierCurveTo(-48, -400, 48, -400, 42, -340); c.bezierCurveTo(56, -290, 125, -250, 105, -175); c.bezierCurveTo(80, -90, -80, -90, -105, -175); c.bezierCurveTo(-125, -250, -56, -290, -42, -340); c.closePath(); draw(); top = -385; }
  if (shape === 'long') { c.beginPath(); c.moveTo(-70, -330); c.quadraticCurveTo(0, -390, 70, -330); c.bezierCurveTo(78, -240, 35, -110, 0, -105); c.bezierCurveTo(-35, -110, -78, -240, -70, -330); c.closePath(); draw(); top = -362; }
  if (shape === 'banana') { c.beginPath(); c.moveTo(20, -400); c.bezierCurveTo(95, -330, 105, -160, -5, -100); c.bezierCurveTo(-60, -80, -95, -125, -85, -140); c.bezierCurveTo(-55, -220, -75, -320, -15, -398); c.closePath(); draw(); top = -400; }
  if (shape === 'heart') { c.beginPath(); c.moveTo(0, -100); c.bezierCurveTo(-110, -175, -145, -300, -80, -345); c.bezierCurveTo(-40, -372, -10, -360, 0, -340); c.bezierCurveTo(10, -360, 40, -372, 80, -345); c.bezierCurveTo(145, -300, 110, -175, 0, -100); c.closePath(); draw(); top = -345; }
  if (shape === 'grapes') { for (const [x, y] of [[-75, -310], [0, -325], [75, -310], [-100, -245], [-38, -250], [38, -250], [100, -245], [-68, -185], [0, -190], [68, -185], [-32, -125], [32, -125]]) ellipse(x, y, 46, 46); top = -370; }
  if (shape === 'pepper') { for (const x of [-55, 55, 0]) ellipse(x, -235, 75, 115); top = -348; }
  if (shape === 'onion') { c.beginPath(); c.moveTo(0, -390); c.bezierCurveTo(15, -330, 130, -320, 118, -215); c.bezierCurveTo(105, -100, -105, -100, -118, -215); c.bezierCurveTo(-130, -320, -15, -330, 0, -390); c.closePath(); draw(); top = -388; }

  if (s.bodyMarks === 'melon') for (const x of [-72, 72]) { c.strokeStyle = '#1b5e20'; c.lineWidth = 14; c.beginPath(); c.ellipse(x > 0 ? 30 : -30, -235, 62, 108, 0, x > 0 ? -1 : Math.PI - 1, x > 0 ? 1 : Math.PI + 1); c.stroke(); }
  if (s.bodyMarks === 'pine' || s.bodyMarks === 'corn') for (let y = -340; y <= -140; y += 34) for (let x = -64; x <= 64; x += 32) {
    if (s.bodyMarks === 'corn') oval(c, x, y, 13, 15, '#ffea70'); else { line(c, dark, 4, x - 10, y - 10, x + 10, y + 10); line(c, dark, 4, x + 10, y - 10, x - 10, y + 10); }
  }
  if (s.bodyMarks === 'seeds') for (const [x, y] of [[-70, -300], [-30, -325], [40, -320], [80, -285], [-82, -240], [78, -225], [-45, -170], [45, -170], [0, -140]]) oval(c, x, y, 5, 8, '#ffe066');
  if (s.bodyMarks === 'cabbage') for (const side of [-1, 1]) { c.strokeStyle = '#52b788'; c.lineWidth = 8; c.beginPath(); c.moveTo(side * 30, -130); c.quadraticCurveTo(side * 125, -200, side * 70, -330); c.stroke(); }

  if (s.top === 'stem' || s.top === 'leaf') line(c, '#6f4518', 15, 0, top + 6, 8, top - 34);
  if (s.top === 'leaf') { c.save(); c.translate(36, top - 22); c.rotate(-0.4); oval(c, 0, 0, 36, 17, '#38b000'); c.restore(); }
  if (s.top === 'calyx') { for (let i = -2; i <= 2; i++) poly(c, '#2d8a34', [i * 20 - 16, top - 2, i * 20 + 16, top - 2, i * 34, top + 32]); line(c, '#2d6a4f', 16, 0, top, 4, top - 34); }
  if (s.top === 'crown') for (const [x, y] of [[-55, -55], [-28, -95], [0, -115], [28, -95], [55, -55]]) poly(c, '#2d8a34', [-18, top + 8, 18, top + 8, x, top + y]);
  if (s.top === 'greens') for (const x of [-40, 0, 40]) { line(c, '#2d8a34', 11, 0, top + 6, x, top - 40); oval(c, x, top - 52, 17, 27, '#55a630'); }
  if (s.top === 'florets') { for (const [x, y] of [[-80, -310], [-45, -350], [0, -365], [45, -350], [80, -310]]) { dot(c, x, y, 44, '#c9b458'); dot(c, x, y, 40, '#fffdf0'); } for (const side of [-1, 1]) oval(c, side * 110, -175, 26, 62, '#55a630'); }
}

/** A ghost has no legs: a floating sheet in place of the body. */
export function drawSheet(c: C, colour: string, t: number) {
  c.fillStyle = colour; c.strokeStyle = darker(colour, 0.7); c.lineWidth = 6;
  c.beginPath(); c.moveTo(-105, -60);
  c.bezierCurveTo(-100, -200, -112, -440, 0, -440);
  c.bezierCurveTo(112, -440, 100, -200, 105, -60);
  c.moveTo(-105, -60);
  for (let i = 0; i < 5; i++) c.quadraticCurveTo(-84 + i * 42, -60 + (i % 2 ? -34 : 34) + Math.sin(t * 4 + i) * 6, -63 + i * 42, -60);
  c.fill(); c.stroke();
}

/** A robot's square head. */
export function drawRobotHead(c: C, colour: string) {
  line(c, darker(colour), 8, 0, -418, 0, -460); dot(c, 0, -466, 14, '#e63946');
  for (const side of [-1, 1]) box(c, side * 82 - 14, -356, 28, 44, darker(colour), 8);
  box(c, -82, -420, 164, 160, colour, 26); box(c, -66, -386, 132, 80, '#dbe9ff', 18);
  for (const x of [-60, 60]) dot(c, x, -402, 6, darker(colour, 0.5));
}
