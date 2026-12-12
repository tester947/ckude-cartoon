import type { Project } from './model.ts';
import { loadVoice } from './store.ts';

const RATE = 30;
let ctx: AudioContext | undefined;
export const audio = () => (ctx ??= new AudioContext());

interface Clip { buffer: AudioBuffer; levels: number[] }
const clips = new Map<string, Clip>();

function levels(buffer: AudioBuffer): number[] {
  const data = buffer.getChannelData(0), size = Math.floor(buffer.sampleRate / RATE), out: number[] = [];
  for (let i = 0; i < data.length; i += size) {
    let sum = 0, n = 0;
    for (let j = i; j < Math.min(i + size, data.length); j++, n++) sum += data[j] * data[j];
    out.push(Math.sqrt(sum / n));
  }
  const peak = Math.max(0.02, ...out);
  return out.map((v) => (v < 0.01 ? 0 : v / peak));
}

export async function prepare(p: Project) {
  for (const v of p.voices) {
    if (clips.has(v.id)) continue;
    const blob = await loadVoice(v.id);
    if (!blob) continue;
    const buffer = await audio().decodeAudioData(await blob.arrayBuffer());
    clips.set(v.id, { buffer, levels: levels(buffer) });
  }
}

export function mouthAt(p: Project, actorId: string, t: number): number {
  for (const v of p.voices) {
    if (v.actorId !== actorId || t < v.start || t > v.start + v.duration) continue;
    const level = clips.get(v.id)?.levels[Math.floor((t - v.start) * RATE)];
    if (level) return level;
  }
  return 0;
}

/** Schedules every recording from time `from`; returns a function that stops them. */
export function playVoices(p: Project, from: number, output: AudioNode): () => void {
  const now = audio().currentTime;
  const sources: AudioBufferSourceNode[] = [];
  for (const v of p.voices) {
    const clip = clips.get(v.id);
    const offset = Math.max(0, from - v.start);
    const length = Math.min(v.duration, p.duration - v.start) - offset;
    if (!clip || length <= 0) continue;
    const src = audio().createBufferSource();
    src.buffer = clip.buffer;
    src.connect(output);
    src.start(now + Math.max(0, v.start - from), offset, length);
    sources.push(src);
  }
  return () => sources.forEach((s) => s.stop());
}

export async function startRecording(): Promise<() => Promise<{ blob: Blob; duration: number }>> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const rec = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  const began = performance.now();
  rec.start();
  return () => new Promise((resolve) => {
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      resolve({ blob: new Blob(chunks, { type: rec.mimeType }), duration: (performance.now() - began) / 1000 });
    };
    rec.stop();
  });
}
