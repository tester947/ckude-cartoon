import { bodyScale, clamp, type FullKey, type Joints, type Look } from './model.ts';
import { dot, line, oval, poly, box, type C, type Point } from './shapes.ts';

// ---------- characters ----------
const UPPER = 60, LOWER = 57, THIGH = 66, SHIN = 64;
export interface Limbs extends Joints { lift: number; drop: number; headY: number; turn: number }

/** The angles a pose gives at time t, before any hand-made changes. */
export function poseAngles(pose: string, t: number): Limbs {
  const swing = Math.sin(t * 8);
  const a: Limbs = { armL: 0.25, armR: 0.25, elbowL: 0, elbowR: 0, legL: 0, legR: 0, kneeL: 0, kneeR: 0, head: 0, lean: 0, lift: 0, drop: 0, headY: Math.sin(t * 2) * 2, turn: 1 };
  if (pose === 'talk') { a.armR = 0.7 + Math.sin(t * 3) * 0.2; a.elbowR = 0.9; a.head = Math.sin(t * 3) * 0.05; }
  if (pose === 'wave') { a.armR = 2.3; a.elbowR = 0.3 - swing * 0.6; }
  if (pose === 'point') a.armR = 1.6;
  if (pose === 'shrug') { a.armL = a.armR = 0.8; a.elbowL = a.elbowR = 1.3; a.headY = 8; a.head = 0.12; }
  if (pose === 'laugh') { a.lift = Math.abs(Math.sin(t * 10)) * 14; a.armL = a.armR = 0.6; a.elbowL = a.elbowR = -1.4; a.head = Math.sin(t * 5) * 0.1; }
  if (pose === 'nod') a.headY = Math.abs(Math.sin(t * 5)) * 16;
  if (pose === 'turn') a.turn = Math.cos(t * 3);
  if (pose === 'walk') { a.armL = 0.25 + swing * 0.6; a.armR = 0.25 - swing * 0.6; a.legL = a.legR = -swing * 0.45; }
  if (pose === 'run') { const s = Math.sin(t * 12); a.armL = 0.3 + s; a.armR = 0.3 - s; a.elbowL = a.elbowR = 1.1; a.legL = a.legR = -s * 0.75; a.lift = Math.abs(s) * 30; a.lean = 0.12; }
  if (pose === 'sit') a.drop = 75;
  if (pose === 'jump') { a.lift = Math.abs(Math.sin(t * 5)) * 90; a.armL = a.armR = 2.4; }
  if (pose === 'cheer') a.armL = a.armR = 2.6 + swing * 0.2;
  if (pose === 'dance') { const s = Math.sin(t * 6); a.armL = 1.6 + s; a.armR = 1.6 - s; a.elbowL = a.elbowR = 0.6; a.legL = Math.max(0, s) * 0.5; a.legR = Math.max(0, -s) * 0.5; a.lean = s * 0.12; a.head = -s * 0.1; a.lift = Math.abs(s) * 18; }
  if (pose === 'gasp') { a.armL = a.armR = 0.9; a.elbowL = a.elbowR = 2.1; a.headY = -6; }
  return a;
}

export function angles(k: { pose: string; joints: Joints }, t: number): Limbs {
  const a = poseAngles(k.pose, t);
  for (const j of Object.keys(k.joints) as (keyof Joints)[]) a[j] += k.joints[j];
  return a;
}

const seg = ([x, y]: Point, angle: number, len: number): Point => [x + Math.sin(angle) * len, y + Math.cos(angle) * len];
const turnAbout = ([x, y]: Point, [cx, cy]: Point, r: number): Point =>
  [cx + (x - cx) * Math.cos(r) - (y - cy) * Math.sin(r), cy + (x - cx) * Math.sin(r) + (y - cy) * Math.cos(r)];
const HIP: Point = [0, -140];

