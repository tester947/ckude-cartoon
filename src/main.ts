import './style.css';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  EASES, FACES, FORMATS, History, POSES, TRANSITIONS, clamp, copyScene, newClip, newProject, newScene, noJoints, reorder, sample,
  sampleCamera, sceneAt, sceneStart, setCameraKey, setKey, size, snap, totalDuration, uid,
  type Actor, type Clip, type Format, type Look, type Project,
} from './model.ts';
import {
  BACKGROUNDS, GRAPHICS, HANDLES, PRESETS, PROPS, cameraFor, drawActor, drawBackground, drawGuides, handles, hasText, hit, images,
  onScreen, reach, renderAt, renderScene, toLocal, toWorld, type Handle,
} from './draw.ts';
import { audio, decode, mouths, playSound, prepare, soundFor, startRecording } from './audio.ts';
import { SOUNDS } from './sounds.ts';
import { deleteProject, listProjects, saveMedia, saveProject } from './store.ts';
import { exportVideo, shareVideo } from './video.ts';

const root = document.querySelector<HTMLDivElement>('#app')!;

type Child = Node | string;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: Child[]) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids);
  return el;
}
const button = (label: string, onclick: () => void, className = '', title = '') =>
  h('button', { type: 'button', onclick, className, ...(title ? { title, ariaLabel: title } : {}) }, label);
const row = (...kids: Child[]) => h('div', { className: 'row wrap' }, ...kids);

function pickFile(accept: string, use: (file: File) => void) {
  const input = h('input', { type: 'file', accept });
  input.onchange = () => { const f = input.files?.[0]; if (f) use(f); };
  input.click();
}

/** Saved looks are small and only used on this phone. */
const savedLooks = (): { name: string; look: Look }[] => {
  try { return JSON.parse(localStorage.getItem('looks') ?? '[]'); } catch { return []; }
};

let back: (() => void) | null = null;
if (Capacitor.isNativePlatform()) App.addListener('backButton', () => (back ? back() : App.exitApp()));

function personPreview(c: CanvasRenderingContext2D, look: Look) {
  c.translate(36, 92); c.scale(0.2, 0.2);
  drawActor(c, { id: '', kind: 'person', name: '', look, keys: [{ t: 0, x: 0, y: 0, scale: 1, rot: 0, pose: 'stand', flip: false }] }, 0, 0);
}

// ---------- Home ----------
async function home() {
  back = null;
  const projects = await listProjects();
  const list = h('div', { className: 'list' });
  for (const p of projects) {
    const { w, h: ht } = size(p);
    const thumb = h('canvas', { width: Math.round((w / Math.max(w, ht)) * 160), height: Math.round((ht / Math.max(w, ht)) * 160) });
    const paint = () => renderScene(thumb.getContext('2d')!, p, p.scenes[0], 0, () => 0);
    paint(); prepare(p).then(paint);
    const count = p.scenes.length;
    list.append(h('div', { className: 'card' }, thumb,
      h('div', { className: 'grow' }, h('strong', {}, p.name),
        h('small', {}, `${p.format} · ${count} scene${count > 1 ? 's' : ''} · ${totalDuration(p)}s · ${new Date(p.updated).toLocaleDateString()}`),
        row(button('Open project', () => editor(p), 'primary grow'),
          h('details', { className: 'project-more' },
            h('summary', {}, 'More'),
            row(button('Rename', async () => { const name = prompt('New name', p.name)?.trim(); if (name) { await saveProject({ ...p, name: name.slice(0, 40) }); home(); } }),
              button('Make a copy', async () => { await saveProject({ ...structuredClone(p), id: uid(), name: `${p.name} copy` }); home(); }),
              button('Delete', async () => { if (confirm(`Delete "${p.name}"?`)) { await deleteProject(p); home(); } }, 'danger')))))));
  }
  if (!projects.length) list.append(h('p', {}, 'No cartoons yet. Tap “New cartoon” to start.'));
  root.replaceChildren(h('div', { className: 'home' },
    h('h1', {}, 'Cartoon Maker'),
    button('+ New cartoon', () => wizard(projects.length + 1), 'primary big'),
    list,
    h('p', { className: 'note' }, 'Your cartoons, voices and pictures stay on this phone. Nothing is uploaded. No account needed.')));
}

function wizard(n: number) {
  const name = h('input', { value: `Cartoon ${n}`, maxLength: 40 });
  const format = h('select', {}, ...Object.keys(FORMATS).map((f) => h('option', { value: f }, { '9:16': '9:16 tall (Shorts, Reels)', '16:9': '16:9 wide (YouTube)', '1:1': '1:1 square' }[f]!)));
  const fps = h('select', {}, h('option', { value: '30' }, '30 frames a second'), h('option', { value: '24' }, '24 frames a second'));
  const overlay = h('div', { className: 'overlay' });
  const close = () => { overlay.remove(); back = null; };
  const create = async (sample: boolean) => {
    const p = newProject(name.value.trim() || `Cartoon ${n}`, format.value as Format, Number(fps.value) as 24 | 30);
    if (sample) sampleStory(p);
    await saveProject(p); editor(p);
  };
  overlay.append(h('div', { className: 'dialog' }, h('h2', {}, 'New cartoon'),
    h('label', {}, 'Name', name), h('label', {}, 'Shape', format), h('label', {}, 'Smoothness', fps),
    button('Start blank', () => create(false), 'primary big'), button('Start with a sample story', () => create(true), 'big'), button('Cancel', close, 'big')));
  root.append(overlay);
  back = close;
}

