import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';

export const root = document.querySelector<HTMLDivElement>('#app')!;

export type Child = Node | string;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: Child[]) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids);
  return el;
}
export const button = (label: string, onclick: () => void, className = '', title = '') =>
  h('button', { type: 'button', onclick, className, ...(title ? { title, ariaLabel: title } : {}) }, label);
export const row = (...kids: Child[]) => h('div', { className: 'row wrap' }, ...kids);
/** A button with a picture above its name. */
export const tile = (icon: string, label: string, onclick: () => void, className = '') =>
  h('button', { type: 'button', onclick, className: `tile ${className}`, ariaLabel: label }, h('span', { ariaHidden: 'true' }, icon), label);
export function chips<T extends string>(options: readonly (readonly [T, string])[], value: T, pick: (v: T) => void) {
  return h('div', { className: 'chips' }, ...options.map(([v, label]) => button(label, () => pick(v), v === value ? 'on' : '')));
}
/** Options that are rarely needed stay folded away. Remembers whether it was open. */
const unfolded = new Set<string>();
export const unfold = (key: string) => { unfolded.add(key); };
export function more(title: string, ...kids: (HTMLElement | string)[]) {
  // A last plain string names the section, for titles that change while it is open.
  const key = typeof kids[kids.length - 1] === 'string' ? (kids.pop() as string) : title;
  const d = h('details', { open: unfolded.has(key) }, h('summary', {}, title), ...kids);
  d.ontoggle = () => { if (d.open) unfolded.add(key); else unfolded.delete(key); };
  return d;
}

// ----- the Android back button closes whatever is on top -----
const stack: (() => void)[] = [];
if (Capacitor.isNativePlatform()) App.addListener('backButton', () => (stack.length ? stack[stack.length - 1]() : App.exitApp()));
/** Call when a screen opens; call the returned function when it closes. */
export function onBack(close: () => void) {
  stack.push(close);
  return () => { const i = stack.lastIndexOf(close); if (i >= 0) stack.splice(i, 1); };
}

/** A small panel that slides up from the bottom, for choices that don't need their own buttons on screen. */
export const sheet = (title: string, ...kids: HTMLElement[]) => sheetThen(title, undefined, ...kids);
/** A sheet that tells you when it has been closed, however it was closed. */
export function sheetThen(title: string, closed: (() => void) | undefined, ...kids: HTMLElement[]) {
  const back = h('div', { className: 'sheetback' });
  const release = onBack(() => close());
  const close = () => { if (!back.isConnected) return; back.remove(); release(); closed?.(); };
  back.onclick = (e) => { if (e.target === back) close(); };
  back.append(h('div', { className: 'sheet' }, h('header', {}, h('h2', { className: 'grow' }, title), button('✕', close, 'icon', 'Close')), ...kids));
  root.append(back);
  return close;
}

/** Locks the phone upright or sideways. In a browser the layout alone follows the video's shape. */
export function orient(mode: 'portrait' | 'landscape' | null) {
  if (!Capacitor.isNativePlatform()) return;
  (mode ? ScreenOrientation.lock({ orientation: mode }) : ScreenOrientation.unlock()).catch(() => {});
}

export function pickFile(accept: string, use: (file: File) => void) {
  const input = h('input', { type: 'file', accept });
  input.onchange = () => { const f = input.files?.[0]; if (f) use(f); };
  input.click();
}
