/** Original sound effects and a short tune, generated on the phone so no files or licences are needed. */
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

export const SOUNDS: Record<string, { track: 'effect' | 'music'; seconds: number; make: () => Blob }> = {
  pop: { track: 'effect', seconds: 0.15, make: () => wav(make(0.15, (t) => tone(400 + 2500 * t, t) * (1 - t / 0.15) * 0.8)) },
  boing: { track: 'effect', seconds: 0.7, make: () => wav(make(0.7, (t) => tone(220 + 60 * Math.sin(t * 40) * (1 - t), t) * Math.exp(-3 * t) * 0.8)) },
  bell: { track: 'effect', seconds: 1.2, make: () => wav(make(1.2, (t) => (tone(880, t) + tone(1320, t) * 0.5) * Math.exp(-3 * t) * 0.5)) },
  whoosh: { track: 'effect', seconds: 0.6, make: () => wav(make(0.6, (t, i) => noise(i) * Math.sin((Math.PI * t) / 0.6) * 0.5)) },
  drum: { track: 'effect', seconds: 0.4, make: () => wav(make(0.4, (t, i) => (tone(90, t) + noise(i) * 0.3) * Math.exp(-12 * t))) },
  'happy tune': { track: 'music', seconds: 8, make: () => wav(make(8, (t) => {
    const n = Math.floor(t * 4) % NOTES.length, since = (t % 0.25) / 0.25;
    return (tone(NOTES[n], t) * 0.35 + tone(NOTES[n - (n % 4)] / 4, t) * 0.25) * Math.min(1, since * 20) * (1 - since * 0.6);
  })) },
};
