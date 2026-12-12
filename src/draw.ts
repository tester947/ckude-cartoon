import {
  clamp, sample, sampleCamera, sceneAt, size, visibleAt, TRANSITION_SECONDS,
  type Actor, type FullKey, type Joints, type Look, type Project, type Scene,
} from './model.ts';

type C = CanvasRenderingContext2D;
export type Mouth = (actorId: string, t: number) => number;

export const PRESETS: { name: string; look: Look }[] = [
  { name: 'Ravi', look: { skin: '#c68642', hair: '#1f1308', shirt: '#e63946', pants: '#264653', hairStyle: 'short', outfit: 'shirt', eyeStyle: 'round', noseStyle: 'button', mouthStyle: 'natural', browStyle: 'soft' } },
  { name: 'Meena', look: { skin: '#d9a066', hair: '#1f1308', shirt: '#f4a261', pants: '#6d597a', hairStyle: 'long', outfit: 'dress', eyeStyle: 'wide', noseStyle: 'small', mouthStyle: 'smile' } },
  { name: 'Sam', look: { skin: '#f1c27d', hair: '#a0522d', shirt: '#2a9d8f', pants: '#1d3557', hairStyle: 'spiky', outfit: 'hoodie', eyeStyle: 'small', noseStyle: 'pointed', browStyle: 'thick' } },
  { name: 'Lila', look: { skin: '#8d5524', hair: '#111111', shirt: '#ffca3a', pants: '#355070', hairStyle: 'bun', outfit: 'shirt', eyeStyle: 'round', noseStyle: 'wide', mouthStyle: 'smile' } },
  { name: 'Dada', look: { skin: '#e0ac69', hair: '#cccccc', shirt: '#f8f9fa', pants: '#6c757d', hairStyle: 'bald', outfit: 'shirt', eyeStyle: 'small', noseStyle: 'wide', browStyle: 'thick' } },
  { name: 'Zoya', look: { skin: '#ffdbac', hair: '#6a040f', shirt: '#9d4edd', pants: '#3c096c', hairStyle: 'long', outfit: 'hoodie', eyeStyle: 'wide', noseStyle: 'button', mouthStyle: 'wide' } },
  { name: 'Arjun', look: { skin: '#ad6b45', hair: '#231709', shirt: '#457b9d', pants: '#343a40', hairStyle: 'short', outfit: 'hoodie', eyeStyle: 'glasses', eyeColor: '#38291f', noseStyle: 'small', browStyle: 'thick' } },
  { name: 'Tara', look: { skin: '#f0c6a1', hair: '#5b2c20', shirt: '#ffafcc', pants: '#7b2cbf', hairStyle: 'bun', outfit: 'dress', eyeStyle: 'wide', noseStyle: 'button', mouthStyle: 'smile' } },
  { name: 'Grandma', look: { skin: '#e8b98d', hair: '#b8b8b8', shirt: '#9c89b8', pants: '#495057', hairStyle: 'long', outfit: 'dress', eyeStyle: 'small', noseStyle: 'wide', browStyle: 'thin' } },
  { name: 'Teacher', look: { skin: '#d7a078', hair: '#2b2118', shirt: '#2a9d8f', pants: '#264653', hairStyle: 'short', outfit: 'shirt', eyeStyle: 'glasses', noseStyle: 'small', mouthStyle: 'natural' } },
];
export const PROPS = ['tree', 'ball', 'table', 'car', 'star', 'flower', 'chair', 'house', 'book', 'cup', 'cake', 'bus', 'sign', 'cloud'];
export const BACKGROUNDS = ['park', 'room', 'school', 'beach', 'night', 'city', 'farm', 'snow', 'space', 'plain'];
export const GRAPHICS = ['speech', 'thought', 'caption', 'title', 'heart', 'burst', 'sweat', 'speed', 'question', 'exclaim'];
export const hasText = (g?: string) => g === 'speech' || g === 'thought' || g === 'caption' || g === 'title';
/** Captions and titles stay put on screen while the camera moves. */
export const onScreen = (a: Actor) => a.graphic === 'caption' || a.graphic === 'title';

/** Imported pictures, filled in by loadImages. */
export const images = new Map<string, ImageBitmap>();

function box(c: C, x: number, y: number, w: number, h: number, color: string, r = 0) {
  c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
}
function dot(c: C, x: number, y: number, r: number, color: string) {
  c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}
