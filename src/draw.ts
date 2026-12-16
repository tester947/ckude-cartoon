import {
  bodyScale, sample, sampleCamera, sceneAt, size, visibleAt, TRANSITION_SECONDS,
  type Actor, type FullKey, type Project, type Scene,
  posedLook,
} from './model.ts';
import { box, dot, line, oval, poly, type C, type Point } from './shapes.ts';
import { angles, drawPerson, fromSkeleton, skeleton } from './person.ts';
import { armShift } from './species.ts';
import { sits } from './motions.ts';
import { THINGS, wheel, type State } from './props.ts';

export type Mouth = (actorId: string, t: number) => number;

export const PROPS = ['tree', 'ball', 'table', 'car', 'star', 'flower', 'chair', 'house', 'book', 'cup', 'cake', 'bus', 'sign', 'cloud', ...Object.keys(THINGS)];
export const BACKGROUNDS = ['park', 'garden', 'room', 'school', 'beach', 'night', 'city', 'farm', 'snow', 'space', 'village', 'forest', 'underwater', 'hospital', 'kitchen', 'bedroom', 'plain'];
export const GRAPHICS = ['speech', 'thought', 'caption', 'title', 'heart', 'burst', 'sweat', 'speed', 'question', 'exclaim'];
export const hasText = (g?: string) => g === 'speech' || g === 'thought' || g === 'caption' || g === 'title';
/** Captions and titles stay put on screen while the camera moves. */
export const onScreen = (a: Actor) => a.graphic === 'caption' || a.graphic === 'title';

/** Imported pictures, filled in by loadImages. */
export const images = new Map<string, ImageBitmap>();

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
    case 'garden':
      sky('#bde0fe', '#90be6d'); dot(c, w * 0.15, h * 0.12, 70 * u, '#ffd60a');
      for (let x = 0; x < w; x += 70 * u) { box(c, x + 8 * u, hz - 110 * u, 44 * u, 130 * u, '#fefae0', 14); }
      box(c, 0, hz - 70 * u, w, 16 * u, '#e9ecef');
      for (let i = 0; i < 46; i++) {
        const x = (i * 149) % w, y = hz + 50 * u + ((i * 83) % Math.max(1, h - hz - 90 * u));
        line(c, '#2d6a4f', 5 * u, x, y, x, y + 24 * u);
        dot(c, x, y, 13 * u, ['#ff006e', '#ffbe0b', '#9d4edd', '#ffffff', '#fb5607'][i % 5]); dot(c, x, y, 5 * u, '#ffd60a');
      }
      break;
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
    case 'village':
      sky('#bde0fe', '#c9a66b'); dot(c, w * 0.8, h * 0.13, 70 * u, '#ffb703');
      for (const [x, s] of [[0.18, 1], [0.78, 0.82]]) { c.save(); c.translate(w * x, hz + 10 * u); c.scale(u * s, u * s); THINGS.hut.draw(c, { on: false, t: 0, roll: 0 }); c.restore(); }
      for (const x of [w * 0.47]) { box(c, x - 14 * u, hz - 200 * u, 28 * u, 210 * u, '#7f5539'); dot(c, x, hz - 230 * u, 95 * u, '#38b000'); } break;
    case 'forest':
      sky('#a9def9', '#4f772d');
      for (let i = 0; i < 12; i++) { const x = (i * 211) % w, y = hz - 20 * u + (i % 3) * 28 * u; box(c, x - 14 * u, y - 210 * u, 28 * u, 220 * u, '#6f4518'); dot(c, x, y - 250 * u, 92 * u, ['#2d6a4f', '#38b000', '#40916c'][i % 3]); } break;
    case 'underwater':
      box(c, 0, 0, w, h, '#0077b6'); box(c, 0, h * 0.82, w, h * 0.18, '#e9c46a');
      for (let i = 0; i < 9; i++) { const x = (i * 173) % w; line(c, '#2d8a34', 14 * u, x, h * 0.86, x + 24 * u, h * 0.62); line(c, '#ff758f', 18 * u, x + 60 * u, h * 0.87, x + 60 * u, h * 0.78); }
      for (let i = 0; i < 34; i++) dot(c, (i * 127) % w, (i * 193) % (h * 0.75), 4 + (i % 4) * 3, '#ffffff55'); break;
    case 'hospital': case 'kitchen': case 'bedroom': {
      sky(id === 'hospital' ? '#e0fbfc' : id === 'kitchen' ? '#fff3b0' : '#e2d6f5', id === 'hospital' ? '#ced4da' : '#b08968', h * 0.7);
      const floor = h * 0.7;
      if (id === 'hospital') { box(c, w * 0.12, h * 0.16, 170 * u, 170 * u, '#fff', 14); box(c, w * 0.12 + 65 * u, h * 0.16 + 25 * u, 40 * u, 120 * u, '#e63946'); box(c, w * 0.12 + 25 * u, h * 0.16 + 65 * u, 120 * u, 40 * u, '#e63946'); c.save(); c.translate(w * 0.68, floor); c.scale(u, u); THINGS.bed.draw(c, { on: false, t: 0, roll: 0 }); c.restore(); }
      if (id === 'kitchen') { box(c, 0, floor - 150 * u, w, 150 * u, '#bc6c25'); box(c, 0, floor - 165 * u, w, 22 * u, '#495057'); for (let x = 20 * u; x < w; x += 180 * u) { box(c, x, floor - 130 * u, 150 * u, 115 * u, '#dda15e', 10); box(c, x, h * 0.14, 150 * u, 130 * u, '#dda15e', 10); } }
      if (id === 'bedroom') { box(c, w * 0.12, h * 0.15, 220 * u, 220 * u, '#fff', 8); box(c, w * 0.12 + 14 * u, h * 0.15 + 14 * u, 192 * u, 192 * u, '#14213d'); dot(c, w * 0.12 + 150 * u, h * 0.15 + 65 * u, 30 * u, '#fefae0'); c.save(); c.translate(w * 0.66, floor); c.scale(u, u); THINGS.bed.draw(c, { on: false, t: 0, roll: 0 }); c.restore(); }
      break;
    }
    default:
      sky('#ffffff', '#e9ecef');
  }
}