/** Joint positions in the character's own space (feet at 0,0, about 430 units tall). */
export function skeleton(a: Limbs, sitting: boolean) {
  const limb = (from: Point, side: number, first: number, bend: number, l1: number, l2: number) => {
    const mid = seg(from, side * first, l1);
    return { from, mid, end: seg(mid, side * (first + bend), l2) };
  };
  const leg = (side: number, angle: number, knee: number) => sitting
    ? { from: [side * 25, -140] as Point, mid: [side * 85, -110] as Point, end: [side * 90, -75] as Point }
    : limb([side * 28, -140], side, angle, knee, THIGH, SHIN);
  const lean = (p: Point) => turnAbout(p, HIP, a.lean);
  const arm = (side: number, angle: number, elbow: number) => {
    const l = limb([side * 55, -245], side, angle, elbow, UPPER, LOWER);
    return { from: lean(l.from), mid: lean(l.mid), end: lean(l.end) };
  };
  return {
    armL: arm(-1, a.armL, a.elbowL), armR: arm(1, a.armR, a.elbowR),
    legL: leg(-1, a.legL, a.kneeL), legR: leg(1, a.legR, a.kneeR),
    head: lean([0, -335 + a.headY]),
  };
}

/** Two-bone reach: the joint changes that put a hand or foot on the target. */
export function reach(part: 'armL' | 'armR' | 'legL' | 'legR', target: Point, k: FullKey, t: number): Joints {
  const arm = part.startsWith('arm'), side = part.endsWith('L') ? -1 : 1;
  const now = angles(k, t);
  const goal = arm ? turnAbout(target, HIP, -now.lean) : target;
  const from: Point = arm ? [side * 55, -245] : [side * 28, -140];
  const l1 = arm ? UPPER : THIGH, l2 = arm ? LOWER : SHIN;
  const dx = goal[0] - from[0], dy = goal[1] - from[1];
  const d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1, l1 + l2 - 0.1);
  const inner = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const first = Math.atan2(dx, dy) + (arm ? -side : side) * inner;
  const mid = seg(from, first, l1);
  const to = seg(from, Math.atan2(dx, dy), d);
  const second = Math.atan2(to[0] - mid[0], to[1] - mid[1]);
  const wrap = (r: number) => Math.atan2(Math.sin(r), Math.cos(r));
  const base = poseAngles(k.pose, t);
  const bend = arm ? (part === 'armL' ? 'elbowL' : 'elbowR') : part === 'legL' ? 'kneeL' : 'kneeR';
  return { ...k.joints, [part]: wrap(side * first - base[part]), [bend]: wrap(side * (second - first) - base[bend]) };
}

/** Undoes the body size, turn and jump so a touch can be compared with the joints. */
export function toSkeleton(look: Look, k: FullKey, t: number, [x, y]: Point): Point {
  const a = angles(k, t), [sx, sy] = bodyScale(look);
  return [x / sx / (a.turn || 1), y / sy + a.lift - a.drop];
}
export function fromSkeleton(look: Look, k: FullKey, t: number, [x, y]: Point): Point {
  const a = angles(k, t), [sx, sy] = bodyScale(look);
  return [x * sx * a.turn, (y - a.lift + a.drop) * sy];
}

const INK = '#2b1b1066';
/** A slightly darker shade of a #rrggbb colour. */
export const shade = (hex: string, by = 0.8) =>
  '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * by).toString(16).padStart(2, '0')).join('');