function oval(c: C, x: number, y: number, rx: number, ry: number, color: string) {
  c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill();
}
function poly(c: C, color: string, pts: number[]) {
  c.fillStyle = color; c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath(); c.fill();
}
function line(c: C, color: string, width: number, x1: number, y1: number, x2: number, y2: number) {
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
}

export function drawBackground(c: C, id: string, w: number, h: number, fit: Scene['fit'] = 'fill') {
  if (id.startsWith('image:')) {
    box(c, 0, 0, w, h, '#000');
    const img = images.get(id.slice(6));
    if (!img) return words(c, 'Missing picture', w / 2, h / 2, 40, '#fff', w);
    const s = (fit === 'fill' ? Math.max : Math.min)(w / img.width, h / img.height);
    c.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s);
    return;
  }
  const u = Math.min(w, h) / 720; // feature size
  const hz = h * 0.66; // horizon
  const sky = (top: string, ground: string, at = hz) => { box(c, 0, 0, w, at, top); box(c, 0, at, w, h - at, ground); };
  switch (id) {
    case 'park':
      sky('#a9def9', '#80b918'); dot(c, w * 0.83, h * 0.12, 70 * u, '#ffd60a');
      for (const x of [w * 0.12, w * 0.89]) { box(c, x - 18 * u, hz - 170 * u, 36 * u, 190 * u, '#7f5539'); dot(c, x, hz - 200 * u, 100 * u, '#38b000'); }
      poly(c, '#e9c46a', [w * 0.42, hz, w * 0.58, hz, w * 0.83, h, w * 0.17, h]); break;
    case 'room':
      sky('#ffe5d9', '#b08968', h * 0.7); box(c, w * 0.12, h * 0.17, 230 * u, 260 * u, '#fff', 8); box(c, w * 0.12 + 15 * u, h * 0.17 + 15 * u, 200 * u, 230 * u, '#90e0ef');
      box(c, w * 0.61, h * 0.7 - 260 * u, 220 * u, 260 * u, '#9d8189', 30); box(c, w * 0.61 - 20 * u, h * 0.7 - 120 * u, 260 * u, 120 * u, '#6d597a', 20); break;
    case 'school': {
      sky('#fefae0', '#bc8a5f', h * 0.7);
      const bw = Math.min(w * 0.8, 800 * u), bh = 330 * u, x = (w - bw) / 2, y = h * 0.14;
      box(c, x, y, bw, bh, '#7f5539', 10); box(c, x + 20 * u, y + 20 * u, bw - 40 * u, bh - 40 * u, '#1b4332');
      words(c, 'A B C  1 2 3', w / 2, y + bh / 2, 70 * u, '#fff', bw); break;
    }
    case 'beach':
      sky('#caf0f8', '#f4d58d', h * 0.7); box(c, 0, h * 0.7 - h * 0.22, w, h * 0.22, '#0096c7'); dot(c, w * 0.18, h * 0.14, 75 * u, '#ffb703');
      box(c, w * 0.8, h * 0.7 - 330 * u, 24 * u, 400 * u, '#7f5539');
      for (const [x, y] of [[-70, -350], [10, -390], [85, -340]]) dot(c, w * 0.8 + x * u, h * 0.7 + y * u, 60 * u, '#2d6a4f'); break;
    case 'night':
      sky('#14213d', '#1b4332'); dot(c, w * 0.78, h * 0.14, 70 * u, '#fefae0'); dot(c, w * 0.78 + 30 * u, h * 0.14 - 20 * u, 62 * u, '#14213d');
      for (let i = 0; i < 60; i++) dot(c, (i * 137) % w, (i * 89) % (hz - 40), 3, '#fff'); break;
    case 'city': {
      sky('#bde0fe', '#495057', h * 0.7);
      const n = Math.ceil(w / 145);
      for (let i = 0; i < n; i++) {
        const top = h * 0.7 - [480, 600, 380, 540, 440][i % 5] * u;
        box(c, i * 145, top, 135, h * 0.7 - top, ['#8d99ae', '#457b9d', '#6d6875', '#b56576', '#577590'][i % 5]);
        for (let y = top + 30; y < h * 0.7 - 40; y += 70) for (let x = 20; x < 120; x += 50) box(c, i * 145 + x, y, 26, 36, '#ffe8a3');
      }
      for (let x = 30; x < w; x += 180) box(c, x, h * 0.85, 90, 18, '#fff'); break;
    }
    case 'farm':
      sky('#cdeaf7', '#a7c957'); box(c, w * 0.54, hz - 270 * u, 260 * u, 270 * u, '#bc4749');
      poly(c, '#6f1d1b', [w * 0.54 - 20 * u, hz - 260 * u, w * 0.54 + 130 * u, hz - 410 * u, w * 0.54 + 280 * u, hz - 260 * u]);
      box(c, w * 0.54 + 90 * u, hz - 140 * u, 80 * u, 140 * u, '#f2e8cf');
      for (let x = 0; x < w; x += 80) box(c, x, hz + 20, 18, 100 * u, '#ddb892'); box(c, 0, hz + 45 * u, w, 16 * u, '#ddb892'); break;
    case 'snow':
      sky('#a8dadc', '#f1faee'); poly(c, '#6c8ead', [0, hz, w * 0.28, hz - 400 * u, w * 0.6, hz]); poly(c, '#557a95', [w * 0.35, hz, w * 0.72, hz - 500 * u, w, hz]);
      for (let i = 0; i < 70; i++) dot(c, (i * 97) % w, (i * 193) % h, 5, '#fff'); break;
    case 'space':
      box(c, 0, 0, w, h, '#10002b'); for (let i = 0; i < 110; i++) dot(c, (i * 131) % w, (i * 211) % h, 2 + (i % 3), '#fff');
      dot(c, w * 0.78, h * 0.2, 110 * u, '#e07a5f'); line(c, '#f2cc8f', 14 * u, w * 0.78 - 160 * u, h * 0.2 + 50 * u, w * 0.78 + 160 * u, h * 0.2 - 50 * u);
      oval(c, w / 2, h + 70 * u, w * 0.86, 340 * u, '#7b7f9e'); break;
    default:
      sky('#ffffff', '#e9ecef');
  }
}

