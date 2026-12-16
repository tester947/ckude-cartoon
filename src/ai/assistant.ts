/** "Tell me what to do": shows what will change, and changes it only after the user agrees. */
import { newClip, newProject, snap, uid, type Project } from '../model.ts';
import { LIBRARY, myCharacters } from '../characters.ts';
import { SOUNDS } from '../sounds.ts';
import { decode } from '../audio.ts';
import { saveMedia } from '../store.ts';
import { button, h, more, row, sheet } from '../ui.ts';
import type { Action } from './actions.ts';
import { applyActions, type Outcome } from './apply.ts';
import { understand } from './rules.ts';
import { readReply, systemPrompt, userPrompt } from './prompt.ts';
import { localAi, onPhone, speak, type Status } from './engine.ts';
import { MODELS } from './models.ts';
import { BENCH, PASS, scoreEdit } from './bench.ts';
import { askedLength, compileStory, looksLikeStory, planPrompt, readPlan, readScene, scenePrompt, type Plan, type SceneBeats } from './story.ts';

export interface Host {
  project: () => Project;
  index: () => number;
  selected: () => string | undefined;
  /** Takes the changed project as one step that Undo can reverse. */
  commit: (outcome: Outcome) => Promise<void>;
}

const EXAMPLES = [
  'Add a rabbit in a garden, make it jump three times and look happy',
  'Add Anu at school, Anu says "Good morning"',
  'Create a 1-minute funny cartoon about a tomato and brinjal becoming friends',
];
const remember = (key: string, value?: string) => {
  try { if (value !== undefined) localStorage.setItem(key, value); return localStorage.getItem(key); } catch { return null; }
};
const gb = (bytes: number) => `${(bytes / 1e9).toFixed(1)} GB`;

