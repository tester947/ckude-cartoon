import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VOICES, changeVoice, voiceKey, type VoiceId } from '../src/voice.ts';
import { filled, validEmail } from '../src/profile.ts';
import { newProject, posedLook, sample, setKey, adjustFace, type Actor, type Look } from '../src/model.ts';

const RATE = 44100;
const tone = (hz: number, seconds = 1) => Float32Array.from({ length: RATE * seconds }, (_, i) => 0.5 * Math.sin((2 * Math.PI * hz * i) / RATE));
/** Pitch of a clean tone, from how often it crosses zero going up. */
function pitchOf(s: Float32Array) {
  let n = 0;
  const a = Math.floor(s.length * 0.2), b = Math.floor(s.length * 0.8);
  for (let i = a + 1; i < b; i++) if (s[i - 1] < 0 && s[i] >= 0) n++;
  return (n * RATE) / (b - a);
}

test('voices change pitch and keep the length', () => {
  const input = tone(200);
  for (const [voice, expected] of [['child', 283], ['young', 238], ['deep', 150], ['old', 178]] as const) {
    const out = changeVoice(input, RATE, voice);
    assert.equal(out.length, input.length);
    assert.ok(Math.abs(pitchOf(out) - expected) < expected * 0.08, `${voice}: ${pitchOf(out)}`);
  }
  assert.ok(Math.abs(pitchOf(changeVoice(input, RATE, 'normal', 12)) - 400) < 30, 'pitch slider');
});

test('no choice leaves the recording alone, and every voice stays in range', () => {
  const input = tone(300, 0.5);
  assert.equal(voiceKey(undefined, 0), '');
  assert.equal(voiceKey('normal'), '');
  assert.notEqual(voiceKey('child'), voiceKey('child', 1));
  assert.deepEqual(changeVoice(input, RATE, 'normal'), input);
  for (const id of Object.keys(VOICES) as VoiceId[]) {
    for (const v of changeVoice(input, RATE, id)) assert.ok(Number.isFinite(v) && Math.abs(v) <= 1.01);
    assert.equal(changeVoice(new Float32Array(10), RATE, id).length, 10, 'very short sounds');
  }
});

test('profile: sign-in details only fill empty fields', () => {
  assert.deepEqual(filled({ name: 'Ravi', email: '', photo: '' }, { name: 'G', email: 'g@x.com' }), { name: 'Ravi', email: 'g@x.com', photo: '' });
  assert.ok(validEmail('') && validEmail('a@b.co'));
  assert.ok(!validEmail('abc') && !validEmail('a@b'));
});

test('face movement animates between moments without changing the character', () => {
  const look: Look = { skin: '#000', hair: '#000', shirt: '#000', pants: '#000', hairStyle: 'short', outfit: 'shirt' };
  const actor: Actor = { id: 'a', kind: 'person', name: 'A', look, keys: [{ t: 0, x: 0, y: 0, scale: 1, rot: 0, pose: 'stand', flip: false }] };
  setKey(actor, 2, { adjust: adjustFace({} as Look, 'eyes', { x: 10, size: 1.5 }).adjust });
  assert.deepEqual(sample(actor, 0).adjust, {});
  assert.equal(sample(actor, 1).adjust.eyes!.x, 5);
  assert.equal(sample(actor, 1).adjust.eyes!.size, 1.25);
  assert.equal(posedLook(look, sample(actor, 2).adjust).adjust!.eyes!.x, 10);
  assert.equal(look.adjust, undefined);
  assert.equal(newProject('x').scenes.length, 1);
});