// ---------- props and graphics ----------
export function drawProp(c: C, kind: string, state: State = { on: false, t: 0, roll: 0 }) {
  if (THINGS[kind]) return THINGS[kind].draw(c, state);
  switch (kind) {
    case 'tree': box(c, -28, -170, 56, 170, '#7f5539'); dot(c, 0, -260, 130, '#38b000'); dot(c, -80, -200, 75, '#38b000'); dot(c, 80, -200, 75, '#38b000'); break;
    case 'ball': dot(c, 0, -65, 65, '#e63946'); line(c, '#fff', 14, -60, -65, 60, -65); break;
    case 'table': box(c, -150, -170, 300, 34, '#9c6644', 8); box(c, -130, -140, 30, 140, '#7f5539'); box(c, 100, -140, 30, 140, '#7f5539'); break;
    case 'car': box(c, -170, -130, 340, 80, '#1d7ed8', 30); box(c, -90, -200, 180, 90, '#1d7ed8', 40); box(c, -70, -182, 65, 55, '#caf0f8', 8); box(c, 8, -182, 65, 55, '#caf0f8', 8);
      for (const x of [-100, 100]) wheel(c, x, -45, 45, state.roll); break;
    case 'star': { const p: number[] = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 40 : 95, a = i * Math.PI / 5 - Math.PI / 2; p.push(Math.cos(a) * r, -95 + Math.sin(a) * r); } poly(c, '#ffca3a', p); break; }
    case 'flower': line(c, '#2d6a4f', 12, 0, 0, 0, -110); for (let i = 0; i < 6; i++) dot(c, Math.cos(i) * 40, -130 + Math.sin(i) * 40, 30, '#ff6b9d'); dot(c, 0, -130, 25, '#ffd60a'); break;
    case 'chair': box(c, -65, -230, 22, 230, '#7f5539', 6); box(c, -65, -110, 140, 24, '#9c6644', 6); box(c, 50, -100, 22, 100, '#7f5539', 6); break;
    case 'house': box(c, -150, -230, 300, 230, '#f4a261'); poly(c, '#9d0208', [-180, -225, 0, -370, 180, -225]); box(c, -35, -130, 70, 130, '#6f4518', 8); box(c, -120, -180, 60, 60, '#caf0f8'); box(c, 60, -180, 60, 60, '#caf0f8'); break;
    case 'book': poly(c, '#1d3557', [-90, -20, 0, -5, 90, -20, 90, -130, 0, -115, -90, -130]); poly(c, '#fefae0', [-78, -35, -5, -22, -5, -105, -78, -118]); poly(c, '#fefae0', [78, -35, 5, -22, 5, -105, 78, -118]); break;
    case 'cup': box(c, -45, -110, 90, 110, '#e63946', 14); c.strokeStyle = '#e63946'; c.lineWidth = 14; c.beginPath(); c.arc(52, -60, 28, -1.4, 1.4); c.stroke(); break;
    case 'cake': box(c, -110, -100, 220, 100, '#ffafcc', 14); box(c, -110, -112, 220, 30, '#fff', 14); box(c, -8, -170, 16, 60, '#3a86ff'); oval(c, 0, -188, 11, 19, '#ffb703'); break;
    case 'bus': box(c, -230, -250, 460, 205, '#ffb703', 30); for (let x = -200; x < 170; x += 95) box(c, x, -220, 70, 75, '#caf0f8', 8);
      for (const x of [-140, 140]) wheel(c, x, -45, 45, state.roll); break;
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
    if (actor.kind === 'person') drawPerson(c, posedLook(actor.look!, k.adjust), k, t, open);
    else if (actor.image) {
      move(c, k.pose, t);
      const img = images.get(actor.image);
      if (img) { const h = 320, w = (img.width / img.height) * h; c.drawImage(img, -w / 2, -h, w, h); }
      else { box(c, -100, -200, 200, 200, '#0006', 12); words(c, 'Missing picture', 0, -100, 30, '#fff', 180); }
    } else {
      // Wheels turn by the distance travelled, so preview and export always match.
      const roll = ((sample(actor, t).x - actor.keys[0].x) * (k.flip ? -1 : 1)) / (45 * k.scale);
      move(c, k.pose, t);
      drawProp(c, actor.prop!, { on: k.pose === 'on', t, roll });
    }
  }
  c.restore();
}