export function assistant(host: Host) {
  let status: Status | undefined;
  let working = false;
  let timer = 0;
  const characters = [...myCharacters(), ...LIBRARY];
  const input = h('textarea', { rows: 3, maxLength: 600, ariaLabel: 'What should happen?', placeholder: 'Type in English what should happen…', value: remember('ai-request') ?? '' });
  const result = h('div', { className: 'result' });
  const voice = h('input', { type: 'checkbox', checked: remember('ai-voice') !== 'off' });
  voice.onchange = () => remember('ai-voice', voice.checked ? 'on' : 'off');
  const mobileData = h('input', { type: 'checkbox' });
  const modelBox = h('div', { className: 'models' });
  const go = button('Show the changes', () => ask(), 'primary big');
  // A whole cartoon is planned scene by scene; ticked by itself when the words sound like a story.
  const story = h('input', { type: 'checkbox', checked: looksLikeStory(input.value) });
  input.oninput = () => { story.checked = looksLikeStory(input.value); };

  const box = h('div', { className: 'ai' }, input,
    h('div', { className: 'examples' }, ...EXAMPLES.map((e) => button(e, () => { input.value = e; story.checked = looksLikeStory(e); }, 'example'))),
    h('label', {}, story, 'Make a whole cartoon (several scenes)'),
    go, result,
    ...(onPhone ? [h('label', {}, voice, 'Speak the lines aloud in the video')] : []),
    more('AI model (works without internet)', modelBox));
  sheet('✨ AI helper', box);
  const open = () => box.isConnected;

  const say = (message: string, kind = '') => result.replaceChildren(h('p', { className: kind }, message));
  const usable = () => MODELS.filter((m) => status?.installed[m.id]);
  const chosen = () => usable().find((m) => m.id === remember('ai-model')) ?? usable()[0];

  /** Asks the model, giving it one chance to correct an answer that cannot be used. */
  async function generate<T>(system: string, first: string, read: (reply: string) => { value?: T; errors: string[] }): Promise<T> {
    const model = chosen()!;
    let prompt = first, problem = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      const { text } = await localAi.generate({ id: model.id, system, prompt, maxTokens: model.maxTokens });
      const { value, errors } = read(text);
      if (value !== undefined && !errors.length) return value;
      problem = errors.join(' ');
      prompt = `${first}\nYour last answer was wrong: ${problem} Reply again with only the JSON.`;
    }
    throw new Error(`The model's answer could not be used. ${problem} Try saying it more simply.`);
  }

  const fromModel = (request: string, names: string[], project = host.project(), index = host.index()) =>
    generate(systemPrompt(names, request, chosen()!.small), userPrompt(request, project, index), (reply) => {
      const { actions, errors } = readReply(reply);
      return { value: actions, errors };
    });

  /** Plans the cartoon, then writes each scene, showing progress. */
  async function makeStory(request: string, project = host.project(), index = host.index(), tell = say): Promise<{ actions: Action[]; board: HTMLElement }> {
    tell('Planning the story on your phone… the first time can take a minute.');
    const ask = planPrompt(request, characters.map((c) => c.name));
    const plan: Plan = await generate(ask.system, ask.prompt, (reply) => {
      const { plan, errors } = readPlan(reply, characters, askedLength(request));
      return { value: plan, errors };
    });
    const scenes: SceneBeats[] = [];
    for (let i = 0; i < plan.scenes.length; i++) {
      if (!open()) throw new Error('Stopped.');
      tell(`Writing scene ${i + 1} of ${plan.scenes.length}: ${plan.scenes[i].summary}`);
      const s = scenePrompt(plan, i);
      scenes.push(await generate(s.system, s.prompt, (reply) => {
        const { scene, errors } = readScene(reply, plan, characters);
        return { value: scene, errors };
      }));
    }
    const current = project.scenes[index];
    const actions = compileStory(plan, scenes, current.actors.length === 0);
    const total = plan.scenes.reduce((n, s) => n + s.seconds, 0);
    const board = h('div', { className: 'storyboard' },
      h('h3', {}, `${plan.title} · ${plan.scenes.length} scenes · about ${total}s`),
      h('p', {}, `Cast: ${plan.cast.join(', ')}${plan.music ? ` · Music: ${plan.music}` : ''}`),
      h('ol', {}, ...plan.scenes.map((p, i) => h('li', {}, h('b', {}, `${p.summary} `), h('small', {}, `(${p.background}, ${p.seconds}s)`),
        h('ul', {}, ...scenes[i].beats.filter((b) => b.say).map((b) => h('li', {}, `${b.who}: “${b.say}”`)))))));
    return { actions, board };
  }

  async function ask() {
    const request = input.value.trim();
    if (!request || working) return;
    remember('ai-request', request);
    working = true; go.disabled = true;
    try {
      if (story.checked) {
        if (onPhone) status = await localAi.status();
        if (!chosen()) return say(onPhone ? 'A whole cartoon needs the AI model. Download it below (Qwen3 0.6B is the small one).' : 'A whole cartoon needs the AI model, which runs only in the Android app.', 'bad');
        const made = await makeStory(request);
        if (open()) preview(made.actions, '', made.board);
        return;
      }
      const scene = host.project().scenes[host.index()];
      const names = characters.map((c) => c.name);
      const simple = understand(request, names, scene.actors.filter((a) => a.kind !== 'graphic').map((a) => a.name));
      let actions = simple.actions, note = '';
      if (simple.unknown.length) {
        if (onPhone) status = await localAi.status();
        if (chosen()) {
          say('Thinking on your phone… the first time can take a minute.');
          actions = await fromModel(request, names);
        } else {
          note = `Not understood: “${simple.unknown.join('”, “')}”. ${onPhone ? 'Download the AI model below for free-form requests.' : 'Free-form requests need the AI model, which runs only in the Android app.'}`;
        }
      }
      if (!open()) return;
      if (!actions.length) return say(note || 'There was nothing to change.', 'bad');
      preview(actions, note);
    } catch (e) {
      if (open()) say((e as Error).message, 'bad');
    } finally {
      working = false; go.disabled = false;
    }
  }

  function preview(actions: Action[], note: string, board?: HTMLElement) {
    const at = () => ({ index: host.index(), selected: host.selected() });
    const trial = applyActions(host.project(), at(), actions, characters);
    const removes = actions.some((a) => a.do === 'remove' || a.do === 'delete_scene');
    const apply = button(removes ? 'Yes, apply (this removes things)' : 'Apply', async () => {
      apply.disabled = true;
      try { await carryOut(actions); }
      catch (e) { say((e as Error).message, 'bad'); }
    }, removes ? 'danger big' : 'primary big');
    const steps = h('ol', {}, ...trial.summary.map((line) => h('li', {}, line)));
    result.replaceChildren(
      ...(board ? [board, more(`All ${trial.summary.length} steps`, steps)] : [steps]),
      ...(note ? [h('p', { className: 'bad' }, note)] : []),
      row(apply, button('Cancel', () => result.replaceChildren())));
    result.scrollIntoView({ block: 'nearest' });
  }

  /** Makes voices first, so each bubble lasts as long as its line. */
  async function carryOut(actions: Action[]) {
    const at = { index: host.index(), selected: host.selected() };
    const voices = new Map<string, { id: string; seconds: number }>();
    let silent = '';
    const lines = applyActions(host.project(), at, actions, characters).speech.map((s) => s.text);
    if (onPhone && voice.checked && lines.length) {
      say('Making the voices…');
      for (const text of new Set(lines)) {
        try {
          const blob = await speak(text), seconds = (await decode(blob)).duration, id = uid();
          await saveMedia(id, blob);
          voices.set(text, { id, seconds });
        } catch (e) { silent = (e as Error).message; }
      }
    }
    if (!open()) return;
    const outcome = applyActions(host.project(), at, actions, characters, new Map([...voices].map(([text, v]) => [text, v.seconds])));
    const clip = async (sceneId: string, make: (limit: number) => ReturnType<typeof newClip>) => {
      const scene = outcome.project.scenes.find((s) => s.id === sceneId);
      if (scene) scene.clips.push(make(scene.duration));
    };
    for (const line of outcome.speech) {
      const v = voices.get(line.text);
      if (v) await clip(line.sceneId, (limit) => newClip(v.id, 'Voice', 'voice', line.start, snap(Math.min(v.seconds, limit - line.start)), line.actorId));
    }
    for (const effect of outcome.sounds) {
      const sound = SOUNDS[effect.name], id = uid();
      await saveMedia(id, sound.make());
      await clip(effect.sceneId, (limit) => newClip(id, effect.name, sound.track, effect.start,
        sound.track === 'music' ? limit - effect.start : sound.seconds, ''));
    }
    await host.commit(outcome);
    if (silent) return say(`Done, but without voice: ${silent}`, 'bad');
    box.closest('.sheetback')?.querySelector<HTMLButtonElement>('button[title="Close"]')?.click();
  }

  // ----- testing a model on this phone -----
  const benchBox = h('div', { className: 'result' });
  async function runBench() {
    if (working || !chosen()) return;
    working = true; go.disabled = true;
    const names = characters.map((c) => c.name), started = Date.now();
    const edits = BENCH.filter((b) => b.task === 'edit'), stories = BENCH.filter((b) => b.task === 'story').slice(0, 2);
    const tell = (m: string) => benchBox.replaceChildren(h('p', {}, m));
    let valid = 0, right = 0, built = 0, answers = 0;
    const wrong: string[] = [];
    try {
      for (const [i, b] of edits.entries()) {
        if (!open()) return;
        tell(`Request ${i + 1} of ${edits.length}: ${b.prompt}`);
        try {
          const actions = await fromModel(b.prompt, names, newProject('test'), 0);
          answers++; valid++;
          if (scoreEdit(b.expect ?? [], actions)) right++; else wrong.push(b.prompt);
        } catch { answers++; wrong.push(b.prompt); }
      }
      for (const [i, b] of stories.entries()) {
        if (!open()) return;
        const project = newProject('test');
        try {
          const { actions } = await makeStory(b.prompt, project, 0, (m) => tell(`Story ${i + 1} of ${stories.length}: ${m}`));
          applyActions(project, { index: 0 }, actions, characters);
          built++;
        } catch (e) { wrong.push(`${b.prompt} (${(e as Error).message})`); }
      }
      const seconds = Math.round((Date.now() - started) / 1000);
      status = await localAi.status();
      benchBox.replaceChildren(
        h('p', { className: right / edits.length >= PASS ? '' : 'bad' }, `${chosen()!.name}: ${right} of ${edits.length} requests right (${valid} usable), ${built} of ${stories.length} stories built. ${seconds}s in all, about ${Math.round(seconds / Math.max(1, answers))}s a request. Pass mark: ${Math.ceil(PASS * edits.length)}.`),
        ...(wrong.length ? [more(`Not right (${wrong.length})`, h('ul', {}, ...wrong.map((w) => h('li', {}, w))))] : []));
    } finally {
      working = false; go.disabled = false;
    }
  }

  // ----- the model file -----
  async function models() {
    if (!onPhone) return modelBox.replaceChildren(h('p', {}, 'The model runs only in the Android app. Simple requests work here without it.'));
    clearTimeout(timer);
    status = await localAi.status();
    const { download } = status;
    modelBox.replaceChildren(
      h('p', {}, `Phone memory ${gb(status.ram)} · free space ${gb(status.free)}. Your words stay on this phone.`),
      ...MODELS.map((m) => {
        const size = status!.installed[m.id];
        const line = h('div', { className: 'model' }, h('b', {}, m.name), h('small', {}, m.note));
        if (size) {
          line.append(row(chosen()?.id === m.id ? h('span', {}, '✓ In use') : button('Use', () => { remember('ai-model', m.id); models(); }),
            button(`Delete (${gb(size)})`, async () => { if (confirm(`Delete ${m.name} from this phone?`)) { await localAi.remove({ id: m.id }); models(); } }, 'danger')));
        } else if (download.id === m.id) {
          const done = download.total && download.total > 0 ? download.received! / download.total : 0;
          line.append(h('progress', { max: 1, value: done }),
            h('small', {}, download.state === 'checking' ? 'Checking the file…' : download.state === 'waiting' ? 'Waiting for Wi-Fi…' : `Downloading ${Math.floor(done * 100)}%`),
            button('Stop download', async () => { await localAi.cancel(); models(); }));
        } else if (m.url) {
          line.append(button('Download', async () => {
            if (status!.free < m.size + 5e8) return alert(`Free at least ${gb(m.size + 5e8)} of space first.`);
            if (status!.ram < m.minRam && !confirm('This phone has little memory for this model. Download anyway?')) return;
            await localAi.download({ id: m.id, url: m.url!, sha256: m.sha256!, mobileData: mobileData.checked }).catch((e) => alert(e.message));
            models();
          }, 'primary'));
        } else {
          line.append(button('Choose file…', async () => {
            try { await localAi.importModel(); remember('ai-model', m.id); } catch (e) { alert((e as Error).message); }
            models();
          }));
        }
        return line;
      }),
      h('label', {}, mobileData, 'Allow download on mobile data'),
      ...(chosen() ? [button(`Test ${chosen()!.name} on this phone (${BENCH.filter((b) => b.task === 'edit').length} requests, 2 stories, about 10 minutes)`, () => runBench().catch((e) => benchBox.replaceChildren(h('p', { className: 'bad' }, (e as Error).message)))), benchBox] : []),
      ...(download.error ? [h('p', { className: 'bad' }, download.error)] : []));
    if (download.state) timer = window.setTimeout(() => { if (open()) models().catch(() => {}); }, 1500);
  }
  models().catch(() => modelBox.replaceChildren(h('p', {}, 'The AI part of the app could not be reached.')));
}
