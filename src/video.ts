import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { W, H, type Project } from './model.ts';
import { render } from './draw.ts';
import { audio, mouthAt, playVoices, prepare } from './audio.ts';

const TYPES = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];

/** Records the scene in real time, picture and sound together. */
export async function exportVideo(p: Project, canvas: HTMLCanvasElement, progress: (f: number) => void, cancelled: () => boolean): Promise<Blob | null> {
  await audio().resume();
  await prepare(p);
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d')!;
  const frame = (t: number) => render(c, p, t, (id, at) => mouthAt(p, id, at));
  frame(0);

  const out = audio().createMediaStreamDestination();
  const stream = canvas.captureStream(30);
  out.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
  // A silent source keeps the audio track running in scenes without voice.
  const silence = audio().createConstantSource();
  silence.offset.value = 0; silence.connect(out); silence.start();

  const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  const stopped = new Promise<void>((resolve) => (rec.onstop = () => resolve()));
  rec.start(500);
  const began = audio().currentTime;
  const stopVoices = playVoices(p, 0, out);

  await new Promise<void>((resolve) => {
    const step = () => {
      const t = audio().currentTime - began;
      if (t >= p.duration || cancelled() || document.hidden) return resolve();
      frame(t); progress(t / p.duration);
      requestAnimationFrame(step);
    };
    step();
  });
  const complete = audio().currentTime - began >= p.duration;
  rec.stop(); await stopped;
  stopVoices(); silence.stop(); stream.getTracks().forEach((t) => t.stop());
  return complete ? new Blob(chunks, { type: rec.mimeType }) : null;
}

const base64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve((r.result as string).split(',')[1]);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

/** Android: opens the share sheet (save to Drive, Photos, WhatsApp...). Browser: downloads. */
export async function shareVideo(blob: Blob, name: string) {
  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
  const file = `${name.replace(/[^\p{L}\p{N}]+/gu, '-') || 'cartoon'}.${ext}`;
  if (!Capacitor.isNativePlatform()) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = file; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    return;
  }
  // Written in pieces so a long video does not run the phone out of memory.
  const step = 3 * 256 * 1024;
  for (let i = 0; i < blob.size; i += step) {
    const data = await base64(blob.slice(i, i + step));
    const target = { path: file, data, directory: Directory.Cache };
    await (i === 0 ? Filesystem.writeFile(target) : Filesystem.appendFile(target));
  }
  const { uri } = await Filesystem.getUri({ path: file, directory: Directory.Cache });
  await Share.share({ files: [uri], title: name });
}
