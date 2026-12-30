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
test('ordinary handling never counts as a shake', () => {
  const bell = (t, at, w) => Math.exp(-(((t - at) / w) ** 2));
  const moves = {
    'a quick pass: a shove, then a catch': (t) => [16 * bell(t, 400, 60) - 17 * bell(t, 800, 70), 4 * bell(t, 600, 200), 9.8],
    'snatched back and forth once': (t) => [15 * bell(t, 300, 60) - 16 * bell(t, 650, 60) + 14 * bell(t, 1000, 60) - 13 * bell(t, 1350, 60), 2, 9.8],
    'turned over and handed across': (t) => [9.8 * Math.sin(Math.min(t, 700) / 700 * 1.5), 6 * bell(t, 350, 90), 9.8 * Math.cos(Math.min(t, 700) / 700 * 1.5) + 12 * bell(t, 720, 40)],
    'walking or laughing': (t) => [5 * Math.sin(t / 60), 6 * Math.sin(t / 45), 9.8],
    'dropped on the table': (t) => [0, 0, t < 300 ? 9.8 : 9.8 + 32 * bell(t, 320, 16) - 18 * bell(t, 370, 16) + 9 * bell(t, 420, 16)],
    'a little jiggle': (t) => [t < 260 ? 18 * Math.sin(t / 25) : 0, 0, 9.8],
  };
  for (const [what, f] of Object.entries(moves)) {
    const { log, m, run } = rig(); let from = null;
    run(400, flat); m.arm('shake'); run(1700, (t) => f(t - (from ??= t))); run(900, flat); assert.deepEqual(log, [], what);
  }
});
test('a real shake counts in any direction, gentle or wild', () => {
  for (const [ax, ay, az, speed] of [[15, 0, 0, 30], [0, 16, 0, 28], [10, 10, 6, 25], [30, 5, 0, 18], [0, 0, 17, 35]]) {
    const { log, m, run } = rig(); run(300, flat); m.arm('shake'); run(900, (t) => [ax * Math.sin(t / speed), ay * Math.sin(t / speed), 9.8 + az * Math.sin(t / speed)]); run(700, flat);
    assert.deepEqual(log, ['shake'], `${ax},${ay},${az}`);
  }
});
test('shaking on and on: 3, 2, 1, then it rolls by itself', () => {
  const log = []; const m = createMotion({ onShake: () => log.push('shake'), onCount: (n) => log.push(n), onTilt: (d) => log.push(d) });
  let t = 0; const run = (ms, f) => { for (const end = t + ms; t < end; t += 16) m.feed(...f(t), t); };
  run(300, flat); m.arm('shake'); run(7900, shaking); assert.deepEqual(log, []);
  run(400, shaking); assert.deepEqual(log, [3]); run(1000, shaking); assert.deepEqual(log, [3, 2]); run(1000, shaking); assert.deepEqual(log, [3, 2, 1]);
  run(1000, shaking); assert.deepEqual(log, [3, 2, 1, 0, 'shake']);
  // Still shaking when it's time to tip: nothing goes until the hand is steady
  m.arm('tilt'); run(2500, shaking); assert.equal(log.length, 5); run(800, flat); run(500, () => [5, 0, 8.4]); assert.equal(log[5], 'left');
  // Stopping in time rolls at once, with no beep
  log.length = 0; m.arm('shake'); run(9500, shaking); run(700, flat); assert.deepEqual(log, [3, 2, null, 'shake']);
  // Leaving the screen clears the countdown
  log.length = 0; m.arm('shake'); run(8500, shaking); m.arm('off'); assert.deepEqual(log, [3, null]); run(5000, shaking); assert.equal(log.length, 2);
});
test('a gentle shaker still gets to roll', () => {
  const { log, m, run } = rig(); run(300, flat); m.arm('shake'); run(800, (t) => [10 * Math.sin(t / 32), 2, 9.8]); run(600, flat); assert.deepEqual(log, ['shake']);
});
