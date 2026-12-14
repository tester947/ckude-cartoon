/** Google sign-in through Firebase. It lives in the Android app; signing in is optional. */
import { Capacitor, registerPlugin } from '@capacitor/core';

export interface Account { configured: boolean; user?: { name: string; email: string; photo?: string } }
interface Plugin {
  status(): Promise<Account>;
  signIn(): Promise<Account>;
  signOut(): Promise<Account>;
  deleteAccount(): Promise<Account>;
}

const nowhere = async () => ({ configured: false });
export const account = registerPlugin<Plugin>('GoogleAccount', {
  web: { status: nowhere, signOut: nowhere, signIn: nowhere, deleteAccount: nowhere },
});
export const onPhone = Capacitor.isNativePlatform();
