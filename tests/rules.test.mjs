import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';

const at = (...faces) => { const v = { left: 0, fire: 1, right: 2, keep: 3 }; let i = 0; return () => (v[faces[i++]] + 0.5) / 6; };
const ready = (n = 4) => {
  const s = R.newNight(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].slice(0, n));
  return { ...R.take(s), turns: 2, roarAt: 99 };   // past the warm-up rolls, before the fire roars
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
  p.players[0].sparks = 2;
  const again = R.roll({ ...p, turn: 0, phase: 'shake' }, at('keep', 'keep'));
  assert.equal(R.canPush(again), false);
  assert.equal(R.outcome(again).steal, 1, 'all keeps steals without a push too');
  p.players[0].sparks = 3;
  assert.equal(R.outcome(R.roll({ ...p, turn: 0, phase: 'shake' }, at('keep', 'keep', 'keep'))).steal, 1, 'three keeps always do');
});
test('any roll of all keeps steals, whatever the number of dice', () => {
  const s = { ...ready(), fire: 4 }; s.players[0].sparks = 1; assert.equal(R.outcome(R.roll(s, at('keep'))).steal, 1);
  s.players[0].sparks = 2; assert.equal(R.outcome(R.roll(s, at('keep', 'keep'))).steal, 1);
});
test('sprayed means out for the round: sparks skip them, and they are back for the next one', () => {
  const s = { ...ready(5), banished: [1, 4] }; s.players[1].sparks = 0; s.players[4].sparks = 0; s.fire = 6;
  assert.equal(R.leftOf(s), 2); assert.equal(R.rightOf(s), 3);
  const t = R.settle(R.roll(s, at('left', 'left', 'right'))); assert.deepEqual(t.players.map((p) => p.sparks), [0, 0, 5, 4, 0]);
  const o = R.advance({ ...s, phase: 'over' }); assert.deepEqual(o.banished, []); assert.equal(o.players[1].sparks, 3);
});
test('the last round is announced and doubled, unless it is the only one', () => {
  const s = R.advance({ ...ready(), round: 4, phase: 'over' }); assert.equal(s.phase, 'final'); assert.equal(R.worth(s), 2); assert.equal(R.opened(s).phase, 'pass');
  const one = R.newNight(['a', 'b', 'c'], 1); assert.equal(one.phase, 'pass'); assert.equal(R.worth(one), 1);
});
test('no steal from an empty fire', () => {
  const p = R.push(R.roll(ready(), at('fire', 'fire', 'fire')), at('keep', 'keep', 'keep'));
  assert.equal(R.outcome(p).steal, 0);
});
test('last one with sparks scores the fire, final round doubles', () => {
  for (const [round, m] of [[1, 1], [5, 2]]) {
    const s = { ...ready(4), round, fire: 10 };
    [1, 1, 0, 0].forEach((n, i) => { s.players[i].sparks = n; });
    let o = R.settle(R.roll(s, at('keep'))); assert.equal(o.phase, 'showdown'); o = R.crown({ ...o, duel: { ...o.duel, who: [0, 1], rolls: [3, 9], done: true, ghost: null } }); assert.equal(o.phase, 'snuff'); o = R.snuffed(o);
    assert.equal(o.phase, 'over'); assert.equal(o.result.winner, 1);
    assert.deepEqual(o.players.map((p) => p.score), [Math.floor(o.fire / 2) * m, o.fire * m, 0, 0], 'the winner takes the fire and second place half');
    assert.equal(R.advance(o).phase, round === 5 ? 'done' : 'pass');
  }
});
test('second place takes half the fire, rounded down', () => {
  const end = (fire, round = 1) => { const s = { ...ready(4), round, fire }; [1, 1, 0, 0].forEach((n, i) => { s.players[i].sparks = n; }); const o = R.settle(R.roll(s, at('keep'))); return R.snuffed(R.crown({ ...o, fire, duel: { ...o.duel, who: [0, 1], rolls: [3, 9], done: true, ghost: null } })); };
  for (const [fire, half] of [[0, 0], [1, 0], [2, 1], [7, 3], [12, 6]]) { assert.deepEqual(end(fire).players.map((p) => p.score), [half, fire, 0, 0]); assert.deepEqual(end(fire, 5).players.map((p) => p.score), [half * 2, fire * 2, 0, 0]); }
});
test('whole random nights finish, and sparks are never created or lost', () => {
  let invasions = 0, sprays = 0, wilds = 0, barges = 0;
  for (let k = 0; k < 600; k++) {
    const n = 3 + (k % 6);
    let s = R.newNight(Array(n).fill('x')), steps = 0;
    while (s.phase !== 'done') {
      assert.ok(++steps < 20000);
      if (s.phase === 'final') { assert.equal(s.round, 5); s = R.opened(s); }
      else if (s.phase === 'pass') s = R.take(s);
      else if (s.phase === 'shake') s = R.roll(s, Math.random);
      else if (s.phase === 'snuff') s = R.snuffed(s);
      else if (s.phase === 'showdown') { assert.equal(R.alive(s), 2); while (!s.duel.done) s = R.canHold(s) && steps % 2 ? R.hold(s) : R.toss(s, Math.random); if (R.barged(s)) { s = R.meddle(s, [0, 1, null][steps % 3], Math.random); barges++; } s = R.crown(s); }
      else if (s.phase === 'wild') { const lit = R.alive(s); for (let k = 0; k < 3; k++) s = R.spin(s, Math.random); s = R.wilded(s); assert.ok(R.alive(s) >= lit, 'a wild turn never puts anyone out'); wilds++; }
      else if (s.phase === 'roar') s = R.roared(s);
      else if (s.phase === 'invaded') s = R.take(s);
      else if (s.phase === 'choose' && R.invaded(s)) { s = R.invade(s); invasions++; }
      else if (s.phase === 'choose' && R.canSpray(s) && Math.random() < 0.5) { s = R.spray(s, R.ghosts(s)[0]); sprays++; }
      else if (s.phase === 'choose') s = R.canPush(s) && Math.random() < 0.3 ? R.push(s, Math.random) : R.settle(s);
      else s = R.advance(s);
      assert.equal(sum(s), n * 3);
      assert.ok(s.players.every((p) => p.sparks >= 0));
    }
    assert.ok(R.champions(s).length >= 1);
  }
  assert.ok(invasions && sprays && wilds && barges);
});
const last = (...v) => { let i = 0; return () => v[i++]; };   // plain numbers for the ghost's chance
const K = 3.5 / 6, F = 1.5 / 6;
const haunted = () => { const s = ready(5); s.players[1].sparks = 0; s.players[2].sparks = 0; s.fire = 6; return s; };
test('a ghost can take over a roll, and what they roll is final', () => {
  let s = R.roll(haunted(), last(K, K, F, 0.1, 0.9));
  assert.equal(R.invaded(s), true); assert.equal(s.invader, 2); assert.equal(R.canPush(s), false);
  s = R.invade(s); assert.equal(s.phase, 'invaded'); assert.equal(s.players[2].haunts, 1);
  s = R.roll(R.take(s), last(F, F, K));
  assert.equal(R.possessed(s), true); assert.equal(R.canPush(s), false); assert.equal(R.invaded(s), false);
  s = R.settle(s); assert.equal(s.players[0].sparks, 1); assert.equal(s.hauntedBy, null); assert.equal(s.turn, 3);
  // Not again straight away
  assert.equal(R.invaded(R.roll(R.take(s), last(K, K, F, 0, 0))), false);
});
test('no invasion without ghosts or luck, and a ghost never steals', () => {
  assert.equal(R.invaded(R.roll(ready(), last(K, K, F, 0, 0))), false);
  assert.equal(R.invaded(R.roll(haunted(), last(K, K, F, 0.9))), false);
  const s = R.roll(R.take(R.invade(R.roll(haunted(), last(K, K, F, 0, 0)))), last(K, K, K));
  assert.equal(R.outcome(s).steal, 0); assert.equal(R.canSpray(s), false);
});
test('three keeps scare ghosts off, and the spray banishes the one you pick for the round', () => {
  let s = R.roll(haunted(), last(K, K, K, 0, 0));
  assert.equal(R.invaded(s), false); assert.equal(R.canSpray(s), true); assert.equal(R.outcome(s).steal, 1);
  assert.throws(() => R.spray(s, 3), 'the living cannot be sprayed');
  s = R.spray(s, 1); assert.equal(R.outcome(s).steal, 0, 'spraying costs the spark'); assert.equal(R.canSpray(s), false);
  s = R.settle(s); assert.equal(s.players[0].sparks, 3); assert.deepEqual(R.ghosts(s), [2], 'the other ghost is still about');
  assert.equal(R.roll({ ...R.take(s), turns: 9 }, last(K, K, F, 0, 0)).invader, 2);
  assert.throws(() => R.spray(R.roll(ready(), last(K, K, K)), 1), 'nobody to spray');
});
test('the opening rolls are one die, then two', () => {
  const s = ready(); assert.deepEqual([0, 1, 2, 9].map((turns) => R.diceCount({ ...s, turns })), [1, 2, 3, 3]);
});
test('the fire roars once, in lap two or so, and then keeps are rare', () => {
  for (const [x, at] of [[0, 6], [0.99, 9]]) assert.equal(R.newNight(['a', 'b', 'c', 'd'], 3, () => x).roarAt, at);
  let s = R.settle(R.roll({ ...ready(), turns: 5, roarAt: 6 }, at('keep', 'keep', 'fire')));
  assert.equal(s.phase, 'roar'); assert.equal(s.roaring, true); assert.equal(R.faces(s).filter((f) => f === 'fire').length, 3);
  s = R.roared(s); assert.equal(s.phase, 'pass');
  assert.equal(R.settle(R.roll(R.take(s, () => 0.99), last(3.5 / 6, 3.5 / 6, 3.5 / 6))).phase, 'pass');
});
test('wild turns: who does what to whom', () => {
  const base = { ...ready(), phase: 'wild', fire: 5, turns: 6 }; [3, 1, 0, 6].forEach((n, i) => { base.players[i].sparks = n; });
  const after = (who, what, to) => { const s = R.wilded({ ...base, wild: { who, what, to } }); assert.equal(sum(s), sum(base)); return [...s.players.map((p) => p.sparks), s.fire]; };
  assert.deepEqual(after(1, 'steal', 3), [3, 3, 0, 4, 5]);
  assert.deepEqual(after(3, 'give', 2), [3, 1, 2, 4, 5], 'a gift brings a ghost back');
  assert.deepEqual(after(0, 'swap', 3), [6, 1, 0, 3, 5]);
  assert.deepEqual(after(1, 'burn', 0), [1, 1, 0, 6, 7]);
  assert.deepEqual(after(0, 'split', 3), [4, 1, 0, 5, 5], 'the odd one stays with whoever had more');
  assert.deepEqual(after(0, 'raid', 1), [5, 3, 0, 6, 1]);
  assert.deepEqual(R.wildTo(base, 0, 'steal'), [3], 'only from someone who has two to lose and one to keep'); assert.deepEqual(R.wildTo(base, 3, 'burn'), [0]);
  assert.deepEqual(R.wildTo(base, 0, 'give'), [1, 2, 3], 'never to themselves'); assert.deepEqual(R.wildTo({ ...base, banished: [2] }, 0, 'give'), [1, 3], 'sprayed ghosts stay out');
  assert.deepEqual(R.wildWhat(base, 1), ['steal', 'swap', 'burn', 'split', 'raid']); assert.ok(!R.wildWhat({ ...base, fire: 3 }, 1).includes('raid')); assert.deepEqual(R.wildWho(base), [0, 1, 3], 'ghosts never go first');
  let s = { ...base, wild: { who: null, what: null, to: null } }; for (const k of ['who', 'what', 'to']) { s = R.spin(s, () => 0); assert.notEqual(s.wild[k], null); } assert.deepEqual(s.wild, { who: 0, what: 'steal', to: 3 }); assert.throws(() => R.spin(s, Math.random));
});
test('wild turns wait for the second lap, a gap, and something for the cubes to do', () => {
  const s = { ...ready(), phase: 'pass', turns: 6 };
  assert.equal(R.take(s, () => 0).phase, 'wild'); assert.equal(R.take(s, () => 0.9).phase, 'shake');
  for (const no of [{ turns: 3 }, { lastWild: 4 }]) assert.equal(R.take({ ...s, ...no }, () => 0).phase, 'shake');
  const flat = { ...s, fire: 0, players: s.players.map((p) => ({ ...p, sparks: 1 })) }; assert.equal(R.take(flat, () => 0).phase, 'shake');
});
const duo = (a = 4, b = 4, more = {}) => { const s = { ...ready(), phase: 'showdown', fire: 12 - a - b, ...more }; [0, a, 0, b].forEach((n, i) => { s.players[i].sparks = n; }); return { ...s, duel: R.duel(s) }; };
// Numbers on the 20-sided die, then whatever the ghosts' chance and choice should come up as
const d20 = (list, ...rest) => { let i = 0; const v = [...list.map((n) => (n - 0.5) / 20), ...rest]; return () => v[i++] ?? 0.99; };
const throws = (s, ...n) => n.reduce((a, x) => R.toss(a, d20([x])), s);
test('two left means a showdown, and more sparks goes second', () => {
  const start = ready(); start.players[2].sparks = 0; start.players[3].sparks = 0; start.fire = 6; const s = R.settle(R.roll(start, at('keep', 'keep', 'fire'))); assert.equal(s.phase, 'showdown'); assert.equal(s.duel.up, 0);
  assert.deepEqual(duo(5, 2).duel.who, [3, 1]); assert.deepEqual(duo(2, 5).duel.who, [1, 3]); assert.deepEqual(duo(4, 4).duel.who, [1, 3], 'level: whoever was next to play goes first');
});
test('the first player may roll once more, but must keep it', () => {
  let s = throws(duo(), 10); assert.equal(R.canHold(s), true); assert.equal(R.hold(s).duel.up, 1); s = throws(s, 4); assert.deepEqual([s.duel.rolls[0], s.duel.up, R.canHold(s)], [4, 1, false]); assert.throws(() => R.hold(s)); assert.throws(() => R.crown(s));
  assert.equal(throws(duo(), 20).duel.up, 1, 'nobody rerolls a 20');
});
test('the second player gets two tries to beat it, and a tie is not enough', () => {
  const s = R.hold(throws(duo(), 10)); assert.equal(throws(s, 11).duel.done, true); assert.equal(R.ahead(throws(s, 11)), 1); let t = throws(s, 10); assert.equal(t.duel.done, false); t = throws(t, 10); assert.equal(t.duel.done, true); assert.equal(R.ahead(t), 0); assert.throws(() => throws(t, 5));
  const top = throws(duo(), 20); assert.equal(R.ahead(throws(top, 19, 20)), 1, 'only a 20 answers a 20'); assert.equal(R.ahead(throws(top, 19, 19)), 0);
});
test('the winner takes the fire and every spark', () => {
  let s = R.crown(throws(R.hold(throws(duo(5, 3), 10)), 11)); assert.equal(s.phase, 'snuff'); assert.equal(s.out, 3); assert.equal(s.then, 'over'); assert.equal(sum(s), 12); s = R.snuffed(s); assert.equal(s.result.winner, 1); assert.equal(s.players[1].score, 4); assert.deepEqual(R.grudges(s), [{ loser: 3, taker: 1, n: 3 }]);
});
test('grudges: neighbors, wild turns and ghosts are all remembered, the fire is not blamed', () => {
  let s = R.settle(R.roll(ready(), at('left', 'left', 'fire'))); assert.deepEqual(R.grudges(s), [{ loser: 0, taker: 1, n: 2 }]);
  s = R.settle(R.roll(R.take(R.invade(R.roll(haunted(), last(K, K, F, 0, 0)))), last(F, F, K))); assert.deepEqual(R.grudges(s), [{ loser: 0, taker: 1, n: 2 }], 'the ghost is to blame');
  const w = R.wilded({ ...ready(), phase: 'wild', wild: { who: 2, what: 'steal', to: 0 } }); assert.deepEqual(R.grudges(w), [{ loser: 0, taker: 2, n: 2 }]);
});
test('a ghost can barge in at the end, back a side for points, or stay out of it', () => {
  const end = (more, ...ghost) => R.toss(R.hold(throws(duo(4, 4, more), 9)), d20([16], ...ghost)), s = end({}, 0, 0.9); assert.equal(R.barged(s), true); assert.equal(s.duel.ghost, 2); assert.throws(() => R.crown(s));
  const flip = R.meddle(s, 0, d20([3])); assert.deepEqual(flip.duel.rolls, [9, 3]); let o = R.crown(flip); assert.equal(o.players[2].haunts, 1); assert.deepEqual(o.result.gains[2], { fire: 0, half: 0, third: 0, ghost: 2, bet: 0, guess: 0, brawl: 0 }); assert.equal(o.players[2].score, 2); assert.equal(o.result.winner, 1); assert.deepEqual(R.grudges(o), [{ loser: 3, taker: 2, n: 4 }], 'the ghost gets the blame for a change of winner');
  o = R.crown(R.meddle(s, 1, d20([12]))); assert.equal(o.result.winner, 3); assert.equal(o.players[2].score, 2, 'backing the leader counts too'); assert.deepEqual(R.grudges(o), [{ loser: 1, taker: 3, n: 4 }]);
  o = R.crown(R.meddle(s, 1, d20([18]))); assert.equal(o.players[2].score, 0, 'nothing for backing a loser'); assert.equal(o.players[2].misled, 1);
  o = R.crown(R.meddle(s, null)); assert.deepEqual([o.result.winner, o.players[2].score, o.players[2].haunts], [3, 0, 0], 'staying out changes nothing');
  assert.equal(R.crown(R.meddle(end({ round: 5 }, 0, 0.9), 0, d20([3]))).result.gains[2].ghost, 4, 'doubled in the final round');
  assert.equal(end({}, 0.9).duel.ghost, null); assert.equal(end({ banished: [0, 2] }, 0, 0).duel.ghost, null, 'sprayed ghosts stay away'); assert.equal(end({ turn: 0 }, 0, 0).duel.ghost, 0, 'whoever went out last can haunt too');
});
test('the showdown is fair to whoever goes first', () => {
  let first = 0; const N = 40000; for (let i = 0; i < N; i++) { let s = duo(4, 4, { banished: [0, 2] }); while (!s.duel.done) s = R.canHold(s) && s.duel.rolls[0] > 11 ? R.hold(s) : R.toss(s, Math.random); first += !R.ahead(s); } assert.ok(Math.abs(first / N - 0.5) < 0.03, `${first / N}`);
});
test('taking the phone by mistake can be undone, but not to fish for a wild turn', () => {
  const s = { ...ready(), phase: 'pass', turns: 9, fire: 9, roarAt: 99 }, on = R.take(s, () => 0.9); assert.equal(on.phase, 'shake');
  const back = R.untake(on); assert.equal(back.phase, 'pass'); assert.equal(back.turn, on.turn);
  assert.equal(R.take(back, () => 0).phase, 'shake'); assert.equal(R.take({ ...back, turns: 10 }, () => 0).phase, 'wild');
  assert.throws(() => R.untake(s));
});
test('a ghost can turn down a haunting that would undo their own rescue', () => {
  const base = { ...R.newNight(['a', 'b', 'c', 'd'], 3, () => 0.5), phase: 'choose', turn: 0, turns: 6, fire: 2, invader: 1, dice: ['left', 'left', 'right'] }; base.players = base.players.map((p, i) => ({ ...p, sparks: [3, 0, 3, 0][i] }));
  assert.equal(R.tempted(base), 2); assert.equal(R.tempted({ ...base, invader: 3 }), 1); assert.equal(R.tempted({ ...base, dice: ['right', 'fire', 'keep'] }), 0); assert.equal(R.tempted({ ...base, invader: null }), 0);
  assert.throws(() => R.decline({ ...base, dice: ['fire', 'fire', 'keep'] }));
  const s = R.decline(base); assert.equal(R.invaded(s), false); assert.equal(R.canPush(s), false, 'the roll stands'); assert.equal(s.players[1].haunts, 0); assert.equal(s.lastInvaded, 6);
  const t = R.settle(s); assert.deepEqual(t.players.map((p) => p.sparks), [0, 2, 3, 1]); assert.equal(t.players[1].revived, 1);
});
