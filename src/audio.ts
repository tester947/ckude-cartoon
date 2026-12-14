import { sceneStart, type Clip, type Project, type Scene } from './model.ts';
import { changeVoice, voiceKey } from './voice.ts';
import { loadMedia } from './store.ts';
import { images } from './draw.ts';

const RATE = 30;
let ctx: AudioContext | undefined;
export const audio = () => (ctx ??= new AudioContext());

interface Sound { buffer: AudioBuffer; levels: number[] }
const sounds = new Map<string, Sound>();
export const soundFor = (media: string) => sounds.get(media);

function levels(buffer: AudioBuffer): number[] {
  const data = buffer.getChannelData(0), size = Math.floor(buffer.sampleRate / RATE), out: number[] = [];
  for (let i = 0; i < data.length; i += size) {
    let sum = 0, n = 0;
    for (let j = i; j < Math.min(i + size, data.length); j++, n++) sum += data[j] * data[j];
    out.push(Math.sqrt(sum / n));
  }
  const peak = out.reduce((a, b) => Math.max(a, b), 0.02);
  return out.map((v) => (v < 0.01 ? 0 : v / peak));
}

const changed = new Map<string, AudioBuffer>();
/** The clip's sound with its voice and pitch applied; made once and kept. */
function voiced(c: Clip, sound: Sound): AudioBuffer {
  const key = voiceKey(c.voice, c.pitch);
  if (!key) return sound.buffer;
  let out = changed.get(`${c.media}|${key}`);
  if (!out) {
    const { numberOfChannels, length, sampleRate } = sound.buffer;
    out = audio().createBuffer(numberOfChannels, length, sampleRate);
    for (let i = 0; i < numberOfChannels; i++) out.getChannelData(i).set(changeVoice(sound.buffer.getChannelData(i), sampleRate, c.voice, c.pitch));
    changed.set(`${c.media}|${key}`, out);
  }
  return out;
}

let listening: AudioBufferSourceNode | undefined;
export function stopListening() { listening?.stop(); listening = undefined; }
/** Plays one clip on its own, as it will sound in the video. */
export async function listen(c: Clip) {
  stopListening();
  await audio().resume();
  const sound = sounds.get(c.media);
  if (!sound) return;
  const src = audio().createBufferSource(), gain = audio().createGain();
  src.buffer = voiced(c, sound); gain.gain.value = c.gain;
  src.connect(gain).connect(audio().destination);
  src.start(0, c.offset % sound.buffer.duration, c.duration);
  listening = src;
}

export const decode = async (blob: Blob) => audio().decodeAudioData(await blob.arrayBuffer());

/** Loads every recording and picture the project uses. A file that cannot be read is left out. */
export async function prepare(p: Project) {
  for (const scene of p.scenes) {
    for (const clip of scene.clips) {
      if (sounds.has(clip.media)) continue;
      const blob = await loadMedia(clip.media);
      if (!blob) continue;
      try { const buffer = await decode(blob); sounds.set(clip.media, { buffer, levels: levels(buffer) }); } catch { /* shown as missing */ }
    }
    const pictures = scene.actors.flatMap((a) => (a.image ? [a.image] : []));
    if (scene.background.startsWith('image:')) pictures.push(scene.background.slice(6));
    for (const id of pictures) {
      if (images.has(id)) continue;
      const blob = await loadMedia(id);
      if (!blob) continue;
      try { images.set(id, await createImageBitmap(blob)); } catch { /* shown as missing */ }
    }
  }
}

export const mouths = (scene: Scene) => (actorId: string, t: number): number => {
  for (const c of scene.clips) {
    if (c.actorId !== actorId || !c.lipSync || c.muted || t < c.start || t > c.start + c.duration) continue;
    const level = sounds.get(c.media)?.levels[Math.floor((t - c.start + c.offset) * RATE)];
    if (level) return level;
  }
  return 0;
};

/** Schedules the film's sound from project time `from` up to `until`; returns a function that stops it. */
export function playSound(p: Project, from: number, output: AudioNode, until = Infinity): () => void {
  const now = audio().currentTime;
  const sources: AudioBufferSourceNode[] = [];
  p.scenes.forEach((scene, i) => {
    const base = sceneStart(p, i);
    for (const c of scene.clips) {
      const sound = sounds.get(c.media);
      if (!sound || c.muted) continue;
      const start = base + c.start;
      const end = Math.min(start + c.duration, base + scene.duration, until);
      // Music repeats to fill the length it was given; other sounds play once.
      const loop = c.track === 'music';
      const skip = Math.max(0, from - start);
      let offset = c.offset + skip;
      if (loop) offset %= sound.buffer.duration;
      const length = Math.min(end - start - skip, loop ? Infinity : sound.buffer.duration - offset);
      if (length <= 0) continue;
      const src = audio().createBufferSource(), gain = audio().createGain();
      src.buffer = voiced(c, sound); src.loop = loop;
      src.connect(gain).connect(output);
      const at = now + Math.max(0, start - from);
      gain.gain.setValueAtTime(c.gain, at);
      const fade = Math.min(c.fade, length / 2);
      if (fade > 0) {
        gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(c.gain, at + fade);
        gain.gain.setValueAtTime(c.gain, at + length - fade); gain.gain.linearRampToValueAtTime(0, at + length);
      }
      src.start(at, offset); src.stop(at + length);
      sources.push(src);
    }
  });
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
