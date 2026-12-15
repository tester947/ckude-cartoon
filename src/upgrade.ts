/** The Premium offer: what it gives, what it costs, how it renews, and how to stop it. */
import { priceLine } from './monetization.ts';
import { currentPlan, isPremium, manageSubscription, onPremium, refreshPremium, subscribe } from './premium.ts';
import { PRIVACY_URL, TERMS_URL } from './config.ts';
import { button, h, row, sheetThen } from './ui.ts';

const open = (url: string) => { window.open(url, '_blank'); };

/** Opens the Premium sheet. `done` runs when it is closed, whatever happened. */
export function upgradeSheet(done?: () => void) {
  const body = h('div', { className: 'upgrade' });
  const close = sheetThen('ToonMaker Premium', () => { stopWatching(); done?.(); }, body);
  const stopWatching = onPremium(() => show());

  const act = (job: () => Promise<unknown>) => async () => {
    body.querySelectorAll('button').forEach((b) => (b.disabled = true));
    try { await job(); } catch (err) { if ((err as { code?: string }).code !== 'CANCELLED') alert((err as Error).message); }
    show();
  };

  function show() {
    const plan = currentPlan();
    if (isPremium()) {
      body.replaceChildren(
        h('strong', {}, '⭐ You are Premium'),
        h('p', {}, 'No ads, and no watermark on the videos you export. Thank you for supporting ToonMaker.'),
        h('p', {}, plan.autoRenewing === false
          ? 'Your subscription will not renew. Premium stays until the end of the period you paid for, then the app returns to Free. Your cartoons and videos are never deleted.'
          : 'It renews every month until you cancel in Google Play.'),
        button('Manage subscription', act(manageSubscription), 'primary big'),
        button('Done', close, 'big'));
      return;
    }
    const price = priceLine(plan.price, plan.period);
    body.replaceChildren(
      h('ul', { className: 'perks' }, h('li', {}, '🚫 No ads'), h('li', {}, '🎬 No ToonMaker watermark on exported videos'),
        h('li', {}, '🎨 Making and editing cartoons stays free for everyone')),
      h('p', { className: 'price' }, h('strong', {}, price)),
      ...(plan.pending ? [h('p', {}, 'Your payment is waiting for Google Play. Premium starts as soon as it is confirmed.')] : []),
      button(`Subscribe · ${price}`, act(subscribe), 'primary big'),
      ...(plan.available ? [] : [h('p', {}, 'Premium can be bought in the version of the app installed from Google Play, when you are online.')]),
      button('Restore purchase', act(refreshPremium), 'big'),
      h('p', { className: 'fine' }, `${price}, charged to your Google Play account. The subscription renews every month until you cancel. ` +
        'Cancel any time in Google Play (Payments and subscriptions › Subscriptions); you keep Premium until the end of the month you paid for. ' +
        'Restore purchase also works on a new phone signed in to the same Google account.'),
      row(button('Terms', () => open(TERMS_URL)), button('Privacy Policy', () => open(PRIVACY_URL))));
    const button0 = body.querySelector('.primary') as HTMLButtonElement;
    button0.disabled = !plan.available || plan.pending;
  }
  show();
  refreshPremium().then(show);
  return close;
}
