/** Settings: account, account deletion, legal links and version. */
import { App } from '@capacitor/app';
import { version } from '../package.json';
import { account, onPhone, type Account } from './account.ts';
import { DELETE_ACCOUNT_URL, PRIVACY_URL, SUPPORT_EMAIL, TERMS_URL, isPlaceholder } from './config.ts';
import { localAi } from './ai/engine.ts';
import { wipeStore } from './store.ts';
import { button, h, onBack, root, sheet } from './ui.ts';

function openPage(url: string) {
  if (isPlaceholder(url)) return alert('This page has not been published yet.');
  window.open(url, '_blank');
}

export async function settings(back: () => void) {
  const leave = () => { release(); back(); };
  const release = onBack(leave);
  const who = h('div', { className: 'group' }, h('p', {}, 'Checking…'));
  const about = h('p', {}, `Version ${version}`);
  root.replaceChildren(h('div', { className: 'home settings' },
    h('header', {}, button('‹', leave, 'icon', 'Back'), h('h1', {}, 'Settings')),
    h('h3', {}, 'Account'), who,
    h('h3', {}, 'Legal'),
    h('div', { className: 'group' },
      button('Privacy Policy', () => openPage(PRIVACY_URL), 'big'),
      button('Terms and Conditions', () => openPage(TERMS_URL), 'big'),
      button('Delete account on the web', () => openPage(DELETE_ACCOUNT_URL), 'big')),
    h('h3', {}, 'About'),
    h('div', { className: 'group' }, h('strong', {}, 'ToonMaker AI'), about,
      h('p', {}, isPlaceholder(SUPPORT_EMAIL) ? 'Support contact not set yet.' : `Support: ${SUPPORT_EMAIL}`))));
  if (onPhone) App.getInfo().then((i) => { about.textContent = `Version ${i.version} (build ${i.build})`; }).catch(() => {});

  const show = (state: Account) => {
    const run = (job: () => Promise<Account>) => async () => {
      who.querySelectorAll('button').forEach((b) => (b.disabled = true));
      try { show(await job()); }
      catch (e) {
        if ((e as { code?: string }).code !== 'CANCELLED') alert((e as Error).message);
        show(await account.status());
      }
    };
    if (!state.configured) {
      who.replaceChildren(h('p', {}, onPhone ? 'Google sign-in is not set up in this build.' : 'Google sign-in works in the Android app.'),
        h('p', {}, 'Everything else works without an account.'));
    } else if (!state.user) {
      who.replaceChildren(h('p', {}, 'Signing in is optional. It shares your name and email address with this app.'),
        button('Sign in with Google', run(() => account.signIn()), 'primary big'));
    } else {
      who.replaceChildren(h('strong', {}, state.user.name || 'Signed in'), h('p', {}, state.user.email),
        button('Sign out', run(() => account.signOut()), 'big'),
        button('Delete account', () => confirmDelete(state.user!.email, show), 'big danger'));
    }
  };
  account.status().then(show, () => show({ configured: false }));
}

/** Says what goes and what stays, and asks before doing anything. */
function confirmDelete(email: string, done: (a: Account) => void) {
  const everything = h('input', { type: 'checkbox' });
  const go = button('Delete my account', async () => {
    if (!confirm(everything.checked ? 'Delete your account AND everything on this phone? This cannot be undone.' : 'Delete your account? This cannot be undone.')) return;
    go.disabled = true;
    try {
      const state = await account.deleteAccount();
      close();
      if (everything.checked) { await wipeDevice(); location.reload(); return; }
      done(state);
      alert('Your account has been deleted.');
    } catch (e) {
      go.disabled = false;
      if ((e as { code?: string }).code !== 'CANCELLED') alert((e as Error).message);
    }
  }, 'big danger');
  const close = sheet('Delete account',
    h('p', {}, `This permanently removes the sign-in account for ${email}: your name, email address and account ID held by Firebase. Your Google account itself is not touched.`),
    h('p', {}, 'Your cartoons are stored only on this phone and are not linked to the account. They stay unless you tick the box.'),
    h('p', {}, 'Google may keep security logs for a limited time, as described in the Privacy Policy.'),
    h('label', {}, 'Also erase all cartoons, characters, recordings and AI models on this phone', everything),
    go);
}

async function wipeDevice() {
  try { for (const id of Object.keys((await localAi.status()).installed)) await localAi.remove({ id }); } catch { /* no model to remove */ }
  await wipeStore();
  localStorage.clear();
}
