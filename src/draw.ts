import { W, H, sample, type Actor, type Look, type Project } from './model.ts';

type C = CanvasRenderingContext2D;

export const PRESETS: { name: string; look: Look }[] = [
  { name: 'Ravi', look: { skin: '#c68642', hair: '#1f1308', shirt: '#e63946', pants: '#264653', hairStyle: 'short', outfit: 'shirt' } },
  { name: 'Meena', look: { skin: '#d9a066', hair: '#1f1308', shirt: '#f4a261', pants: '#6d597a', hairStyle: 'long', outfit: 'dress' } },
  { name: 'Sam', look: { skin: '#f1c27d', hair: '#a0522d', shirt: '#2a9d8f', pants: '#1d3557', hairStyle: 'spiky', outfit: 'hoodie' } },
  { name: 'Lila', look: { skin: '#8d5524', hair: '#111111', shirt: '#ffca3a', pants: '#355070', hairStyle: 'bun', outfit: 'shirt' } },
  { name: 'Dada', look: { skin: '#e0ac69', hair: '#cccccc', shirt: '#f8f9fa', pants: '#6c757d', hairStyle: 'bald', outfit: 'shirt' } },
  { name: 'Zoya', look: { skin: '#ffdbac', hair: '#6a040f', shirt: '#9d4edd', pants: '#3c096c', hairStyle: 'long', outfit: 'hoodie' } },
];
export const PROPS = ['tree', 'ball', 'table', 'car', 'star', 'flower'];
export const BACKGROUNDS = ['park', 'room', 'school', 'beach', 'night', 'city', 'farm', 'snow', 'space', 'plain'];

