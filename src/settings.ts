/** Settings: account, account deletion, legal links and version. */
import { App } from '@capacitor/app';
import { version } from '../package.json';
import { account, onPhone, type Account } from './account.ts';
import { DELETE_ACCOUNT_URL, PRIVACY_URL, SUPPORT_EMAIL, TERMS_URL } from './config.ts';
import { localAi } from './ai/engine.ts';
import { wipeStore } from './store.ts';
import { button, h, onBack, pickFile, root, row, sheet } from './ui.ts';
import { adStatus, banner, privacyChoicesNeeded, showPrivacyChoices } from './ads.ts';
import { currentPlan, isPremium, manageSubscription, onPremium, refreshPremium } from './premium.ts';
import { priceLine } from './monetization.ts';
import { upgradeSheet } from './upgrade.ts';
import { clearProfile, filled, loadProfile, saveProfile, validEmail, type Profile } from './profile.ts';

const openPage = (url: string) => { window.open(url, '_blank'); };

/** A square, small copy of the chosen picture, as text so it can be kept with the profile. */
async function squarePhoto(file: File): Promise<string> {
  const picture = await createImageBitmap(file);
  const side = Math.min(picture.width, picture.height);
  const c = h('canvas', { width: 256, height: 256 });
  c.getContext('2d')!.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, 256, 256);
  return c.toDataURL('image/jpeg', 0.85);
}

/** The picture, or the first letter of the name when there is none. */
export function avatar(p: Profile) {
  return p.photo
    ? h('img', { className: 'avatar', src: p.photo, alt: 'Profile picture', referrerPolicy: 'no-referrer' })
    : h('span', { className: 'avatar' }, p.name.trim().charAt(0).toUpperCase() || '👤');
}

function profileForm() {
  const box = h('div', { className: 'group' });
  let p = loadProfile();
  const show = () => {
    const name = h('input', { value: p.name, maxLength: 40, placeholder: 'Your name', ariaLabel: 'Name', autocomplete: 'name' });
    const email = h('input', { type: 'email', value: p.email, maxLength: 80, placeholder: 'you@example.com', ariaLabel: 'Email', autocomplete: 'email' });
    const note = h('p', {}, 'Saved on this phone only.');
    const typed = () => { p = { ...p, name: name.value.trim(), email: email.value.trim() }; };
    const picture = avatar(p);
    const change = () => pickFile('image/*', async (f) => {
      typed();
      try { p = { ...p, photo: await squarePhoto(f) }; } catch { return alert('This picture could not be read.'); }
      if (!saveProfile(p)) return alert('Could not save. Check the free space on your phone.');
      show();
    });
    box.replaceChildren(
      h('div', { className: 'who' }, picture, row(button(p.photo ? 'Change picture' : 'Add picture', change),
        ...(p.photo ? [button('Remove picture', () => { typed(); p = { ...p, photo: '' }; saveProfile(p); show(); })] : []))),
      h('label', {}, 'Name', name), h('label', {}, 'Email', email),
      button('Save profile', () => {
        typed();
        if (!validEmail(p.email)) return alert('Please check the email address.');
        if (!saveProfile(p)) return alert('Could not save. Check the free space on your phone.');
        show(); box.querySelector('p')!.textContent = 'Profile saved.';
      }, 'primary big'),
      note);
  };
  show();
  return {
    box,
    /** Uses a Google account's details for anything not filled in yet. */
    offer(from: Partial<Profile>) {
      const next = filled(p, from);
      if (JSON.stringify(next) === JSON.stringify(p)) return;
      p = next; saveProfile(p); show();
    },
    clear() { clearProfile(); p = loadProfile(); show(); },
  };
}

/** Free or Premium, with the way to change it. */
function premiumSection() {
  const box = h('div', { className: 'group' });
  const show = () => {
    const mine = isPremium();
    box.replaceChildren(
      h('strong', {}, mine ? '⭐ Premium is active' : 'Free plan'),
      h('p', {}, mine ? 'No ads and no watermark on your videos.' : 'Ads are shown, and exported videos carry the ToonMaker watermark.'),
      ...(mine
        ? [button('Manage subscription', () => manageSubscription().catch((e) => alert((e as Error).message)), 'big')]
        : [button(`⭐ Go Premium · ${priceLine(currentPlan().price, currentPlan().period)}`, () => upgradeSheet(show), 'primary big', 'Go Premium'),
          button('Restore purchase', async () => { await refreshPremium(); show(); if (!isPremium()) alert('No active Premium subscription was found for this Google account.'); }, 'big')]),
      ...(privacyChoicesNeeded() ? [button('Ad privacy choices', () => showPrivacyChoices().then(show).catch(() => {}), 'big')] : []));
    if (!mine) adStatus().then((line) => { if (line && !isPremium()) box.append(h('p', { className: 'fine' }, 'Ads: ' + line)); });
  };
  show();
  refreshPremium().then(show);
  return { box, show };
}

export async function settings(back: () => void) {
  banner(null);
  const leave = () => { stopWatching(); release(); back(); };
  const premium = premiumSection();
  const stopWatching = onPremium(premium.show);
  const release = onBack(leave);
  const who = h('div', { className: 'group' }, h('p', {}, 'Checking…'));
  const about = h('p', {}, `Version ${version}`);
  const profile = profileForm();
  root.replaceChildren(h('div', { className: 'home settings' },
    h('header', {}, button('‹', leave, 'icon', 'Back'), h('h1', {}, 'Settings')),
    h('h3', {}, 'ToonMaker Premium'), premium.box,
    h('h3', {}, 'My profile'), profile.box,
    h('h3', {}, 'Account'), who,
    h('h3', {}, 'Legal'),
    h('div', { className: 'group' },
      button('Privacy Policy', () => openPage(PRIVACY_URL), 'big'),
      button('Terms and Conditions', () => openPage(TERMS_URL), 'big'),
      button('Delete account on the web', () => openPage(DELETE_ACCOUNT_URL), 'big')),
    h('h3', {}, 'About'),
    h('div', { className: 'group' }, h('strong', {}, 'ToonMaker AI'), about,
      h('p', {}, `Support: ${SUPPORT_EMAIL}`))));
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
      profile.offer(state.user);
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