// ---------- characters ----------
const UPPER = 60, LOWER = 57, THIGH = 66, SHIN = 64;
type Point = [number, number];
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

export function drawPerson(c: C, look: Look, k: Pick<FullKey, 'pose' | 'face' | 'joints'>, t: number, open: number) {
  const a = angles(k, t);
  const sit = k.pose === 'sit';
  const s = skeleton(a, sit);
  const face = k.pose === 'laugh' ? 'laughing' : k.pose === 'gasp' ? 'surprised' : k.face;
  if (k.pose === 'talk' && !open) open = Math.max(0, Math.sin(t * 14)) * 0.6;
  c.save();
  c.scale(a.turn, 1);
  c.translate(0, -a.lift + a.drop);

  const draw = (l: { from: Point; mid: Point; end: Point }, color: string, width: number, end: string) => {
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(...l.from); c.lineTo(...l.mid); c.lineTo(...l.end); c.stroke();
    dot(c, ...l.end, width * 0.65, end);
  };
  draw(s.legL, look.pants, 36, '#343a40'); draw(s.legR, look.pants, 36, '#343a40');

  const upper = () => { c.save(); c.translate(...HIP); c.rotate(a.lean); c.translate(-HIP[0], -HIP[1]); };
  upper();
  if (look.outfit === 'dress') poly(c, look.shirt, [-58, -270, 58, -270, 105, -105, -105, -105]);
  else box(c, -62, -272, 124, 145, look.shirt, 34);
  if (look.outfit === 'hoodie') { dot(c, 0, -268, 48, look.shirt); box(c, -38, -195, 76, 40, '#0002', 14); }

  // head, tilting around the neck
  c.translate(0, -270); c.rotate(a.head); c.translate(0, 270 + a.headY);
  if (look.hairStyle === 'long') box(c, -95, -430, 190, 210, look.hair, 80);
  if (look.hairStyle === 'bun') dot(c, 0, -438, 36, look.hair);
  dot(c, 0, -335, 82, look.skin);
  c.fillStyle = look.hair;
  if (look.hairStyle === 'spiky') poly(c, look.hair, [-82, -360, -90, -430, -45, -400, -25, -458, 5, -410, 45, -452, 48, -402, 92, -425, 82, -360, 0, -395]);
  else if (look.hairStyle !== 'bald') { c.beginPath(); c.arc(0, -340, 85, Math.PI * 1.05, Math.PI * 1.95); c.quadraticCurveTo(0, -385, -81, -353); c.fill(); }
  drawFace(c, look, face, t, open, k.pose === 'blink');
  c.restore();

  draw(s.armL, look.shirt, 30, look.skin); draw(s.armR, look.shirt, 30, look.skin);
  c.restore();
}

