/** The rules for Free and Premium, kept free of Android code so they can be tested. */

/** The subscription made in Play Console: one monthly plan. */
export const PREMIUM_PRODUCT = 'toonmaker_premium';
/** Shown only until Google Play supplies the real price for the user's country. */
export const PREMIUM_PRICE_FALLBACK = '₹55';

/** After a Premium check, how long a "yes" is believed when Google Play cannot be reached. */
export const OFFLINE_GRACE_MS = 7 * 24 * 3600_000;
/** The least time between two full-screen ads. */
export const AD_GAP_MS = 4 * 60_000;

export interface Cached { premium: boolean; at: number }

/** Whether to treat the user as Premium when the last check is all there is to go on (offline, or a browser). */
export const trustedPremium = (cached: Cached | undefined, now: number) =>
  !!cached && cached.premium && now - cached.at >= 0 && now - cached.at < OFFLINE_GRACE_MS;

/** A full-screen ad may follow a finished export, but never for Premium and never too often. */
export const mayShowFullScreen = (o: { premium: boolean; ready: boolean; now: number; last: number | undefined }) =>
  !o.premium && o.ready && (o.last === undefined || o.now - o.last >= AD_GAP_MS);

const PERIODS: Record<string, string> = { P1W: 'week', P1M: 'month', P3M: '3 months', P6M: '6 months', P1Y: 'year' };
/** "₹55.00 per month", from what Google Play says the price and billing period are. */
export const priceLine = (price?: string, period?: string) =>
  `${price || PREMIUM_PRICE_FALLBACK} per ${PERIODS[period ?? 'P1M'] ?? 'month'}`;
