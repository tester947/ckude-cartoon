/** Google ads for the Free plan: a banner on the home screen and one full-screen ad after an export. */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { mayShowFullScreen } from './monetization.ts';
import { isPremium, onPremium } from './premium.ts';

interface State { canRequestAds: boolean; privacyOptionsRequired: boolean }
interface Ads {
  start(): Promise<State>;
  status(): Promise<{ started: boolean; canRequestAds: boolean; banner: string; fullScreen: string; realIds: boolean }>;
  privacyOptions(): Promise<State>;
  showBanner(): Promise<{ height: number }>;
  hideBanner(): Promise<void>;
  removeAll(): Promise<void>;
  prepareFullScreen(): Promise<void>;
  showFullScreen(): Promise<{ shown: boolean }>;
}
const native = Capacitor.isNativePlatform();
const none: State = { canRequestAds: false, privacyOptionsRequired: false };
const ads = registerPlugin<Ads>('Ads', {
  web: {
    start: async () => none, status: async () => ({ started: false, canRequestAds: false, banner: 'web', fullScreen: 'web', realIds: false }), privacyOptions: async () => none, showBanner: async () => ({ height: 0 }),
    hideBanner: async () => {}, removeAll: async () => {}, prepareFullScreen: async () => {}, showFullScreen: async () => ({ shown: false }),
  },
});

let ready = false;
let privacyOptions = false;
let starting: Promise<void> | undefined;
let wanted: 'home' | null = null;
let lastFullScreen: number | undefined;

/** Leaves room at the bottom of the page for the banner, so it never covers anything. */
const reserve = (px: number) => document.documentElement.style.setProperty('--ad-space', `${Math.ceil(px)}px`);

async function place() {
  if (!native || !ready) return reserve(0);
  try {
    if (wanted === 'home' && !isPremium()) reserve((await ads.showBanner()).height);
    else { await ads.hideBanner(); reserve(0); }
  } catch { reserve(0); }
}

/** Asks for consent where the law needs it, then starts ads. Premium users never see either. */
export function startAds(): Promise<void> {
  if (!native || ready || isPremium()) return Promise.resolve();
  starting ??= (async () => {
    try {
      const s = await ads.start();
      ready = s.canRequestAds; privacyOptions = s.privacyOptionsRequired;
      if (ready) { ads.prepareFullScreen().catch(() => {}); await place(); }
    } catch { /* no ads this time */ }
    starting = undefined;
  })();
  return starting;
}

/** The banner belongs on the home screen only, never beside the editing controls. */
export function banner(where: 'home' | null) { wanted = where; return place(); }

/** After a finished export, once the person has closed the result: a calm moment for a full-screen ad. */
export async function afterExport() {
  if (!native || !mayShowFullScreen({ premium: isPremium(), ready, now: Date.now(), last: lastFullScreen })) return;
  try { if ((await ads.showFullScreen()).shown) lastFullScreen = Date.now(); } catch { /* skip it */ }
}

/** Needed where the law lets people change their ad choices later. */
export const privacyChoicesNeeded = () => native && privacyOptions && !isPremium();
export async function showPrivacyChoices() { privacyOptions = (await ads.privacyOptions()).privacyOptionsRequired; }

onPremium(() => {
  if (isPremium()) { reserve(0); ads.removeAll().catch(() => {}); }
  else startAds().then(place);
});

/** A plain-words line about the ads, shown in Settings so a missing ad can be explained. */
export async function adStatus(): Promise<string> {
  if (!native) return '';
  try {
    const s = await ads.status();
    return `${s.realIds ? 'Your AdMob ads' : 'Google test ads'} · ${s.started ? 'started' : s.canRequestAds ? 'not started' : 'waiting for consent'} · banner ${s.banner} · full-screen ${s.fullScreen}`;
  } catch { return ''; }
}