function drawFace(c: C, look: Look, face: string, t: number, open: number, blinking: boolean) {
  // Facial proportions remain fixed to the head anchor so every preset stays animation-ready.
  const brows: Record<string, Point> = { sad: [-32, -22], worried: [-36, -24], crying: [-34, -20], angry: [-18, -34], surprised: [-40, -40], confused: [-34, -26] };
  const [inner, outer] = brows[face] ?? [-27, -27];
  const browWidth = look.browStyle === 'thick' ? 9 : look.browStyle === 'thin' ? 3 : 6;
  for (const s of [-1, 1]) {
    const lift = face === 'confused' && s === 1 ? -9 : 0;
    line(c, '#2b1b10', browWidth, s * 16, -345 + inner + lift, s * 45, -345 + outer + lift);
  }

  const blink = blinking ? t % 0.6 > 0.42 : t % 3.2 > 3.05;
  const eyeRx = look.eyeStyle === 'wide' ? 21 : look.eyeStyle === 'small' ? 12 : 17;
  const eyeRy = look.eyeStyle === 'wide' ? 15 : look.eyeStyle === 'small' ? 13 : 17;
  const pupil = look.eyeColor ?? '#222222';
  for (const s of [-1, 1]) {
    if (face === 'laughing') {
      c.strokeStyle = '#222'; c.lineWidth = 6; c.beginPath(); c.arc(s * 30, -340, 13, Math.PI, Math.PI * 2); c.stroke();
    } else if (blink) line(c, '#222', 6, s * 30 - 13, -345, s * 30 + 13, -345);
    else {
      oval(c, s * 30, -345, eyeRx, eyeRy, '#ffffff');
      dot(c, s * 30 + 3, -343, face === 'surprised' ? 7 : 9, pupil);
      dot(c, s * 30 + 5, -347, 3, '#ffffff');
    }
    if (look.eyeStyle === 'glasses') {
      c.strokeStyle = '#29242a'; c.lineWidth = 4;
      c.strokeRect(s * 30 - 23, -367, 46, 43);
    }
  }
  if (look.eyeStyle === 'glasses') line(c, '#29242a', 4, -7, -346, 7, -346);
  if (face === 'crying') for (const s of [-1, 1]) oval(c, s * 34, -322 + ((t * 60) % 30), 7, 11, '#4cc9f0');

  // Always draw a recognizable nose; its style changes without removing the feature.
  c.save();
  c.strokeStyle = '#604238'; c.fillStyle = '#9a6250'; c.lineWidth = 4; c.lineCap = 'round';
  if (look.noseStyle === 'pointed') {
    c.beginPath(); c.moveTo(0, -326); c.lineTo(-8, -310); c.quadraticCurveTo(0, -305, 9, -312); c.stroke();
  } else if (look.noseStyle === 'wide') {
    c.beginPath(); c.moveTo(-11, -318); c.quadraticCurveTo(0, -307, 11, -318); c.stroke();
    dot(c, -8, -316, 2.5, '#604238'); dot(c, 8, -316, 2.5, '#604238');
  } else if (look.noseStyle === 'small') {
    c.beginPath(); c.moveTo(-3, -324); c.quadraticCurveTo(3, -316, 5, -314); c.stroke();
  } else {
    c.beginPath(); c.moveTo(0, -326); c.quadraticCurveTo(-2, -315, 7, -314); c.stroke();
    dot(c, 7, -314, 2.5, '#604238');
  }
  c.restore();

  const lips = '#5a0e0e';
  const mouthWidth = look.mouthStyle === 'wide' ? 34 : look.mouthStyle === 'smile' ? 30 : 25;
  c.strokeStyle = lips; c.lineWidth = 6; c.lineCap = 'round';
  if (face === 'laughing') { c.fillStyle = lips; c.beginPath(); c.arc(0, -305, 30 + open * 6, 0, Math.PI); c.fill(); return; }
  if (open > 0.08) return oval(c, 0, -296, mouthWidth, 5 + open * 24, lips);
  c.beginPath();
  if (face === 'surprised') { c.ellipse(0, -294, 14, 19, 0, 0, Math.PI * 2); c.fillStyle = lips; c.fill(); return; }
  if (face === 'sad' || face === 'crying' || face === 'angry') c.arc(0, -272, 28, 1.25 * Math.PI, 1.75 * Math.PI);
  else if (face === 'worried') { c.moveTo(-24, -292); c.quadraticCurveTo(-12, -302, 0, -292); c.quadraticCurveTo(12, -282, 24, -292); }
  else if (face === 'confused') { c.moveTo(-20, -288); c.lineTo(22, -300); }
  else if (face === 'happy' || look.mouthStyle === 'smile') c.arc(0, -318, 34, 0.15 * Math.PI, 0.85 * Math.PI);
  else c.arc(0, -320, mouthWidth, 0.3 * Math.PI, 0.7 * Math.PI);
  c.stroke();
}

