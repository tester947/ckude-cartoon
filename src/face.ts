/** Moving the eyes, nose and lips: shared by the Character Studio and the animation screen. */
import { FEATURE_CENTRE, adjustOf, bodyScale, type Adjust, type Feature, type Look } from './model.ts';
import { headPoint } from './person.ts';
import { button, chips, row } from './ui.ts';

const NAMES: Record<Feature, string> = { eyes: 'Eyes', nose: 'Nose', mouth: 'Lips' };
/** Animals, fruits and the like have no separate nose to move. */
export const movable = (look: Look): Feature[] => ((look.species ?? 'human') !== 'human' ? ['eyes', 'mouth'] : ['eyes', 'nose', 'mouth']);

/** Where the character sits on a canvas: its feet point and drawing size. */
export function placing(w: number, ht: number, look: Look, view: 'full' | 'head') {
  const [, sy] = bodyScale(look);
  if (view === 'full') { const s = Math.min(w / 330, ht / 580); return { x: w / 2, y: ht - 40 * s, s }; }
  const s = Math.min(w / 250, ht / 250);
  return { x: w / 2, y: ht / 2 + (270 + 72 * (look.head ?? 1)) * sy * s, s };
}

interface Buttons { part: Feature; pick(part: Feature): void; nudge(by: Partial<Adjust>): void; reset(part?: Feature): void }
export function faceButtons(look: Look, { part, pick, nudge, reset }: Buttons): HTMLElement[] {
  const small = (text: string, name: string, by: Partial<Adjust>) => button(text, () => nudge(by), 'icon', name);
  return [
    chips(movable(look).map((f) => [f, NAMES[f]] as const), part, pick),
    row(small('◀', 'Left', { x: -3 }), small('▲', 'Up', { y: -3 }), small('▼', 'Down', { y: 3 }), small('▶', 'Right', { x: 3 }),
      small('➖', 'Smaller', { size: 1 / 1.08 }), small('➕', 'Bigger', { size: 1.08 })),
    row(...(part === 'eyes' ? [button('Closer', () => nudge({ gap: -3 })), button('Apart', () => nudge({ gap: 3 }))] : []),
      button('Reset', () => reset(part), '', `Reset ${NAMES[part].toLowerCase()}`),
      button('Reset all', () => reset())),
  ];
}

interface Touch {
  active(): boolean;
  look(): Look;
  view(): 'full' | 'head';
  flip(): boolean;
  part(): Feature;
  pick(part: Feature): void;
  begin(): void;
  nudge(by: Partial<Adjust>): void;
  end(): void;
}
/** One finger drags the nearest feature; two fingers resize it. */
export function faceTouch(canvas: HTMLCanvasElement, t: Touch) {
  const fingers = new Map<number, [number, number]>();
  /** A pointer position in the canvas's own pixels. */
  const onCanvas = (e: PointerEvent): [number, number] => {
    const r = canvas.getBoundingClientRect(), k = Math.min(r.width / canvas.width, r.height / canvas.height);
    return [(e.clientX - r.left - (r.width - canvas.width * k) / 2) / k, (e.clientY - r.top - (r.height - canvas.height * k) / 2) / k];
  };
  /** Where a point of the face is shown. */
  const shownAt = (point: [number, number]): [number, number] => {
    const look = t.look(), at = placing(canvas.width, canvas.height, look, t.view()), [sx, sy] = bodyScale(look);
    const [bx, by] = headPoint(look, point);
    return [at.x + at.s * sx * (t.flip() ? -bx : bx), at.y + at.s * sy * by];
  };
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  canvas.onpointerdown = (e) => {
    if (!t.active()) return;
    canvas.setPointerCapture(e.pointerId);
    if (!fingers.size) t.begin();
    const p = onCanvas(e);
    fingers.set(e.pointerId, p);
    if (fingers.size > 1) return;
    const distance = (f: Feature) => {
      const a = adjustOf(t.look(), f), [x, y] = FEATURE_CENTRE[f];
      const spots: [number, number][] = f === 'eyes' ? [-1, 1].map((s) => [s * (31 + a.gap) + a.x, y + a.y]) : [[x + a.x, y + a.y]];
      return Math.min(...spots.map((spot) => { const q = shownAt(spot); return Math.hypot(q[0] - p[0], q[1] - p[1]); }));
    };
    t.pick(movable(t.look()).reduce((best, f) => (distance(f) < distance(best) ? f : best)));
  };
  canvas.onpointermove = (e) => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const now = onCanvas(e), apart = fingers.size === 2 ? spread() : 0;
    fingers.set(e.pointerId, now);
    if (fingers.size === 2) { if (apart > 0) t.nudge({ size: spread() / apart }); return; }
    const o = shownAt([0, 0]), u = shownAt([1, 1]);
    t.nudge({ x: (now[0] - was[0]) / (u[0] - o[0]), y: (now[1] - was[1]) / (u[1] - o[1]) });
  };
  canvas.onpointerup = canvas.onpointercancel = (e) => {
    if (fingers.delete(e.pointerId) && !fingers.size) t.end();
  };
}