export function drawPerson(c: C, look: Look, k: Pick<FullKey, 'pose' | 'face' | 'joints'>, t: number, open: number) {
  const a = angles(k, t);
  const s = skeleton(a, k.pose === 'sit');
  const face = k.pose === 'laugh' ? 'laughing' : k.pose === 'gasp' ? 'surprised' : k.face;
  if (k.pose === 'talk' && !open) open = Math.max(0, Math.sin(t * 14)) * 0.6;
  const animal = (look.species ?? 'human') !== 'human';
  const bottom = look.bottom ?? 'pants';
  const [sx, sy] = bodyScale(look);
  c.save();
  c.scale(a.turn * sx, sy);
  c.translate(0, -a.lift + a.drop);

  const path = (pts: Point[], color: string, width: number) => {
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(...pts[0]); pts.slice(1).forEach((p) => c.lineTo(...p)); c.stroke();
  };
  const upper = () => { c.save(); c.translate(0, -140); c.rotate(a.lean); c.translate(0, 140); };

  if (look.outfit === 'hero') { upper(); poly(c, '#d00000', [-55, -268, 55, -268, 115, -60, -115, -60]); c.restore(); }
  if (animal) { c.strokeStyle = look.skin; c.lineWidth = 24; c.lineCap = 'round'; c.beginPath(); c.moveTo(40, -150); c.quadraticCurveTo(140, -140, 120 + Math.sin(t * 3) * 12, -230); c.stroke(); }

  for (const leg of [s.legL, s.legR]) {
    path([leg.from, leg.mid, leg.end], bottom === 'pants' ? look.pants : look.skin, bottom === 'pants' ? 36 : 28);
    if (bottom === 'shorts') path([leg.from, [(leg.from[0] + leg.mid[0]) / 2, (leg.from[1] + leg.mid[1]) / 2]], look.pants, 38);
    drawShoe(c, look, leg.end, leg === s.legL ? -1 : 1);
  }

  upper();
  if (bottom === 'skirt' && look.outfit !== 'dress' && look.outfit !== 'kurta') poly(c, look.pants, [-60, -165, 60, -165, 92, -80, -92, -80]);
  drawOutfit(c, look);

  // head, tilting around the neck
  c.translate(0, -270); c.rotate(a.head); c.scale(look.head ?? 1, look.head ?? 1); c.translate(0, 270 + a.headY);
  drawHead(c, look, face, t, open, k.pose === 'blink');
  c.restore();

  for (const [arm, side] of [[s.armL, -1], [s.armR, 1]] as const) {
    const long = look.outfit !== 'tshirt' && look.outfit !== 'dress';
    path([arm.from, arm.mid, arm.end], long ? look.shirt : look.skin, long ? 30 : 26);
    if (!long) path([arm.from, [(arm.from[0] + arm.mid[0]) / 2, (arm.from[1] + arm.mid[1]) / 2]], look.shirt, 32);
    dot(c, ...arm.end, 20, look.skin);
    dot(c, arm.end[0] - side * 13, arm.end[1] - 8, 8, look.skin); // thumb
  }
  c.restore();
}

function drawShoe(c: C, look: Look, [x, y]: Point, side: number) {
  const style = look.shoes ?? 'shoes', color = look.shoeColor ?? '#343a40';
  if (style === 'sandals') { oval(c, x + side * 6, y + 4, 24, 15, look.skin); box(c, x + side * 6 - 28, y + 10, 56, 10, color, 5); line(c, color, 7, x - 12, y - 3, x + 18, y - 3); return; }
  if (style === 'boots') box(c, x - 21, y - 40, 42, 50, color, 12);
  oval(c, x + side * 8, y + 4, 30, 19, color);
  if (style === 'sneakers') { box(c, x + side * 8 - 30, y + 12, 60, 10, '#fff', 5); line(c, '#fff', 4, x - 6, y - 6, x + 12, y - 2); }
}

