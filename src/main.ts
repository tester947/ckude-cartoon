import './style.css';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { W, H, POSES, History, newProject, sample, setKey, snap, uid, type Actor, type Project } from './model.ts';
import { BACKGROUNDS, PRESETS, PROPS, drawActor, drawBackground, hit, render } from './draw.ts';
import { audio, mouthAt, playVoices, prepare, startRecording } from './audio.ts';
import { deleteProject, listProjects, saveProject, saveVoice } from './store.ts';
import { exportVideo, shareVideo } from './video.ts';

const root = document.querySelector<HTMLDivElement>('#app')!;

type Child = Node | string;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: Child[]) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids);
  return el;
}
const button = (label: string, onclick: () => void, className = '') => h('button', { type: 'button', onclick, className }, label);

let back: (() => void) | null = null;
if (Capacitor.isNativePlatform()) App.addListener('backButton', () => (back ? back() : App.exitApp()));

// ---------- Home ----------
async function home() {
  back = null;
  const projects = await listProjects();
  const list = h('div', { className: 'list' });
  for (const p of projects) {
    const thumb = h('canvas', { width: 90, height: 160 });
    const c = thumb.getContext('2d')!;
    c.scale(90 / W, 160 / H); render(c, p, 0, () => 0);
    list.append(h('div', { className: 'card' }, thumb,
      h('div', { className: 'grow' }, h('strong', {}, p.name), h('small', {}, `${p.duration}s · ${p.actors.length} items`),
        h('div', { className: 'row' },
          button('Open', () => editor(p), 'primary'),
          button('Copy', async () => { await saveProject({ ...structuredClone(p), id: uid(), name: `${p.name} copy` }); home(); }),
          button('Delete', async () => { if (confirm(`Delete "${p.name}"?`)) { await deleteProject(p); home(); } })))));
  }
  if (!projects.length) list.append(h('p', {}, 'No cartoons yet. Tap “New cartoon” to start.'));
  root.replaceChildren(h('div', { className: 'home' },
    h('h1', {}, 'Cartoon Maker'),
    button('+ New cartoon', async () => {
      const p = newProject(`Cartoon ${projects.length + 1}`);
      await saveProject(p); editor(p);
    }, 'primary big'),
    list));
}

