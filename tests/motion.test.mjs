import test from 'node:test';
import assert from 'node:assert/strict';
import { createMotion } from '../js/motion.js';

function rig() {
  const log = [];
  const m = createMotion({ onShake: () => log.push('shake'), onTilt: (d) => log.push(d) });
  let t = 0;
  const run = (ms, f) => { for (const end = t + ms; t < end; t += 16) m.feed(...f(t), t); };
  return { log, m, run };
}
const flat = () => [0, 0, 9.8];
const shaking = (t) => [18 * Math.sin(t / 25), 3, 9.8];

test('a shake is reported once, after it stops', () => {
  const { log, m, run } = rig();
  run(300, flat); m.arm('shake'); run(900, shaking); assert.deepEqual(log, []);
  run(900, flat); assert.deepEqual(log, ['shake']);
  run(900, shaking); run(900, flat); assert.equal(log.length, 1);
});
test('handing the phone over or one bump is not a shake', () => {
  const { log, m, run } = rig();
  m.arm('shake'); run(500, flat); run(48, () => [15, 0, 9.8]); run(900, flat);
  run(1500, (t) => [2 * Math.sin(t / 200), 3, 9]);
  assert.deepEqual(log, []);
});
test('tilts are measured from however the phone was held', () => {
  for (const [hold, tilt, want] of [
    [[0, 0, 9.8], [5, 0, 8.4], 'left'], [[0, 0, 9.8], [-5, 0, 8.4], 'right'],
    [[0, 0, 9.8], [0, -5, 8.4], 'fire'], [[0, 6.9, 6.9], [0, 1, 9.7], 'fire']]) {
    const { log, m, run } = rig();
    run(300, () => hold); m.arm('tilt'); run(800, () => hold); assert.deepEqual(log, []);
    run(600, () => tilt); assert.equal(log[0], want);
  }
});