function box(c: C, x: number, y: number, w: number, h: number, color: string, r = 0) {
  c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
}
function dot(c: C, x: number, y: number, r: number, color: string) {
  c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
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

export function drawBackground(c: C, id: string) {
  const sky = (top: string, ground: string, horizon = 850) => {
    box(c, 0, 0, W, horizon, top); box(c, 0, horizon, W, H - horizon, ground);
  };
  switch (id) {
    case 'park':
      sky('#a9def9', '#80b918'); dot(c, 600, 150, 70, '#ffd60a');
      for (const x of [90, 640]) { box(c, x - 18, 680, 36, 190, '#7f5539'); dot(c, x, 650, 100, '#38b000'); }
      poly(c, '#e9c46a', [300, 850, 420, 850, 600, H, 120, H]); break;
    case 'room':
      sky('#ffe5d9', '#b08968', 900); box(c, 90, 220, 230, 260, '#fff', 8); box(c, 105, 235, 200, 230, '#90e0ef');
      box(c, 440, 640, 220, 260, '#9d8189', 30); box(c, 420, 780, 260, 120, '#6d597a', 20); break;
    case 'school':
      sky('#fefae0', '#bc8a5f', 900); box(c, 80, 180, 560, 330, '#7f5539', 10); box(c, 100, 200, 520, 290, '#1b4332');
      c.fillStyle = '#fff'; c.font = 'bold 70px sans-serif'; c.textAlign = 'center'; c.fillText('A B C  1 2 3', 360, 370); break;
    case 'beach':
      sky('#caf0f8', '#f4d58d', 900); box(c, 0, 620, W, 280, '#0096c7'); dot(c, 130, 180, 75, '#ffb703');
      box(c, 560, 560, 24, 420, '#7f5539'); for (const [x, y] of [[490, 540], [570, 500], [650, 545]]) dot(c, x, y, 60, '#2d6a4f'); break;
    case 'night':
      sky('#14213d', '#1b4332'); dot(c, 560, 180, 70, '#fefae0'); dot(c, 590, 160, 62, '#14213d');
      for (let i = 0; i < 60; i++) dot(c, (i * 137) % W, (i * 89) % 700, 3, '#fff'); break;
    case 'city':
      sky('#bde0fe', '#495057', 900);
      [420, 300, 520, 360, 460].forEach((top, i) => {
        box(c, i * 145, top, 135, 900 - top, ['#8d99ae', '#457b9d', '#6d6875', '#b56576', '#577590'][i]);
        for (let y = top + 30; y < 860; y += 70) for (let x = 20; x < 120; x += 50) box(c, i * 145 + x, y, 26, 36, '#ffe8a3');
      });
      for (let x = 30; x < W; x += 180) box(c, x, 1070, 90, 18, '#fff'); break;
    case 'farm':
      sky('#cdeaf7', '#a7c957'); box(c, 390, 580, 260, 270, '#bc4749'); poly(c, '#6f1d1b', [370, 590, 520, 440, 670, 590]);
      box(c, 480, 710, 80, 140, '#f2e8cf');
      for (let x = 0; x < W; x += 80) box(c, x, 870, 18, 100, '#ddb892'); box(c, 0, 895, W, 16, '#ddb892'); break;
    case 'snow':
      sky('#a8dadc', '#f1faee'); poly(c, '#6c8ead', [0, 850, 200, 450, 420, 850]); poly(c, '#557a95', [250, 850, 520, 350, W, 850]);
      poly(c, '#fff', [460, 462, 520, 350, 585, 455]);
      for (let i = 0; i < 70; i++) dot(c, (i * 97) % W, (i * 193) % H, 5, '#fff'); break;
    case 'space':
      box(c, 0, 0, W, H, '#10002b'); for (let i = 0; i < 110; i++) dot(c, (i * 131) % W, (i * 211) % H, 2 + (i % 3), '#fff');
      dot(c, 560, 260, 110, '#e07a5f'); line(c, '#f2cc8f', 14, 400, 310, 720, 210);
      c.fillStyle = '#7b7f9e'; c.beginPath(); c.ellipse(360, 1270, 620, 340, 0, 0, Math.PI * 2); c.fill(); break;
    default:
      sky('#ffffff', '#e9ecef');
  }
}

/** Feet are at (0,0). About 430 units tall. `open` is mouth opening 0..1. */
export function drawPerson(c: C, look: Look, pose: string, t: number, open: number) {
  const swing = Math.sin(t * 8);
  let lift = 0, armL = 0.25, armR = -0.25, legL = 0, legR = 0;
  if (pose === 'wave') armR = -2.5 + swing * 0.35;
  if (pose === 'walk') { armL = 0.25 + swing * 0.6; armR = -0.25 + swing * 0.6; legL = swing * 0.45; legR = -swing * 0.45; }
  if (pose === 'jump') { lift = Math.abs(Math.sin(t * 5)) * 90; armL = 2.4; armR = -2.4; }
  if (pose === 'cheer') { armL = 2.6 + swing * 0.2; armR = -2.6 - swing * 0.2; }
  const sit = pose === 'sit';
  c.save();
  c.translate(0, -lift + (sit ? 75 : 0));

  const limb = (x: number, y: number, angle: number, len: number, color: string, width: number, end: string) => {
    const ex = x + Math.sin(angle) * len, ey = y + Math.cos(angle) * len;
    line(c, color, width, x, y, ex, ey); dot(c, ex, ey, width * 0.6, end);
  };
  if (sit) {
    for (const s of [-1, 1]) { line(c, look.pants, 34, s * 25, -140, s * 85, -110); line(c, look.pants, 34, s * 85, -110, s * 90, -75); dot(c, s * 92, -75, 22, '#343a40'); }
  } else {
    limb(-28, -140, legL, 130, look.pants, 36, '#343a40');
    limb(28, -140, legR, 130, look.pants, 36, '#343a40');
  }
  limb(-55, -245, -armL, 115, look.shirt, 30, look.skin);
  limb(55, -245, -armR, 115, look.shirt, 30, look.skin);

  if (look.outfit === 'dress') poly(c, look.shirt, [-58, -270, 58, -270, 105, -105, -105, -105]);
  else box(c, -62, -272, 124, 145, look.shirt, 34);
  if (look.outfit === 'hoodie') { dot(c, 0, -268, 48, look.shirt); box(c, -38, -195, 76, 40, '#0002', 14); }

  // head
  if (look.hairStyle === 'long') box(c, -95, -430, 190, 210, look.hair, 80);
  if (look.hairStyle === 'bun') dot(c, 0, -438, 36, look.hair);
  dot(c, 0, -335, 82, look.skin);
  c.fillStyle = look.hair;
  if (look.hairStyle === 'spiky') poly(c, look.hair, [-82, -360, -90, -430, -45, -400, -25, -458, 5, -410, 45, -452, 48, -402, 92, -425, 82, -360, 0, -395]);
  else if (look.hairStyle !== 'bald') { c.beginPath(); c.arc(0, -340, 85, Math.PI * 1.05, Math.PI * 1.95); c.quadraticCurveTo(0, -385, -81, -353); c.fill(); }

  const blink = t % 3.2 > 3.05;
  for (const s of [-1, 1]) {
    if (blink) line(c, '#222', 6, s * 30 - 13, -345, s * 30 + 13, -345);
    else { dot(c, s * 30, -345, 17, '#fff'); dot(c, s * 30 + 3, -343, 9, '#222'); }
  }
  if (open > 0.08) { c.fillStyle = '#5a0e0e'; c.beginPath(); c.ellipse(0, -296, 25, 5 + open * 24, 0, 0, Math.PI * 2); c.fill(); }
  else { c.strokeStyle = '#5a0e0e'; c.lineWidth = 6; c.beginPath(); c.arc(0, -318, 30, 0.25 * Math.PI, 0.75 * Math.PI); c.stroke(); }
  c.restore();
}

export function drawProp(c: C, kind: string) {
  switch (kind) {
    case 'tree': box(c, -28, -170, 56, 170, '#7f5539'); dot(c, 0, -260, 130, '#38b000'); dot(c, -80, -200, 75, '#38b000'); dot(c, 80, -200, 75, '#38b000'); break;
    case 'ball': dot(c, 0, -65, 65, '#e63946'); line(c, '#fff', 14, -60, -65, 60, -65); break;
    case 'table': box(c, -150, -170, 300, 34, '#9c6644', 8); box(c, -130, -140, 30, 140, '#7f5539'); box(c, 100, -140, 30, 140, '#7f5539'); break;
    case 'car': box(c, -170, -130, 340, 80, '#1d7ed8', 30); box(c, -90, -200, 180, 90, '#1d7ed8', 40); box(c, -70, -182, 65, 55, '#caf0f8', 8); box(c, 8, -182, 65, 55, '#caf0f8', 8);
      for (const x of [-100, 100]) { dot(c, x, -45, 45, '#212529'); dot(c, x, -45, 18, '#adb5bd'); } break;
    case 'star': { const p: number[] = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 40 : 95, a = i * Math.PI / 5 - Math.PI / 2; p.push(Math.cos(a) * r, -95 + Math.sin(a) * r); } poly(c, '#ffca3a', p); break; }
    case 'flower': line(c, '#2d6a4f', 12, 0, 0, 0, -110); for (let i = 0; i < 6; i++) dot(c, Math.cos(i) * 40, -130 + Math.sin(i) * 40, 30, '#ff6b9d'); dot(c, 0, -130, 25, '#ffd60a'); break;
  }
}