// ---------- props and graphics ----------
export function drawProp(c: C, kind: string) {
  switch (kind) {
    case 'tree': box(c, -28, -170, 56, 170, '#7f5539'); dot(c, 0, -260, 130, '#38b000'); dot(c, -80, -200, 75, '#38b000'); dot(c, 80, -200, 75, '#38b000'); break;
    case 'ball': dot(c, 0, -65, 65, '#e63946'); line(c, '#fff', 14, -60, -65, 60, -65); break;
    case 'table': box(c, -150, -170, 300, 34, '#9c6644', 8); box(c, -130, -140, 30, 140, '#7f5539'); box(c, 100, -140, 30, 140, '#7f5539'); break;
    case 'car': box(c, -170, -130, 340, 80, '#1d7ed8', 30); box(c, -90, -200, 180, 90, '#1d7ed8', 40); box(c, -70, -182, 65, 55, '#caf0f8', 8); box(c, 8, -182, 65, 55, '#caf0f8', 8);
      for (const x of [-100, 100]) { dot(c, x, -45, 45, '#212529'); dot(c, x, -45, 18, '#adb5bd'); } break;
    case 'star': { const p: number[] = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 40 : 95, a = i * Math.PI / 5 - Math.PI / 2; p.push(Math.cos(a) * r, -95 + Math.sin(a) * r); } poly(c, '#ffca3a', p); break; }
    case 'flower': line(c, '#2d6a4f', 12, 0, 0, 0, -110); for (let i = 0; i < 6; i++) dot(c, Math.cos(i) * 40, -130 + Math.sin(i) * 40, 30, '#ff6b9d'); dot(c, 0, -130, 25, '#ffd60a'); break;
    case 'chair': box(c, -65, -230, 22, 230, '#7f5539', 6); box(c, -65, -110, 140, 24, '#9c6644', 6); box(c, 50, -100, 22, 100, '#7f5539', 6); break;
    case 'house': box(c, -150, -230, 300, 230, '#f4a261'); poly(c, '#9d0208', [-180, -225, 0, -370, 180, -225]); box(c, -35, -130, 70, 130, '#6f4518', 8); box(c, -120, -180, 60, 60, '#caf0f8'); box(c, 60, -180, 60, 60, '#caf0f8'); break;
    case 'book': poly(c, '#1d3557', [-90, -20, 0, -5, 90, -20, 90, -130, 0, -115, -90, -130]); poly(c, '#fefae0', [-78, -35, -5, -22, -5, -105, -78, -118]); poly(c, '#fefae0', [78, -35, 5, -22, 5, -105, 78, -118]); break;
    case 'cup': box(c, -45, -110, 90, 110, '#e63946', 14); c.strokeStyle = '#e63946'; c.lineWidth = 14; c.beginPath(); c.arc(52, -60, 28, -1.4, 1.4); c.stroke(); break;
    case 'cake': box(c, -110, -100, 220, 100, '#ffafcc', 14); box(c, -110, -112, 220, 30, '#fff', 14); box(c, -8, -170, 16, 60, '#3a86ff'); oval(c, 0, -188, 11, 19, '#ffb703'); break;
    case 'bus': box(c, -230, -250, 460, 205, '#ffb703', 30); for (let x = -200; x < 170; x += 95) box(c, x, -220, 70, 75, '#caf0f8', 8);
      for (const x of [-140, 140]) { dot(c, x, -45, 45, '#212529'); dot(c, x, -45, 18, '#adb5bd'); } break;
    case 'sign': box(c, -12, -150, 24, 150, '#7f5539'); box(c, -120, -260, 240, 120, '#e9c46a', 14); words(c, 'HELLO', 0, -200, 56, '#3d2b1f', 220); break;
    case 'cloud': for (const [x, y, r] of [[-80, -60, 55], [0, -90, 80], [85, -65, 58], [10, -50, 55]]) dot(c, x, y, r, '#fff'); break;
  }
}

