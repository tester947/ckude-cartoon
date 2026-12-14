import { FEATURE_CENTRE, PARTS, adjustFace, adjustOf, bodyScale, type Adjust, type Face, type Feature, type Look, type Part, type Pose, noJoints } from './model.ts';
import { drawPerson, headPoint } from './person.ts';
import { CATEGORIES, CLOTHES, FURS, HAIRS, LIBRARY, SKINS, deleteCharacter, favourites, myCharacters, randomLook, saveCharacter, search, toggleFavourite, type Character } from './characters.ts';
import { button, chips, h, onBack, root, row, sheet } from './ui.ts';
import { shareVideo } from './video.ts';

/** Where the character sits on a canvas: its feet point and drawing size. */
function placing(w: number, ht: number, look: Look, view: 'full' | 'head') {
  const [, sy] = bodyScale(look);
  if (view === 'full') { const s = Math.min(w / 330, ht / 580); return { x: w / 2, y: ht - 40 * s, s }; }
  const s = Math.min(w / 250, ht / 250);
  return { x: w / 2, y: ht / 2 + (270 + 72 * (look.head ?? 1)) * sy * s, s };
}

/** Draws a character to fill a canvas, either the whole body or a close view of the head. */
export function portrait(canvas: HTMLCanvasElement, look: Look, view: 'full' | 'head' = 'full', face: Face = 'neutral', pose: Pose = 'stand', t = 0, flip = false) {
  const c = canvas.getContext('2d')!;
  const { width: w, height: ht } = canvas;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, w, ht);
  const at = placing(w, ht, look, view);
  c.translate(at.x, at.y);
  c.scale(flip ? -at.s : at.s, at.s);
  drawPerson(c, look, { pose, face, joints: noJoints() }, t, 0);
  c.setTransform(1, 0, 0, 1, 0, 0);
}
const picture = (look: Look, w: number, ht: number, view: 'full' | 'head' = 'full') => {
  const c = h('canvas', { width: w, height: ht });
  portrait(c, look, view);
  return c;
};

/**
 * The character gallery. With `pick`, tapping a character chooses it (used while making a video);
 * without it, tapping opens the character to change it.
 */
export function gallery(pick?: (c: Character) => void, closed?: () => void) {
  let category = 'All', words = '';
  const grid = h('div', { className: 'grid' });
  const filters = h('div');
  const screen = h('div', { className: 'screen' });
  const release = onBack(() => close());
  const close = () => { screen.remove(); release(); closed?.(); };
  const choose = (c: Character) => { pick!(c); close(); };
  const customise = (c: Character) => characterEditor(c, (saved) => { if (pick && saved) choose(saved); else list(); });

  function options(c: Character) {
    const act = (fn: () => void) => () => { done(); fn(); };
    const done = sheet(c.name,
      button('✏️ Edit', act(() => customise(c)), 'big'),
      button('✍️ Rename', act(() => { const name = prompt('New name', c.name)?.trim(); if (name) { saveCharacter({ ...c, name: name.slice(0, 30) }); list(); } }), 'big'),
      button('📄 Duplicate', act(() => { saveCharacter({ ...structuredClone(c), id: `lib-${c.id}`, name: `${c.name} copy` }); list(); }), 'big'),
      button('🖼️ Share as picture', act(() => picture(c.look, 660, 1160).toBlob((b) => { if (b) shareVideo(b, c.name).catch(() => alert('Sharing did not finish.')); }, 'image/png')), 'big'),
      button('🗑️ Delete', act(() => { if (confirm(`Delete "${c.name}"?`)) { deleteCharacter(c.id); list(); } }), 'big danger'));
  }

  function card(c: Character) {
    const own = !c.id.startsWith('lib-');
    const fav = favourites().has(c.id);
    const open = h('button', { type: 'button', className: 'face', ariaLabel: c.name, onclick: () => (pick ? choose(c) : customise(c)) },
      picture(c.look, 150, 250), h('strong', {}, c.name), h('small', {}, c.category));
    return h('div', { className: 'char' }, open,
      button(fav ? '♥' : '♡', () => { toggleFavourite(c.id); list(); }, fav ? 'fav on' : 'fav', `Favourite ${c.name}`),
      ...(own ? [button('⋯', () => options(c), 'corner', `Options for ${c.name}`)] : pick ? [button('✏️', () => customise(c), 'corner', `Customise ${c.name}`)] : []));
  }

  function list() {
    const mine = myCharacters();
    filters.replaceChildren(chips([['All', 'All'], ['Mine', `My characters (${mine.length})`], ['Favourites', '♥ Favourites'], ...CATEGORIES.map((c) => [c, c] as const)], category,
      (v) => { category = v; list(); }));
    const all = category === 'Mine' ? search(mine, words, 'All') : search([...mine, ...LIBRARY], words, category);
    grid.replaceChildren(
      h('div', { className: 'char' }, h('button', { type: 'button', className: 'face new', onclick: () => characterEditor(null, (saved) => { if (pick && saved) choose(saved); else list(); }) },
        h('span', {}, '＋'), h('strong', {}, 'Create new'))),
      ...all.map(card));
    if (!all.length) grid.append(h('p', {}, category === 'Mine' ? 'Characters you save appear here.' : 'No character matches.'));
  }

  const find = h('input', { type: 'search', placeholder: 'Search characters', ariaLabel: 'Search characters' });
  find.oninput = () => { words = find.value; list(); };
  screen.append(h('header', {}, button('‹', close, 'icon', 'Back'), h('h2', { className: 'grow' }, pick ? 'Choose a character' : 'Characters')), find, filters, grid);
  root.append(screen);
  list();
}

