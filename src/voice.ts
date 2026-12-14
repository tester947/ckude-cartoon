/** Voice changer: shifts pitch without changing how long the sound lasts. */
export const VOICES = {
  normal: { label: 'Normal', semitones: 0 },
  child: { label: 'Child', semitones: 6 },
  young: { label: 'Young', semitones: 3 },
  old: { label: 'Old age', semitones: -2, tremble: true },
  deep: { label: 'Deep', semitones: -5 },
  robot: { label: 'Robot', semitones: 0, robot: true },
} as const;
export type VoiceId = keyof typeof VOICES;
const preset = (id?: string) => VOICES[(id ?? 'normal') as VoiceId] ?? VOICES.normal;

/** Identifies the sound a voice and pitch make; empty when the recording is left as it is. */
export function voiceKey(voice?: string, pitch = 0): string {
  return (!voice || voice === 'normal') && !pitch ? '' : `${voice ?? 'normal'}:${pitch}`;
}

/** Stretches the sound in time by `ratio`, keeping its pitch (overlapping pieces, lined up where they match). */
function stretch(input: Float32Array, rate: number, ratio: number): Float32Array {
  const hop = Math.round(rate * 0.015), size = hop * 2, reach = Math.round(rate * 0.008);
  const out = new Float32Array(Math.ceil(input.length * ratio) + size);
  const fade = Float32Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  let from = 0; // where the previous piece was taken from
  for (let n = 0, at = 0; at + size <= out.length; n++, at += hop) {
    const ideal = Math.round(at / ratio);
    if (ideal >= input.length) break;
    let best = ideal;
    if (n) {
      // Choose the nearby piece that best continues the previous one. Every fourth sample is enough.
      const want = from + hop;
      let score = -Infinity;
      for (let start = Math.max(0, ideal - reach); start <= ideal + reach; start += 4) {
        let sum = 0;
        for (let i = 0; i < hop; i += 4) sum += (input[start + i] ?? 0) * (input[want + i] ?? 0);
        if (sum > score) { score = sum; best = start; }
      }
    }
    // The first piece has nothing before it to cross-fade with.
    for (let i = 0; i < size; i++) out[at + i] += (input[best + i] ?? 0) * (!n && i < hop ? 1 : fade[i]);
    from = best;
  }
  return out;
}

/** The sound with a voice preset and extra pitch applied. The result is as long as the input. */
export function changeVoice(input: Float32Array, rate: number, voice?: string, pitch = 0): Float32Array {
  const p = preset(voice), ratio = 2 ** ((p.semitones + pitch) / 12);
  const long = ratio === 1 ? input : stretch(input, rate, ratio);
  const out = new Float32Array(input.length);
  const tremble = 'tremble' in p, robot = 'robot' in p;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    // Playing the stretched sound faster or slower moves the pitch and restores the length.
    const x = Math.max(0, i * ratio + (tremble ? Math.sin(2 * Math.PI * 6 * t) * rate * 0.0007 : 0));
    const j = Math.floor(x), f = x - j;
    let v = (long[j] ?? 0) * (1 - f) + (long[j + 1] ?? 0) * f;
    if (tremble) v *= 0.9 + 0.1 * Math.sin(2 * Math.PI * 5.3 * t);
    if (robot) v *= 0.3 + 0.7 * Math.sin(2 * Math.PI * 55 * t);
    out[i] = v;
  }
  return out;
}
