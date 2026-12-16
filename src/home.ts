import { FORMATS, newProject, newScene, setCameraKey, setKey, size, totalDuration, uid, type Actor, type Format, type Project } from './model.ts';
import { renderScene } from './draw.ts';
import { prepare } from './audio.ts';
import { deleteProject, listProjects, saveProject } from './store.ts';
import { LIBRARY, myCharacters } from './characters.ts';
import { characterEditor, gallery, portrait } from './studio.ts';
import { editor } from './editor.ts';
import { chatStudio } from './ai/chat.ts';
import { avatar, settings } from './settings.ts';
import { loadProfile } from './profile.ts';
import { banner } from './ads.ts';
import { isPremium } from './premium.ts';
import { upgradeSheet } from './upgrade.ts';
import { button, h, orient, root, sheet, tile } from './ui.ts';

const SHAPES: Record<Format, [string, string]> = { '9:16': ['📱', 'Short video'], '16:9': ['🖥️', 'Landscape video'], '1:1': ['🔲', 'Square video'] };

export async function home() {
  orient(null);
  const projects = await listProjects();
  const open = (p: Project) => editor(p, home);
  const list = h('div', { className: 'list' });
  for (const p of projects) {
    const { w, h: ht } = size(p);
    const thumb = h('canvas', { width: Math.round((w / Math.max(w, ht)) * 160), height: Math.round((ht / Math.max(w, ht)) * 160) });
    const paint = () => renderScene(thumb.getContext('2d')!, p, p.scenes[0], 0, () => 0);
    paint(); prepare(p).then(paint);
    const count = p.scenes.length;
    const options = () => {
      const act = (fn: () => Promise<unknown>) => async () => { close(); await fn(); home(); };
      const close = sheet(p.name,
        button('💬 Continue in AI chat', () => { close(); chatStudio({ project: p, back: home }); }, 'big'),
        button('✍️ Rename', act(async () => { const name = prompt('New name', p.name)?.trim(); if (name) await saveProject({ ...p, name: name.slice(0, 40) }); }), 'big'),
        button('📄 Copy', act(() => saveProject({ ...structuredClone(p), id: uid(), name: `${p.name} copy` })), 'big'),
        button('🗑️ Delete', act(async () => { if (confirm(`Delete "${p.name}"?`)) await deleteProject(p); }), 'big danger'));
    };
    list.append(h('div', { className: 'card' },
      h('button', { type: 'button', className: 'open', ariaLabel: `Open ${p.name}`, onclick: () => open(p) },
        h('span', { className: 'thumbbox' }, thumb),
        h('span', { className: 'grow' }, h('strong', {}, p.name),
          h('small', {}, `${SHAPES[p.format][1]} · ${count} scene${count > 1 ? 's' : ''} · ${totalDuration(p)}s`),
          h('small', {}, new Date(p.updated).toLocaleDateString()))),
      button('⋯', options, 'icon', `Options for ${p.name}`)));
  }
  if (!projects.length) list.append(h('p', {}, 'No videos yet. Choose a shape above to make your first one.'));

  const recent = myCharacters().slice(0, 6);
  root.replaceChildren(h('div', { className: 'home' },
    h('div', { className: 'title' }, h('h1', { className: 'grow' }, '🎬 ToonMaker AI'), button('⚙️', () => settings(home), 'icon', 'Settings'),
      h('button', { type: 'button', className: 'icon me', ariaLabel: 'My profile', onclick: () => settings(home) }, avatar(loadProfile()))),
    button('💬 Make a video by chatting with AI', () => chatStudio({ back: home }), 'big chatstart', 'Make a video by chatting with AI'),
    h('h3', {}, 'Make a new video'),
    h('div', { className: 'tiles' }, ...(Object.keys(FORMATS) as Format[]).map((f) => tile(SHAPES[f][0], SHAPES[f][1], () => wizard(f, projects.length + 1)))),
    button('🧑‍🎨 Characters: choose, change or create', () => gallery(undefined, home), 'primary big', 'Characters: choose, change or create'),
    ...(recent.length ? [h('h3', {}, 'Recent characters'), h('div', { className: 'strip' }, ...recent.map((c) => {
      const canvas = h('canvas', { width: 72, height: 120 });
      portrait(canvas, c.look);
      return h('button', { type: 'button', className: 'thumb', onclick: () => characterEditor(c, () => home()) }, canvas, c.name);
    }))] : []),
    h('h3', {}, 'My videos'), list,
    ...(isPremium() ? [] : [button('⭐ Go Premium: no ads, no watermark', () => upgradeSheet(home), 'big', 'Go Premium')]),
    h('p', { className: 'note' }, `${LIBRARY.length} ready-made characters. Your cartoons stay on this phone and it works offline. No account needed. ${isPremium() ? 'Premium: no ads, no watermark.' : 'Free: shows ads, and exported videos carry the ToonMaker watermark.'}`)));
  banner('home');
}

