import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';

const at = (...faces) => { const v = { left: 0, fire: 1, right: 2, keep: 3 }; let i = 0; return () => (v[faces[i++]] + 0.5) / 6; };
const ready = (n = 4, pick = 0) => {
  let s = R.newNight(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].slice(0, n));
  for (let i = 0; i < n; i++) s = R.call(s, i, pick);
  return R.take(s);
};
const sum = (s) => s.fire + s.players.reduce((a, p) => a + p.sparks, 0);

test('sparks go to the left, right and fire', () => {
  const out = R.settle(R.roll(ready(), at('left', 'right', 'fire')));
  assert.equal(out.phase, 'snuff'); assert.equal(out.out, 0);
  const s = R.snuffed(out);
  assert.deepEqual(s.players.map((p) => p.sparks), [0, 4, 3, 4]);
  assert.equal(s.fire, 1); assert.equal(s.turn, 1); assert.equal(s.phase, 'pass');
});
test('never more than three dice, fewer with fewer sparks', () => {
  const s = ready(); s.players[0].sparks = 7; assert.equal(R.diceCount(s), 3);
  s.players[0].sparks = 2; assert.equal(R.roll(s, Math.random).dice.length, 2);
});
test('players with no sparks are skipped but stay in', () => {
  const s = ready(); s.players[1].sparks = 0;
  const n = R.settle(R.roll(s, at('keep', 'keep', 'right')));
  assert.equal(n.turn, 2);
  s.players[1].sparks = 0;
  assert.equal(R.settle(R.roll(s, at('keep', 'keep', 'left'))).turn, 1, 'a neighbour can bring you back');
});
test('push replaces the roll, works once a round, and steals on all keeps', () => {
  const s = ready(); s.fire = 2;
  let p = R.push(R.roll(s, at('fire', 'fire', 'fire')), at('keep', 'keep', 'keep'));
  assert.equal(R.canPush(p), false);
  assert.throws(() => R.push(p, Math.random));
  p = R.settle(p);
  assert.equal(p.players[0].sparks, 4); assert.equal(p.fire, 1);
  const again = R.roll({ ...p, turn: 0, phase: 'shake' }, at('keep', 'keep', 'keep'));
  assert.equal(R.canPush(again), false);
  assert.equal(R.outcome(again).steal, 0, 'no steal without a push');
});
test('no steal from an empty fire', () => {
  const p = R.push(R.roll(ready(), at('fire', 'fire', 'fire')), at('keep', 'keep', 'keep'));
  assert.equal(R.outcome(p).steal, 0);
});
test('last one with sparks scores the fire, correct calls score 3, final round doubles', () => {
  for (const [round, m] of [[1, 1], [5, 2]]) {
    const s = { ...ready(4, 1), round, fire: 10 };
    [1, 1, 0, 0].forEach((n, i) => { s.players[i].sparks = n; });
    const o = R.snuffed(R.settle(R.roll(s, at('fire'))));
    assert.equal(o.phase, 'over'); assert.equal(o.result.winner, 1);
    assert.deepEqual(o.players.map((p) => p.score), [3 * m, 14 * m, 3 * m, 3 * m]);
    assert.equal(R.advance(o).phase, round === 5 ? 'done' : 'call');
  }
});
test('whole random nights finish, and sparks are never created or lost', () => {
  for (let k = 0; k < 600; k++) {
    const n = 3 + (k % 6);
    let s = R.newNight(Array(n).fill('x')), steps = 0;
    while (s.phase !== 'done') {
      assert.ok(++steps < 20000);
      if (s.phase === 'call') s = R.call(s, s.calls.indexOf(null), Math.floor(Math.random() * n));
      else if (s.phase === 'pass') s = R.take(s);
      else if (s.phase === 'shake') s = R.roll(s, Math.random);
      else if (s.phase === 'snuff') s = R.snuffed(s);
      else if (s.phase === 'choose' && R.ghosts(s).length && Math.random() < 0.3) s = R.haunt(s, R.ghosts(s)[0], Math.random);
      else if (s.phase === 'choose') s = R.canPush(s) && Math.random() < 0.3 ? R.push(s, Math.random) : R.settle(s);
      else s = R.advance(s);
      assert.equal(sum(s), n * 3);
      assert.ok(s.players.every((p) => p.sparks >= 0));
    }
    assert.ok(R.champions(s).length >= 1);
  }
});
test('a ghost forces one reroll a round, one haunting per turn', () => {
  let s = ready(); s.players[1].sparks = 0; s.players[2].sparks = 0;
  assert.deepEqual(R.ghosts(s), [], 'only once the dice are showing');
  s = R.roll(s, at('keep', 'keep', 'keep'));
  assert.deepEqual(R.ghosts(s), [1, 2]);
  assert.throws(() => R.haunt(s, 3, Math.random), 'the living cannot haunt');
  s = R.haunt(s, 1, at('fire', 'keep', 'keep'));
  assert.deepEqual(s.dice, ['fire', 'keep', 'keep']); assert.deepEqual(R.ghosts(s), []);
  assert.equal(R.canPush(s), true, 'you can still push after a haunting');
  s = R.settle(s); assert.equal(s.turn, 3);
  s = R.roll(R.take(s), at('keep', 'keep', 'keep')); assert.deepEqual(R.ghosts(s), [2]);
});
test('a haunting cancels a steal', () => {
  const s = ready(); s.fire = 3; s.players[1].sparks = 0;
  const p = R.push(R.roll(s, Math.random), at('keep', 'keep', 'keep'));
  assert.equal(R.outcome(p).steal, 1);
  assert.equal(R.outcome(R.haunt(p, 1, at('keep', 'keep', 'keep'))).steal, 0);
});