/** The simple movements a thing or a picture can make. */
function move(c: C, pose: string, t: number) {
  if (pose === 'shake') c.translate(Math.sin(t * 45) * 9, 0);
  if (pose === 'bounce') c.translate(0, -Math.abs(Math.sin(t * 6)) * 70);
  if (pose === 'spin') { c.translate(0, -110); c.rotate(t * 5); c.translate(0, 110); }
}

/** Box around an item in its own space: left, top, right, bottom. */
export function bounds(a: Actor): [number, number, number, number] {
  if (a.kind === 'person') { const [sx, sy] = bodyScale(a.look); return [-110 * sx, -460 * sy, 110 * sx, 30 * sy]; }
  if (a.kind === 'graphic') {
    if (a.graphic === 'speech' || a.graphic === 'thought') return [-230, -130, 230, 160];
    if (a.graphic === 'caption') return [-320, -70, 320, 70];
    if (a.graphic === 'title') return [-320, -80, 320, 80];
    return [-100, -100, 100, 100];
  }
  if (a.image) { const img = images.get(a.image); const w = img ? (img.width / img.height) * 320 : 200; return [-w / 2, -320, w / 2, 0]; }
  if (THINGS[a.prop!]) return THINGS[a.prop!].box;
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
  const k = sample(a, t), an = angles(k, t), s = skeleton(an, sits(k.pose));
  const at = (p: Point) => toStage(a, k, fromSkeleton(a.look!, k, t, p));
  const out = armShift(a.look!.species), side = ([x, y]: Point, dx: number): Point => [x + dx, y];
  return { armL: at(side(s.armL.end, -out)), armR: at(side(s.armR.end, out)), legL: at(s.legL.end), legR: at(s.legR.end), head: at([s.head[0], s.head[1] - 95]) };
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