export function drawActor(c: C, actor: Actor, t: number, open: number) {
  const k = sample(actor, t);
  c.save();
  c.translate(k.x, k.y);
  c.rotate((k.rot * Math.PI) / 180);
  c.scale(k.flip ? -k.scale : k.scale, k.scale);
  if (actor.kind === 'person') drawPerson(c, actor.look!, k.pose, t, open);
  else drawProp(c, actor.prop!);
  c.restore();
}

export function render(c: C, p: Project, t: number, mouth: (actorId: string, t: number) => number, selected?: string) {
  drawBackground(c, p.background);
  for (const a of p.actors) drawActor(c, a, t, mouth(a.id, t));
  const sel = p.actors.find((a) => a.id === selected);
  if (sel) {
    const k = sample(sel, t);
    c.strokeStyle = '#ff006e'; c.lineWidth = 8;
    c.beginPath(); c.ellipse(k.x, k.y + 10, 100 * k.scale, 28 * k.scale, 0, 0, Math.PI * 2); c.stroke();
  }
}

/** Topmost actor under the point, or undefined. */
export function hit(p: Project, t: number, x: number, y: number): Actor | undefined {
  return [...p.actors].reverse().find((a) => {
    const k = sample(a, t);
    const halfW = (a.kind === 'person' ? 110 : 160) * k.scale;
    const h = (a.kind === 'person' ? 440 : a.prop === 'tree' ? 390 : 210) * k.scale;
    return Math.abs(x - k.x) <= halfW && y <= k.y + 30 && y >= k.y - h;
  });
}