function drawOutfit(c: C, look: Look) {
  const main = look.shirt, dark = shade(main);
  const body = (pts: number[]) => { poly(c, main, pts); c.strokeStyle = INK; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke(); };
  box(c, -20, -288, 40, 34, shade(look.skin, 0.92), 10); // neck
  if (look.outfit === 'dress') body([-56, -268, 56, -268, 108, -100, -108, -100]);
  else if (look.outfit === 'kurta') body([-60, -268, 60, -268, 78, -88, -78, -88]);
  else body([-44, -272, 44, -272, 64, -250, 58, -132, -58, -132, -64, -250]);
  switch (look.outfit) {
    case 'shirt': poly(c, '#fff', [-30, -272, 0, -248, -16, -236]); poly(c, '#fff', [30, -272, 0, -248, 16, -236]); for (const y of [-220, -190, -160]) dot(c, 0, y, 5, dark); break;
    case 'tshirt': c.strokeStyle = dark; c.lineWidth = 7; c.beginPath(); c.arc(0, -274, 26, 0.1, Math.PI - 0.1); c.stroke(); break;
    case 'hoodie': c.strokeStyle = dark; c.lineWidth = 16; c.beginPath(); c.arc(0, -275, 40, 0.15, Math.PI - 0.15); c.stroke(); line(c, '#fff', 5, -14, -238, -16, -200); line(c, '#fff', 5, 14, -238, 16, -200); box(c, -36, -185, 72, 34, dark, 14); break;
    case 'dress': box(c, -56, -200, 112, 16, dark, 8); break;
    case 'kurta': line(c, '#ffd60a', 6, 0, -268, 0, -190); for (const y of [-250, -225, -200]) dot(c, 0, y, 5, '#ffd60a'); break;
    case 'suit': poly(c, '#fff', [-28, -272, 28, -272, 0, -192]); poly(c, '#c1121f', [-7, -262, 7, -262, 12, -205, 0, -190, -12, -205]); line(c, dark, 6, -30, -270, -4, -188); line(c, dark, 6, 30, -270, 4, -188); break;
    case 'coat': poly(c, look.pants, [-22, -270, 22, -270, 10, -135, -10, -135]); line(c, '#adb5bd', 5, -24, -268, -12, -135); line(c, '#adb5bd', 5, 24, -268, 12, -135); box(c, 22, -195, 26, 30, '#dee2e6', 4); c.strokeStyle = '#495057'; c.lineWidth = 6; c.beginPath(); c.arc(0, -262, 30, 0.1, Math.PI - 0.1); c.stroke(); break;
    case 'uniform': box(c, -58, -160, 116, 18, '#212529', 3); box(c, -11, -162, 22, 22, '#ffd60a', 3); dot(c, 30, -225, 12, '#ffd60a'); line(c, dark, 5, 0, -268, 0, -162); break;
    case 'hero': box(c, -58, -160, 116, 18, '#ffd60a', 3); poly(c, '#ffd60a', [0, -250, 34, -222, 0, -182, -34, -222]); poly(c, '#d00000', [6, -240, -12, -214, 2, -214, -6, -194, 16, -224, 2, -224]); break;
  }
}

/** Width and height of each face shape, measured from the centre of the face. */
const FACE_SIZE: Record<string, Point> = { round: [82, 82], oval: [74, 90], square: [78, 82], heart: [82, 86], long: [68, 96] };

function facePath(c: C, shape: string) {
  const [w, h] = FACE_SIZE[shape] ?? FACE_SIZE.round;
  c.beginPath();
  if (shape === 'square') c.roundRect(-w, -335 - h, w * 2, h * 2, 46);
  else if (shape === 'heart') { c.moveTo(0, -335 + h); c.bezierCurveTo(-45, -335 + h * 0.85, -w - 4, -325, -w, -350); c.bezierCurveTo(-w, -335 - h * 1.2, w, -335 - h * 1.2, w, -350); c.bezierCurveTo(w + 4, -325, 45, -335 + h * 0.85, 0, -335 + h); }
  else c.ellipse(0, -335, w, h, 0, 0, Math.PI * 2);
}

