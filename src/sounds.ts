/** Original sound effects and short tunes, generated on the phone so no files or licences are needed. */
const RATE = 22050;

function wav(samples: Float32Array): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, s: string) => [...s].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, samples.length * 2, true);
  samples.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return new Blob([view.buffer], { type: 'audio/wav' });
}

function make(seconds: number, f: (t: number, i: number) => number) {
  const out = new Float32Array(Math.floor(seconds * RATE));
  for (let i = 0; i < out.length; i++) out[i] = f(i / RATE, i);
  return out;
}
const tone = (hz: number, t: number) => Math.sin(2 * Math.PI * hz * t);
const noise = (i: number) => ((Math.sin(i * 12.9898) * 43758.5453) % 1);

const NOTES = [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1047, 880, 784, 659, 523];
const FUNNY = [392, 0, 523, 392, 659, 0, 587, 523, 392, 0, 494, 440, 392, 523, 0, 392];
const CALM = [440, 523, 659, 587, 523, 440, 392, 440, 349, 440, 523, 494, 440, 392, 330, 392];
const ADVENTURE = [294, 440, 349, 440, 294, 466, 392, 466, 262, 392, 330, 392, 294, 440, 587, 440];

/** A looping melody with a bass note under every four. 0 is a rest. perBeat: notes per second. */
const tune = (notes: number[], perBeat: number, length: number, gain = 0.35) => () => wav(make(8, (t) => {
  const step = t * perBeat, n = Math.floor(step) % notes.length, since = step % 1;
  const note = notes[n], bass = notes[n - (n % 4)] || notes[0];
  const shape = Math.min(1, since * 20) * Math.max(0, 1 - since / length);
  return ((note ? tone(note, t) * gain : 0) + tone(bass / 4, t) * 0.25) * shape;
}));

export const SOUNDS: Record<string, { track: 'effect' | 'music'; seconds: number; make: () => Blob }> = {
  pop: { track: 'effect', seconds: 0.15, make: () => wav(make(0.15, (t) => tone(400 + 2500 * t, t) * (1 - t / 0.15) * 0.8)) },
  boing: { track: 'effect', seconds: 0.7, make: () => wav(make(0.7, (t) => tone(220 + 60 * Math.sin(t * 40) * (1 - t), t) * Math.exp(-3 * t) * 0.8)) },
  bell: { track: 'effect', seconds: 1.2, make: () => wav(make(1.2, (t) => (tone(880, t) + tone(1320, t) * 0.5) * Math.exp(-3 * t) * 0.5)) },
  whoosh: { track: 'effect', seconds: 0.6, make: () => wav(make(0.6, (t, i) => noise(i) * Math.sin((Math.PI * t) / 0.6) * 0.5)) },
  drum: { track: 'effect', seconds: 0.4, make: () => wav(make(0.4, (t, i) => (tone(90, t) + noise(i) * 0.3) * Math.exp(-12 * t))) },
  'happy tune': { track: 'music', seconds: 8, make: tune(NOTES, 4, 1 / 0.6) },
  'funny tune': { track: 'music', seconds: 8, make: tune(FUNNY, 4, 0.5, 0.3) },
  'calm tune': { track: 'music', seconds: 8, make: tune(CALM, 2, 1.2, 0.25) },
  'adventure tune': { track: 'music', seconds: 8, make: tune(ADVENTURE, 5, 0.8, 0.3) },
};
