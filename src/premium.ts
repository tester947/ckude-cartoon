/** Free or Premium. Google Play is the record of who has paid; this file asks it and remembers the answer. */
import { App } from '@capacitor/app';
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { PREMIUM_PRODUCT, trustedPremium, type Cached } from './monetization.ts';

export interface Plan {
  /** Google Play answered about this user's purchases. */
  checked: boolean;
  /** The subscription can be bought right now. */
  available: boolean;
  premium: boolean;
  /** A payment was started but Google Play has not confirmed it yet. */
  pending: boolean;
  price?: string;
  period?: string;
  autoRenewing?: boolean;
  message?: string;
}
interface Billing {
  status(o: { productId: string }): Promise<Plan>;
  subscribe(o: { productId: string }): Promise<Plan>;
  manage(o: { productId: string }): Promise<void>;
  addListener(name: 'changed', cb: (p: Plan) => void): Promise<PluginListenerHandle>;
}

const unknown: Plan = { checked: false, available: false, premium: false, pending: false };
const native = Capacitor.isNativePlatform();
const billing = registerPlugin<Billing>('PlayBilling', {
  web: {
    status: async () => unknown,
    subscribe: async () => { throw new Error('Premium is bought in the Android app.'); },
    manage: async () => {},
    addListener: async () => ({ remove: async () => {} }),
  },
});

const KEY = 'premium';
const read = (): Cached | undefined => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? undefined; } catch { return undefined; } };
const write = (c: Cached) => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* the answer is just not remembered */ } };

let plan: Plan = unknown;
let premium = trustedPremium(read(), Date.now());
const watchers = new Set<() => void>();

export const isPremium = () => premium;
export const currentPlan = () => plan;
/** Calls back whenever Free or Premium changes. Returns a way to stop. */
export function onPremium(f: () => void) { watchers.add(f); return () => { watchers.delete(f); }; }

function apply(p: Plan) {
  const was = premium;
  plan = p;
  if (p.checked) { premium = p.premium; write({ premium, at: Date.now() }); }
  else premium = trustedPremium(read(), Date.now()); // Google Play could not be reached
  if (was !== premium) watchers.forEach((f) => f());
}

/** Asks Google Play who this user is: works after a reinstall or on a new phone with the same account. */
export async function refreshPremium(): Promise<Plan> {
  if (!native) { apply(unknown); return plan; }
  try { apply(await billing.status({ productId: PREMIUM_PRODUCT })); } catch { apply(unknown); }
  return plan;
}

export async function subscribe(): Promise<Plan> {
  apply(await billing.subscribe({ productId: PREMIUM_PRODUCT }));
  return plan;
}
export const manageSubscription = () => billing.manage({ productId: PREMIUM_PRODUCT });

if (native) {
  // A payment can finish later, and a subscription can end while the app is in the background.
  billing.addListener('changed', apply).catch(() => {});
  App.addListener('resume', () => { refreshPremium(); }).catch(() => {});
}