const STEPS = ['Body', 'Face', 'Move', 'Eyes', 'Brows', 'Nose', 'Mouth', 'Hair', 'Clothes', 'Shoes', 'Extras'] as const;
type Step = (typeof STEPS)[number];
const AGES: [string, Partial<Look>][] = [
  ['Child', { height: 0.78, head: 1.18 }], ['Teen', { height: 0.9, head: 1.06 }], ['Adult', { height: 1, head: 1 }], ['Elder', { height: 0.94, head: 1, hair: '#cccccc' }],
];
const STYLES: [string, Partial<Look>][] = [
  ['Boy / man', { hairStyle: 'short', outfit: 'shirt', bottom: 'pants', eyes: 'round', mouth: 'smile', earrings: 'none' }],
  ['Girl / woman', { hairStyle: 'long', outfit: 'dress', eyes: 'lashes', mouth: 'lips', facialHair: 'none' }],
];

/** Changes a copy of a character. `done` gets the saved character, or null if nothing was saved. */
export function characterEditor(source: Character | null, done: (saved: Character | null) => void) {
  const creating = !source;
  const start: Look = source ? structuredClone(source.look) : { skin: '#e0ac69', hair: '#1f1308', shirt: '#3a86ff', pants: '#1d3557', hairStyle: 'short', outfit: 'shirt' };
  let look: Look = structuredClone(start);
  let part: Feature = 'eyes'; // what the arrows and fingers are moving
  let step: Step = 'Body';
  let face: Face = 'neutral', pose: Pose = 'stand', view: 'full' | 'head' = 'full', flip = false;
  const past: string[] = [], future: string[] = [];
  const preview = h('canvas', { width: 400, height: 560, ariaLabel: 'Character preview' });
  const tabs = h('div'), panel = h('div', { className: 'studio-panel' }), foot = h('footer');
  const own = source && !source.id.startsWith('lib-');
  const name = h('input', { value: own ? source.name : source ? `My ${source.name}` : `Character ${myCharacters().length + 1}`, maxLength: 30, ariaLabel: 'Character name' });

  const screen = h('div', { className: 'screen studio' });
  let frame = 0;
  // While features are being moved the character holds still, so a finger stays on what it touched.
  const animate = (ms: number) => {
    if (step === 'Move') portrait(preview, look, view, 'neutral', 'stand', 0, flip);
    else portrait(preview, look, view, face, pose, ms / 1000, flip);
    frame = requestAnimationFrame(animate);
  };
  const close = (saved: Character | null) => { cancelAnimationFrame(frame); screen.remove(); release(); done(saved); };
  const leave = () => { if (!past.length || confirm('Leave without saving your changes?')) close(null); };
  const release = onBack(leave);

  const change = (next: Partial<Look>) => { past.push(JSON.stringify(look)); future.length = 0; look = { ...look, ...next }; render(); };
  const travel = (from: string[], to: string[]) => { const v = from.pop(); if (!v) return; to.push(JSON.stringify(look)); look = JSON.parse(v); render(); };

  const label = (v: string) => v.replace(/^./, (c) => c.toUpperCase()).replace('Tshirt', 'T-shirt').replace('Hero', 'Superhero').replace('Coat', 'Doctor coat');
  function parts(title: string, key: Part, view: 'head' | 'full' = 'head') {
    const strip = h('div', { className: 'strip' }, ...PARTS[key].map((v) => {
      const next = { ...look, [key]: v } as Look;
      return h('button', { type: 'button', className: (look[key] ?? PARTS[key][0]) === v ? 'thumb on' : 'thumb', onclick: () => change({ [key]: v }) },
        picture(next, 76, view === 'head' ? 76 : 116, view), label(v));
    }));
    return [h('h3', {}, title), strip];
  }
  function colours(title: string, key: 'skin' | 'hair' | 'shirt' | 'pants' | 'iris' | 'shoeColor', list: string[]) {
    const own = h('input', { type: 'color', value: look[key] ?? list[0], ariaLabel: `Any ${title.toLowerCase()}` });
    own.onchange = () => change({ [key]: own.value });
    return [h('h3', {}, title), h('div', { className: 'strip swatches' }, ...list.map((v) =>
      h('button', { type: 'button', ariaLabel: `${title} ${v}`, className: look[key] === v ? 'swatch on' : 'swatch', style: `background:${v}`, onclick: () => change({ [key]: v }) })), own)];
  }
  function slider(title: string, key: 'height' | 'build' | 'head', lo: number, hi: number) {
    const r = h('input', { type: 'range', min: String(lo), max: String(hi), step: '0.02', value: String(look[key] ?? 1) });
    r.onchange = () => change({ [key]: Number(r.value) });
    return h('label', {}, title, r);
  }
  const animal = () => (look.species ?? 'human') !== 'human';
  const NAMES: Record<Feature, string> = { eyes: 'Eyes', nose: 'Nose', mouth: 'Lips' };
  // Animals, fruits and the like have no separate nose to move.
  const movable = (): Feature[] => (animal() ? ['eyes', 'mouth'] : ['eyes', 'nose', 'mouth']);
  const nudge = (by: Partial<Adjust>) => change(adjustFace(look, part, by));
  const movePage = () => {
    if (!movable().includes(part)) part = 'eyes';
    const arrow = (icon: string, name: string, by: Partial<Adjust>) => button(icon, () => nudge(by), 'icon', name);
    const small = (text: string, name: string, by: Partial<Adjust>) => button(text, () => nudge(by), 'icon', name);
    return [
      chips(movable().map((f) => [f, NAMES[f]] as const), part, (v) => { part = v; render(); }),
      row(small('◀', 'Left', { x: -3 }), small('▲', 'Up', { y: -3 }), small('▼', 'Down', { y: 3 }), small('▶', 'Right', { x: 3 }),
        small('➖', 'Smaller', { size: 1 / 1.08 }), small('➕', 'Bigger', { size: 1.08 })),
      row(...(part === 'eyes' ? [button('Closer', () => nudge({ gap: -3 })), button('Apart', () => nudge({ gap: 3 }))] : []),
        button('Reset', () => { const { [part]: _, ...rest } = look.adjust ?? {}; change({ adjust: rest }); }, '', `Reset ${NAMES[part].toLowerCase()}`),
        button('Reset all', () => change({ adjust: undefined }))),
      h('p', {}, 'Drag the eyes, nose or lips on the picture. Pinch with two fingers to resize.'),
    ];
  };
  const pages: Record<Step, () => HTMLElement[]> = {
    Body: () => [...parts('Kind', 'species'),
      h('h3', {}, 'Drawing style'), row(button('Cartoon', () => change({ style: undefined }), look.style ? '' : 'on'), button('Stick figure', () => change({ style: 'stick' }), look.style ? 'on' : '')),
      h('h3', {}, 'Age'), row(...AGES.map(([n, v]) => button(n, () => change(v)))),
      h('h3', {}, 'Start from a style'), row(...STYLES.map(([n, v]) => button(n, () => change(v)))),
      ...colours(animal() ? 'Body colour' : 'Skin colour', 'skin', animal() ? FURS : SKINS),
      slider('Height', 'height', 0.7, 1.15), slider('Body width', 'build', 0.8, 1.3), slider('Head size', 'head', 0.85, 1.25)],
    Face: () => parts('Face shape', 'face'),
    Move: movePage,
    Eyes: () => [...parts('Eye style', 'eyes'), ...colours('Eye colour', 'iris', ['#4a2c14', '#111111', '#3a86ff', '#38b000', '#8d99ae'])],
    Brows: () => parts('Eyebrows', 'brows'),
    Nose: () => (animal() ? [h('p', {}, 'This kind has its own face. Choose “human” under Body to pick a nose.')] : parts('Nose', 'nose')),
    Mouth: () => parts('Mouth', 'mouth'),
    Hair: () => [...(animal() ? [h('p', {}, 'Only people have hairstyles.')] : parts('Hairstyle', 'hairStyle')), ...colours('Hair colour', 'hair', HAIRS), ...parts('Moustache and beard', 'facialHair')],
    Clothes: () => look.style ? [h('p', {}, 'A stick figure wears no clothes. Pick the colour of its lines.'), ...colours('Line colour', 'shirt', ['#212529', ...CLOTHES.slice(0, 11)])] : [...parts('Outfit', 'outfit', 'full'), ...colours('Top colour', 'shirt', CLOTHES), ...parts('Bottom', 'bottom', 'full'), ...colours('Bottom colour', 'pants', CLOTHES)],
    Shoes: () => [...parts('Shoes', 'shoes', 'full'), ...colours('Shoe colour', 'shoeColor', CLOTHES)],
    Extras: () => [...parts('Glasses', 'glasses'), ...parts('Hats', 'hat'), ...parts('Earrings', 'earrings')],
  };

  let shown: Step | undefined;
  function render() {
    tabs.replaceChildren(chips(STEPS.map((s) => [s, s] as const), step, (v) => { step = v; view = v === 'Body' || v === 'Clothes' || v === 'Shoes' ? 'full' : 'head'; render(); }));
    preview.style.touchAction = step === 'Move' ? 'none' : '';
    const top = shown === step ? panel.scrollTop : 0;
    shown = step;
    panel.replaceChildren(...pages[step]());
    panel.scrollTop = top;
    const next = STEPS[STEPS.indexOf(step) + 1];
    foot.replaceChildren(
      button('🎲 Random', () => change(randomLook(look))),
      button('Reset', () => { if (JSON.stringify(look) !== JSON.stringify(start)) { past.push(JSON.stringify(look)); look = structuredClone(start); render(); } }),
      ...(creating && next ? [button(`Next: ${next} ›`, () => { step = next; view = next === 'Clothes' || next === 'Shoes' ? 'full' : 'head'; render(); }, 'grow')] : []));
  }

  function save() {
    const c: Character = { id: own ? source.id : `lib-new`, name: name.value.trim() || 'My character', category: own ? source.category : source?.category ?? 'Mine', look };
    if (!saveCharacter(c)) return alert('Could not save. Check the free space on your phone.');
    close(myCharacters()[0]);
  }

  // ----- moving features with fingers -----
  const fingers = new Map<number, [number, number]>();
  let before = ''; // the look when this touch began, for a single undo step
  /** A pointer position in the units the face is drawn in. */
  const onCanvas = (e: PointerEvent): [number, number] => {
    const r = preview.getBoundingClientRect(), k = Math.min(r.width / preview.width, r.height / preview.height);
    return [(e.clientX - r.left - (r.width - preview.width * k) / 2) / k, (e.clientY - r.top - (r.height - preview.height * k) / 2) / k];
  };
  /** Where a point of the face is shown, and how big one of its units is. */
  const shownAt = (point: [number, number]) => {
    const at = placing(preview.width, preview.height, look, view), [sx, sy] = bodyScale(look);
    const [bx, by] = headPoint(look, point);
    return [at.x + at.s * sx * (flip ? -bx : bx), at.y + at.s * sy * by] as [number, number];
  };
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  preview.onpointerdown = (e) => {
    if (step !== 'Move') return;
    preview.setPointerCapture(e.pointerId);
    if (!fingers.size) before = JSON.stringify(look);
    const p = onCanvas(e);
    fingers.set(e.pointerId, p);
    if (fingers.size > 1) return;
    // The nearest feature to the finger is the one that moves.
    const distance = (f: Feature) => {
      const a = adjustOf(look, f), [x, y] = FEATURE_CENTRE[f];
      const spots: [number, number][] = f === 'eyes' ? [-1, 1].map((s) => [s * (31 + a.gap) + a.x, y + a.y]) : [[x + a.x, y + a.y]];
      return Math.min(...spots.map((spot) => { const q = shownAt(spot); return Math.hypot(q[0] - p[0], q[1] - p[1]); }));
    };
    part = movable().reduce((best, f) => (distance(f) < distance(best) ? f : best));
    render();
  };
  preview.onpointermove = (e) => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const now = onCanvas(e), apart = fingers.size === 2 ? spread() : 0;
    fingers.set(e.pointerId, now);
    if (fingers.size === 2) { if (apart > 0) look = adjustFace(look, part, { size: spread() / apart }); return; }
    const o = shownAt([0, 0]), u = shownAt([1, 1]);
    look = adjustFace(look, part, { x: (now[0] - was[0]) / (u[0] - o[0]), y: (now[1] - was[1]) / (u[1] - o[1]) });
  };
  preview.onpointerup = preview.onpointercancel = (e) => {
    if (!fingers.delete(e.pointerId) || fingers.size) return;
    if (before !== JSON.stringify(look)) { past.push(before); future.length = 0; render(); }
  };

  const tryOn = h('select', { ariaLabel: 'Try an expression or action' },
    ...['neutral', 'happy', 'sad', 'angry', 'surprised', 'laughing', 'talk', 'wave', 'walk', 'cheer'].map((v) => h('option', { value: v }, label(v))));
  tryOn.onchange = () => {
    const v = tryOn.value;
    if (v === 'talk' || v === 'wave' || v === 'walk' || v === 'cheer') { pose = v; face = 'neutral'; } else { pose = 'stand'; face = v as Face; }
  };
  screen.append(
    h('header', {}, button('‹', leave, 'icon', 'Back'), name,
      button('↶', () => travel(past, future), 'icon', 'Undo'), button('↷', () => travel(future, past), 'icon', 'Redo'),
      button('Save', save, 'primary')),
    h('div', { className: 'preview' }, preview, h('div', { className: 'viewtools' },
      button('🔍', () => { view = view === 'full' ? 'head' : 'full'; }, 'icon', 'Zoom'),
      button('⇋', () => { flip = !flip; }, 'icon', 'Turn around'), tryOn)),
    h('div', { className: 'studio-choices' }, tabs, panel, foot));
  root.append(screen);
  render();
  frame = requestAnimationFrame(animate);
}