/** Centred text, wrapped to fit the width. */
function words(c: C, text: string, x: number, y: number, px: number, color: string, width: number, outline?: string) {
  c.font = `bold ${px}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const lines = wrap(c, text, width);
  lines.forEach((l, i) => {
    const ly = y + (i - (lines.length - 1) / 2) * px * 1.15;
    if (outline) { c.strokeStyle = outline; c.lineWidth = px * 0.18; c.lineJoin = 'round'; c.strokeText(l, x, ly); }
    c.fillStyle = color; c.fillText(l, x, ly);
  });
}
function wrap(c: C, text: string, width: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = current ? `${current} ${word}` : word;
    if (current && c.measureText(next).width > width) { lines.push(current); current = word; }
    else current = next;
  }
  if (current) lines.push(current);
  return lines.slice(0, 5);
}

export function drawGraphic(c: C, a: Actor, flip: boolean) {
  const g = a.graphic!, text = a.text ?? '', m = flip ? -1 : 1;
  switch (g) {
    case 'speech': case 'thought':
      if (g === 'speech') { box(c, -220, -100, 440, 200, '#fff', 70); poly(c, '#fff', [m * -110, 90, m * -150, 165, m * -30, 98]); }
      else { for (const [x, y, rx, ry] of [[-120, -20, 110, 80], [0, -40, 140, 90], [120, -15, 110, 80], [0, 25, 150, 75]]) oval(c, x, y, rx, ry, '#fff'); dot(c, m * -130, 130, 22, '#fff'); dot(c, m * -160, 170, 12, '#fff'); }
      words(c, text, 0, 0, 40, '#15151f', 380); break;
    case 'caption': box(c, -320, -70, 640, 140, '#000b', 18); words(c, text, 0, 0, 38, a.color ?? '#ffffff', 600); break;
    case 'title': words(c, text, 0, 0, 84, a.color ?? '#ffd60a', 640, '#15151f'); break;
    case 'heart': c.fillStyle = a.color ?? '#ff006e'; c.beginPath(); c.moveTo(0, 60); c.bezierCurveTo(-130, -20, -60, -110, 0, -40); c.bezierCurveTo(60, -110, 130, -20, 0, 60); c.fill(); break;
    case 'burst': { const p: number[] = []; for (let i = 0; i < 24; i++) { const r = i % 2 ? 50 : 100, an = i * Math.PI / 12; p.push(Math.cos(an) * r, Math.sin(an) * r); } poly(c, a.color ?? '#ffb703', p); break; }
    case 'sweat': c.fillStyle = a.color ?? '#4cc9f0'; c.beginPath(); c.moveTo(0, -70); c.quadraticCurveTo(55, 10, 0, 45); c.quadraticCurveTo(-55, 10, 0, -70); c.fill(); break;
    case 'speed': for (const [y, x, len] of [[-50, -80, 150], [-15, -40, 130], [20, -90, 170], [55, -30, 100]]) line(c, a.color ?? '#ffffff', 12, m * x, y, m * (x + len), y); break;
    case 'question': words(c, '?', 0, 0, 150, a.color ?? '#3a86ff', 200, '#fff'); break;
    case 'exclaim': words(c, '!', 0, 0, 150, a.color ?? '#e63946', 200, '#fff'); break;
  }
}

export function drawActor(c: C, actor: Actor, t: number, open: number) {
  const k = sample(actor, t);
  c.save();
  c.translate(k.x, k.y);
  c.rotate((k.rot * Math.PI) / 180);
  if (actor.kind === 'graphic') { c.scale(k.scale, k.scale); drawGraphic(c, actor, k.flip); }
  else {
    c.scale(k.flip ? -k.scale : k.scale, k.scale);
    if (actor.kind === 'person') drawPerson(c, actor.look!, k, t, open);
    else if (actor.image) {
      const img = images.get(actor.image);
      if (img) { const h = 320, w = (img.width / img.height) * h; c.drawImage(img, -w / 2, -h, w, h); }
      else { box(c, -100, -200, 200, 200, '#0006', 12); words(c, 'Missing picture', 0, -100, 30, '#fff', 180); }
    } else drawProp(c, actor.prop!);
  }
  c.restore();
}

/** Box around an item in its own space: left, top, right, bottom. */
export function bounds(a: Actor): [number, number, number, number] {
  if (a.kind === 'person') return [-110, -440, 110, 30];
  if (a.kind === 'graphic') {
    if (a.graphic === 'speech' || a.graphic === 'thought') return [-230, -130, 230, 160];
    if (a.graphic === 'caption') return [-320, -70, 320, 70];
    if (a.graphic === 'title') return [-320, -80, 320, 80];
    return [-100, -100, 100, 100];
  }
  if (a.image) { const img = images.get(a.image); const w = img ? (img.width / img.height) * 320 : 200; return [-w / 2, -320, w / 2, 0]; }
  if (a.prop === 'tree') return [-160, -390, 160, 10];
  if (a.prop === 'house') return [-180, -370, 180, 10];
  if (a.prop === 'bus') return [-230, -250, 230, 10];
  return [-170, -270, 170, 10];
}

/** Stage point to an item's own space. */
export function toLocal(a: Actor, k: FullKey, x: number, y: number): Point {
  const r = (-k.rot * Math.PI) / 180;
  const dx = x - k.x, dy = y - k.y;
  const flip = k.flip && a.kind !== 'graphic' ? -1 : 1;
  return [((dx * Math.cos(r) - dy * Math.sin(r)) / k.scale) * flip, (dx * Math.sin(r) + dy * Math.cos(r)) / k.scale];
}
export function toStage(a: Actor, k: FullKey, [x, y]: Point): Point {
  const r = (k.rot * Math.PI) / 180;
  const sx = x * k.scale * (k.flip && a.kind !== 'graphic' ? -1 : 1), sy = y * k.scale;
  return [k.x + sx * Math.cos(r) - sy * Math.sin(r), k.y + sx * Math.sin(r) + sy * Math.cos(r)];
}

export function cameraFor(p: Project, scene: Scene, t: number) {
  const { w, h } = size(p);
  const cam = sampleCamera(scene, t, w, h);
  const shake = scene.shake ? Math.sin(t * 47) * 8 : 0;
  return { x: cam.x + shake, y: cam.y + (scene.shake ? Math.cos(t * 53) * 6 : 0), zoom: cam.zoom };
}
/** Screen point to the point in the scene the camera is showing there. */
export function toWorld(p: Project, scene: Scene, t: number, x: number, y: number): Point {
  const { w, h } = size(p), cam = cameraFor(p, scene, t);
  return [cam.x + (x - w / 2) / cam.zoom, cam.y + (y - h / 2) / cam.zoom];
}

/** Draws one scene at its own time. Preview, thumbnails and export all come through here. */
export function renderScene(c: C, p: Project, scene: Scene, t: number, mouth: Mouth) {
  const { w, h } = size(p), s = c.canvas.width / w;
  const cam = cameraFor(p, scene, t);
  c.setTransform(s, 0, 0, s, 0, 0);
  c.clearRect(0, 0, w, h);
  c.save();
  c.translate(w / 2, h / 2); c.scale(cam.zoom, cam.zoom); c.translate(-cam.x, -cam.y);
  drawBackground(c, scene.background, w, h, scene.fit);
  for (const a of scene.actors) if (!onScreen(a) && visibleAt(a, t)) drawActor(c, a, t, mouth(a.id, t));
  c.restore();
  for (const a of scene.actors) if (onScreen(a) && visibleAt(a, t)) drawActor(c, a, t, 0);
}

const buffers: HTMLCanvasElement[] = [];
function buffer(i: number, like: HTMLCanvasElement) {
  const b = (buffers[i] ??= document.createElement('canvas'));
  if (b.width !== like.width || b.height !== like.height) { b.width = like.width; b.height = like.height; }
  return b.getContext('2d')!;
}

/** Draws the film at time T, including the change from one scene to the next. */
export function renderAt(c: C, p: Project, T: number, mouth: (scene: Scene) => Mouth) {
  const { index, t } = sceneAt(p, T);
  const scene = p.scenes[index];
  if (!index || scene.transition === 'cut' || t >= TRANSITION_SECONDS) return renderScene(c, p, scene, t, mouth(scene));
  const before = p.scenes[index - 1];
  const a = buffer(0, c.canvas), b = buffer(1, c.canvas);
  renderScene(a, p, before, before.duration, mouth(before));
  renderScene(b, p, scene, t, mouth(scene));
  const f = t / TRANSITION_SECONDS, W = c.canvas.width, H = c.canvas.height;
  c.setTransform(1, 0, 0, 1, 0, 0);
  if (scene.transition === 'slide') { c.drawImage(a.canvas, -f * W, 0); c.drawImage(b.canvas, (1 - f) * W, 0); }
  else if (scene.transition === 'fade') { c.drawImage(a.canvas, 0, 0); c.globalAlpha = f; c.drawImage(b.canvas, 0, 0); c.globalAlpha = 1; }
  else {
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    c.globalAlpha = Math.abs(1 - 2 * f); c.drawImage((f < 0.5 ? a : b).canvas, 0, 0); c.globalAlpha = 1;
  }
}

export const HANDLES = ['armL', 'armR', 'legL', 'legR', 'head'] as const;
export type Handle = (typeof HANDLES)[number];
/** Where the draggable joint handles of a character are, in scene space. */
export function handles(a: Actor, t: number): Record<Handle, Point> {
  const k = sample(a, t), an = angles(k, t), s = skeleton(an, k.pose === 'sit');
  const at = (p: Point) => toStage(a, k, [p[0] * an.turn, p[1] - an.lift + an.drop]);
  return { armL: at(s.armL.end), armR: at(s.armR.end), legL: at(s.legL.end), legR: at(s.legR.end), head: at([s.head[0], s.head[1] - 95]) };
}

/** Editor-only marks: selection, joint handles and safe-area guides. They are never exported. */
export function drawGuides(c: C, p: Project, scene: Scene, t: number, opts: { selected?: string; joints?: boolean; safe?: boolean }) {
  const { w, h } = size(p), s = c.canvas.width / w, cam = cameraFor(p, scene, t);
  c.setTransform(s, 0, 0, s, 0, 0);
  if (opts.safe) {
    c.strokeStyle = '#ffffffaa'; c.lineWidth = 3; c.setLineDash([14, 12]);
    c.strokeRect(w * 0.07, h * 0.1, w * 0.86, h * 0.75);
    c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); c.setLineDash([]);
  }
  const a = scene.actors.find((x) => x.id === opts.selected);
  if (!a || !visibleAt(a, t)) return;
  c.save();
  if (!onScreen(a)) { c.translate(w / 2, h / 2); c.scale(cam.zoom, cam.zoom); c.translate(-cam.x, -cam.y); }
  const k = sample(a, t), [l, top, r, b] = bounds(a);
  const corners = ([[l, top], [r, top], [r, b], [l, b]] as Point[]).map((pt) => toStage(a, k, pt));
  c.strokeStyle = '#ff006e'; c.lineWidth = 4; c.setLineDash([16, 10]);
  c.beginPath(); c.moveTo(...corners[0]); corners.slice(1).forEach((pt) => c.lineTo(...pt)); c.closePath(); c.stroke(); c.setLineDash([]);
  if (opts.joints && a.kind === 'person') for (const pt of Object.values(handles(a, t))) { dot(c, ...pt, 22, '#fff'); dot(c, ...pt, 15, '#ff006e'); }
  c.restore();
}

/** Topmost item under a screen point, or undefined. Locked and hidden items are skipped. */
export function hit(p: Project, scene: Scene, t: number, x: number, y: number): Actor | undefined {
  const world = toWorld(p, scene, t, x, y);
  const ordered = [...scene.actors.filter((a) => !onScreen(a)), ...scene.actors.filter(onScreen)].reverse();
  return ordered.find((a) => {
    if (a.locked || !visibleAt(a, t)) return false;
    const [px, py] = toLocal(a, sample(a, t), ...(onScreen(a) ? [x, y] as Point : world));
    const [l, top, r, b] = bounds(a);
    return px >= l && px <= r && py >= top && py <= b;
  });
}
