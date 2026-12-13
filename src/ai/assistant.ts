/** "Tell me what to do": shows what will change, and changes it only after the user agrees. */
import { newClip, snap, uid, type Project } from '../model.ts';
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

export interface Host {
  project: () => Project;
  index: () => number;
  selected: () => string | undefined;
  /** Takes the changed project as one step that Undo can reverse. */
  commit: (outcome: Outcome) => Promise<void>;
}

const EXAMPLES = [
  'Add a rabbit in a garden, make it jump three times and look happy',
  'కుందేలు తోటలో మూడు సార్లు దూకాలి',
  'Add Anu at school, Anu says "Good morning"',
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
  const input = h('textarea', { rows: 3, maxLength: 600, ariaLabel: 'What should happen?', placeholder: 'Type in English or తెలుగు…', value: remember('ai-request') ?? '' });
  const result = h('div', { className: 'result' });
  const voice = h('input', { type: 'checkbox', checked: remember('ai-voice') !== 'off' });
  voice.onchange = () => remember('ai-voice', voice.checked ? 'on' : 'off');
  const mobileData = h('input', { type: 'checkbox' });
  const modelBox = h('div', { className: 'models' });
  const go = button('Show the changes', () => ask(), 'primary big');

  const box = h('div', { className: 'ai' }, input,
    h('div', { className: 'examples' }, ...EXAMPLES.map((e) => button(e, () => { input.value = e; }, 'example'))),
    go, result,
    ...(onPhone ? [h('label', {}, voice, 'Speak the lines aloud in the video')] : []),
    more('AI model (works without internet)', modelBox));
  sheet('✨ AI helper', box);
  const open = () => box.isConnected;

  const say = (message: string, kind = '') => result.replaceChildren(h('p', { className: kind }, message));
  const usable = () => MODELS.filter((m) => status?.installed[m.id]);
  const chosen = () => usable().find((m) => m.id === remember('ai-model')) ?? usable()[0];

  async function fromModel(request: string, names: string[]): Promise<Action[]> {
    const system = systemPrompt(names, request);
    let prompt = userPrompt(request, host.project(), host.index());
    let problem = '';
    for (let attempt = 0; attempt < 2; attempt++) { // one chance to correct itself
      const { text } = await localAi.generate({ id: chosen()!.id, system, prompt });
      const { actions, errors } = readReply(text);
      if (!errors.length) return actions;
      problem = errors.join(' ');
      prompt += `\nYour last answer was wrong: ${problem} Reply again with only the JSON array.`;
    }
    throw new Error(`The model's answer could not be used. ${problem} Try saying it more simply.`);
  }

  async function ask() {
    const request = input.value.trim();
    if (!request || working) return;
    remember('ai-request', request);
    working = true; go.disabled = true;
    try {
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

  function preview(actions: Action[], note: string) {
    const at = () => ({ index: host.index(), selected: host.selected() });
    const trial = applyActions(host.project(), at(), actions, characters);
    const removes = actions.some((a) => a.do === 'remove' || a.do === 'delete_scene');
    const apply = button(removes ? 'Yes, apply (this removes things)' : 'Apply', async () => {
      apply.disabled = true;
      try { await carryOut(actions); }
      catch (e) { say((e as Error).message, 'bad'); }
    }, removes ? 'danger big' : 'primary big');
    result.replaceChildren(
      h('ol', {}, ...trial.summary.map((line) => h('li', {}, line))),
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
            if (status!.ram < 5e9 && !confirm('This phone has little memory for this model. Download anyway?')) return;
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
      ...(download.error ? [h('p', { className: 'bad' }, download.error)] : []));
    if (download.state) timer = window.setTimeout(() => { if (open()) models().catch(() => {}); }, 1500);
  }
  models().catch(() => modelBox.replaceChildren(h('p', {}, 'The AI part of the app could not be reached.')));
}
