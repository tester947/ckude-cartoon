/** "Tell me what to do" in the editor: shows what will change, and changes it only after the user agrees. */
import type { Project } from '../model.ts';
import { button, h, more, row, sheet } from '../ui.ts';
import type { Outcome } from './apply.ts';
import { onPhone } from './engine.ts';
import { looksLikeStory } from './story.ts';
import { makeBrain, type Understood } from './brain.ts';
import { modelPanel, storyboard } from './panels.ts';

export interface Host {
  project: () => Project;
  index: () => number;
  selected: () => string | undefined;
  /** Takes the changed project as one step that Undo can reverse. */
  commit: (outcome: Outcome) => Promise<void>;
  /** Opens the full-screen chat for this video. */
  chat?: () => void;
}

const EXAMPLES = [
  'Add a rabbit in a garden, make it jump three times and look happy',
  'Add Anu at school, Anu says "Good morning"',
  'Create a 1-minute funny cartoon about a tomato and brinjal becoming friends',
];
const remember = (key: string, value?: string) => {
  try { if (value !== undefined) localStorage.setItem(key, value); return localStorage.getItem(key); } catch { return null; }
};

export function assistant(host: Host) {
  const brain = makeBrain();
  const busy = { working: false };
  const input = h('textarea', { rows: 3, maxLength: 600, ariaLabel: 'What should happen?', placeholder: 'Type in English what should happen…', value: remember('ai-request') ?? '' });
  const result = h('div', { className: 'result' });
  const voice = h('input', { type: 'checkbox', checked: remember('ai-voice') !== 'off' });
  voice.onchange = () => remember('ai-voice', voice.checked ? 'on' : 'off');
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
    ...(host.chat ? [button('💬 Open the full-screen chat', () => { close(); host.chat!(); }, 'big')] : []),
    more('AI model (works without internet)', modelBox));
  const close = sheet('✨ AI helper', box);
  const open = () => box.isConnected;
  const say = (message: string, kind = '') => result.replaceChildren(h('p', { className: kind }, message));
  modelPanel(brain, modelBox, open, busy);

  async function ask() {
    const request = input.value.trim();
    if (!request || busy.working) return;
    remember('ai-request', request);
    busy.working = true; go.disabled = true;
    try {
      const made = story.checked || looksLikeStory(request)
        ? await brain.story(request, host.project(), host.index(), (m) => say(m))
        : await brain.edit(request, host.project(), host.index(), (m) => say(m));
      if (!open()) return;
      if (!made.actions.length) return say(made.note || 'There was nothing to change.', 'bad');
      preview(made);
    } catch (e) {
      if (open()) say((e as Error).message, 'bad');
    } finally {
      busy.working = false; go.disabled = false;
    }
  }

  function preview(made: Understood) {
    const at = { index: host.index(), selected: host.selected() };
    const trial = brain.trial(host.project(), at, made.actions);
    const removes = made.actions.some((a) => a.do === 'remove' || a.do === 'delete_scene');
    const apply = button(removes ? 'Yes, apply (this removes things)' : 'Apply', async () => {
      apply.disabled = true;
      try {
        const { outcome, silent } = await brain.carryOut(host.project(), at, made, voice.checked, (m) => say(m));
        if (!open()) return;
        await host.commit(outcome);
        if (silent) return say(`Done, but without voice: ${silent}`, 'bad');
        box.closest('.sheetback')?.querySelector<HTMLButtonElement>('button[title="Close"]')?.click();
      } catch (e) { say((e as Error).message, 'bad'); }
    }, removes ? 'danger big' : 'primary big');
    const steps = h('ol', {}, ...trial.summary.map((line) => h('li', {}, line)));
    const board = storyboard(made);
    result.replaceChildren(
      ...(board ? [board, made.story ? more(`All ${trial.summary.length} steps`, steps) : steps] : [steps]),
      ...(made.note ? [h('p', { className: 'bad' }, made.note)] : []),
      row(apply, button('Cancel', () => result.replaceChildren())));
    result.scrollIntoView({ block: 'nearest' });
  }
}
