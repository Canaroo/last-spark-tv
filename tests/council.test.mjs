import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';
import * as C from '../js/council.js';
import { lit } from '../js/aim.js';
import { game } from './game.mjs';
const table = (sparks, more = {}) => { const s = { ...R.newNight(sparks.map((_, i) => 'abcdefgh'[i]), 5, () => 0.5), phase: 'choose', turns: 6, roarAt: 99, fire: 4, ...more }; s.players = s.players.map((p, i) => ({ ...p, sparks: sparks[i] })); return s; };
const sparks = (s) => s.players.map((p) => p.sparks), all = (s) => sparks(s).reduce((a, x) => a + x, 0) + s.fire;
const poll = (s, votes) => { s = C.argued(s); while (s.phase === 'ballot') s = C.vote(s, votes[C.voter(s)]); return s; };
const sitting = (list, more) => C.summon(table(list, { phase: 'pass', round: 5, ...more }));
test('a match aims every arrow of this roll at anyone, split however you like', () => {
  let s = table([4, 3, 0, 3], { dice: ['left', 'fire', 'right'] }); assert.ok(R.canAim(s)); assert.deepEqual(R.aimable(s), [1, 2, 3]);
  assert.throws(() => R.aim(s, 0)); const sum = all(s); s = R.aim(s, 2); assert.equal(R.toAim(s), 1); assert.equal(R.canPush(s), false); assert.throws(() => R.settle(s)); assert.equal(s.players[0].pushed, true);
  s = R.aim(s, 1); assert.equal(R.toAim(s), 0); assert.throws(() => R.aim(s, 1)); s = R.settle(s); assert.deepEqual(sparks(s), [1, 4, 1, 3]); assert.equal(s.fire, 5); assert.equal(all(s), sum); assert.equal(s.players[2].revived, 1); assert.equal(s.aims, null);
  assert.deepEqual(R.grudges(s).map((g) => [g.loser, g.taker, g.n]).sort(), [[0, 1, 1], [0, 2, 1]]);
});
test('one match a round, and never on a roll that is not yours to change', () => {
  const s = table([4, 3, 0, 3], { dice: ['left', 'fire', 'right'] }); assert.equal(R.canAim(R.push(s, () => 0)), false);
  assert.equal(R.canAim({ ...s, hauntedBy: 2 }), false); assert.equal(R.canAim({ ...s, invader: 2 }), false); assert.equal(R.canAim({ ...s, dice: ['fire', 'keep', 'keep'] }), false); assert.deepEqual(R.aimable({ ...s, banished: [2] }), [1, 3]);
  const t = table([4, 0, 3, 3], { dice: ['left', 'keep', 'keep'], invader: 1 }); assert.equal(R.canAim(R.decline(t)), false, "a ghost's rescue can't be thrown elsewhere");
});
test('the Council sits in the final round, and the third of five', () => {
  for (const [rounds, sits] of [[1, [1]], [3, [3]], [5, [3, 5]]]) assert.deepEqual([1, 2, 3, 4, 5].filter((round) => round <= rounds && C.due({ round, rounds })), sits);
  assert.equal(sitting([3, 3, 3, 3]).phase, 'council'); assert.equal(sitting([3, 1, 1, 0]).phase, 'pass', 'nobody to choose between'); assert.equal(C.summon({ ...sitting([3, 3, 3]), phase: 'pass' }).phase, 'pass', 'once a round');
});
test('votes: secret order, no voting for yourself or a last spark, and ghosts vote', () => {
  let s = C.argued(sitting([3, 2, 1, 0], { turn: 1 })); assert.equal(C.voter(s), 2); assert.deepEqual(C.targets(s, 2), [0, 1]); assert.throws(() => C.vote(s, 2)); assert.throws(() => C.vote(s, 3)); s = C.vote(s, 0); assert.equal(C.voter(s), 3); s = C.vote(s, 0); assert.equal(C.voter(s), 0); assert.deepEqual(C.targets(s, 0), [1]); s = C.vote(s, 1); assert.equal(C.voter(s), 1); s = C.vote(s, -1);
  assert.equal(s.phase, 'slips'); assert.deepEqual(C.tally(s), { count: [2, 1, 0, 0], who: 0, all: false }); assert.deepEqual(C.slips(s).at(0), -1); assert.equal(C.slips(s).at(-1), 0); assert.equal(C.slips(s).length, 4);
  s = C.opened(s); assert.equal(s.phase, 'pass'); assert.deepEqual(sparks(s), [1, 2, 1, 0]); assert.equal(s.fire, 6);
});
test('a tie burns nobody, and paying never takes the last spark or leaves a debt', () => {
  let s = C.opened(poll(sitting([3, 3, 3, 3]), [1, 0, 1, 0])); assert.deepEqual(sparks(s), [3, 3, 3, 3]); s = C.opened(poll(sitting([3, 3, 3, 3]), [-1, -1, -1, -1])); assert.equal(s.fire, 4);
  s = C.opened(poll(sitting([2, 3, 3, 3]), [1, 0, 0, 2])); assert.deepEqual(sparks(s), [1, 3, 3, 3]); assert.equal(s.players[0].owes, 0);
});
test('when everyone agrees, the chosen one may fight; with three players that never happens', () => {
  assert.equal(C.opened(poll(sitting([5, 3, 3]), [1, 0, 0])).phase, 'pass');
  const s = C.opened(poll(sitting([5, 3, 1, 0, 2]), [1, 0, 0, 0, 0])); assert.equal(s.phase, 'verdict'); const sum = all(s);
  assert.deepEqual(sparks(C.pay(s)), [3, 3, 1, 0, 2]); assert.throws(() => C.dare(s, () => 0)); const f = C.fight(s); assert.throws(() => C.pay(f));
  const won = C.dare(f, () => 0.99); assert.equal(won.council.die, 'keep'); assert.deepEqual(C.costs(won), [[1, 1], [4, 1]]); const w = C.dared(won); assert.deepEqual(sparks(w), [5, 2, 1, 0, 1]); assert.equal(all(w), sum); assert.ok(w.players.every((p) => !p.owes));
  const l = C.dared(C.dare(f, () => 0)); assert.deepEqual(sparks(l), [2, 3, 1, 0, 2]); assert.equal(l.players[0].owes, 0); assert.equal(all(l), sum);
  let n = 0; for (let i = 0; i < 6; i++) n += C.dare(f, () => (i + 0.5) / 6).council.die === 'keep'; assert.equal(n, 3, 'even odds');
});
test('losing a fight you cannot cover leaves an IOU, and the next sparks burn', () => {
  let s = C.dared(C.dare(C.fight(C.opened(poll(sitting([2, 3, 3, 3]), [1, 0, 0, 0]))), () => 0)); assert.deepEqual(sparks(s), [1, 3, 3, 3]); assert.equal(s.players[0].owes, 2); const sum = all(s);
  s = R.settle({ ...s, phase: 'choose', turn: 3, dice: ['left', 'left', 'left'], roaring: true }); assert.deepEqual(sparks(s), [2, 3, 3, 0]); assert.equal(s.players[0].owes, 0); assert.equal(s.fire, 7); assert.equal(all(s), sum); assert.deepEqual(R.grudges(s).map((g) => [g.loser, g.taker, g.n]), [[3, 0, 1]], 'burned ones are nobody’s');
  s = table([1, 3, 3, 3], { dice: ['left'] }); s.players[0].owes = 2; s = R.settle(s); assert.equal(s.players[0].owes, 0, 'running out clears it');
  s = table([1, 3, 3, 3], { dice: ['keep'] }); s.players[0].owes = 2; s = R.settle(s); assert.deepEqual([s.players[0].sparks, s.players[0].owes, s.fire], [1, 1, 4], 'even one taken from the fire');
  s = table([5, 1, 3], { phase: 'wild', wild: { who: 0, what: 'give', to: 1 } }); s.players[1].owes = 1; s = R.wilded(s); assert.deepEqual([...sparks(s), s.fire], [3, 2, 3, 5]);
});
test('whole games always add up', () => { let sat = 0; for (let g = 0; g < 300; g++) { const s = game(3 + g % 6, [1, 3, 5][g % 3]); assert.equal(all(s), s.players.length * R.START); sat += !!s.councilled; } assert.ok(sat > 200); });
test('a throw lights the mask it points at, or the one under the finger', () => {
  const spots = [['l', 60, 200, 30], ['m', 200, 100, 30], ['r', 340, 200, 30]], from = [200, 600];
  assert.equal(lit(from, [200, 590], spots), null, 'barely moved'); assert.equal(lit(from, [200, 500], spots), 'm'); assert.equal(lit(from, [165, 500], spots), 'l'); assert.equal(lit(from, [235, 500], spots), 'r'); assert.equal(lit(from, [340, 205], spots), 'r'); assert.equal(lit(from, [200, 700], spots), null, 'the wrong way');
});