/** An editable two-scene example that shows speech bubbles, poses, camera and transitions. */
function sampleStory(p: Project) {
  const { w, h: ht } = size(p);
  const y = ht * 0.86, scale = Math.min(1, ht / 850);
  const person = (i: number, x: number, extra: Partial<Actor['keys'][number]>): Actor => ({
    id: uid(), kind: 'person', name: PRESETS[i].name, look: { ...PRESETS[i].look },
    keys: [{ t: 0, x: w * x, y, scale, rot: 0, pose: 'stand', flip: false, ...extra }],
  });
  const bubble = (text: string, x: number, from: number, to: number): Actor => ({
    id: uid(), kind: 'graphic', graphic: 'speech', name: 'speech', text, from, to,
    keys: [{ t: 0, x: w * x, y: y - 430 * scale - 150, scale: 0.9, rot: 0, pose: 'stand', flip: x > 0.5 }],
  });
  const first = p.scenes[0];
  first.duration = 6;
  const ravi = person(0, -0.1, { pose: 'walk', face: 'happy' }), meena = person(1, 0.72, { face: 'happy' });
  setKey(ravi, 2.5, { x: w * 0.28, pose: 'wave' });
  first.actors = [ravi, meena, bubble('Hi Meena! Want to make a cartoon?', 0.33, 2.6, 4.3), bubble('Yes! Let us start.', 0.67, 4.4, 6)];
  const second = newScene('Scene 2', 'beach');
  second.duration = 5; second.transition = 'fade';
  const sam = person(2, 0.35, { pose: 'cheer', face: 'laughing' }), lila = person(3, 0.68, { pose: 'jump', face: 'happy' });
  second.actors = [sam, lila, {
    id: uid(), kind: 'graphic', graphic: 'title', name: 'title', text: 'The End', from: 1,
    keys: [{ t: 0, x: w / 2, y: ht * 0.2, scale: 1, rot: 0, pose: 'stand', flip: false }],
  }];
  setCameraKey(second, 0, { zoom: 1 }, w, ht);
  setCameraKey(second, 4, { zoom: 1.2, y: ht * 0.55 }, w, ht);
  p.scenes.push(second);
}

// ---------- Editor ----------
const TABS = ['characters', 'animate', 'scene', 'audio'] as const;
type Tab = (typeof TABS)[number];

