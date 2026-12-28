import test from 'node:test';
import assert from 'node:assert/strict';
import { swipeWay } from '../js/swipe.js';
const all = ['left', 'fire', 'right'];
test('plain swipes go where the finger went', () => {
  assert.equal(swipeWay(-90, 8, all), 'left'); assert.equal(swipeWay(-90, -8, all), 'left'); assert.equal(swipeWay(90, 10, all), 'right'); assert.equal(swipeWay(6, -90, all), 'fire');
});
test('a tap, a wobble and a swipe down do nothing', () => {
  assert.equal(swipeWay(10, -12, all), null); assert.equal(swipeWay(0, 120, all), null); assert.equal(swipeWay(-60, 100, all), null); assert.equal(swipeWay(60, 100, ['right']), null);
});
test('a slanted swipe at a neighbor on the far side of the table reaches them', () => {
  assert.equal(swipeWay(-45, -170, ['left']), 'left'); assert.equal(swipeWay(45, -170, ['right']), 'right'); assert.equal(swipeWay(-100, -40, ['fire']), 'fire');
});
test('a clean swipe the wrong way stays wrong', () => {
  assert.equal(swipeWay(-100, 0, ['right']), 'left'); assert.equal(swipeWay(-100, -5, ['fire']), 'left'); assert.equal(swipeWay(0, -100, ['left']), 'fire');
});