function drawHead(c: C, look: Look, face: string, t: number, open: number, blinking: boolean) {
  const species = look.species ?? 'human', animal = species !== 'human';
  const style = look.hairStyle, hair = look.hair;
  const [w, h] = FACE_SIZE[look.face ?? 'round'] ?? FACE_SIZE.round;
  const top = -335 - h;
  // behind the face
  if (style === 'long') box(c, -w - 16, top - 10, (w + 16) * 2, h + 135, hair, 76);
  if (style === 'afro') dot(c, 0, -365, w + 42, hair);
  if (style === 'bun') dot(c, 0, top - 16, 36, hair);
  if (style === 'ponytail') oval(c, w + 14, -318, 30, 76, hair);
  if (style === 'pigtails') for (const s of [-1, 1]) { oval(c, s * (w + 24), -300, 30, 58, hair); dot(c, s * (w + 6), -345, 13, '#ff006e'); }

  if (species === 'cat') for (const s of [-1, 1]) { poly(c, look.skin, [s * 74, -365, s * 80, top - 45, s * 18, top + 8]); poly(c, '#ffafcc', [s * 64, -385, s * 68, top - 20, s * 34, top + 8]); }
  if (species === 'bear') for (const s of [-1, 1]) { dot(c, s * 62, top + 14, 34, look.skin); dot(c, s * 62, top + 14, 17, '#ffafcc'); }
  if (species === 'rabbit') for (const s of [-1, 1]) { oval(c, s * 36, top - 40, 23, 78, look.skin); oval(c, s * 36, top - 40, 10, 56, '#ffafcc'); }
  if (!animal) for (const s of [-1, 1]) { dot(c, s * (w - 1), -332, 19, look.skin); dot(c, s * (w + 1), -332, 8, shade(look.skin, 0.85)); }

  c.fillStyle = look.skin; facePath(c, look.face ?? 'round'); c.fill();
  c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
  if (species === 'dog') for (const s of [-1, 1]) { c.save(); c.translate(s * (w - 4), top + 36); c.rotate(-s * 0.35); oval(c, s * 8, 34, 26, 58, shade(look.skin, 0.65)); c.restore(); }

  if (!animal) drawHair(c, style, hair, w, top);
  for (const s of [-1, 1]) oval(c, s * 52, -310, 15, 9, '#ff5d8f44');
  drawFace(c, look, face, t, open, blinking);
  drawExtras(c, look, w, top);
}

function drawHair(c: C, style: string, hair: string, w: number, top: number) {
  if (style === 'bald') return;
  if (style === 'spiky') return poly(c, hair, [-w, -360, -w - 8, top - 12, -45, top + 16, -25, top - 42, 5, top + 6, 45, top - 36, 48, top + 14, w + 10, top - 8, w, -360, 0, -392]);
  if (style === 'curly') { for (let i = 0; i <= 8; i++) { const a = Math.PI * (1.02 + (i / 8) * 0.96); dot(c, Math.cos(a) * w, -340 + Math.sin(a) * (-335 - top), 27, hair); } dot(c, 0, top + 20, 30, hair); return; }
  c.fillStyle = hair; c.beginPath();
  c.moveTo(-w - 3, -350);
  c.bezierCurveTo(-w - 4, top - 30, w + 4, top - 30, w + 3, -350);
  if (style === 'side') { c.bezierCurveTo(w - 20, -410, -10, -370, -w - 3, -350); }
  else { c.quadraticCurveTo(w * 0.6, -400, 0, -388); c.quadraticCurveTo(-w * 0.6, -400, -w - 3, -350); }
  c.fill();
}