function editor(start: Project) {
  let project = start;
  let index = 0;
  let selected: string | undefined;
  let time = 0; // within the current scene
  let tab: Tab = 'characters';
  let playing: (() => void) | null = null;
  let recording: (() => void) | null = null;
  let busy = false;
  let closed = false;
  let loop = false;
  let safe = false;
  let joints = false;
  let cameraMode = false;
  const history = new History();

  const canvas = h('canvas', { id: 'stage' });
  const ctx = canvas.getContext('2d')!;
  const panel = h('div', { className: 'panel' });
  const tabs = h('div', { className: 'tabs' });
  const scenes = h('div', { className: 'scenes' });
  const slider = h('input', { type: 'range', min: '0', step: '0.1', ariaLabel: 'Time' });
  const marks = h('div', { className: 'marks' });
  const clock = h('span', { className: 'clock' });
  const saved = h('span', { className: 'saved grow' });
  const playButton = button('▶', () => (playing ? stop() : play()), 'primary', 'Play');

  const scene = () => project.scenes[index];
  const actor = () => scene().actors.find((a) => a.id === selected);
  const draw = () => {
    if (busy) return;
    if (playing) { if (loop) renderScene(ctx, project, scene(), time, mouths(scene())); else renderAt(ctx, project, sceneStart(project, index) + time, mouths); return; }
    renderScene(ctx, project, scene(), time, mouths(scene()));
    drawGuides(ctx, project, scene(), time, { selected, joints: joints && tab === 'animate', safe });
  };
  function shape() {
    const { w, h: ht } = size(project);
    canvas.width = w; canvas.height = ht;
    canvas.style.setProperty('--ratio', `${w / ht}`);
  }

  let saving = Promise.resolve<unknown>(undefined);
  let pending = 0;
  const save = () => {
    pending++; saved.textContent = 'Saving…';
    saving = saving.then(() => saveProject(project))
      .then(() => { if (!--pending) saved.textContent = 'Saved'; })
      .catch(() => { pending--; saved.textContent = 'Not saved'; alert('Could not save. Check the free space on your phone.'); });
    return saving;
  };

  function timeline() {
    const s = scene(), d = s.duration;
    slider.max = String(d); slider.value = String(time);
    clock.textContent = `${time.toFixed(1)} / ${d}s`;
    const at = (v: number) => clamp((v / d) * 100, 0, 100);
    const bar = (className: string, from: number, to: number) => h('i', { className, style: `left:${at(from)}%;width:${at(to) - at(from)}%` });
    const keys = cameraMode ? s.camera : (actor()?.keys ?? []);
    const a = actor();
    marks.replaceChildren(
      ...s.clips.map((c) => bar(`clip ${c.track}`, c.start, c.start + c.duration)),
      ...(a && (a.from !== undefined || a.to !== undefined) ? [bar('shown', a.from ?? 0, a.to ?? d)] : []),
      ...keys.map((k) => h('i', { className: 'key', style: `left:${at(k.t)}%` })));
  }
  function sceneStrip() {
    scenes.replaceChildren(...project.scenes.map((s, i) => {
      const { w, h: ht } = size(project);
      const thumb = h('canvas', { width: Math.round((w / ht) * 48), height: 48 });
      renderScene(thumb.getContext('2d')!, project, s, 0, () => 0);
      return h('button', { type: 'button', className: i === index ? 'scene on' : 'scene', onclick: () => goto(i) }, thumb, `${i + 1} · ${s.duration}s`);
    }), button('+', () => edit(() => {
      project.scenes.splice(index + 1, 0, newScene(`Scene ${project.scenes.length + 1}`, scene().background));
      index++; time = 0; selected = undefined;
    }), 'scene add', 'Add scene'));
  }
  function goto(i: number) {
    if (recording) return;
    stop(); index = i; time = 0; selected = undefined; refresh();
  }
  function refresh() { draw(); timeline(); sceneStrip(); renderPanel(); }
  /** Every edit goes through here, so it can be undone and is saved. */
  function edit(change: () => void) { stop(); history.push(project); change(); save(); refresh(); }
  function restore(p: Project | null) {
    if (!p) return;
    stop(); project = p;
    index = Math.min(index, p.scenes.length - 1); time = Math.min(time, scene().duration);
    save(); prepare(project).then(refresh);
  }

  async function play(fromStart = false) {
    if (busy || recording || playing) return;
    await audio().resume(); await prepare(project);
    if (closed || playing) return;
    if (fromStart) { index = 0; time = 0; }
    else if (time >= scene().duration) { if (!loop && index === project.scenes.length - 1) index = 0; time = 0; }
    const base = () => sceneStart(project, index);
    let from = base() + time, began = audio().currentTime;
    const end = loop ? base() + scene().duration : totalDuration(project);
    let stopSound = playSound(project, from, audio().destination, end);
    let frame = 0;
    playing = () => { cancelAnimationFrame(frame); stopSound(); };
    playButton.textContent = '■';
    const step = () => {
      let T = from + audio().currentTime - began;
      if (T >= end) {
        if (!loop) { time = scene().duration; return stop(); }
        stopSound();
        from = base(); began = audio().currentTime; T = from;
        stopSound = playSound(project, from, audio().destination, end);
      }
      const now = loop ? { index, t: T - base() } : sceneAt(project, T);
      const changed = now.index !== index;
      index = now.index; time = now.t;
      draw(); timeline();
      if (changed) sceneStrip();
      frame = requestAnimationFrame(step);
    };
    step();
  }
  function stop() {
    if (!playing) return;
    playing(); playing = null; time = snap(time); playButton.textContent = '▶';
    root.querySelector('.editor')?.classList.remove('preview');
    draw(); timeline();
  }
  function preview() {
    if (recording) return;
    stop();
    root.querySelector('.editor')!.classList.add('preview');
    play(true);
  }

  // ----- touch: one finger moves, two fingers resize and turn -----
  const pointers = new Map<number, { x: number; y: number }>();
  type Grab = { x: number; y: number; scale: number; rot: number; cx: number; cy: number; dist: number; angle: number };
  let grab: Grab | null = null;
  let handle: Handle | null = null;
  let moved = false;
  const point = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect(), { w, h: ht } = size(project);
    return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * ht };
  };
  function regrab() {
    const [p, q] = [...pointers.values()];
    const a = actor();
    if (!p || (!cameraMode && !a)) { grab = null; return; }
    const { w, h: ht } = size(project);
    const cam = sampleCamera(scene(), time, w, ht);
    const k = cameraMode ? { x: cam.x, y: cam.y, scale: cam.zoom, rot: 0 } : sample(a!, time);
    grab = { x: k.x, y: k.y, scale: k.scale, rot: k.rot, cx: q ? (p.x + q.x) / 2 : p.x, cy: q ? (p.y + q.y) / 2 : p.y,
      dist: q ? Math.hypot(q.x - p.x, q.y - p.y) : 0, angle: q ? Math.atan2(q.y - p.y, q.x - p.x) : 0 };
  }
  canvas.onpointerdown = (e) => {
    if (busy || recording) return;
    if (playing) return stop();
    const at = point(e);
    if (!pointers.size) {
      moved = false; handle = null;
      const a = actor();
      if (joints && tab === 'animate' && a?.kind === 'person' && !a.locked) {
        const world = toWorld(project, scene(), time, at.x, at.y);
        const spots = handles(a, time);
        const near = HANDLES.map((id) => ({ id, d: Math.hypot(spots[id][0] - world[0], spots[id][1] - world[1]) })).sort((x, y) => x.d - y.d)[0];
        if (near.d < 60) handle = near.id;
      }
      if (!handle && !cameraMode) selected = hit(project, scene(), time, at.x, at.y)?.id;
    }
    pointers.set(e.pointerId, at);
    canvas.setPointerCapture(e.pointerId);
    regrab(); draw(); timeline(); renderPanel();
  };
  canvas.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, point(e));
    const [p, q] = [...pointers.values()];
    const a = actor();
    if (!grab) return;
    const cx = q ? (p.x + q.x) / 2 : p.x, cy = q ? (p.y + q.y) / 2 : p.y;
    if (!moved && !q && Math.hypot(cx - grab.cx, cy - grab.cy) < 8) return;
    if (!moved) { history.push(project); moved = true; }
    const { w, h: ht } = size(project);
    const grow = q && grab.dist ? Math.hypot(q.x - p.x, q.y - p.y) / grab.dist : 1;
    if (cameraMode) {
      // Dragging moves the picture with the finger, so the camera goes the other way.
      const zoom = clamp(grab.scale * grow, 1, 4);
      setCameraKey(scene(), time, {
        zoom, x: clamp(grab.x - (cx - grab.cx) / zoom, w / 2 / zoom, w - w / 2 / zoom), y: clamp(grab.y - (cy - grab.cy) / zoom, ht / 2 / zoom, ht - ht / 2 / zoom),
      }, w, ht);
    } else if (a && !a.locked) {
      const zoom = onScreen(a) ? 1 : cameraFor(project, scene(), time).zoom;
      if (handle) {
        const k = sample(a, time);
        const local = toLocal(a, k, ...toWorld(project, scene(), time, p.x, p.y));
        const next = handle === 'head'
          ? { ...k.joints, head: clamp(Math.atan2(local[0], -(local[1] + 270)) - k.joints.lean, -0.7, 0.7) }
          : reach(handle, local, k, time);
        setKey(a, time, { joints: next });
      } else setKey(a, time, {
        x: grab.x + (cx - grab.cx) / zoom, y: grab.y + (cy - grab.cy) / zoom,
        scale: clamp(grab.scale * grow, 0.2, 4),
        rot: q ? grab.rot + ((Math.atan2(q.y - p.y, q.x - p.x) - grab.angle) * 180) / Math.PI : grab.rot,
      });
    }
    draw(); timeline();
  };
  canvas.onpointerup = canvas.onpointercancel = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size) regrab();
    else { grab = null; handle = null; if (moved) { moved = false; save(); sceneStrip(); renderPanel(); } }
  };

  // ----- panel helpers -----
  function thumbButton(label: string, paint: (c: CanvasRenderingContext2D) => void, onclick: () => void, on = false) {
    const t = h('canvas', { width: 72, height: 96 });
    paint(t.getContext('2d')!);
    return h('button', { type: 'button', className: on ? 'thumb on' : 'thumb', onclick }, t, label);
  }
  function add(a: Omit<Actor, 'id' | 'keys'>, at?: { x: number; y: number; scale: number }) {
    const { w, h: ht } = size(project);
    const n = scene().actors.filter((x) => x.kind !== 'graphic').length;
    const spot = at ?? { x: w * [0.27, 0.73, 0.5][n % 3], y: ht * 0.86 - (Math.floor(n / 3) % 3) * 90, scale: Math.min(1, ht / 850) };
    const item: Actor = { ...a, id: uid(), keys: [{ t: 0, ...spot, rot: 0, pose: 'stand', flip: false }] };
    edit(() => { scene().actors.push(item); selected = item.id; });
  }
  function addGraphic(graphic: string) {
    const { w, h: ht } = size(project);
    const low = graphic === 'caption', high = graphic === 'title';
    add({ kind: 'graphic', name: graphic, graphic, ...(hasText(graphic) ? { text: { speech: 'Hello!', thought: 'Hmm…', caption: 'Once upon a time…', title: 'My Cartoon' }[graphic]! } : {}) },
      { x: w / 2, y: ht * (low ? 0.84 : high ? 0.2 : 0.3), scale: Math.min(1, w / 720) });
  }
  function field(label: string, control: HTMLElement) { return h('label', {}, label, control); }
  function select<T extends string>(label: string, options: readonly T[], value: T, apply: (v: T) => void, names?: string[]) {
    const s = h('select', {}, ...options.map((o, i) => h('option', { value: o, selected: o === value }, names?.[i] ?? o)));
    s.onchange = () => edit(() => apply(s.value as T));
    return field(label, s);
  }
  function range(label: string, min: number, max: number, step: number, value: number, apply: (v: number) => void) {
    const r = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
    r.onchange = () => edit(() => apply(Number(r.value)));
    return field(label, r);
  }
  function check(label: string, value: boolean, apply: (v: boolean) => void) {
    const c = h('input', { type: 'checkbox', checked: value });
    c.onchange = () => apply(c.checked);
    return field(label, c);
  }
  function colour(label: string, value: string, apply: (v: string) => void) {
    const input = h('input', { type: 'color', value });
    input.onchange = () => edit(() => apply(input.value));
    return field(label, input);
  }

  // ----- sound -----
  function speaker() { const a = actor(); return a?.kind === 'person' ? a : undefined; }
  async function addSound(blob: Blob, name: string, track: Clip['track']) {
    let seconds: number;
    try { seconds = (await decode(blob)).duration; } catch { return alert('This sound file could not be read.'); }
    const id = uid();
    try { await saveMedia(id, blob); } catch { return alert('Could not save the sound. Check the free space on your phone.'); }
    if (closed) return;
    const s = scene(), start = snap(Math.min(time, s.duration - 0.1));
    const length = track === 'music' ? s.duration - start : seconds;
    history.push(project);
    s.clips.push(newClip(id, name, track, start, length, track === 'voice' ? speaker()?.id ?? '' : ''));
    save(); await prepare(project); refresh();
  }

  async function record() {
    if (recording) return recording();
    stop();
    const who = speaker()?.id ?? '', s = scene();
    if (time >= s.duration - 0.2) time = 0;
    let finish: Awaited<ReturnType<typeof startRecording>>;
    recording = () => {}; // blocks a second tap while the permission box is open
    try { await audio().resume(); await prepare(project); finish = await startRecording(); }
    catch { recording = null; alert('Microphone not available. Allow microphone access for this app.'); return renderPanel(); }
    const startAt = snap(time), limit = s.duration - startAt;
    let timer = 0;
    recording = async () => {
      recording = () => {};
      clearTimeout(timer);
      const { blob, duration } = await finish();
      recording = null;
      if (closed) return;
      const id = uid();
      try { await saveMedia(id, blob); }
      catch { alert('Could not save the recording.'); return renderPanel(); }
      history.push(project);
      s.clips.push(newClip(id, 'Recording', 'voice', startAt, Math.min(duration, limit), who));
      save(); await prepare(project); refresh();
    };
    timer = window.setTimeout(() => recording?.(), limit * 1000);
    if (closed) recording(); else renderPanel();
  }

  async function addPicture(file: File, asBackground: boolean) {
    let picture: ImageBitmap;
    try { picture = await createImageBitmap(file); } catch { return alert('This picture could not be read.'); }
    // Large photos are scaled down to keep memory and storage small.
    const k = Math.min(1, 1600 / Math.max(picture.width, picture.height));
    const small = h('canvas', { width: Math.round(picture.width * k), height: Math.round(picture.height * k) });
    small.getContext('2d')!.drawImage(picture, 0, 0, small.width, small.height);
    const blob = await new Promise<Blob | null>((resolve) => small.toBlob(resolve, 'image/png'));
    const id = uid();
    try { await saveMedia(id, blob!); } catch { return alert('Could not save the picture.'); }
    images.set(id, await createImageBitmap(small));
    if (closed) return;
    if (asBackground) edit(() => { scene().background = `image:${id}`; });
    else add({ kind: 'prop', name: file.name.replace(/\.[^.]+$/, '').slice(0, 20), image: id });
  }

  // ----- export -----
  function startExport() {
    stop();
    const quality = h('select', {}, h('option', { value: '720' }, '720p (smaller, faster)'), h('option', { value: '1080' }, '1080p (sharper)'));
    const out = h('canvas');
    const status = h('p', {}, `${project.format} · ${totalDuration(project)}s · ${project.fps} fps. No watermark.`);
    const actions = h('div', { className: 'row' });
    const overlay = h('div', { className: 'overlay' }, out, field('Quality', quality), status, actions);
    const close = () => { overlay.remove(); busy = false; back = leave; refresh(); };
    let cancel = false;
    const run = async () => {
      busy = true; cancel = false;
      const bar = h('progress', { max: 1, value: 0 });
      status.textContent = 'Making your video. Keep the app open.';
      quality.parentElement!.hidden = true;
      status.after(bar);
      actions.replaceChildren(button('Cancel', () => (cancel = true)));
      back = () => { cancel = true; };
      const blob = await exportVideo(project, out, Number(quality.value) as 720 | 1080, (f) => (bar.value = f), () => cancel).catch(() => null);
      back = close;
      bar.remove();
      status.textContent = blob ? `Ready: ${(blob.size / 1e6).toFixed(1)} MB` : 'Video was not finished. Your project is unchanged.';
      actions.replaceChildren(button('Close', close), blob ? button('Save / Share', () => {
        shareVideo(blob, project.name).catch(() => { status.textContent = 'Saving or sharing did not finish. Try again.'; });
      }, 'primary') : button('Try again', run, 'primary'));
    };
    actions.append(button('Close', close), button('Make video', run, 'primary'));
    root.append(overlay);
    busy = true; back = close;
  }

  // ----- panels -----
  function castPanel() {
    const create = button('+ Create character', () => {
      const name = prompt('Name your character', 'My character')?.trim();
      if (!name) return;
      const base = PRESETS[0].look;
      add({ kind: 'person', name: name.slice(0, 32), look: { ...base, eyeStyle: 'round', noseStyle: 'button', mouthStyle: 'natural', browStyle: 'soft' } });
    }, 'primary');
    const existing = h('div', { className: 'character-group' },
      h('strong', {}, 'Ready-made characters'),
      h('div', { className: 'strip' }, ...PRESETS.map((p) => thumbButton(p.name, (c) => personPreview(c, p.look), () => add({ kind: 'person', name: p.name, look: { ...p.look } })))));
    const saved = savedLooks();
    const mine = h('div', { className: 'character-group' },
      h('strong', {}, 'My saved characters'),
      ...(saved.length ? [h('div', { className: 'strip' }, ...saved.map((p) => thumbButton(p.name, (c) => personPreview(c, p.look), () => add({ kind: 'person', name: p.name, look: { ...p.look } }))))] : [h('p', {}, 'Save a customized look to reuse it in any project.')]));
    return [create, existing, mine, h('p', {}, 'Choose a character, then open Appearance to customize the face, hair and outfit.')];
  }
  function propsPanel() {
    const strip = h('div', { className: 'strip' });
    for (const prop of PROPS) strip.append(thumbButton(prop, (c) => {
      c.translate(36, 80); c.scale(0.15, 0.15); drawActor(c, { id: '', kind: 'prop', name: '', prop, keys: [{ t: 0, x: 0, y: 0, scale: 1, rot: 0, pose: 'stand', flip: false }] }, 0, 0);
    }, () => add({ kind: 'prop', name: prop, prop })));
    return [strip, row(button('Import picture', () => pickFile('image/*', (f) => addPicture(f, false))))];
  }
  function textPanel() {
    const names = ['Speech', 'Thought', 'Caption', 'Title', 'Heart', 'Burst', 'Sweat', 'Speed lines', 'Question', 'Exclaim'];
    const form = h('div', { className: 'form' }, row(...GRAPHICS.map((g, i) => button(names[i], () => addGraphic(g)))));
    const a = actor();
    if (a?.kind === 'graphic') {
      if (hasText(a.graphic)) {
        const text = h('input', { value: a.text ?? '', maxLength: 120 });
        text.onchange = () => edit(() => { actor()!.text = text.value; });
        form.append(field('Words', text));
      }
      if (a.graphic !== 'speech' && a.graphic !== 'thought') form.append(colour('Colour', a.color ?? '#ffffff', (v) => { actor()!.color = v; }));
      form.append(row(
        h('span', {}, `Shows ${(a.from ?? 0).toFixed(1)}s – ${(a.to ?? scene().duration).toFixed(1)}s`),
        button('Start here', () => edit(() => { const x = actor()!; x.from = time; if ((x.to ?? Infinity) < time) delete x.to; })),
        button('End here', () => edit(() => { const x = actor()!; x.to = time; if ((x.from ?? 0) > time) delete x.from; })),
        button('Flip', () => edit(() => { const x = actor()!; setKey(x, time, { flip: !sample(x, time).flip }); })),
        button('Remove', () => removeActor(), 'danger')));
    }
    return [form];
  }
  function removeActor() {
    const id = selected;
    edit(() => {
      scene().actors = scene().actors.filter((x) => x.id !== id);
      scene().clips = scene().clips.filter((c) => c.actorId !== id);
      selected = undefined;
    });
  }
  function stylePanel() {
    const a = actor();
    if (!a?.look) return [h('p', {}, 'Tap a character on the stage to change how it looks.')];
    const set = <K extends keyof Look>(key: K, v: Look[K]) => { actor()!.look![key] = v; };
    return [h('div', { className: 'form' },
      colour('Skin', a.look.skin, (v) => set('skin', v)), colour('Hair', a.look.hair, (v) => set('hair', v)),
      colour('Eye colour', a.look.eyeColor ?? '#222222', (v) => set('eyeColor', v)),
      colour('Top', a.look.shirt, (v) => set('shirt', v)), colour('Bottom', a.look.pants, (v) => set('pants', v)),
      select('Eye style', ['round', 'small', 'wide', 'glasses'] as const, a.look.eyeStyle ?? 'round', (v) => set('eyeStyle', v)),
      select('Eyebrows', ['soft', 'thin', 'thick'] as const, a.look.browStyle ?? 'soft', (v) => set('browStyle', v)),
      select('Nose', ['button', 'small', 'wide', 'pointed'] as const, a.look.noseStyle ?? 'button', (v) => set('noseStyle', v)),
      select('Mouth', ['natural', 'smile', 'wide'] as const, a.look.mouthStyle ?? 'natural', (v) => set('mouthStyle', v)),
      select('Hair style', ['short', 'long', 'spiky', 'bun', 'bald'] as const, a.look.hairStyle, (v) => set('hairStyle', v)),
      select('Outfit', ['shirt', 'dress', 'hoodie'] as const, a.look.outfit, (v) => set('outfit', v)),
      row(button('Save to My Characters', () => {
        const name = prompt('Name for this character', a.name)?.trim();
        if (!name) return;
        try { localStorage.setItem('looks', JSON.stringify([...savedLooks().filter((l) => l.name !== name), { name, look: { ...a.look } }])); renderPanel(); } catch { alert('Could not save the character.'); }
      }), button('Forget saved looks', () => { if (confirm('Remove all saved looks?')) localStorage.removeItem('looks'); })))];
  }
  function actPanel() {
    const a = actor();
    if (!a) return [h('p', {}, 'Tap something on the stage to move and pose it.')];
    const k = sample(a, time);
    const change = (c: Parameters<typeof setKey>[2]) => edit(() => setKey(actor()!, time, c));
    const out: HTMLElement[] = [];
    if (a.kind === 'person') {
      out.push(h('div', { className: 'strip' }, ...POSES.map((pose) => button(pose === 'stand' ? 'idle' : pose, () => change({ pose }), k.pose === pose ? 'on' : ''))));
      out.push(h('div', { className: 'strip' }, ...FACES.map((face) => button(face, () => change({ face }), k.face === face ? 'on' : ''))));
    }
    const removeKey = button('Delete keyframe', () => edit(() => { const x = actor()!; x.keys = x.keys.filter((key) => Math.abs(key.t - time) >= 0.05); }));
    removeKey.disabled = a.keys.length < 2 || !a.keys.some((key) => Math.abs(key.t - time) < 0.05);
    const form = h('div', { className: 'form' },
      row(button('Bigger', () => change({ scale: Math.min(4, k.scale * 1.15) })), button('Smaller', () => change({ scale: Math.max(0.2, k.scale / 1.15) })),
        button('Flip', () => change({ flip: !k.flip })), button('Add keyframe', () => change({})), removeKey),
      select('Movement to next keyframe', EASES, k.ease, (v) => {
        // Applies to the keyframe at or before the playhead.
        const x = actor()!, key = [...x.keys].reverse().find((key) => key.t <= time + 0.05) ?? x.keys[0];
        key.ease = v;
      }, ['steady', 'smooth', 'jump']),
      range('Turn', -180, 180, 5, Math.round(k.rot), (v) => setKey(actor()!, time, { rot: v })));
    if (a.kind === 'person') form.append(
      check('Drag hands, feet and head', joints, (v) => { joints = v; draw(); }),
      range('Head tilt', -0.6, 0.6, 0.05, k.joints.head, (v) => setKey(actor()!, time, { joints: { ...k.joints, head: v } })),
      range('Body lean', -0.6, 0.6, 0.05, k.joints.lean, (v) => setKey(actor()!, time, { joints: { ...k.joints, lean: v } })),
      row(button('Mirror limbs', () => { const j = k.joints; change({ joints: { ...j, armL: j.armR, armR: j.armL, elbowL: j.elbowR, elbowR: j.elbowL, legL: j.legR, legR: j.legL, kneeL: j.kneeR, kneeR: j.kneeL, head: -j.head, lean: -j.lean } }); }),
        button('Reset pose', () => change({ joints: noJoints(), pose: 'stand', face: 'neutral' }))));
    form.append(row(button(`Remove ${a.name}`, removeActor, 'danger')));
    out.push(form);
    return out;
  }
  function cameraPanel() {
    const { w, h: ht } = size(project), s = scene();
    const cam = sampleCamera(s, time, w, ht);
    const move = (zoom: number) => setCameraKey(scene(), time, {
      zoom, x: clamp(cam.x, w / 2 / zoom, w - w / 2 / zoom), y: clamp(cam.y, ht / 2 / zoom, ht - ht / 2 / zoom),
    }, w, ht);
    return [h('div', { className: 'form' },
      h('p', {}, 'Turn camera editing on, then drag or pinch the stage to frame this moment.'),
      button(cameraMode ? 'Camera movement is on' : 'Move camera on stage', () => { cameraMode = !cameraMode; draw(); renderPanel(); }, cameraMode ? 'on' : ''),
      range('Zoom', 1, 4, 0.1, cam.zoom, move),
      check('Shake', s.shake, (v) => edit(() => { scene().shake = v; })),
      check('Safe-area guides', safe, (v) => { safe = v; draw(); }),
      row(button('Reset camera', () => edit(() => { scene().camera = []; }))))];
  }
  function soundPanel() {
    const s = scene(), who = speaker();
    const rec = button(recording ? '■ Stop recording' : '● Record', record, recording ? 'danger big' : 'primary big');
    const form = h('div', { className: 'form' }, rec,
      h('p', {}, `${who ? `${who.name} speaks` : 'Narrator speaks (tap a character to choose who)'} from ${time.toFixed(1)}s.`),
      row(button('Import sound', () => pickFile('audio/*', (f) => addSound(f, f.name.slice(0, 24), 'voice'))),
        button('Import music', () => pickFile('audio/*', (f) => addSound(f, f.name.slice(0, 24), 'music')))),
      row(...Object.entries(SOUNDS).map(([name, sound]) => button(`+ ${name}`, () => addSound(sound.make(), name, sound.track)))));
    if (recording) return [form];
    const people = s.actors.filter((a) => a.kind === 'person');
    for (const c of s.clips) {
      const set = (change: Partial<Clip>) => Object.assign(scene().clips.find((x) => x.id === c.id)!, change);
      const late = c.start + c.duration > s.duration + 0.05;
      form.append(h('details', { open: s.clips.length === 1 },
        h('summary', {}, `${c.name} · ${c.start.toFixed(1)}s · ${c.duration.toFixed(1)}s long${soundFor(c.media) ? '' : ' · file missing'}${late && c.track !== 'music' ? ' · cut off by scene end' : ''}`),
        row(button('Move here', () => edit(() => set({ start: snap(Math.min(time, scene().duration - 0.1)) }))),
          button('Trim start to here', () => {
            const cut = time - c.start;
            if (cut > 0 && cut < c.duration) edit(() => set({ start: time, offset: c.offset + cut, duration: c.duration - cut }));
          }),
          button('End here', () => { if (time > c.start) edit(() => set({ duration: time - c.start })); }),
          button('Delete', () => edit(() => { scene().clips = scene().clips.filter((x) => x.id !== c.id); }), 'danger')),
        range('Volume', 0, 1.5, 0.05, c.gain, (v) => set({ gain: v })),
        range('Fade', 0, 2, 0.1, c.fade, (v) => set({ fade: v })),
        check('Mute', c.muted, (v) => edit(() => set({ muted: v }))),
        ...(c.track === 'voice' ? [
          select('Who speaks', ['', ...people.map((a) => a.id)], c.actorId, (v) => set({ actorId: v }), ['Narrator', ...people.map((a) => a.name)]),
          check('Mouth moves', c.lipSync, (v) => edit(() => set({ lipSync: v })))] : [])));
    }
    return [form];
  }
  function scenePanel() {
    const s = scene();
    const strip = h('div', { className: 'strip' });
    const { w, h: ht } = size(project);
    for (const id of BACKGROUNDS) strip.append(thumbButton(id, (c) => { c.scale(72 / w, 96 / ht); drawBackground(c, id, w, ht); }, () => edit(() => { scene().background = id; }), id === s.background));
    const name = h('input', { value: s.name, maxLength: 30 });
    name.onchange = () => edit(() => { scene().name = name.value.trim() || scene().name; });
    const move = (by: number) => edit(() => { reorder(project.scenes, index, index + by); index = clamp(index + by, 0, project.scenes.length - 1); });
    const left = button('Move earlier', () => move(-1)), right = button('Move later', () => move(1));
    left.disabled = index === 0; right.disabled = index === project.scenes.length - 1;
    const remove = button('Delete scene', () => {
      if (!confirm(`Delete "${scene().name}"?`)) return;
      edit(() => { project.scenes.splice(index, 1); index = Math.min(index, project.scenes.length - 1); time = 0; selected = undefined; });
    }, 'danger');
    remove.disabled = project.scenes.length < 2;
    const form = h('div', { className: 'form' },
      field('Scene name', name),
      select('Seconds', ['3', '5', '8', '10', '15', '20', '30', '60'].concat(['3', '5', '8', '10', '15', '20', '30', '60'].includes(String(s.duration)) ? [] : [String(s.duration)]), String(s.duration), (v) => {
        scene().duration = Number(v); time = Math.min(time, scene().duration);
      }),
      select('Comes in with', TRANSITIONS, s.transition, (v) => { scene().transition = v; }),
      row(button('Import background', () => pickFile('image/*', (f) => addPicture(f, true))),
        ...(s.background.startsWith('image:') ? [select('Picture', ['fill', 'fit'] as const, s.fit, (v) => { scene().fit = v; }, ['fill (crops)', 'fit (shows all)'])] : [])),
      row(button('Duplicate scene', () => edit(() => { project.scenes.splice(index + 1, 0, copyScene(scene())); index++; selected = undefined; })), left, right, remove));
    return [strip, form];
  }
  function layersPanel() {
    const list = scene().actors;
    if (!list.length) return [h('p', {}, 'Nothing in this scene yet.')];
    return [h('div', { className: 'form' }, ...list.map((a, i) => {
      const up = button('↑', () => edit(() => reorder(scene().actors, i, i + 1)), '', 'Bring forward');
      const down = button('↓', () => edit(() => reorder(scene().actors, i, i - 1)), '', 'Send backward');
      up.disabled = i === list.length - 1; down.disabled = i === 0;
      return h('div', { className: 'row layer' },
        button(a.text ? `${a.name}: ${a.text.slice(0, 14)}` : a.name, () => { selected = a.id; refresh(); }, a.id === selected ? 'on grow' : 'grow'),
        up, down,
        button(a.hidden ? 'Show' : 'Hide', () => edit(() => { scene().actors[i].hidden = !a.hidden; })),
        button(a.locked ? 'Unlock' : 'Lock', () => edit(() => { scene().actors[i].locked = !a.locked; })));
    }).reverse())];
  }

  function fold(title: string, content: HTMLElement[], open = false) {
    return h('details', { className: 'tool-section', open }, h('summary', {}, title), ...content);
  }
  function charactersPanel() {
    const a = actor();
    const characterTools = castPanel();
    return [...characterTools, fold('Appearance', stylePanel(), Boolean(a?.look))];
  }
  function sceneToolsPanel() {
    return [
      fold('Background and scene', scenePanel(), true),
      fold('Props and pictures', propsPanel()),
      fold('Text and stickers', textPanel()),
      fold('Camera and framing', cameraPanel()),
      fold('Layers and order', layersPanel()),
    ];
  }
  const panels: Record<Tab, () => HTMLElement[]> = {
    characters: charactersPanel,
    animate: actPanel,
    scene: sceneToolsPanel,
    audio: soundPanel,
  };
  const TAB_LABELS: Record<Tab, string> = { characters: 'Characters', animate: 'Animate', scene: 'Scene', audio: 'Audio' };
  let shown: Tab | undefined;
  function renderPanel() {
    tabs.replaceChildren(...TABS.map((id) => button(TAB_LABELS[id], () => { tab = id; if (id !== 'scene') cameraMode = false; draw(); timeline(); renderPanel(); }, tab === id ? 'on' : '')));
    const top = shown === tab ? panel.scrollTop : 0;
    shown = tab;
    panel.replaceChildren(...panels[tab]());
    panel.scrollTop = top;
  }

  slider.oninput = () => { stop(); time = snap(Number(slider.value)); draw(); timeline(); };
  slider.onchange = () => renderPanel();
  const stepFrame = (by: number) => { stop(); time = snap(clamp(time + by, 0, scene().duration)); refresh(); };

  const onHide = () => { if (document.hidden) { stop(); recording?.(); } };
  document.addEventListener('visibilitychange', onHide);
  async function leave() {
    if (root.querySelector('.editor.preview')) return stop();
    if (recording) recording();
    stop(); closed = true;
    document.removeEventListener('visibilitychange', onHide);
    await saving; home();
  }
  back = leave;

  const loopButton = button('Loop', () => { stop(); loop = !loop; loopButton.classList.toggle('on', loop); }, '', 'Loop this scene');
  shape();
  root.replaceChildren(h('div', { className: `editor format-${project.format.replace(':', '-')}` },
    h('header', {}, button('‹ Back', leave), saved,
      button('Undo', () => { if (!recording) restore(history.undo(project)); }),
      button('Redo', () => { if (!recording) restore(history.redo(project)); }),
      button('Preview', preview),
      button('Export', () => { if (!recording) startExport(); }, 'primary')),
    h('div', { className: 'stagewrap' }, canvas),
    h('div', { className: 'side' },
      h('div', { className: 'timeline' }, playButton, button('‹', () => stepFrame(-0.1), 'small', 'Step back'), h('div', { className: 'track' }, slider, marks),
        button('›', () => stepFrame(0.1), 'small', 'Step forward'), clock, loopButton),
      scenes, panel, tabs)));
  refresh();
  prepare(project).then(() => { if (!closed) refresh(); });
}

home().catch(() => { root.textContent = 'Cartoon Maker could not open its storage on this device.'; });
