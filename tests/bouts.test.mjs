import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';
import * as B from '../js/bouts.js';
import * as G from '../js/games.js';
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; }, rnd = G.dice(42);
const base = (sparks = [3, 3, 3, 3], more = {}) => { const s = R.newNight(['A', 'B', 'C', 'D'].slice(0, sparks.length), 5, () => 0); return { ...s, turn: 0, turns: 5, fire: 4, boutAt: 4, roarAt: 99, players: s.players.map((p, i) => ({ ...p, sparks: sparks[i] })), ...more }; };
const fought = (s, side, bets = {}) => { let x = B.challenge(B.call(s), 1, () => 0); for (const [i, b] of Object.entries(bets)) x = B.bet(x, +i, b); return B.won(B.fight(B.ready(B.ready(x, 0), 1)), side); };
test('one duel a round, in the second lap, and never on top of something else', () => {
  assert.ok(B.due(base())); assert.ok(!B.due(base(undefined, { turns: 3 }))); assert.ok(!B.due(base(undefined, { bouted: true }))); assert.ok(!B.due(base(undefined, { fuss: 5 }))); assert.ok(!B.due(base([3, 3, 0, 0]))); assert.ok(!B.due(base(), (i) => i !== 0)); assert.ok(!B.due(base(), (i) => i === 0)); assert.ok(!B.due(base(undefined, { boutAt: undefined })), 'a night saved by an older version');
  assert.deepEqual(B.foes(base([3, 0, 3, 1])), [2, 3]);
  for (let n = 3; n <= 8; n++) for (let k = 0; k < 50; k++) { const s = R.newNight(Array(n).fill('x')); assert.ok(s.boutAt >= n && s.boutAt < 2 * n); }
});
test('the winner takes 2, the loser keeps their last, and the fire covers the rest if it can', () => {
  for (const [lose, fire, paid, extra] of [[3, 4, 2, 0], [5, 4, 2, 0], [2, 4, 1, 1], [1, 4, 0, 2], [1, 1, 0, 1], [1, 0, 0, 0], [2, 0, 1, 0]]) {
    const s = fought(base([3, lose, 3, 3], { fire }), 0), k = B.stake(s, 0), e = B.collect(s); assert.deepEqual([k.paid, k.fire], [paid, extra]);
    assert.equal(e.players[0].sparks, 3 + paid + extra); assert.equal(e.players[1].sparks, lose - paid); assert.ok(e.players[1].sparks >= 1); assert.equal(e.fire, fire - extra);
    assert.equal(e.phase, 'pass'); assert.equal(e.turn, 1); assert.equal(e.turns, 6); assert.equal(e.bout, null); assert.ok(!B.due(e)); assert.deepEqual(R.grudges(e), paid ? [{ loser: 1, taker: 0, n: paid }] : []);
  }
  const debt = base(); debt.players[0].owes = 1; const e = B.collect(fought(debt, 0)); assert.equal(e.players[0].sparks, 4); assert.equal(e.fire, 5); assert.equal(e.players[0].owes, 0);
});
test('a good bet scores, a bad one wears the hat until its next turn', () => {
  let s = B.collect(fought(base([3, 3, 3, 0]), 1, { 2: 1, 3: 0 })); assert.equal(s.players[2].score, 1); assert.equal(s.players[2].called, 1); assert.equal(s.players[3].score, 0); assert.ok(s.players[3].hat); assert.ok(!s.players[2].hat);
  s = B.collect(fought(base(undefined, { round: 5 }), 1, { 2: 1, 3: 0 })); assert.equal(s.players[2].score, 2, 'double in the last round'); while (s.turn !== 3) { assert.ok(s.players[3].hat); s = R.settle(R.roll({ ...s, phase: 'shake', roarAt: 99, lastInvaded: 99 }, () => 0.9)); } assert.ok(!s.players[3].hat);
  assert.equal(B.collect(fought(base(), 0, { 2: 0 })).players[3].hat, false, 'no bet, no hat'); assert.throws(() => B.bet(B.challenge(B.call(base()), 1, () => 0), 0, 0));
});
test('bets already counted are shown but not paid twice', () => {
  let s = B.collect(fought(base(), 0, { 2: 0 })); s = { ...s, phase: 'choose', dice: ['fire', 'fire', 'fire'], turn: 1, players: s.players.map((p, i) => ({ ...p, sparks: i === 1 ? 1 : i === 0 ? 3 : 0 })) }; s.players[1].sparks = 1; const f = s.fire;
  s = R.settle({ ...s, dice: ['fire'] }); s = R.snuffed(s); assert.equal(s.phase, 'over'); assert.equal(s.result.gains[2].bet, 1); assert.equal(s.players[2].score, 1); assert.equal(s.players[0].score, f + 1);
});
test('it only starts when both are ready, can be called off, and no game repeats until all six are played', () => {
  const s = B.challenge(B.call(base()), 2, Math.random); assert.throws(() => B.fight(B.ready(s, 0))); assert.deepEqual(B.missing(s), [1, 3]); const o = B.off(s); assert.equal(o.phase, 'pass'); assert.equal(o.turn, 0); assert.ok(!B.due(o)); assert.throws(() => B.challenge(B.call(base([3, 0, 3, 3])), 1, Math.random));
  let d = []; const seen = []; for (let k = 0; k < 60; k++) { const x = B.deal(d, rnd); d = x.dealt; seen.push(x.game); } for (let k = 0; k < 60; k += 1) assert.notEqual(seen[k], seen[k + 1]); assert.equal(new Set(seen.slice(0, 6)).size, 6);
  for (const g of Object.values(B.GAMES)) { assert.ok(g.goal.split(/[.!?]/).filter((x) => x.trim()).length <= 2); assert.ok(g.name.split(' ').length <= 5); }
});
test('Flap: the same taps give the same flight, doing nothing falls, and nobody flies for ever', () => {
  const run = (taps, seed) => { const g = G.course(seed); let b = G.bird(); while (!b.dead && b.t < 9000) b = G.fly(b, taps(b, g), g); return b; };
  assert.ok(run(() => false, 1).t < 130); const T = new Set([50, 80, 110, 140, 171, 199]); assert.deepEqual(run((b) => T.has(b.t), 7), run((b) => T.has(b.t), 7));
  // Somebody with perfect judgement: tap whenever they would drop below the middle of the next gap
  const good = (b, g) => { const x = b.t * G.FLAP.SPEED, k = Math.max(0, Math.ceil((x - G.FLAP.FIRST - 9) / G.FLAP.GAP)); return b.y + b.v * 2 > g(k).y + Math.min(6, g(k).gap / 6); }, ends = Array.from({ length: 300 }, (_, i) => run(good, i)).map((b) => b.t / 60).sort((a, b) => a - b);
  console.log(`  perfect flyer lasts ${ends[0].toFixed(0)} to ${ends[299].toFixed(0)} s, middle ${ends[150].toFixed(0)}`); assert.ok(ends[299] < 65, ends[299]); assert.ok(ends[20] > 8, `${ends[20]}`);
});
test('Snip: two bombs, one winner, one dud, and going first is fair', () => {
  let first = 0; const N = 60000;
  for (let k = 0; k < N; k++) { let b = G.bomb(rnd); assert.equal(b.wires.filter((w) => w === 'boom').length, 2); assert.notEqual(b.clue[0], b.clue[1]); assert.ok(b.clue.every((c) => b.wires[c] === 'boom')); const f = b.turn; let n = 0; while (b.winner === null) { b = G.snip(b, G.slip(b, rnd)); n++; } assert.ok(n <= 2); first += b.winner === f; }
  assert.ok(Math.abs(first / N - 0.5) < 0.01, first / N); const b = G.bomb(rnd), c = G.snip(b, 0); assert.equal(G.snip(c, 0), c, 'the same wire twice does nothing');
});
test('Trapdoor: one player a tile, cracks matter, and it always ends by the third floor', () => {
  const broke = [0, 0, 0], had = [0, 0, 0], rounds = [0, 0, 0, 0]; let left = 0; const N = 20000;
  for (let k = 0; k < N; k++) { let f = G.trapdoors(rnd), n = 1; f.tiles.forEach((t) => { had[f.cracks[t]]++; if (f.falls.includes(t)) broke[f.cracks[t]]++; }); for (;;) { f = G.seatRest(f, rnd); assert.notEqual(f.on[0], f.on[1]); const d = G.dropped(f); if (d !== null) { left += d; break; } f = G.nextFloor(f, rnd); n++; assert.ok(n <= 3); } rounds[n]++; }
  const p = broke.map((b, i) => b / had[i]); console.log(`  tiles break ${p.map((x) => `${(100 * x).toFixed(0)}%`).join(', ')} by cracks; games last ${rounds.slice(1).map((r) => `${(100 * r / N).toFixed(0)}%`).join(', ')} floors`); assert.ok(p[0] < p[1] && p[1] < p[2] && p[0] > 0.05 && p[2] < 0.9); assert.ok(Math.abs(left / N - 0.5) < 0.02);
  let f = G.trapdoors(rnd); f = G.stand(f, 0, 4); assert.equal(G.stand(f, 1, 4), f, 'taken'); assert.equal(G.stand(f, 0, 5), f, 'locked in'); assert.equal(G.stand(f, 1, 44), f);
});
test('Shove: throws can reach the middle, everything stops, and hits move things', () => {
  const run = (all) => { let n = 0; while (!G.resting(all)) { G.slide(all, rnd); assert.ok(++n < 1500, 'it never stops'); for (const m of all) assert.ok(Number.isFinite(m.x + m.y)); } return n; };
  const where = [0.15, 0.3, 0.45, 0.55, 0.65, 0.75, 0.85, 1].map((p) => { const a = G.throwOne([], 0, 0, p, rnd); run(a); return a[0].off ? 'off' : Math.round(a[0].y); }); console.log(`  power 15% to 100% stops at ${where}`); assert.ok(where[0] < 90); assert.ok(where.includes('off') || where.at(-1) > 185);
  const hit = Array.from({ length: 101 }, (_, i) => i / 100).filter((p) => { const a = G.throwOne([], 0, 0, p, rnd); run(a); return G.worthOf(a[0]) === 3; }); console.log(`  bullseye between ${hit[0]} and ${hit.at(-1)}`); assert.ok(hit.length >= 5);
  const mid = hit[Math.floor(hit.length / 2)]; let a = G.throwOne([], 0, 0, mid, rnd); run(a); const was = { ...a[0] }; a = G.throwOne(a, 1, (was.x - 50) / 50, 0.9, rnd); run(a); assert.ok(a[0].off || Math.hypot(a[0].x - was.x, a[0].y - was.y) > 3, 'knocked');
  // Two equally shaky players: throwing last should help only a little
  let last = 0, none = 0; const N = 1500; for (let k = 0; k < N; k++) { let t = []; for (let i = 0; i < 6; i++) { t = G.throwOne(t, i % 2, (rnd() - 0.5) * 0.5, mid + (rnd() - 0.5) * 0.3, rnd); run(t); } const w = G.best(t); if (w === null) none++; else last += w; } console.log(`  throwing last wins ${(100 * last / N).toFixed(0)}%, no result ${(100 * none / N).toFixed(1)}%`); assert.ok(last / N < 0.62);
});
test('Golden Brown and Draw! are judged right', () => {
  assert.equal(G.toasted([5000, 6000], 7000), 1); assert.equal(G.toasted([5000, 8000], 7000), 0); assert.equal(G.toasted([9000, 8000], 7000), null); assert.equal(G.toasted([5000, 5000], 7000), null); for (let k = 0; k < 2000; k++) { const b = G.burnsAt(rnd); assert.ok(b >= 4000 && b <= 13000); }
  assert.equal(G.quicker([-1, 300]), 1); assert.equal(G.quicker([250, 300]), 0); assert.equal(G.quicker([-1, -1]), null); assert.equal(G.quicker([3000, 3000]), null);
  for (let k = 0; k < 500; k++) { const w = G.words(rnd); assert.equal(w.at(-1)[0], 'NOW'); assert.ok(w.length <= 4 && w.at(-1)[1] < 11000 && w[0][1] >= 1300); for (let i = 1; i < w.length; i++) assert.ok(w[i][1] - w[i - 1][1] >= 890); }
});
