import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';
import { game } from './game.mjs';
const table = (sparks, chaos, dice, more = {}) => { const s = { ...R.newNight(sparks.map((_, i) => 'abcdefgh'[i]), 5, () => 0.5), phase: 'choose', turn: 0, turns: 6, roarAt: 99, fire: 4, chaos, dice, ...more }; s.players = s.players.map((p, i) => ({ ...p, sparks: sparks[i] })); return s; };
const ends = (s) => { const t = R.settle(s), sum = (x) => x.players.reduce((a, p) => a + p.sparks, 0) + x.fire; assert.equal(sum(t), sum(s), 'no spark appears or vanishes'); assert.equal(t.chaos, null); return [...t.players.map((p) => p.sparks), t.fire]; };
test('double: every die counts twice, up to what you hold, and all sparks rob the fire of two', () => {
  assert.deepEqual(ends(table([5, 3, 3, 3], 'double', ['left', 'fire', 'keep'])), [1, 5, 3, 3, 6]);
  assert.deepEqual(ends(table([3, 3, 3, 3], 'double', ['left', 'fire', 'fire'])), [0, 4, 3, 3, 6]);
  assert.deepEqual(ends(table([3, 3, 3, 3], 'double', ['keep', 'keep', 'keep'])), [5, 3, 3, 3, 2]); assert.deepEqual(ends(table([3, 3, 3, 3], 'double', ['keep'], { fire: 1 })), [4, 3, 3, 3, 0]);
});
test('reverse: arrows take, flames still burn, and a last spark is safe', () => {
  assert.deepEqual(ends(table([3, 3, 3, 3], 'reverse', ['left', 'left', 'fire'])), [4, 1, 3, 3, 5]);
  assert.deepEqual(ends(table([3, 1, 3, 0], 'reverse', ['left', 'right', 'left'])), [3, 1, 3, 0, 4]);
});
test('hot potato: someone else pays, to their own neighbors, but keeps a last spark', () => {
  const s = table([3, 3, 4, 1], 'potato', ['left', 'right', 'fire']); assert.deepEqual(R.catchers(s), [1, 2]); assert.throws(() => R.settle(s)); assert.throws(() => R.handOver(s, 3)); assert.throws(() => R.handOver(s, 0));
  assert.deepEqual(ends(R.handOver(s, 2)), [3, 4, 1, 2, 5]); assert.deepEqual(ends(R.handOver(s, 1)), [4, 1, 5, 1, 4]);
  assert.deepEqual(ends(table([3, 1, 0, 1], 'potato', ['fire', 'keep', 'keep'])), [2, 1, 0, 1, 5], 'nobody can take it: you pay'); assert.deepEqual(R.catchers(table([3, 3, 3], 'potato', ['keep', 'keep'])), []);
});
test('no mercy: everyone else burns one, never their last, and your own dice still count', () => {
  assert.deepEqual(ends(table([3, 3, 1, 5, 0], 'mercy', ['left', 'keep', 'keep'])), [2, 3, 1, 4, 0, 6]);
});
test('once a round, never for a ghost, and ghosts leave it alone', () => {
  let s = { ...table([3, 3, 0, 3], null, null), phase: 'shake', lastInvaded: -9 }; assert.ok(R.canStake(s)); s = R.stake(s); assert.equal(R.stake(s).staked, false, 'you can change your mind'); assert.equal(R.untake(s).staked, false);
  const t = R.roll(s, () => 0); assert.equal(t.chaos, 'double'); assert.equal(t.invader, null); assert.equal(t.players[0].wildcard, true); assert.equal(R.canStake({ ...t, phase: 'shake' }), false); assert.equal(R.canStake({ ...s, hauntedBy: 2 }), false);
  const p = R.push(t, () => 0.99); assert.equal(p.chaos, 'double', "a match can't change it"); assert.equal(R.canSpray({ ...t, dice: ['keep'] }), false);
});
test('debts, blame and comebacks', () => {
  const s = table([3, 3, 3, 0], 'reverse', ['left', 'left', 'keep']); s.players[0].owes = 1; const t = R.settle(s); assert.deepEqual(t.players.map((p) => p.sparks), [4, 1, 3, 0]); assert.equal(t.fire, 5); assert.equal(t.players[0].owes, 0); assert.deepEqual(R.grudges(t), [{ loser: 1, taker: 0, n: 1 }]);
  const u = R.settle(R.handOver(table([3, 3, 3, 0], 'potato', ['left', 'keep', 'keep']), 2)); assert.equal(u.players[3].revived, 1); assert.equal(u.players[3].sparks, 1);
});
test('whole games with it finish at every size', () => { for (let n = 3; n <= 8; n++) for (let k = 0; k < 60; k++) assert.equal(game(n, 3).phase, 'done'); });
test('nobody meets the Chaos Die on their very first turn of the game', () => {
  const s = { ...table([3, 3, 3, 3], null, null), phase: 'shake', round: 1 }; assert.equal(R.canStake({ ...s, turns: 3 }), false); assert.equal(R.canStake({ ...s, turns: 4 }), true); assert.equal(R.canStake({ ...s, round: 2, turns: 0 }), true);
});
