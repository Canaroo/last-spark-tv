// Nobody waits: guesses, the duel for everybody, latecomers, and how big tables score
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';
import * as K from '../js/calls.js';
import * as W from '../js/brawl.js';
import * as B from '../js/bouts.js';
const names = (n) => Array.from({ length: n }, (_, i) => `p${i}`), shake = (n, more = {}) => ({ ...R.newNight(names(n), 3, () => 0.5), phase: 'shake', turns: 9, ...more });
const thrown = (s, dice) => ({ ...s, phase: 'choose', dice });

test('three right guesses in a round score one point, and only one', () => {
  let s = shake(4); assert.throws(() => K.call(s, 0, true), /Not now/, "the roller can't guess");
  for (let k = 1; k <= 7; k++) {
    s = K.call(K.open({ ...s, phase: 'shake' }), 1, true); s = K.call(s, 2, false); const j = K.judge(thrown(s, ['fire', 'keep'])); s = j.s;
    assert.deepEqual(j.res[1], [true, k, k === 3 ? 1 : 0]); assert.equal(j.res[2][0], false); assert.ok(!(3 in j.res)); assert.equal(s.calls, null);
  }
  assert.equal(s.players[1].score, 1); assert.equal(s.players[1].guess, 1); assert.equal(s.players[2].score, 0);
  assert.throws(() => K.call(s, 1, true), /Not now/, 'too late once the dice are down');
});
test('a changed mind counts, an arrow is not a flame, ghosts and the haunted may guess, the haunter may not', () => {
  let s = K.call(K.call(shake(4), 1, true), 1, false); assert.equal(K.judge(thrown(s, ['left', 'right'])).res[1][0], true);
  s = shake(4, { hauntedBy: 2 }); s.players[2].sparks = 0; assert.equal(K.canCall(s, 2), false); assert.equal(K.canCall(s, 0), true); s = shake(4); s.players[3].sparks = 0; assert.equal(K.canCall(s, 3), true);
});
test('a guess in a doubled round pays double, and the round adds up', () => {
  let s = shake(4, { round: 3 }); s.players[1].right = 2; s = K.judge(thrown(K.call(s, 1, true), ['fire'])).s; assert.equal(s.players[1].score, 2);
  s = { ...s, phase: 'showdown', fire: 8, players: s.players.map((p, i) => ({ ...p, sparks: i < 2 ? 1 : 0 })), duel: { who: [0, 1], rolls: [5, 9], tries: [1, 1], done: true, ghost: null, backed: null, blame: null } };
  const o = R.crown(s); assert.equal(o.result.gains[1].guess, 2); assert.equal(o.players[1].score, 18);
});
test('the last round only counts double with three or four players', () => {
  for (const n of [3, 4, 5, 6, 7, 8]) { const s = R.advance({ ...R.newNight(names(n), 3), round: 2, phase: 'over' }); assert.equal(s.phase, 'final'); assert.equal(R.worth(s), n < 5 ? 2 : 1, `${n}`); }
});
test('third place scores a quarter, at big tables only', () => {
  for (const n of [4, 6]) {
    let s = { ...shake(n), fire: 12, dice: ['fire'], phase: 'choose', turn: 2 }; s.players.forEach((p, i) => { p.sparks = i < 3 ? 1 : 0; });
    s = R.settle(s); assert.equal(s.phase, 'snuff'); assert.equal(s.then, 'showdown'); assert.equal(s.third, n > 4 ? 2 : null); s = R.snuffed(s); assert.equal(s.fire, 13);
    s = R.crown({ ...s, duel: { ...s.duel, rolls: [9, 4], done: true } }); const g = s.result.gains; assert.equal(g[2].third, n > 4 ? 3 : 0); assert.equal(s.players[2].score, n > 4 ? 3 : 0); assert.deepEqual([g[0].fire + g[0].half, g[1].fire + g[1].half].sort((a, b) => a - b), [6, 13]);
  }
  assert.equal(R.advance({ ...shake(6), round: 1, phase: 'over', third: 2 }).third, null);
});
test('swapping nearly the same is not worth a wild turn', () => {
  const s = shake(4); s.players[0].sparks = 2; s.players[1].sparks = 1; assert.deepEqual(R.wildMoves(s, { who: 0, what: 'swap', to: 1 }), []); s.players[0].sparks = 4; assert.deepEqual(R.wildMoves(s, { who: 0, what: 'swap', to: 1 }), [[0, 1, 3]]);
});
test('latecomers sit down between rounds, level with last place', () => {
  let s = { ...shake(4), phase: 'over', round: 1 }; s.players.forEach((p, i) => { p.score = [9, 4, 6, 7][i]; }); s = R.sitDown(s, ['Zoe']); assert.equal(s.players.length, 5); assert.equal(s.players[4].score, 4); s = R.advance(s); assert.equal(s.players[4].sparks, 3); assert.equal(s.players[4].late, 2);
  assert.equal(R.sitDown({ ...shake(7), phase: 'over' }, ['a', 'b', 'c']).players.length, 8); assert.equal(R.roomFor({ ...shake(4), round: 3 }), 0, 'nothing left to join');
});
test('everybody duels once, in the last round, when a duel would be due', () => {
  const s = { ...R.newNight(names(5), 3), phase: 'pass', round: 3, turns: 5, boutAt: 5 }; assert.ok(W.due(s)); assert.ok(!W.due({ ...s, round: 2 })); assert.ok(!W.due({ ...s, brawled: true })); assert.ok(!W.due(s, (i) => i < 2)); assert.ok(!W.due({ ...s, turns: 4 }));
  s.players[3].sparks = 0; s.players[1].score = 4; let b = W.call(s, (i) => i !== 4, () => 0); assert.deepEqual(b.brawl.who, [0, 1, 2, 3], 'ghosts too, sleepers not'); assert.deepEqual(W.missing(W.ready(b, 0)), [1, 2, 3]); assert.equal(W.ready(b, 4), b);
  b = W.collect(W.won(W.go(b), 1, 3)); assert.equal(b.phase, 'pass'); assert.equal(b.turn, s.turn); assert.equal(b.turns, s.turns); assert.equal(b.players[1].score, 7); assert.equal(b.players[1].brawl, 3); assert.ok(b.players[3].hat); assert.ok(!B.due(b)); assert.ok(!W.due(b));
  assert.equal(W.prize({ ...R.newNight(names(4), 3), round: 3 }), 4); assert.equal(W.prize(s), 3);
});
test('Draw: the quicker half stays, too early never does', () => {
  assert.deepEqual(W.cull([[0, 300], [1, -1], [2, 250], [3, 500]]), { stay: [2, 0], out: [3, 1] }); assert.deepEqual(W.cull([[0, -1], [1, 900]]).stay, [1]); assert.equal(W.cull([[0, -1], [1, -1]]), null); assert.equal(W.cull([[0, 3000], [1, 3000], [2, 3000]]), null);
  assert.equal(W.cull([[0, 400], [1, 400], [2, 400]]).stay.length, 1); assert.deepEqual(W.cull([[0, -1], [1, -1], [2, 800], [3, -1]]).stay, [2]);
});
test('Trapdoor: always one winner, whoever falls last, and every chair as likely', () => {
  const f = { on: { 0: 1, 1: 1, 2: 4 } }; assert.deepEqual(W.drop(f, 1, [0, 1, 2]), { down: [0, 1], left: [2], winner: 2 }); assert.equal(W.drop(f, 4, [2]).winner, 2); assert.ok(W.drop(f, 1, [0, 1]).again); assert.equal(W.drop(f, 7, [0, 1, 2]).winner, null);
  const g = W.stand(W.start(Math.random), 0, 3); assert.equal(W.stand(g, 0, 5), g, 'no second thoughts'); assert.deepEqual(W.stand(g, 1, 3).on, { 0: 3, 1: 3 }, 'tiles are shared');
});