function drawFace(c: C, look: Look, face: string, t: number, open: number, blinking: boolean) {
  const ink = '#2b1b10';
  const curve = (color: string, width: number, x1: number, y1: number, qx: number, qy: number, x2: number, y2: number) => {
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(qx, qy, x2, y2); c.stroke();
  };
  // eyes: width and height of the white
  const [rx, ry] = ({ round: [17, 17], oval: [14, 21], big: [23, 24], small: [11, 11], lashes: [17, 18] } as Record<string, Point>)[look.eyes ?? 'round'];
  const wide = face === 'surprised' ? 1.2 : 1;
  const blink = blinking ? t % 0.6 > 0.42 : t % 3.2 > 3.05;
  for (const s of [-1, 1]) {
    const x = s * 31;
    if (face === 'laughing') curve(ink, 6, x - 14, -340, x, -362, x + 14, -340);
    else if (blink) line(c, ink, 6, x - rx, -345, x + rx, -345);
    else {
      oval(c, x, -345, rx * wide, ry * wide, '#fff');
      c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke();
      dot(c, x + s * -1, -343, rx * 0.62, look.iris ?? '#4a2c14');
      dot(c, x + s * -1, -343, rx * (face === 'surprised' ? 0.24 : 0.36), '#111');
      dot(c, x + 4, -349, rx * 0.19, '#fff');
      curve(ink, 4, x - rx, -345 - ry * 0.35, x, -345 - ry * 1.45, x + rx, -345 - ry * 0.35); // eyelid
      if (look.eyes === 'lashes') for (const d of [0, 7, 14]) line(c, ink, 3.5, x + s * (rx - d * 0.6), -352 - d * 0.6, x + s * (rx + 10 - d * 0.6), -358 - d);
    }
  }
  // brows: height at the inner and outer end, relative to the eyes
  const raise: Record<string, Point> = { sad: [-36, -26], worried: [-40, -28], crying: [-38, -24], angry: [-22, -38], surprised: [-44, -44], confused: [-38, -30] };
  const style = look.brows ?? 'normal';
  const [inner, outer] = raise[face] ?? [-31, -31];
  const width = style === 'thick' ? 11 : style === 'thin' ? 3.5 : 6.5;
  const bow = style === 'curved' ? -12 : style === 'straight' ? 0 : -5;
  for (const s of [-1, 1]) {
    const lift = face === 'confused' && s === 1 ? -9 : 0;
    const y1 = -345 + inner + lift, y2 = -345 + outer + lift;
    curve(shade(look.hair, 0.7), width, s * 15, y1, s * 31, (y1 + y2) / 2 + bow, s * 47, y2);
  }
  if (face === 'crying') for (const s of [-1, 1]) oval(c, s * 36, -318 + ((t * 60) % 30), 7, 11, '#4cc9f0');

  const species = look.species ?? 'human', line2 = shade(look.skin, 0.6);
  if (species !== 'human') {
    oval(c, 0, -303, 42, 30, '#ffffffaa');
    oval(c, 0, -318, 13, 9, species === 'rabbit' ? '#ff5d8f' : '#2b1b10');
    if (species === 'cat' || species === 'rabbit') for (const s of [-1, 1]) for (const d of [-10, 4]) line(c, INK, 3, s * 40, -305, s * 98, -305 + d);
  } else {
    const nose = look.nose ?? 'small';
    if (nose === 'small') curve(line2, 5, -6, -317, 0, -311, 6, -317);
    if (nose === 'round') { c.strokeStyle = line2; c.lineWidth = 4.5; c.beginPath(); c.arc(0, -320, 10, -0.35, Math.PI + 0.35); c.stroke(); }
    if (nose === 'pointed') path3(c, line2, [0, -334], [11, -313], [-3, -312]);
    if (nose === 'button') { oval(c, 0, -317, 11, 8, shade(look.skin, 0.8)); dot(c, -3, -320, 3, '#ffffff99'); }
    if (nose === 'wide') { curve(line2, 5, -16, -318, 0, -303, 16, -318); for (const s of [-1, 1]) dot(c, s * 8, -316, 2.5, line2); }
  }

  const lips = '#7a1022', style2 = look.mouth ?? 'smile';
  c.strokeStyle = lips; c.lineWidth = 6; c.lineCap = 'round';
  if (face === 'laughing') { c.fillStyle = lips; c.beginPath(); c.arc(0, -302, 30 + open * 6, 0, Math.PI); c.fill(); oval(c, 0, -281, 14, 7, '#ff758f'); return; }
  if (open > 0.08) { oval(c, 0, -290, 22, 4 + open * 18, lips); if (open > 0.3) oval(c, 0, -284 + open * 6, 12, 5, '#ff758f'); return; }
  if (face === 'surprised') return oval(c, 0, -290, 13, 17, lips);
  if (face === 'sad' || face === 'crying' || face === 'angry') { c.beginPath(); c.arc(0, -270, 26, 1.25 * Math.PI, 1.75 * Math.PI); c.stroke(); return; }
  if (face === 'worried') { c.beginPath(); c.moveTo(-24, -290); c.quadraticCurveTo(-12, -300, 0, -290); c.quadraticCurveTo(12, -280, 24, -290); c.stroke(); return; }
  if (face === 'confused') return line(c, lips, 6, -20, -285, 22, -297);
  const big = face === 'happy' ? 1.3 : 1;
  if (style2 === 'simple' && face !== 'happy') return line(c, lips, 6, -18, -291, 18, -291);
  if (style2 === 'tiny') return curve(lips, 6, -12 * big, -294, 0, -282, 12 * big, -294);
  if (style2 === 'teeth') { c.fillStyle = lips; c.beginPath(); c.moveTo(-30 * big, -300); c.quadraticCurveTo(0, -262, 30 * big, -300); c.fill(); box(c, -22 * big, -299, 44 * big, 9, '#fff', 3); return; }
  if (style2 === 'lips') { c.fillStyle = '#c9184a'; c.beginPath(); c.moveTo(-26 * big, -294); c.quadraticCurveTo(-10, -305, 0, -297); c.quadraticCurveTo(10, -305, 26 * big, -294); c.quadraticCurveTo(0, -270, -26 * big, -294); c.fill(); return; }
  curve(lips, 6, -24 * big, -297, 0, -274 + (face === 'happy' ? 6 : 0), 24 * big, -297);
}
function path3(c: C, color: string, a: Point, b: Point, d: Point) {
  c.strokeStyle = color; c.lineWidth = 4.5; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineTo(...d); c.stroke();
}

