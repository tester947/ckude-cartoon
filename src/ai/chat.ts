/**
 * The chat-first studio: a whole screen for making and changing a video by chatting.
 * Each answer shows what will happen; nothing changes until "Make it". Every change can be undone here.
 */
import { newProject, size, totalDuration, type Format, type Project } from '../model.ts';
import { renderAt } from '../draw.ts';
import { audio, mouths, playSound, prepare } from '../audio.ts';
import { saveProject } from '../store.ts';
import { editor } from '../editor.ts';
import { banner } from '../ads.ts';
import { button, chips, h, onBack, orient, root, row, sheet } from '../ui.ts';
import { onPhone } from './engine.ts';
import { looksLikeStory } from './story.ts';
import { makeBrain, type Understood } from './brain.ts';
import { modelPanel, storyboard } from './panels.ts';

interface Said { from: 'me' | 'ai'; text: string }
const SHAPES: [Format, string][] = [['9:16', '📱 Short'], ['16:9', '🖥️ Landscape'], ['1:1', '🔲 Square']];
const STARTERS = [
  'Create a 1-minute funny cartoon about a tomato and brinjal becoming friends',
  'Make a short cartoon about a rabbit going to school',
  'Create a story about a pink elephant who learns to dance',
];
const CHANGES = ['Make the characters happy', 'Add another scene at the beach', 'Add funny music', 'Pan the camera to the right'];

const read = (key: string): Said[] => { try { return JSON.parse(localStorage.getItem(key) ?? '[]'); } catch { return []; } };
const write = (key: string, said: Said[]) => { try { localStorage.setItem(key, JSON.stringify(said.slice(-60))); } catch { /* full */ } };

