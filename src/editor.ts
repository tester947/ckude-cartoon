import {
  EASES, FACES, History, POSES, THING_POSES, TRANSITIONS, clamp, copyScene, newClip, newScene, noJoints, reorder, sample,
  sampleCamera, sceneAt, sceneStart, setCameraKey, setKey, size, snap, totalDuration, uid,
  adjustFace, posedLook, type Actor, type Clip, type Feature, type Look, type Project,
} from './model.ts';
import {
  BACKGROUNDS, GRAPHICS, HANDLES, PROPS, bounds, cameraFor, drawActor, drawBackground, drawGuides, handles, hasText, hit, images,
  onScreen, renderAt, renderScene, toLocal, toWorld, type Handle,
} from './draw.ts';
import { reach, toSkeleton } from './person.ts';
import { audio, decode, listen, mouths, playSound, prepare, soundFor, startRecording, stopListening } from './audio.ts';
import { VOICES, type VoiceId } from './voice.ts';
import { faceButtons, faceTouch, movable } from './face.ts';
import { SOUNDS } from './sounds.ts';
import { saveMedia, saveProject } from './store.ts';
import { exportVideo, shareVideo } from './video.ts';
import { afterExport, banner } from './ads.ts';
import { isPremium } from './premium.ts';
import { upgradeSheet } from './upgrade.ts';
import { LIBRARY, myCharacters, type Character } from './characters.ts';
import { characterEditor, gallery, portrait } from './studio.ts';
import { armShift } from './species.ts';
import { GROUPS, SKY, findThings, thingName } from './props.ts';
import { assistant } from './ai/assistant.ts';
import { chatStudio } from './ai/chat.ts';
import { unloadModel } from './ai/engine.ts';
import { button, chips, h, more, onBack, orient, pickFile, root, row, tile, unfold } from './ui.ts';

// ---------- the video editor ----------
const SECTIONS = [['add', '➕', 'Add'], ['edit', '✏️', 'Edit'], ['face', '🙂', 'Face'], ['sound', '🎵', 'Sound'], ['camera', '🎥', 'Camera'], ['scene', '🎬', 'Scene']] as const;
type Section = (typeof SECTIONS)[number][0];

