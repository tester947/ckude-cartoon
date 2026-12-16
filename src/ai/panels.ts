/** Pieces of screen shared by the ✨ sheet and the full-screen chat. */
import { newProject } from '../model.ts';
import { portrait } from '../studio.ts';
import { button, h, more, row } from '../ui.ts';
import { localAi, onPhone } from './engine.ts';
import { MODELS } from './models.ts';
import { BENCH, PASS, scoreEdit } from './bench.ts';
import type { Brain, Understood } from './brain.ts';

const gb = (bytes: number) => `${(bytes / 1e9).toFixed(1)} GB`;

/** The plan of a whole cartoon: title, cast (new characters marked), scenes and lines. */
export function storyboard(made: Understood): HTMLElement | undefined {
  if (!made.story) return newCast(made);
  const { plan, scenes } = made.story;
  const total = plan.scenes.reduce((n, s) => n + s.seconds, 0);
  return h('div', { className: 'storyboard' },
    h('h3', {}, `${plan.title} · ${plan.scenes.length} scenes · about ${total}s`),
    h('p', {}, `Cast: ${plan.cast.join(', ')}${plan.music ? ` · Music: ${plan.music}` : ''}`),
    ...(made.created.length ? [newCast(made)!] : []),
    h('ol', {}, ...plan.scenes.map((p, i) => h('li', {}, h('b', {}, `${p.summary} `), h('small', {}, `(${p.background}, ${p.seconds}s)`),
      h('ul', {}, ...scenes[i].beats.filter((b) => b.say || b.action || (b.pose && b.pose !== 'stand'))
        .map((b) => h('li', {}, b.say ? `${b.who}: “${b.say}”` : `${b.who}: ${(b.action ?? b.pose)!.replace(/_/g, ' ')}`)))))));
}

/** Pictures of the characters made for this request. */
function newCast(made: Understood): HTMLElement | undefined {
  if (!made.created.length) return undefined;
  return h('div', { className: 'newcast' }, h('p', {}, `New character${made.created.length > 1 ? 's' : ''}, made by the AI (kept in your characters when you apply):`),
    h('div', { className: 'strip' }, ...made.created.map((c) => {
      const canvas = h('canvas', { width: 72, height: 120 });
      portrait(canvas, c.look);
      return h('span', { className: 'thumb' }, canvas, c.name);
    })));
}

/**
 * Download, choose, delete and test models. `busy` stops a test while the helper is working;
 * `alive` says whether the panel is still on screen.
 */
export function modelPanel(brain: Brain, box: HTMLElement, alive: () => boolean, busy: { working: boolean }) {
  const mobileData = h('input', { type: 'checkbox' });
  const benchBox = h('div', { className: 'result' });
  let timer = 0;

  async function runBench() {
    if (busy.working || !brain.chosen()) return;
    busy.working = true;
    const started = Date.now();
    const edits = BENCH.filter((b) => b.task === 'edit'), stories = BENCH.filter((b) => b.task === 'story').slice(0, 2);
    const tell = (m: string) => benchBox.replaceChildren(h('p', {}, m));
    let valid = 0, right = 0, built = 0, answers = 0;
    const wrong: string[] = [];
    try {
      for (const [i, b] of edits.entries()) {
        if (!alive()) return;
        tell(`Request ${i + 1} of ${edits.length}: ${b.prompt}`);
        try {
          const { actions } = await brain.edit(b.prompt, newProject('test'), 0, () => {});
          answers++; valid++;
          if (scoreEdit(b.expect ?? [], actions)) right++; else wrong.push(b.prompt);
        } catch { answers++; wrong.push(b.prompt); }
      }
      for (const [i, b] of stories.entries()) {
        if (!alive()) return;
        const project = newProject('test');
        try {
          const made = await brain.story(b.prompt, project, 0, (m) => tell(`Story ${i + 1} of ${stories.length}: ${m}`));
          brain.trial(project, { index: 0 }, made.actions);
          built++;
        } catch (e) { wrong.push(`${b.prompt} (${(e as Error).message})`); }
      }
      const seconds = Math.round((Date.now() - started) / 1000);
      benchBox.replaceChildren(
        h('p', { className: right / edits.length >= PASS ? '' : 'bad' }, `${brain.chosen()!.name}: ${right} of ${edits.length} requests right (${valid} usable), ${built} of ${stories.length} stories built. ${seconds}s in all, about ${Math.round(seconds / Math.max(1, answers))}s a request. Pass mark: ${Math.ceil(PASS * edits.length)}.`),
        ...(wrong.length ? [more(`Not right (${wrong.length})`, h('ul', {}, ...wrong.map((w) => h('li', {}, w))))] : []));
    } finally {
      busy.working = false;
    }
  }

  async function draw() {
    if (!onPhone) return box.replaceChildren(h('p', {}, 'The model runs only in the Android app. Simple requests work here without it.'));
    clearTimeout(timer);
    const status = (await brain.refresh())!;
    const { download } = status;
    box.replaceChildren(
      h('p', {}, `Phone memory ${gb(status.ram)} · free space ${gb(status.free)}. Your words stay on this phone.`),
      ...MODELS.map((m) => {
        const size = status.installed[m.id];
        const line = h('div', { className: 'model' }, h('b', {}, m.name), h('small', {}, m.note));
        if (size) {
          line.append(row(brain.chosen()?.id === m.id ? h('span', {}, '✓ In use') : button('Use', () => { brain.choose(m.id); draw(); }),
            button(`Delete (${gb(size)})`, async () => { if (confirm(`Delete ${m.name} from this phone?`)) { await localAi.remove({ id: m.id }); draw(); } }, 'danger')));
        } else if (download.id === m.id) {
          const done = download.total && download.total > 0 ? download.received! / download.total : 0;
          line.append(h('progress', { max: 1, value: done }),
            h('small', {}, download.state === 'checking' ? 'Checking the file…' : download.state === 'waiting' ? 'Waiting for Wi-Fi…' : `Downloading ${Math.floor(done * 100)}%`),
            button('Stop download', async () => { await localAi.cancel(); draw(); }));
        } else if (m.url) {
          line.append(button('Download', async () => {
            if (status.free < m.size + 5e8) return alert(`Free at least ${gb(m.size + 5e8)} of space first.`);
            if (status.ram < m.minRam && !confirm('This phone has little memory for this model. Download anyway?')) return;
            await localAi.download({ id: m.id, url: m.url!, sha256: m.sha256!, mobileData: mobileData.checked }).catch((e) => alert(e.message));
            draw();
          }, 'primary'));
        } else {
          line.append(button('Choose file…', async () => {
            try { await localAi.importModel(); brain.choose(m.id); } catch (e) { alert((e as Error).message); }
            draw();
          }));
        }
        return line;
      }),
      h('label', {}, mobileData, 'Allow download on mobile data'),
      ...(download.error ? [h('p', { className: 'bad' }, download.error)] : []),
      ...(brain.chosen() ? [button(`Test ${brain.chosen()!.name} on this phone (${BENCH.filter((b) => b.task === 'edit').length} requests, 2 stories, about 10 minutes)`, () => runBench().catch((e) => benchBox.replaceChildren(h('p', { className: 'bad' }, (e as Error).message)))), benchBox] : []));
    if (download.state) timer = window.setTimeout(() => { if (alive()) draw().catch(() => {}); }, 1500);
  }
  draw().catch(() => box.replaceChildren(h('p', {}, 'The AI part of the app could not be reached.')));
  return { redraw: draw };
}
