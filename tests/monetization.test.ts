import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AD_GAP_MS, OFFLINE_GRACE_MS, mayShowFullScreen, priceLine, trustedPremium } from '../src/monetization.ts';
import { watermarkBox } from '../src/watermark.ts';

test('a remembered Premium is believed for a week when Google Play cannot be reached', () => {
  const now = 1_000_000_000_000;
  assert.equal(trustedPremium(undefined, now), false);
  assert.equal(trustedPremium({ premium: false, at: now }, now), false);
  assert.equal(trustedPremium({ premium: true, at: now - 1000 }, now), true);
  assert.equal(trustedPremium({ premium: true, at: now - OFFLINE_GRACE_MS + 1 }, now), true);
  assert.equal(trustedPremium({ premium: true, at: now - OFFLINE_GRACE_MS }, now), false, 'after the week, back to Free');
  assert.equal(trustedPremium({ premium: true, at: now + 60_000 }, now), false, 'a clock set back does not extend it');
});

test('a full-screen ad is for Free users only, when ready, and not too often', () => {
  const base = { premium: false, ready: true, now: 10 * AD_GAP_MS, last: undefined as number | undefined };
  assert.equal(mayShowFullScreen(base), true);
  assert.equal(mayShowFullScreen({ ...base, premium: true }), false);
  assert.equal(mayShowFullScreen({ ...base, ready: false }), false, 'before consent allows ads');
  assert.equal(mayShowFullScreen({ ...base, last: base.now - AD_GAP_MS + 1 }), false);
  assert.equal(mayShowFullScreen({ ...base, last: base.now - AD_GAP_MS }), true);
});

test('the price line uses what Google Play says, with the rupee price until then', () => {
  assert.equal(priceLine('₹55.00', 'P1M'), '₹55.00 per month');
  assert.equal(priceLine(undefined, undefined), '₹55 per month');
  assert.equal(priceLine('$0.99', 'P1Y'), '$0.99 per year');
});

test('the watermark stays inside every video shape, and is the same share of its size', () => {
  const text = (size: number) => size * 6.2;
  for (const [w, h] of [[720, 1280], [1280, 720], [720, 720], [1080, 1920], [1920, 1080]] as const) {
    const b = watermarkBox(w, h, text);
    assert.ok(b.x > 0 && b.y > 0 && b.x + b.w < w && b.y + b.h < h, `${w}x${h} fits`);
    assert.ok(b.x > w / 2 && b.y > h / 2, 'bottom right');
    assert.ok(b.w < Math.min(w, h) * 0.5 && b.w > Math.min(w, h) * 0.2, 'big enough to see, small enough not to spoil the picture');
  }
  const small = watermarkBox(720, 1280, text), big = watermarkBox(1080, 1920, text);
  assert.ok(Math.abs(big.w / small.w - 1.5) < 0.001);
});
