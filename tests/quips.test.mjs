import test from 'node:test'; import assert from 'node:assert/strict';
import { QUIPS, quip } from '../js/quips.js';
test('no joke comes back until its pool has run out, and never twice in a row', () => {
  for (const pool of Object.keys(QUIPS)) { const n = QUIPS[pool].length; let used = {}, last = null;
    for (let lap = 0; lap < 4; lap++) { const seen = new Set(); for (let k = 0; k < (lap ? n - 1 : n); k++) { const q = quip(pool, used); used = q.used; assert.notEqual(q.line, last, pool); last = q.line; seen.add(q.line); } assert.equal(seen.size, lap ? n - 1 : n, pool); } }
});
test('jokes are short, and the ones used as headlines are five words at most', () => {
  for (const [pool, lines] of Object.entries(QUIPS)) { assert.equal(new Set(lines).size, lines.length); for (const l of lines) { assert.ok(l.length <= 34, l); if (pool === 'off') assert.ok(l.split(/\s+/).length <= 5, l); } }
});
