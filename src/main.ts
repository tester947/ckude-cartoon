import './style.css';
import { home } from './home.ts';
import { startAds } from './ads.ts';
import { refreshPremium } from './premium.ts';
import { root } from './ui.ts';

home().catch(() => { root.textContent = 'ToonMaker could not open its storage on this device.'; });
// Who has paid comes first, so Premium users are never shown a consent form or an ad.
refreshPremium().finally(() => startAds());