function drawExtras(c: C, look: Look, w: number, top: number) {
  if (look.facialHair === 'beard') { c.fillStyle = look.hair; c.beginPath(); c.moveTo(-w + 6, -318); c.quadraticCurveTo(-w + 4, -235, 0, -232); c.quadraticCurveTo(w - 4, -235, w - 6, -318); c.quadraticCurveTo(30, -268, 0, -272); c.quadraticCurveTo(-30, -268, -w + 6, -318); c.fill(); }
  if (look.facialHair === 'mustache' || look.facialHair === 'beard') for (const s of [-1, 1]) { c.save(); c.translate(s * 16, -303); c.rotate(s * 0.25); oval(c, 0, 0, 20, 8, look.hair); c.restore(); }
  const glasses = look.glasses ?? 'none';
  if (glasses !== 'none') {
    c.strokeStyle = '#22223b'; c.lineWidth = 5;
    for (const s of [-1, 1]) {
      c.beginPath();
      if (glasses === 'square') c.roundRect(s * 31 - 25, -365, 50, 40, 7); else c.arc(s * 31, -345, 25, 0, Math.PI * 2);
      if (glasses === 'sun') { c.fillStyle = '#111d'; c.fill(); }
      c.stroke();
      line(c, '#22223b', 5, s * 55, -350, s * w, -345);
    }
    line(c, '#22223b', 5, -7, -348, 7, -348);
  }
  if (look.earrings === 'studs') for (const s of [-1, 1]) dot(c, s * (w + 2), -314, 6, '#ffd60a');
  if (look.earrings === 'hoops') for (const s of [-1, 1]) { c.strokeStyle = '#ffb703'; c.lineWidth = 4; c.beginPath(); c.arc(s * (w + 3), -300, 13, 0, Math.PI * 2); c.stroke(); }
  switch (look.hat) {
    case 'cap': c.fillStyle = '#1d4ed8'; c.beginPath(); c.ellipse(0, top + 30, w - 4, 46, 0, Math.PI, 0); c.fill(); box(c, -10, top + 22, w + 36, 18, '#1e40af', 9); break;
    case 'hat': oval(c, 0, top + 26, w + 36, 17, '#7f5539'); box(c, -55, top - 36, 110, 62, '#9c6644', 20); box(c, -55, top + 4, 110, 14, '#3d2b1f'); break;
    case 'crown': poly(c, '#ffca3a', [-58, top + 24, -66, top - 40, -30, top - 10, 0, top - 52, 30, top - 10, 66, top - 40, 58, top + 24]); for (const x of [-30, 0, 30]) dot(c, x, top + 8, 6, '#e63946'); break;
    case 'police': box(c, -60, top - 30, 120, 52, '#1d3557', 18); box(c, -74, top + 16, 148, 16, '#111', 8); dot(c, 0, top - 2, 13, '#ffd60a'); break;
    case 'nurse': box(c, -52, top - 24, 104, 46, '#fff', 8); box(c, -6, top - 16, 12, 30, '#e63946'); box(c, -15, top - 7, 30, 12, '#e63946'); break;
    case 'bow': for (const s of [-1, 1]) poly(c, '#ff006e', [40, top + 16, 40 + s * 36, top - 6, 40 + s * 36, top + 38]); dot(c, 40, top + 16, 10, '#c9004f'); break;
  }
}

