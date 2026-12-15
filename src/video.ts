import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { size, totalDuration, type Project } from './model.ts';
import { renderAt } from './draw.ts';
import { audio, mouths, playSound, prepare } from './audio.ts';
import { drawWatermark } from './watermark.ts';

const TYPES = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];

/** Records the whole film in real time, picture and sound together. `quality` is the short side in pixels. Free exports carry the watermark. */
export async function exportVideo(p: Project, canvas: HTMLCanvasElement, quality: 720 | 1080, watermark: boolean, progress: (f: number) => void, cancelled: () => boolean): Promise<Blob | null> {
  await audio().resume();
  await prepare(p);
  const { w, h } = size(p);
  canvas.width = (w * quality) / 720; canvas.height = (h * quality) / 720;
  const c = canvas.getContext('2d')!;
  const duration = totalDuration(p);
  const frame = (t: number) => { renderAt(c, p, t, mouths); if (watermark) drawWatermark(c); };
  frame(0);

  const out = audio().createMediaStreamDestination();
  const stream = canvas.captureStream(p.fps);
  out.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
  // A silent source keeps the audio track running in scenes without voice.
  const silence = audio().createConstantSource();
  silence.offset.value = 0; silence.connect(out); silence.start();

  const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: quality === 1080 ? 8_000_000 : 4_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  const stopped = new Promise<void>((resolve) => (rec.onstop = () => resolve()));
  rec.start(500);
  const began = audio().currentTime;
  const stopSound = playSound(p, 0, out);

  await new Promise<void>((resolve) => {
    const step = () => {
      const t = audio().currentTime - began;
      if (t >= duration || cancelled() || document.hidden) return resolve();
      frame(t); progress(t / duration);
      requestAnimationFrame(step);
    };
    step();
  });
  const complete = audio().currentTime - began >= duration;
  rec.stop(); await stopped;
  stopSound(); silence.stop(); stream.getTracks().forEach((t) => t.stop());
  return complete ? new Blob(chunks, { type: rec.mimeType }) : null;
}

const base64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve((r.result as string).split(',')[1]);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

/** Shares a video or picture. Android: opens the share sheet (save to Drive, Photos, WhatsApp...). Browser: downloads. */
export async function shareVideo(blob: Blob, name: string) {
  const ext = blob.type.includes('png') ? 'png' : blob.type.includes('mp4') ? 'mp4' : 'webm';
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