export function chatStudio(opts: { project?: Project; back: () => void }) {
  orient(null); banner(null);
  const brain = makeBrain();
  const busy = { working: false };
  let project = opts.project;
  let format: Format = project?.format ?? '9:16';
  let index = project ? project.scenes.length - 1 : 0; // the scene that changes go to
  const undo: Project[] = [];
  let closed = false;
  let stopPlaying: (() => void) | null = null;
  const key = () => `chat-${project?.id ?? 'new'}`;
  const said: Said[] = project ? read(key()) : [];

  const log = h('div', { className: 'log', role: 'log', ariaLive: 'polite' });
  const input = h('textarea', { rows: 2, maxLength: 600, ariaLabel: 'Message', placeholder: 'Describe a cartoon, or what to change…' });
  const whole = h('input', { type: 'checkbox' });
  // Audio: voices, music and sound effects. Captions: speech bubbles and titles. Both off makes an action-only cartoon.
  const toggle = (name: string) => {
    const box = h('input', { type: 'checkbox' });
    box.checked = localStorage.getItem(name) !== 'off';
    box.onchange = () => { try { localStorage.setItem(name, box.checked ? 'on' : 'off'); } catch { /* full */ } };
    return box;
  };
  const audioBox = toggle('chat-audio'), captionsBox = toggle('chat-captions');
  const options = () => ({ audio: audioBox.checked, captions: captionsBox.checked });
  const send = button('Send', () => ask(), 'primary', 'Send');
  const title = h('h2', { className: 'grow' }, project?.name ?? 'New cartoon');
  const editButton = button('✏️ Editor', () => toEditor(), '', 'Open in the editor');
  const sceneChips = h('div', { className: 'chips' });
  const hint = h('div', { className: 'examples' });
  const autoWhole = () => { whole.checked = !project || looksLikeStory(input.value); };
  input.oninput = autoWhole;
  input.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(); } };

  const scrollDown = () => log.lastElementChild?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  function bubble(from: Said['from'], ...kids: (Node | string)[]) {
    const b = h('div', { className: `bubble ${from === 'me' ? 'mine' : 'theirs'}` }, ...kids);
    log.append(b);
    scrollDown();
    return b;
  }
  function remember(from: Said['from'], text: string) {
    said.push({ from, text });
    if (project) write(key(), said);
  }

  // ----- the video, shown and played inside the chat -----
  function player(p: Project): HTMLElement {
    const { w, h: ht } = size(p);
    const canvas = h('canvas', { width: w, height: ht, className: 'film' });
    const c = canvas.getContext('2d')!;
    const paint = (T: number) => renderAt(c, p, T, (scene) => mouths(scene));
    const play = button('▶ Play', () => toggle(), 'primary');
    async function toggle() {
      if (stopPlaying) { stopPlaying(); return; }
      await audio().resume(); await prepare(p);
      if (closed) return;
      const end = totalDuration(p), began = audio().currentTime;
      const stopSound = playSound(p, 0, audio().destination, end);
      let frame = 0;
      stopPlaying = () => { cancelAnimationFrame(frame); stopSound(); stopPlaying = null; play.textContent = '▶ Play'; };
      play.textContent = '■ Stop';
      const step = () => {
        const T = audio().currentTime - began;
        if (T >= end) { paint(end); return stopPlaying?.(); }
        paint(T); frame = requestAnimationFrame(step);
      };
      step();
    }
    paint(0); prepare(p).then(() => paint(Math.min(1.5, totalDuration(p))));
    const card = h('div', { className: 'video' }, canvas,
      h('small', {}, `${p.scenes.length} scene${p.scenes.length > 1 ? 's' : ''} · ${totalDuration(p)}s`),
      row(play, button('✏️ Edit', () => toEditor()), button('⬇ Export', () => toEditor(true))));
    return card;
  }

  function scenesBar() {
    sceneChips.replaceChildren();
    if (!project || project.scenes.length < 2) return;
    sceneChips.append(h('span', {}, 'Changes go to:'),
      chips(project.scenes.map((s, i) => [String(i), `Scene ${i + 1}`] as const), String(index), (v) => { index = Number(v); scenesBar(); }));
  }
  function shapes() {
    const holder = h('div');
    const draw = () => holder.replaceChildren(chips(SHAPES, format, (v) => { if (!project) { format = v; draw(); } }));
    draw();
    return holder;
  }
  function suggestions() {
    const list = project ? CHANGES : STARTERS;
    hint.replaceChildren(...list.map((e) => button(e, () => { input.value = e; autoWhole(); input.focus(); }, 'example')));
  }

  // ----- asking -----
  async function ask() {
    const request = input.value.trim();
    if (!request || busy.working) return;
    stopPlaying?.();
    // Story requests go to the story planner even if the box was not ticked.
    const asStory = whole.checked || looksLikeStory(request);
    input.value = ''; autoWhole();
    bubble('me', request); remember('me', request);
    const status = h('p', { className: 'working' }, 'Thinking…');
    const answer = bubble('ai', status);
    busy.working = true; send.disabled = true;
    try {
      const target = project ?? newProject('New cartoon', format);
      const at = asStory ? Math.max(0, target.scenes.length - 1) : Math.min(index, target.scenes.length - 1);
      const made = asStory
        ? await brain.story(request, target, at, (m) => { status.textContent = m; scrollDown(); }, options())
        : await brain.edit(request, target, at, (m) => { status.textContent = m; scrollDown(); }, options());
      if (closed) return;
      if (!made.actions.length) {
        answer.replaceChildren(h('p', { className: 'bad' }, made.note || 'There was nothing to change. Try saying it another way.'));
        return remember('ai', made.note || 'There was nothing to change.');
      }
      offer(answer, made, target, at);
    } catch (e) {
      answer.replaceChildren(h('p', { className: 'bad' }, (e as Error).message));
    } finally {
      busy.working = false; send.disabled = false;
    }
  }

  /** Shows what will happen, with "Make it" and "No thanks". */
  function offer(answer: HTMLElement, made: Understood, target: Project, at: number) {
    const trial = brain.trial(target, { index: at }, made.actions);
    const board = storyboard(made);
    const removes = made.actions.some((a) => a.do === 'remove' || a.do === 'delete_scene');
    const make = button(removes ? 'Yes, make it (this removes things)' : made.story ? '🎬 Make the video' : 'Make it', async () => {
      make.disabled = true; no.disabled = true;
      const status = h('p', { className: 'working' }, 'Working…');
      answer.append(status);
      try {
        const { outcome, silent } = await brain.carryOut(target, { index: at }, made, onPhone, (m) => { status.textContent = m; }, options());
        if (closed) return;
        if (project) undo.push(project);
        const first = !project;
        project = outcome.project;
        index = Math.min(outcome.index, project.scenes.length - 1);
        await saveProject(project);
        if (first) write(key(), said); // the chat so far belongs to the new video
        title.textContent = project.name;
        editButton.disabled = false;
        status.remove(); choice.remove();
        answer.append(h('p', {}, made.story ? `Here is “${project.name}”.` : 'Done.'), ...(silent ? [h('p', { className: 'bad' }, `Without voice: ${silent}`)] : []));
        remember('ai', made.story ? `Made “${project.name}”: ${made.story.plan.scenes.length} scenes.` : `Done: ${trial.summary.join('; ')}`);
        showVideo(true);
        scenesBar(); suggestions(); autoWhole();
      } catch (e) {
        status.replaceWith(h('p', { className: 'bad' }, (e as Error).message));
        make.disabled = false; no.disabled = false;
      }
    }, removes ? 'danger' : 'primary');
    const no = button('No thanks', () => { answer.replaceChildren(h('p', {}, 'Okay, nothing changed.')); remember('ai', 'Nothing changed.'); });
    const choice = row(make, no);
    answer.replaceChildren(
      ...(board ? [board] : []),
      ...(made.story ? [] : [h('ol', {}, ...trial.summary.map((line) => h('li', {}, line)))]),
      ...(made.note ? [h('p', { className: 'bad' }, made.note)] : []),
      choice);
    scrollDown();
  }

  function showVideo(withUndo: boolean) {
    if (!project) return;
    const card = player(project);
    if (withUndo && undo.length) card.append(button('↶ Undo this change', async () => {
      const before = undo.pop();
      if (!before || busy.working) return;
      stopPlaying?.();
      project = before; index = Math.min(index, project.scenes.length - 1);
      await saveProject(project);
      title.textContent = project.name;
      bubble('ai', h('p', {}, 'Undone. This is the video now:'), player(project));
      remember('ai', 'Undone.');
      scenesBar();
    }));
    bubble('ai', card);
  }

  // ----- leaving -----
  async function toEditor(exportNow = false) {
    if (!project || busy.working) return;
    leave(false);
    editor(project, () => chatStudio({ project: project!, back: opts.back }), { exportNow });
  }
  function leave(goBack = true) {
    if (closed) return;
    closed = true; stopPlaying?.(); release();
    if (goBack) opts.back();
  }
  const release = onBack(() => { if (!busy.working) leave(); });

  const modelButton = button('🧠', () => {
    const box = h('div', { className: 'models' });
    const holder = h('div', { className: 'ai' }, box);
    sheet('AI model (works without internet)', holder);
    modelPanel(brain, box, () => holder.isConnected, busy);
  }, 'icon', 'AI model');

  editButton.disabled = !project;
  root.replaceChildren(h('div', { className: 'chat' },
    h('header', {}, button('‹', () => { if (!busy.working) leave(); }, 'icon', 'Back'), title, editButton, modelButton),
    log,
    h('div', { className: 'composer' }, sceneChips, hint,
      h('div', { className: 'row toggles' },
        h('label', {}, whole, 'Make a whole new cartoon'),
        h('label', { title: 'Voices, music and sound effects' }, audioBox, '🔊 Audio'),
        h('label', { title: 'Speech bubbles and titles' }, captionsBox, '💬 Captions')),
      h('div', { className: 'row' }, input, send))));

  // What was said before, then the video as it is now.
  for (const s of said) bubble(s.from, h('p', {}, s.text));
  if (project) showVideo(false);
  else {
    bubble('ai', h('p', {}, 'Hi! Tell me what cartoon to make, in English. I plan the story, choose or create the characters, write the lines and animate it. Then you can change anything by chatting.'),
      h('p', {}, 'Video shape:'), shapes());
    brain.refresh().then(() => {
      if (closed || brain.chosen()) return;
      bubble('ai', h('p', {}, onPhone
        ? 'Plain stories like “Ravi drives a bike to school” work right away. For free-form stories, download the AI model (Qwen3 0.6B, about 350 MB, once). After that everything works offline.'
        : 'Plain stories like “Ravi drives a bike to school” work here. Free-form stories need the AI model, which runs in the Android app.'),
      ...(onPhone ? [button('🧠 Get the AI model', () => modelButton.click(), 'primary')] : []));
    }).catch(() => {});
  }
  autoWhole(); scenesBar(); suggestions();
}
