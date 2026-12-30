import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';
import { LINES, assign, fill, headlines, merits, words } from '../js/headlines.js';
import { game } from './game.mjs';
test('eight lines of every kind, short enough to read across a table', () => {
  const all = Object.values(LINES).flat(); assert.equal(new Set(all.map(([t]) => t)).size, all.length, 'no title twice');
  for (const [k, list] of Object.entries(LINES)) assert.equal(list.length, 8, k);
  for (const [t, c] of all) {
    assert.ok(t.split(' ').length <= 5, t); assert.ok(c.split(' ').length <= 8, c);
    assert.doesNotMatch(`${t} ${c}`, /\b(he|she|his|her|him|died?|dead|killed)\b/i);
    for (const n of [1, 2, 5]) assert.doesNotMatch(fill(`${t}. ${c}`, { n, rival: 'Jo', round: 5 }), /[{}]|undefined|\b1 (times|sparks)|NaN/);
  }
});
test('everyone gets one, no two alike, and the winner gets the winner’s', () => {
  let extras = 0, people = 0;
  for (let g = 0; g < 400; g++) {
    const n = 3 + g % 6, rounds = [1, 3, 5][g % 3], s = game(n, rounds), { heads } = headlines(s); assert.equal(heads.length, n); people += n;
    const types = heads.map((h) => h.type), real = types.filter((t) => t !== 'extra'), rest = real.filter((t) => t !== 'champion'); assert.equal(new Set(rest).size, rest.length, types.join()); extras += n - real.length;
    assert.deepEqual(types.map((t, i) => (t === 'champion' ? i : -1)).filter((i) => i >= 0), [...R.champions(s)].sort());
    for (const h of heads) for (const t of words(s, h)) assert.doesNotMatch(t, /[{}]|undefined|NaN/);
  }
  assert.ok(extras / people < 0.03, `${extras} of ${people} had nothing to be teased about`);
});
test('the standout moment wins, and a tie bumps someone to their second best', () => {
  const s = R.newNight(['a', 'b', 'c', 'd'], 3); s.players[0].score = 20; s.players[1].score = 2; s.players[2].score = 1; s.grudges = { '1-0': 7, '2-0': 2, '3-1': 1 }; s.players[2].worse = 3; s.players[3].firsts = 3; s.players[3].burned = 2;
  let h = headlines(s).heads; assert.deepEqual(h.map((x) => x.type), ['champion', 'victim', 'gambler', 'first']); assert.equal(h[1].rival, 0); assert.equal(h[1].n, 7);
  s.players[2].firsts = 3; s.players[2].worse = 0; s.players[2].burned = 6; h = headlines(s).heads; assert.deepEqual([h[2].type, h[3].type], ['arson', 'first']);
  assert.deepEqual(assign([{ a: { score: 1 } }].map(() => ({ extra: { score: 1 } }))), ['extra']); assert.ok(merits(s)[0].champion);
});
test('a line comes back only after the others have been used', () => {
  const s = game(4, 5); let told = {}, last = null; const seen = [];
  for (let i = 0; i < 24; i++) { const r = headlines(s, told); told = r.told; const h = r.heads.find((x) => x.type === 'champion'); assert.notEqual(h.line, last); last = h.line; seen.push(h.line); }
  assert.equal(new Set(seen.slice(0, 8)).size, 8);
});
test('the four counters', () => {
  const s = { ...R.newNight(['a', 'b', 'c'], 1, () => 0.5), phase: 'choose', turns: 3 }, k = (i) => s.players[i];
  s.dice = ['keep', 'left', 'keep']; let p = R.push(s, () => 0.2); assert.deepEqual([p.players[0].pushes, p.players[0].worse], [1, 1]); p = R.push(s, () => 0.6); assert.deepEqual([p.players[0].pushes, p.players[0].worse], [1, 0]);
  k(0).sparks = 1; k(1).sparks = 0; k(2).sparks = 5; s.dice = ['left']; s.someoneOut = true; let q = R.settle(s); assert.equal(q.players[1].revived, 1); assert.equal(q.players[0].firsts, 0, 'someone was out before');
  s.someoneOut = false; k(1).sparks = 2; q = R.settle(s); assert.equal(q.players[0].firsts, 1); assert.equal(q.someoneOut, true); assert.equal(q.players[1].revived, 0);
});

test("points from half the fire count towards a last-round comeback", () => {
  const s = R.newNight(['A', 'B', 'C', 'D'], 3); s.round = 3; s.phase = 'done'; [20, 4, 5, 3].forEach((v, i) => { s.players[i].score = v; });
  s.result = { winner: 0, gains: [10, 0, 0, 0].map((fire, i) => ({ fire, half: i === 2 ? 5 : 0, ghost: 0 })) };
  assert.equal(merits(s)[2].climb.n, 2);
});

test('everyone tied for first gets a champion\'s award, and nobody shares a line', () => {
  let told = {}; for (let k = 0; k < 40; k++) {
    const s = R.newNight([...'ABCDEFGH'], 3); s.round = 3; s.phase = 'done'; [20, 20, 20, 5, 4, 3, 2, 1].forEach((v, i) => { s.players[i].score = v; });
    const r = headlines(s, told); told = r.told; assert.deepEqual(r.heads.slice(0, 3).map((h) => h.type), ['champion', 'champion', 'champion']); assert.ok(r.heads.slice(3).every((h) => h.type !== 'champion')); assert.equal(new Set(r.heads.map((h) => `${h.type}${h.line}`)).size, 8);
  }
});