function wizard(format: Format, n: number) {
  const name = h('input', { value: `Video ${n}`, maxLength: 40 });
  const fps = h('select', {}, h('option', { value: '30' }, '30 frames a second'), h('option', { value: '24' }, '24 frames a second'));
  const create = async (sample: boolean) => {
    const p = newProject(name.value.trim() || `Video ${n}`, format, Number(fps.value) as 24 | 30);
    if (sample) sampleStory(p);
    await saveProject(p); close(); editor(p, home);
  };
  const close = sheet(`New ${SHAPES[format][1].toLowerCase()}`,
    h('p', {}, format === '16:9' ? 'You will edit with the phone sideways.' : 'You will edit with the phone upright.'),
    h('label', {}, 'Name', name), h('label', {}, 'Smoothness', fps),
    button('Start blank', () => create(false), 'primary big'), button('Start with a sample story', () => create(true), 'big'));
}

/** An editable two-scene example that shows speech bubbles, poses, camera and transitions. */
function sampleStory(p: Project) {
  const { w, h: ht } = size(p);
  const y = ht * 0.86, scale = Math.min(1, ht / 850);
  const person = (name: string, x: number, extra: Partial<Actor['keys'][number]>): Actor => ({
    id: uid(), kind: 'person', name, look: { ...LIBRARY.find((c) => c.name === name)!.look },
    keys: [{ t: 0, x: w * x, y, scale, rot: 0, pose: 'stand', flip: false, ...extra }],
  });
  const bubble = (text: string, x: number, from: number, to: number): Actor => ({
    id: uid(), kind: 'graphic', graphic: 'speech', name: 'speech', text, from, to,
    keys: [{ t: 0, x: w * x, y: y - 430 * scale - 150, scale: 0.9, rot: 0, pose: 'stand', flip: x > 0.5 }],
  });
  const first = p.scenes[0];
  first.duration = 6;
  const ravi = person('Ravi', -0.1, { pose: 'walk', face: 'happy' }), meena = person('Meena', 0.72, { face: 'happy' });
  setKey(ravi, 2.5, { x: w * 0.28, pose: 'wave' });
  first.actors = [ravi, meena, bubble('Hi Meena! Want to make a cartoon?', 0.33, 2.6, 4.3), bubble('Yes! Let us start.', 0.67, 4.4, 6)];
  const second = newScene('Scene 2', 'beach');
  second.duration = 5; second.transition = 'fade';
  second.actors = [person('Sam', 0.35, { pose: 'cheer', face: 'laughing' }), person('Anu', 0.68, { pose: 'jump', face: 'happy' }), {
    id: uid(), kind: 'graphic', graphic: 'title', name: 'title', text: 'The End', from: 1,
    keys: [{ t: 0, x: w / 2, y: ht * 0.2, scale: 1, rot: 0, pose: 'stand', flip: false }],
  }];
  setCameraKey(second, 0, { zoom: 1 }, w, ht);
  setCameraKey(second, 4, { zoom: 1.2, y: ht * 0.55 }, w, ht);
  p.scenes.push(second);
}
