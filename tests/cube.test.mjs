import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, flicker } from '../js/cube.js';
test('a harder flick spins more and longer, and every flick lands square', () => {
  const soft = plan(0.2), mid = plan(1.5), hard = plan(6); assert.equal(soft.turns, 1); assert.ok(soft.turns < mid.turns && mid.turns < hard.turns); assert.ok(soft.ms < hard.ms && hard.ms <= 2300);
  for (let v = 0; v < 8; v += 0.1) assert.ok(Number.isInteger(plan(v).turns)); assert.ok(plan(1, true).ms > plan(1).ms, 'the last cube takes longest'); assert.ok(plan(9, true).ms <= 3000);
});
test('the finger: speed is measured at the end, a tap or tiny move does nothing', () => {
  const log = [], f = flicker({ drag() {}, flick: (d, far, v) => log.push([d, Math.round(far), +v.toFixed(1)]), drop: () => log.push('drop') });
  f.down(0, 0, 0); f.up(5, 5, 60); assert.deepEqual(log, ['drop']);
  log.length = 0; f.down(0, 0, 0); for (let t = 10; t <= 100; t += 10) f.move(2 * t, 0, t); f.up(200, 0, 100); assert.deepEqual(log, [[[200, 0], 200, 2]]);
  log.length = 0; f.down(0, 0, 0); for (let t = 10; t <= 1000; t += 10) f.move(0, -t / 10, t); f.up(0, -100, 1000); assert.equal(log[0][2], 0.1, 'slow drag');
  log.length = 0; f.up(9, 9, 2000); f.cancel(); assert.deepEqual(log, []);
});
