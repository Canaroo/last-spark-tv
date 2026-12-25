import test from 'node:test';
import assert from 'node:assert/strict';
import { repaint, behind } from '../js/papier.js';
// A plain drawn face: grey room, skin, dark hair and two eyes, with camera noise
const n = 120, face = () => { const d = new Uint8ClampedArray(n * n * 4); let r = 7;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n - 0.5, v = y / n - 0.52; let c = [120, 128, 135];
    if ((u / 0.25) ** 2 + (v / 0.37) ** 2 < 1) c = v < -0.2 ? [60, 38, 28] : [214, 165, 138];
    if ([-0.1, 0.1].some((e) => (u - e) ** 2 + (v + 0.05) ** 2 < 0.0006)) c = [20, 16, 16];
    r = (r * 16807) % 2147483647; d.set([...c.map((q) => q + (r % 13) - 6), 255], (y * n + x) * 4); }
  return d; };
test('the room behind a face is found, and the face and hair are not', () => {
  const room = behind(face(), n), at = (u, v) => room[Math.round(v * n) * n + Math.round(u * n)];
  assert.ok(at(0.05, 0.5) && at(0.95, 0.3) && at(0.1, 0.1)); assert.ok(!at(0.5, 0.52) && !at(0.5, 0.22) && !at(0.4, 0.47));
});
test('a photo comes out as a few flat paints with dark eyes', () => {
  const d = face(); repaint(d, n); const seen = new Map(); for (let i = 0; i < d.length; i += 4) { const k = `${d[i]},${d[i + 1]},${d[i + 2]}`; seen.set(k, (seen.get(k) || 0) + 1); }
  const top = [...seen.values()].sort((a, b) => b - a).slice(0, 7).reduce((a, b) => a + b, 0); assert.ok(top > n * n * 0.85, `${top} of ${n * n}`);
  const eye = (Math.round(0.47 * n) * n + Math.round(0.4 * n)) * 4, cheek = (Math.round(0.6 * n) * n + Math.round(0.4 * n)) * 4; assert.ok(d[eye] < 90 && d[cheek] > 150);
});