// ---------- Editor ----------
function editor(start: Project) {
  let project = start;
  let selected: string | undefined;
  let time = 0;
  let tab: 'cast' | 'style' | 'pose' | 'scene' | 'voice' = 'cast';
  let playing: (() => void) | null = null;
  let recording: (() => void) | null = null;
  let busy = false;
  let closed = false;
  const history = new History();

  const canvas = h('canvas', { id: 'stage', width: W, height: H });
  const ctx = canvas.getContext('2d')!;
  const panel = h('div', { className: 'panel' });
  const tabs = h('div', { className: 'tabs' });
  const slider = h('input', { type: 'range', min: '0', step: '0.1', ariaLabel: 'Time' });
  const marks = h('div', { className: 'marks' });
  const clock = h('span', { className: 'clock' });
  const playButton = button('▶', () => (playing ? stop() : play()), 'primary');
  playButton.ariaLabel = 'Play';

  const actor = () => project.actors.find((a) => a.id === selected);
  const draw = () => { if (!busy) render(ctx, project, time, (id, t) => mouthAt(project, id, t), playing ? undefined : selected); };

  let saving = Promise.resolve<unknown>(undefined);
  const save = () => (saving = saving.then(() => saveProject(project)).catch(() => alert('Could not save. Check the free space on your phone.')));

  function timeline() {
    slider.max = String(project.duration); slider.value = String(time);
    clock.textContent = `${time.toFixed(1)} / ${project.duration}s`;
    marks.replaceChildren(
      ...(actor()?.keys ?? []).map((k) => h('i', { className: 'key', style: `left:${(k.t / project.duration) * 100}%` })),
      ...project.voices.map((v) => h('i', { className: 'voice', style: `left:${(v.start / project.duration) * 100}%;width:${(Math.min(v.duration, project.duration - v.start) / project.duration) * 100}%` })));
  }
  function refresh() { draw(); timeline(); renderPanel(); }
  /** Every edit goes through here, so it can be undone and is saved. */
  function edit(change: () => void) { history.push(project); change(); save(); refresh(); }
  function restore(p: Project | null) {
    if (!p) return;
    stop(); project = p; time = Math.min(time, p.duration);
    save(); prepare(project).then(refresh);
  }

  async function play() {
    if (busy || recording) return;
    await audio().resume(); await prepare(project);
    if (closed || playing) return;
    if (time >= project.duration) time = 0;
    const from = time, began = audio().currentTime;
    const stopVoices = playVoices(project, from, audio().destination);
    let frame = 0;
    playing = () => { cancelAnimationFrame(frame); stopVoices(); };
    playButton.textContent = '■';
    const step = () => {
      time = Math.min(project.duration, from + audio().currentTime - began);
      draw(); timeline();
      if (time >= project.duration) stop();
      else frame = requestAnimationFrame(step);
    };
    step();
  }
  function stop() {
    if (!playing) return;
    playing(); playing = null; time = snap(time); playButton.textContent = '▶'; draw(); timeline();
  }

  // ----- touch: one finger moves, two fingers resize and turn -----
  const pointers = new Map<number, { x: number; y: number }>();
  let grab: { x: number; y: number; scale: number; rot: number; cx: number; cy: number; dist: number; angle: number } | null = null;
  let moved = false;
  const point = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  function regrab() {
    const a = actor();
    const [p, q] = [...pointers.values()];
    if (!a || !p) { grab = null; return; }
    const k = sample(a, time);
    grab = { x: k.x, y: k.y, scale: k.scale, rot: k.rot, cx: q ? (p.x + q.x) / 2 : p.x, cy: q ? (p.y + q.y) / 2 : p.y,
      dist: q ? Math.hypot(q.x - p.x, q.y - p.y) : 0, angle: q ? Math.atan2(q.y - p.y, q.x - p.x) : 0 };
  }
  canvas.onpointerdown = (e) => {
    if (busy || recording) return;
    stop();
    const at = point(e);
    if (!pointers.size) { selected = hit(project, time, at.x, at.y)?.id; moved = false; }
    pointers.set(e.pointerId, at);
    canvas.setPointerCapture(e.pointerId);
    regrab(); refresh();
  };
  canvas.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, point(e));
    const a = actor();
    if (!a || !grab) return;
    const [p, q] = [...pointers.values()];
    const cx = q ? (p.x + q.x) / 2 : p.x, cy = q ? (p.y + q.y) / 2 : p.y;
    if (!moved && !q && Math.hypot(cx - grab.cx, cy - grab.cy) < 8) return;
    if (!moved) { history.push(project); moved = true; }
    setKey(a, time, {
      x: grab.x + cx - grab.cx, y: grab.y + cy - grab.cy,
      scale: q && grab.dist ? Math.min(3, Math.max(0.2, grab.scale * (Math.hypot(q.x - p.x, q.y - p.y) / grab.dist))) : grab.scale,
      rot: q ? grab.rot + ((Math.atan2(q.y - p.y, q.x - p.x) - grab.angle) * 180) / Math.PI : grab.rot,
    });
    draw(); timeline();
  };
  canvas.onpointerup = canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size) regrab();
    else { grab = null; if (moved) { moved = false; save(); renderPanel(); } }
  };

  // ----- panels -----
  function thumbButton(label: string, paint: (c: CanvasRenderingContext2D) => void, onclick: () => void, on = false) {
    const t = h('canvas', { width: 72, height: 96 });
    paint(t.getContext('2d')!);
    return h('button', { type: 'button', className: on ? 'thumb on' : 'thumb', onclick }, t, label);
  }
  function add(a: Omit<Actor, 'id' | 'keys'>) {
    const n = project.actors.length;
    const item: Actor = { ...a, id: uid(), keys: [{ t: 0, x: [190, 530, 360][n % 3], y: 1080 - (Math.floor(n / 3) % 3) * 90, scale: 1, rot: 0, pose: 'stand', flip: false }] };
    edit(() => { project.actors.push(item); selected = item.id; });
  }
  function colour(label: string, key: 'skin' | 'hair' | 'shirt' | 'pants') {
    const input = h('input', { type: 'color', value: actor()!.look![key] });
    input.onchange = () => edit(() => { actor()!.look![key] = input.value; });
    return h('label', {}, label, input);
  }
  function select<T extends string>(label: string, options: readonly T[], value: T, apply: (v: T) => void) {
    const s = h('select', {}, ...options.map((o) => h('option', { value: o, selected: o === value }, o)));
    s.onchange = () => edit(() => apply(s.value as T));
    return h('label', {}, label, s);
  }

  async function record() {
    if (recording) return recording();
    const a = actor();
    if (!a || a.kind !== 'person') return;
    stop();
    if (time >= project.duration - 0.2) time = 0;
    let finish: Awaited<ReturnType<typeof startRecording>>;
    recording = () => {}; // blocks a second tap while the permission box is open
    try { await audio().resume(); await prepare(project); finish = await startRecording(); }
    catch { recording = null; alert('Microphone not available. Allow microphone access for this app.'); return; }
    const startAt = snap(time), limit = project.duration - startAt;
    let timer = 0;
    recording = async () => {
      recording = () => {};
      clearTimeout(timer);
      const { blob, duration } = await finish();
      recording = null;
      if (closed) return;
      const id = uid();
      try { await saveVoice(id, blob); }
      catch { alert('Could not save the recording.'); return renderPanel(); }
      history.push(project);
      project.voices.push({ id, actorId: a.id, start: startAt, duration: Math.min(duration, limit) });
      save(); await prepare(project); refresh();
    };
    timer = window.setTimeout(() => recording?.(), limit * 1000);
    if (closed) recording(); else renderPanel();
  }

  async function startExport() {
    stop();
    busy = true;
    let cancel = false;
    const out = h('canvas');
    const bar = h('progress', { max: 1, value: 0 });
    const status = h('p', {}, 'Making your video. Keep the app open.');
    const actions = h('div', { className: 'row' }, button('Cancel', () => (cancel = true)));
    const overlay = h('div', { className: 'overlay' }, out, status, bar, actions);
    root.append(overlay);
    const close = () => { overlay.remove(); busy = false; back = leave; refresh(); };
    back = () => { cancel = true; };
    const blob = await exportVideo(project, out, (f) => (bar.value = f), () => cancel).catch(() => null);
    back = close;
    bar.remove();
    status.textContent = blob ? `Ready: ${(blob.size / 1e6).toFixed(1)} MB` : 'Video was not finished.';
    actions.replaceChildren(button('Close', close));
    if (blob) actions.prepend(button('Save / Share', () => { shareVideo(blob, project.name).catch(() => { status.textContent = 'Saving or sharing did not finish. Try again.'; }); }, 'primary'));
  }

  function renderPanel() {
    tabs.replaceChildren(...(['cast', 'style', 'pose', 'scene', 'voice'] as const).map((id) =>
      button(id[0].toUpperCase() + id.slice(1), () => { tab = id; renderPanel(); }, tab === id ? 'on' : '')));
    const a = actor();
    const strip = h('div', { className: 'strip' });
    const form = h('div', { className: 'form' });

    if (tab === 'cast') {
      for (const p of PRESETS) strip.append(thumbButton(p.name, (c) => {
        c.translate(36, 92); c.scale(0.2, 0.2); drawActor(c, { id: '', kind: 'person', name: '', look: p.look, keys: [{ t: 0, x: 0, y: 0, scale: 1, rot: 0, pose: 'stand', flip: false }] }, 0, 0);
      }, () => add({ kind: 'person', name: p.name, look: { ...p.look } })));
      for (const prop of PROPS) strip.append(thumbButton(prop, (c) => {
        c.translate(36, 80); c.scale(0.18, 0.18); drawActor(c, { id: '', kind: 'prop', name: '', prop, keys: [{ t: 0, x: 0, y: 0, scale: 1, rot: 0, pose: 'stand', flip: false }] }, 0, 0);
      }, () => add({ kind: 'prop', name: prop, prop })));
      panel.replaceChildren(strip);
    } else if (tab === 'scene') {
      for (const id of BACKGROUNDS) strip.append(thumbButton(id, (c) => { c.scale(72 / W, 96 / H); drawBackground(c, id); }, () => edit(() => { project.background = id; }), id === project.background));
      const name = h('input', { value: project.name, maxLength: 40 });
      name.onchange = () => edit(() => { project.name = name.value.trim() || project.name; });
      form.append(h('label', {}, 'Name', name), select('Seconds', ['5', '10', '15', '20', '30', '60'], String(project.duration), (v) => {
        project.duration = Number(v);
        time = Math.min(time, project.duration);
      }));
      panel.replaceChildren(strip, form);
    } else if (tab === 'voice') {
      const rec = button(recording ? '■ Stop recording' : '● Record', record, recording ? 'danger big' : 'primary big');
      rec.disabled = !recording && a?.kind !== 'person';
      form.append(rec, h('p', {}, a?.kind === 'person' ? `${a.name} speaks from ${time.toFixed(1)}s.` : 'Tap a character on the stage first.'));
      for (const v of project.voices) form.append(h('div', { className: 'row' },
        h('span', { className: 'grow' }, `${project.actors.find((x) => x.id === v.actorId)?.name ?? '?'} · ${v.start.toFixed(1)}s · ${v.duration.toFixed(1)}s long`),
        button('Delete', () => edit(() => { project.voices = project.voices.filter((x) => x.id !== v.id); }))));
      panel.replaceChildren(form);
    } else if (!a) {
      panel.replaceChildren(h('p', {}, 'Add a character from Cast, or tap one on the stage.'));
    } else if (tab === 'style') {
      if (a.look) form.append(colour('Skin', 'skin'), colour('Hair', 'hair'), colour('Top', 'shirt'), colour('Bottom', 'pants'),
        select('Hair style', ['short', 'long', 'spiky', 'bun', 'bald'] as const, a.look.hairStyle, (v) => { actor()!.look!.hairStyle = v; }),
        select('Outfit', ['shirt', 'dress', 'hoodie'] as const, a.look.outfit, (v) => { actor()!.look!.outfit = v; }));
      else form.append(h('p', {}, 'Props have no colour options yet.'));
      panel.replaceChildren(form);
    } else {
      const k = sample(a, time);
      const change = (c: Parameters<typeof setKey>[2]) => edit(() => setKey(actor()!, time, c));
      if (a.kind === 'person') for (const pose of POSES) strip.append(button(pose, () => change({ pose }), k.pose === pose ? 'on' : ''));
      const removeKey = button('Delete keyframe', () => edit(() => { const x = actor()!; x.keys = x.keys.filter((key) => Math.abs(key.t - time) >= 0.05); }));
      removeKey.disabled = a.keys.length < 2 || !a.keys.some((key) => Math.abs(key.t - time) < 0.05);
      form.append(h('div', { className: 'row wrap' },
        button('Bigger', () => change({ scale: Math.min(3, k.scale * 1.15) })),
        button('Smaller', () => change({ scale: Math.max(0.2, k.scale / 1.15) })),
        button('Flip', () => change({ flip: !k.flip })),
        button('Add keyframe', () => change({})),
        removeKey,
        button(`Remove ${a.name}`, () => edit(() => {
          project.actors = project.actors.filter((x) => x.id !== a.id);
          project.voices = project.voices.filter((v) => v.actorId !== a.id);
          selected = undefined;
        }), 'danger')));
      panel.replaceChildren(strip, form);
    }
  }

  slider.oninput = () => { stop(); time = snap(Number(slider.value)); draw(); timeline(); };
  slider.onchange = () => renderPanel();

  const onHide = () => { if (document.hidden) { stop(); recording?.(); } };
  document.addEventListener('visibilitychange', onHide);
  async function leave() {
    if (recording) recording();
    stop(); closed = true;
    document.removeEventListener('visibilitychange', onHide);
    await saving; home();
  }
  back = leave;

  root.replaceChildren(h('div', { className: 'editor' },
    h('header', {}, button('‹ Back', leave), h('span', { className: 'grow' }),
      button('Undo', () => { if (!recording) restore(history.undo(project)); }),
      button('Redo', () => { if (!recording) restore(history.redo(project)); }),
      button('Export', () => { if (!recording) startExport(); }, 'primary')),
    h('div', { className: 'stagewrap' }, canvas),
    h('div', { className: 'timeline' }, playButton, h('div', { className: 'track' }, slider, marks), clock),
    panel, tabs));
  refresh();
  prepare(project).then(() => { if (!closed) draw(); });
}

home().catch(() => { root.textContent = 'Cartoon Maker could not open its storage on this device.'; });
