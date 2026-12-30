import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlow } from '../js/blow.js';
import { distances, sculpt } from '../js/papier.js';
function hear(parts) { let out = 0, t = 0, top = 0; const b = createBlow({ onOut: () => out++, onLevel: (p) => { top = Math.max(top, p); } }); for (const [ms, loud, low] of parts) for (const e = t + ms; t < e; t += 16) b.feed(loud, low, t); return { out, top }; }
test('a steady blow puts the candle out, once', () => assert.equal(hear([[500, 0.01, 0.4], [1500, 0.3, 0.9]]).out, 1));
test('a quiet room, talking and a short puff do not', () => {
  assert.equal(hear([[3000, 0.01, 0.8]]).out, 0);
  assert.equal(hear([[500, 0.01, 0.4], [3000, 0.3, 0.3]]).out, 0);
  const puff = hear([[500, 0.01, 0.4], [200, 0.3, 0.9], [1000, 0.01, 0.4]]); assert.equal(puff.out, 0); assert.ok(puff.top > 0.2, 'but the flame bends');
});
test('a gentle blow is enough in a quiet room, and so is a blast on a tinny microphone', () => { assert.equal(hear([[500, 0.01, 0.4], [600, 0.04, 0.5]]).out, 1); assert.equal(hear([[500, 0.01, 0.4], [600, 0.5, 0.25]]).out, 1); });
test('a noisy room needs a louder blow', () => {
  assert.equal(hear([[3000, 0.045, 0.9], [1500, 0.065, 0.9]]).out, 0); assert.equal(hear([[3000, 0.045, 0.9], [1500, 0.3, 0.9]]).out, 1);
});
test('sculpting keeps the shape and lights it from the top left', () => {
  const n = 60, a = new Uint8Array(n * n), flat = new Uint8ClampedArray(n * n * 4).fill(150), tex = new Uint8ClampedArray(n * n * 8).fill(128), out = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (Math.hypot(x - 30, y - 30) < 26) a[y * n + x] = 255;
  const d = distances(a, n); assert.ok(d[30 * n + 30] > 22); assert.equal(d[0], 0);
  sculpt(flat, d, tex, out, n);
  assert.equal(out[3], 0); assert.equal(out[(30 * n + 30) * 4 + 3], 255);
  assert.ok(out[(18 * n + 18) * 4] > out[(42 * n + 42) * 4]);
});
