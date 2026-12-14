/** The user's own name, email and picture. Kept on this phone only. */
export interface Profile { name: string; email: string; photo: string }

const KEY = 'profile';
export function loadProfile(): Profile {
  try { return { name: '', email: '', photo: '', ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; }
  catch { return { name: '', email: '', photo: '' }; }
}
export function saveProfile(p: Profile): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(p)); return true; }
  catch { return false; }
}
export const clearProfile = () => { try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } };
/** Empty is fine; anything else must look like an address. */
export const validEmail = (email: string) => !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
/** Fills only what is still empty, so what the user typed is never replaced. */
export const filled = (mine: Profile, from: Partial<Profile>): Profile =>
  ({ name: mine.name || from.name || '', email: mine.email || from.email || '', photo: mine.photo || from.photo || '' });