/** `exportNow` opens the export choices as soon as the editor is ready. */
export function editor(start: Project, exit: () => void, opts: { exportNow?: boolean } = {}) {
  banner(null);
  let project = start;
  let index = 0;
  let selected: string | undefined;
  let time = 0; // within the current scene
  let section: Section = 'add';
  let adding: 'people' | 'things' | 'words' = 'people';
  let group = GROUPS[0];
  let wanted = ''; // search words for things
  let editing: 'action' | 'face' | 'adjust' | 'order' = 'action';
  let sceneTab: 'background' | 'settings' = 'background';
  let playing: (() => void) | null = null;
  let recording: (() => void) | null = null;
  let busy = false;
  let closed = false;
  let loop = false;
  let safe = false;
  let joints = false;
  const history = new History();
  let feature: Feature = 'eyes'; // what the face controls are moving
  let timed = false; // face changes: from the whole video, or animated to the current time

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
  // A close view of the chosen character's face, over the picture while the Face page is open.
  const closeUp = h('canvas', { className: 'closeup', width: 400, height: 400, ariaLabel: 'Face close-up', hidden: true });

  const scene = () => project.scenes[index];
  const actor = () => scene().actors.find((a) => a.id === selected);
  const draw = () => {
    if (busy) return;
    drawFaceView();
    if (playing) { if (loop) renderScene(ctx, project, scene(), time, mouths(scene())); else renderAt(ctx, project, sceneStart(project, index) + time, mouths); return; }
    renderScene(ctx, project, scene(), time, mouths(scene()));
    drawGuides(ctx, project, scene(), time, { selected, joints: joints && section === 'edit' && editing === 'adjust', safe });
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
    const keys = section === 'camera' ? s.camera : (actor()?.keys ?? []);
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
    stopListening(); closeUp.hidden = true;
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
    if (recording || busy) return;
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
    if (!p || (section !== 'camera' && !a)) { grab = null; return; }
    const { w, h: ht } = size(project);
    const cam = sampleCamera(scene(), time, w, ht);
    const k = section === 'camera' ? { x: cam.x, y: cam.y, scale: cam.zoom, rot: 0 } : sample(a!, time);
    grab = { x: k.x, y: k.y, scale: k.scale, rot: k.rot, cx: q ? (p.x + q.x) / 2 : p.x, cy: q ? (p.y + q.y) / 2 : p.y,
      dist: q ? Math.hypot(q.x - p.x, q.y - p.y) : 0, angle: q ? Math.atan2(q.y - p.y, q.x - p.x) : 0 };
  }
  canvas.onpointerdown = (e) => {
    if (busy || recording) return;
    if (playing) return stop();
    stopListening();
    const at = point(e);
    if (!pointers.size) {
      moved = false; handle = null;
      const a = actor();
      if (joints && section === 'edit' && editing === 'adjust' && a?.kind === 'person' && !a.locked) {
        const world = toWorld(project, scene(), time, at.x, at.y);
        const spots = handles(a, time);
        const near = HANDLES.map((id) => ({ id, d: Math.hypot(spots[id][0] - world[0], spots[id][1] - world[1]) })).sort((x, y) => x.d - y.d)[0];
        if (near.d < 60) handle = near.id;
      }
      if (!handle && section !== 'camera') {
        selected = hit(project, scene(), time, at.x, at.y)?.id;
        // Touching something opens its choices; the sound page stays so you can pick who speaks.
        if (selected && section !== 'sound' && section !== 'face') section = 'edit';
      }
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
    if (section === 'camera') {
      // Dragging moves the picture with the finger, so the camera goes the other way.
      const zoom = clamp(grab.scale * grow, 1, 4);
      setCameraKey(scene(), time, {
        zoom, x: clamp(grab.x - (cx - grab.cx) / zoom, w / 2 / zoom, w - w / 2 / zoom), y: clamp(grab.y - (cy - grab.cy) / zoom, ht / 2 / zoom, ht - ht / 2 / zoom),
      }, w, ht);
    } else if (a && !a.locked) {
      const zoom = onScreen(a) ? 1 : cameraFor(project, scene(), time).zoom;
      if (handle) {
        const k = sample(a, time);
        const local = toSkeleton(a.look!, k, time, toLocal(a, k, ...toWorld(project, scene(), time, p.x, p.y)));
        const next = handle === 'head'
          ? { ...k.joints, head: clamp(Math.atan2(local[0], -(local[1] + 270)) - k.joints.lean, -0.7, 0.7) }
          : reach(handle, [local[0] - armShift(a.look!.species) * (handle === 'armL' ? -1 : handle === 'armR' ? 1 : 0), local[1]], k, time);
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
    edit(() => { scene().actors.push(item); selected = item.id; section = 'edit'; editing = item.kind === 'graphic' ? 'adjust' : 'action'; });
  }
  function addThing(prop: string) {
    const { w, h: ht } = size(project), scale = Math.min(1, ht / 850);
    add({ kind: 'prop', name: prop, prop }, SKY[prop] ? { x: w / 2, y: Math.max(ht * SKY[prop], 320 * scale), scale } : undefined);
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

  // ----- face: move eyes, nose and lips -----
  function drawFaceView() {
    const a = actor();
    closeUp.hidden = !(section === 'face' && a?.kind === 'person' && !playing);
    if (closeUp.hidden) return;
    const k = sample(a!, time);
    portrait(closeUp, posedLook(a!.look!, k.adjust), 'head', k.face);
  }
  /** The same character everywhere in the video: same name and same looks. */
  function everyCopy(a: Actor, look: Look) {
    const before = JSON.stringify(a.look), name = a.name;
    for (const s of project.scenes) for (const x of s.actors) if (x.kind === 'person' && x.name === name && JSON.stringify(x.look) === before) x.look = structuredClone(look);
  }
  /** Changes the chosen face without recording an undo step; callers do that. */
  function moveFace(by: Parameters<typeof adjustFace>[2]) {
    const a = actor()!;
    if (timed) setKey(a, time, { adjust: adjustFace({ adjust: sample(a, time).adjust } as Look, feature, by).adjust });
    else everyCopy(a, adjustFace(a.look!, feature, by));
  }
  function resetFace(part?: Feature) {
    edit(() => {
      const a = actor()!;
      const without = (moves: Look['adjust']) => { if (!part) return undefined; const { [part]: _, ...rest } = moves ?? {}; return rest; };
      if (timed) setKey(a, time, { adjust: without(sample(a, time).adjust) ?? {} });
      else {
        for (const k of a.keys) if (k.adjust) k.adjust = without(k.adjust) ?? {};
        everyCopy(a, { ...a.look!, adjust: without(a.look!.adjust) });
      }
    });
  }
  let touched = '';
  faceTouch(closeUp, {
    active: () => !closeUp.hidden && !actor()?.locked, view: () => 'head', flip: () => false, part: () => feature,
    look: () => posedLook(actor()!.look!, sample(actor()!, time).adjust),
    pick: (f) => { feature = f; renderPanel(); },
    begin: () => { touched = JSON.stringify(project); },
    nudge: (by) => { moveFace(by); drawFaceView(); },
    end: () => {
      if (touched === JSON.stringify(project)) return;
      history.push(JSON.parse(touched)); save(); refresh();
    },
  });
  function facePanel() {
    const people = scene().actors.filter((a) => a.kind === 'person');
    if (!people.length) return [h('p', {}, 'Add a character first, using Add.')];
    const a = actor()!;
    const out: HTMLElement[] = [];
    if (people.length > 1) out.push(chips(people.map((p) => [p.id, p.name] as const), a.id, (id) => { selected = id; refresh(); }));
    if (a.locked) return [...out, h('p', {}, 'This character is locked. Unlock it under Edit › Layers.')];
    if (!movable(a.look!).includes(feature)) feature = 'eyes';
    const [features, ...buttons] = faceButtons(a.look!, { part: feature, pick: (f) => { feature = f; renderPanel(); }, nudge: (by) => edit(() => moveFace(by)), reset: resetFace });
    const when = chips([['all', 'Whole video'], ['now', `Animate at ${time.toFixed(1)}s`]], timed ? 'now' : 'all', (v) => { timed = v === 'now'; renderPanel(); });
    return [...out, when, features, ...buttons,
      h('p', {}, timed ? 'The face moves smoothly to this by the time shown. Move the time slider, then change it again.' : 'Drag on the face above, or use the arrows.')];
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
    const clip = newClip(id, name, track, start, length, track === 'voice' ? speaker()?.id ?? '' : '');
    s.clips.push(clip);
    if (track === 'voice') unfold(clip.id);
    save(); await prepare(project); refresh();
  }

  function askAi() {
    if (recording || busy) return;
    stop();
    assistant({
      project: () => project, index: () => index, selected: () => selected,
      chat: () => toChat(),
      commit: async (outcome) => {
        if (closed) return;
        stop();
        if (JSON.stringify(outcome.project) !== JSON.stringify(project)) {
          history.push(project);
          project = outcome.project;
          save();
        }
        index = outcome.index; selected = outcome.selected; time = 0;
        await prepare(project);
        if (closed) return;
        refresh();
        if (outcome.after?.do === 'export') startExport();
        else if (outcome.after) preview();
      },
    });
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
      const clip = newClip(id, 'Recording', 'voice', startAt, Math.min(duration, limit), who);
      s.clips.push(clip);
      unfold(clip.id); // show the voice choices for what was just recorded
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
    unloadModel(); // making a video needs the memory
    const quality = h('select', {}, h('option', { value: '720' }, '720p (smaller, faster)'), h('option', { value: '1080' }, '1080p (sharper)'));
    const out = h('canvas');
    const info = () => `${project.format} · ${totalDuration(project)}s · ${project.fps} fps. ${isPremium() ? 'No watermark.' : 'Free videos carry the ToonMaker watermark.'}`;
    const status = h('p', {}, info());
    let exported = false; // a video was finished, so a full-screen ad may follow when this is closed
    const actions = h('div', { className: 'row' });
    const overlay = h('div', { className: 'overlay' }, out, field('Quality', quality), status, actions);
    const release = onBack(() => (running ? (cancel = true) : close()));
    let running = false;
    const close = () => { overlay.remove(); busy = false; release(); refresh(); if (exported) afterExport(); };
    const remove = () => upgradeSheet(() => { if (isPremium() && !running) idle(true); });
    let cancel = false;
    const run = async () => {
      cancel = false; running = true;
      const bar = h('progress', { max: 1, value: 0 });
      status.textContent = 'Making your video. Keep the app open.';
      quality.parentElement!.hidden = true;
      status.after(bar);
      actions.replaceChildren(button('Cancel', () => (cancel = true)));
      const marked = !isPremium();
      const blob = await exportVideo(project, out, Number(quality.value) as 720 | 1080, marked, (f: number) => (bar.value = f), () => cancel).catch(() => null);
      running = false;
      bar.remove();
      if (blob) exported = true;
      status.textContent = blob ? `Ready: ${(blob.size / 1e6).toFixed(1)} MB${marked ? ', with the ToonMaker watermark' : ''}` : 'Video was not finished. Your project is unchanged.';
      actions.replaceChildren(button('Close', close), ...(blob && marked ? [button('Remove watermark', remove)] : []), blob ? button('Save / Share', () => {
        shareVideo(blob, project.name).catch(() => { status.textContent = 'Saving or sharing did not finish. Try again.'; });
      }, 'primary') : button('Try again', run, 'primary'));
    };
    /** Back to the start, after Premium began while this was open. */
    const idle = (again = false) => {
      quality.parentElement!.hidden = false;
      status.textContent = again ? 'You are Premium now. Make the video again to leave the watermark out.' : info();
      actions.replaceChildren(button('Close', close), ...(isPremium() ? [] : [button('Remove watermark', remove)]), button('Make video', run, 'primary'));
    };
    idle();
    root.append(overlay);
    busy = true;
  }

  // ----- panels -----
  function addPanel() {
    const out: HTMLElement[] = [chips([['people', 'Characters'], ['things', 'Things'], ['words', 'Words & stickers']], adding, (v) => { adding = v; renderPanel(); })];
    const strip = h('div', { className: 'strip' });
    const person = (c: Character) => add({ kind: 'person', name: c.name, look: structuredClone(c.look) });
    if (adding === 'people') {
      strip.append(h('button', { type: 'button', className: 'thumb all', ariaLabel: 'All / create', onclick: () => gallery(person) }, h('span', {}, '🔍'), 'All / create'));
      for (const c of [...myCharacters(), ...LIBRARY].slice(0, 12)) strip.append(thumbButton(c.name, (x) => portrait(x.canvas, c.look), () => person(c)));
    } else if (adding === 'things') {
      strip.append(h('button', { type: 'button', className: 'thumb all', ariaLabel: 'My picture', onclick: () => pickFile('image/*', (f) => addPicture(f, false)) }, h('span', {}, '📷'), 'My picture'));
      const picture = strip.firstElementChild!;
      const thing = (prop: string) => thumbButton(thingName(prop), (c) => {
        const item: Actor = { id: '', kind: 'prop', name: '', prop, keys: [{ t: 0, x: 0, y: 0, scale: 1, rot: 0, pose: 'stand', flip: false }] };
        const [l, t, r, b] = bounds(item), s = Math.min(68 / (r - l), 88 / (b - t));
        c.translate(36 - ((l + r) / 2) * s, 48 - ((t + b) / 2) * s); c.scale(s, s); drawActor(c, item, 0.4, 0);
      }, () => addThing(prop));
      const fill = () => strip.replaceChildren(picture, ...findThings(PROPS, wanted, group).map(thing));
      const groups = chips(GROUPS.map((g) => [g, g] as const), wanted ? '' : group, (v) => { group = v; wanted = ''; renderPanel(); });
      const search = h('input', { type: 'search', className: 'find', placeholder: '🔍 Search', value: wanted, ariaLabel: 'Search things' });
      search.oninput = () => { wanted = search.value; fill(); };
      groups.prepend(search); // one row, so the pictures stay on screen
      strip.classList.add('small');
      fill();
      return [...out, groups, strip];
    } else {
      const names = [['💬', 'Speech'], ['💭', 'Thought'], ['📝', 'Caption'], ['🔤', 'Title'], ['❤️', 'Heart'], ['💥', 'Burst'], ['💧', 'Sweat'], ['💨', 'Speed'], ['❓', 'Question'], ['❗', 'Exclaim']];
      return [...out, h('div', { className: 'tiles five' }, ...GRAPHICS.map((g, i) => tile(names[i][0], names[i][1], () => addGraphic(g))))];
    }
    return [...out, strip];
  }
  function removeActor() {
    const id = selected;
    edit(() => {
      scene().actors = scene().actors.filter((x) => x.id !== id);
      scene().clips = scene().clips.filter((c) => c.actorId !== id);
      selected = undefined;
    });
  }
  function changeLook() {
    const a = actor()!;
    characterEditor({ id: `lib-${a.id}`, name: a.name, category: 'Mine', look: a.look! }, (saved) => {
      if (saved) edit(() => { const x = actor()!; x.look = structuredClone(saved.look); x.name = saved.name; });
    });
  }
  function orderList() {
    const list = scene().actors;
    if (!list.length) return h('p', {}, 'Nothing in this scene yet. Use Add.');
    return h('div', { className: 'form' }, ...list.map((a, i) => {
      const up = button('↑', () => edit(() => reorder(scene().actors, i, i + 1)), 'icon', 'Bring forward');
      const down = button('↓', () => edit(() => reorder(scene().actors, i, i - 1)), 'icon', 'Send backward');
      up.disabled = i === list.length - 1; down.disabled = i === 0;
      return h('div', { className: 'row layer' },
        button(a.text ? `${a.name}: ${a.text.slice(0, 14)}` : a.name, () => { selected = a.id; editing = a.kind === 'graphic' ? 'adjust' : 'action'; refresh(); }, a.id === selected ? 'on grow' : 'grow'),
        up, down,
        button(a.hidden ? '🙈' : '👁️', () => edit(() => { scene().actors[i].hidden = !a.hidden; }), 'icon', a.hidden ? 'Show' : 'Hide'),
        button(a.locked ? '🔒' : '🔓', () => edit(() => { scene().actors[i].locked = !a.locked; }), 'icon', a.locked ? 'Unlock' : 'Lock'));
    }).reverse());
  }
  function keyframes(a: Actor) {
    const k = sample(a, time);
    const removeKey = button('Delete keyframe', () => edit(() => { const x = actor()!; x.keys = x.keys.filter((key) => Math.abs(key.t - time) >= 0.05); }));
    removeKey.disabled = a.keys.length < 2 || !a.keys.some((key) => Math.abs(key.t - time) < 0.05);
    return [row(button('Add keyframe', () => edit(() => setKey(actor()!, time, {}))), removeKey),
      select('Movement to next keyframe', EASES, k.ease, (v) => {
        // Applies to the keyframe at or before the playhead.
        const x = actor()!, key = [...x.keys].reverse().find((key) => key.t <= time + 0.05) ?? x.keys[0];
        key.ease = v;
      }, ['steady', 'smooth', 'jump']),
      range('Turn', -180, 180, 5, Math.round(k.rot), (v) => setKey(actor()!, time, { rot: v }))];
  }
  function graphicControls(a: Actor) {
    const form = h('div', { className: 'form' });
    if (hasText(a.graphic)) {
      const text = h('input', { value: a.text ?? '', maxLength: 120 });
      text.onchange = () => edit(() => { actor()!.text = text.value; });
      form.append(field('Words', text));
    }
    if (a.graphic !== 'speech' && a.graphic !== 'thought') form.append(colour('Colour', a.color ?? '#ffffff', (v) => { actor()!.color = v; }));
    form.append(row(
      h('span', {}, `Shows ${(a.from ?? 0).toFixed(1)}s – ${(a.to ?? scene().duration).toFixed(1)}s`),
      button('Start here', () => edit(() => { const x = actor()!; x.from = time; if ((x.to ?? Infinity) < time) delete x.to; })),
      button('End here', () => edit(() => { const x = actor()!; x.to = time; if ((x.from ?? 0) > time) delete x.from; }))));
    return form;
  }
  function editPanel() {
    const a = actor();
    if (!a) return [h('p', {}, 'Tap something on the picture, or choose it here.'), orderList()];
    const k = sample(a, time);
    const change = (c: Parameters<typeof setKey>[2]) => edit(() => setKey(actor()!, time, c));
    const person = a.kind === 'person';
    const pages: (readonly [typeof editing, string])[] = person
      ? [['action', 'Actions'], ['face', 'Faces'], ['adjust', 'Adjust'], ['order', 'Layers']]
      : a.kind === 'graphic' ? [['adjust', 'Words'], ['order', 'Layers']] : [['action', 'Actions'], ['adjust', 'Adjust'], ['order', 'Layers']];
    const page = pages.some(([id]) => id === editing) ? editing : pages[0][0];
    const out: HTMLElement[] = [chips(pages, page, (v) => { editing = v; draw(); renderPanel(); })];
    if (page === 'order') return [...out, orderList()];
    if (page === 'action') {
      // People act; things move, spin or switch on.
      const poses = person ? POSES.filter((pose) => pose !== 'on') : THING_POSES;
      const label = (pose: string) => (pose === 'stand' ? (person ? 'idle' : 'still / off') : pose === 'on' ? 'on / open' : pose);
      return [...out, h('div', { className: 'options' }, ...poses.map((pose) => button(label(pose), () => change({ pose: pose as typeof k.pose }), k.pose === pose ? 'on' : '')))];
    }
    if (page === 'face') return [...out, h('div', { className: 'options' }, ...FACES.map((face) => button(face, () => change({ face }), k.face === face ? 'on' : '')))];
    const tools = h('div', { className: 'tiles five' },
      tile('➕', 'Bigger', () => change({ scale: Math.min(4, k.scale * 1.15) })),
      tile('➖', 'Smaller', () => change({ scale: Math.max(0.2, k.scale / 1.15) })),
      tile('🔄', 'Flip', () => change({ flip: !k.flip })),
      ...(person ? [tile('👕', 'Change look', changeLook)] : []),
      tile('🗑️', 'Remove', removeActor));
    out.push(tools);
    if (a.kind === 'graphic') out.push(graphicControls(a));
    const extra: HTMLElement[] = [];
    if (person) extra.push(
      check('Drag hands, feet and head', joints, (v) => { joints = v; draw(); }),
      range('Head tilt', -0.6, 0.6, 0.05, k.joints.head, (v) => setKey(actor()!, time, { joints: { ...k.joints, head: v } })),
      range('Body lean', -0.6, 0.6, 0.05, k.joints.lean, (v) => setKey(actor()!, time, { joints: { ...k.joints, lean: v } })),
      row(button('Mirror limbs', () => { const j = k.joints; change({ joints: { ...j, armL: j.armR, armR: j.armL, elbowL: j.elbowR, elbowR: j.elbowL, legL: j.legR, legR: j.legL, kneeL: j.kneeR, kneeR: j.kneeL, head: -j.head, lean: -j.lean } }); }),
        button('Reset pose', () => change({ joints: noJoints(), pose: 'stand', face: 'neutral' }))));
    out.push(more(person ? 'More: posing and keyframes' : 'More: keyframes and turning', ...extra, ...keyframes(a)));
    return out;
  }
  function cameraPanel() {
    const { w, h: ht } = size(project), s = scene();
    const cam = sampleCamera(s, time, w, ht);
    const move = (zoom: number) => setCameraKey(scene(), time, {
      zoom, x: clamp(cam.x, w / 2 / zoom, w - w / 2 / zoom), y: clamp(cam.y, ht / 2 / zoom, ht - ht / 2 / zoom),
    }, w, ht);
    return [h('div', { className: 'form' },
      h('p', {}, 'Drag the picture to move the camera. Pinch to zoom.'),
      range('Zoom', 1, 4, 0.1, cam.zoom, move),
      check('Shake', s.shake, (v) => edit(() => { scene().shake = v; })),
      row(button('Reset camera', () => edit(() => { scene().camera = []; }))))];
  }
  function soundPanel() {
    const s = scene(), who = speaker();
    const rec = button(recording ? '■ Stop recording' : '● Record voice', record, recording ? 'danger big' : 'primary big');
    const form = h('div', { className: 'form' }, rec,
      h('p', {}, `${who ? `${who.name} speaks` : 'Narrator speaks (tap a character to choose who)'} from ${time.toFixed(1)}s.`));
    if (recording) return [form];
    form.append(more('Add music or a sound',
      row(button('Import sound', () => pickFile('audio/*', (f) => addSound(f, f.name.slice(0, 24), 'voice'))),
        button('Import music', () => pickFile('audio/*', (f) => addSound(f, f.name.slice(0, 24), 'music')))),
      row(...Object.entries(SOUNDS).map(([name, sound]) => button(`+ ${name}`, () => addSound(sound.make(), name, sound.track))))));
    const people = s.actors.filter((a) => a.kind === 'person');
    for (const c of s.clips) {
      const set = (change: Partial<Clip>) => Object.assign(scene().clips.find((x) => x.id === c.id)!, change);
      const late = c.start + c.duration > s.duration + 0.05;
      const current = () => scene().clips.find((x) => x.id === c.id)!;
      const changer = [
        ...(c.track === 'voice' ? [h('div', { className: 'chips voices' }, ...(Object.keys(VOICES) as VoiceId[]).map((id) =>
          button(VOICES[id].label, () => { edit(() => set({ voice: id })); listen(current()); }, (c.voice ?? 'normal') === id ? 'on' : '')))] : []),
        range('Pitch', -8, 8, 1, c.pitch ?? 0, (v) => { set({ pitch: v }); }),
        row(button('▶ Listen', () => listen(current())), button('■ Stop', stopListening)),
      ];
      form.append(more(`${c.name}${c.voice && c.voice !== 'normal' ? ` · ${VOICES[c.voice as VoiceId]?.label}` : ''} · ${c.start.toFixed(1)}s · ${c.duration.toFixed(1)}s long${soundFor(c.media) ? '' : ' · file missing'}${late && c.track !== 'music' ? ' · cut off by scene end' : ''}`,
        ...changer,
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
          check('Mouth moves', c.lipSync, (v) => edit(() => set({ lipSync: v })))] : []), c.id));
    }
    return [form];
  }
  function scenePanel() {
    const s = scene();
    const out: HTMLElement[] = [chips([['background', 'Background'], ['settings', 'This scene']], sceneTab, (v) => { sceneTab = v; renderPanel(); })];
    const { w, h: ht } = size(project);
    if (sceneTab === 'background') {
      const strip = h('div', { className: 'strip' },
        h('button', { type: 'button', className: 'thumb all', ariaLabel: 'My picture', onclick: () => pickFile('image/*', (f) => addPicture(f, true)) }, h('span', {}, '📷'), 'My picture'));
      for (const id of BACKGROUNDS) strip.append(thumbButton(id, (c) => { c.scale(72 / w, 96 / ht); drawBackground(c, id, w, ht); }, () => edit(() => { scene().background = id; }), id === s.background));
      out.push(strip);
      if (s.background.startsWith('image:')) out.push(select('Picture', ['fill', 'fit'] as const, s.fit, (v) => { scene().fit = v; }, ['fill (crops)', 'fit (shows all)']));
      return out;
    }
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
    const lengths = ['3', '5', '8', '10', '15', '20', '30', '60'];
    out.push(h('div', { className: 'form' },
      select('Seconds', lengths.includes(String(s.duration)) ? lengths : [...lengths, String(s.duration)], String(s.duration), (v) => {
        scene().duration = Number(v); time = Math.min(time, scene().duration);
      }),
      select('Comes in with', TRANSITIONS, s.transition, (v) => { scene().transition = v; }),
      row(button('Duplicate scene', () => edit(() => { project.scenes.splice(index + 1, 0, copyScene(scene())); index++; selected = undefined; })), remove),
      more('More', field('Scene name', name), row(left, right),
        row(button('‹ Step back', () => stepFrame(-0.1)), button('Step forward ›', () => stepFrame(0.1))),
        check('Loop this scene when playing', loop, (v) => { stop(); loop = v; }),
        check('Safe-area guides', safe, (v) => { safe = v; draw(); }))));
    return out;
  }

  const panels: Record<Section, () => HTMLElement[]> = { add: addPanel, edit: editPanel, face: facePanel, sound: soundPanel, camera: cameraPanel, scene: scenePanel };
  let shown: Section | undefined;
  function renderPanel() {
    tabs.replaceChildren(...SECTIONS.map(([id, icon, label]) => tile(icon, label, () => {
      section = id;
      // The face page needs a character; take the first one if none is chosen.
      if (id === 'face' && actor()?.kind !== 'person') selected = scene().actors.find((a) => a.kind === 'person' && !a.hidden)?.id ?? scene().actors.find((a) => a.kind === 'person')?.id;
      draw(); timeline(); renderPanel();
    }, section === id ? 'on' : '')));
    drawFaceView();
    const top = shown === section ? panel.scrollTop : 0;
    shown = section;
    panel.replaceChildren(...panels[section]());
    // The face controls need the room the scene strip takes.
    root.querySelector('.editor')?.classList.toggle('facing', section === 'face');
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
    stop(); stopListening(); closed = true; release();
    unloadModel();
    document.removeEventListener('visibilitychange', onHide);
    await saving; exit();
  }
  const release = onBack(leave);
  /** Leaves for the full-screen chat about this video; coming back returns here. */
  async function toChat() {
    if (recording || busy) return;
    stop(); stopListening(); closed = true; release();
    document.removeEventListener('visibilitychange', onHide);
    await saving;
    chatStudio({ project, back: () => editor(project, exit) });
  }

  // Wide videos are edited sideways, shorts and square videos upright.
  const wide = project.format === '16:9';
  orient(wide ? 'landscape' : 'portrait');
  shape();
  root.replaceChildren(h('div', { className: wide ? 'editor wide' : 'editor' },
    h('header', {}, button('‹', leave, 'icon', 'Back'), saved,
      button('↶', () => { if (!recording) restore(history.undo(project)); }, 'icon', 'Undo'),
      button('↷', () => { if (!recording) restore(history.redo(project)); }, 'icon', 'Redo'),
      button('✨', askAi, 'icon', 'AI helper'),
      button('Export', () => { if (!recording) startExport(); }, 'primary')),
    h('div', { className: 'stagewrap' }, canvas, closeUp),
    h('div', { className: 'side' },
      h('div', { className: 'timeline' }, playButton, h('div', { className: 'track' }, slider, marks), clock, button('⛶', preview, 'icon', 'Preview')),
      scenes, panel, tabs),
    ...(wide ? [h('div', { className: 'rotate' }, h('span', {}, '📱↻'), h('p', {}, 'Turn your phone sideways to edit this landscape video.'), button('Back', leave))] : [])));
  refresh();
  if (opts.exportNow) startExport();
  prepare(project).then(() => { if (!closed) refresh(); });
}

