/** The phone side: model files, answering and speech. None of it exists in a web browser. */
import { Capacitor, registerPlugin } from '@capacitor/core';

export interface Download { id?: string; state?: 'downloading' | 'waiting' | 'checking'; received?: number; total?: number; error?: string | null }
export interface Status { ram: number; free: number; installed: Record<string, number>; download: Download }

interface LocalAi {
  status(): Promise<Status>;
  download(o: { id: string; url: string; sha256: string; mobileData: boolean }): Promise<void>;
  cancel(): Promise<void>;
  remove(o: { id: string }): Promise<void>;
  importModel(): Promise<void>;
  generate(o: { id: string; system: string; prompt: string; maxTokens: number }): Promise<{ text: string }>;
  unload(): Promise<void>;
  speak(o: { text: string; lang: string }): Promise<{ data: string }>;
}

export const onPhone = Capacitor.isNativePlatform();
export const localAi = registerPlugin<LocalAi>('LocalAi');
export const unloadModel = () => { if (onPhone) localAi.unload().catch(() => {}); };

export async function speak(text: string): Promise<Blob> {
  const { data } = await localAi.speak({ text, lang: /[ఀ-౿]/.test(text) ? 'te' : 'en' });
  return new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'audio/wav' });
}
