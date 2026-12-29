import test from 'node:test';
import assert from 'node:assert/strict';
import { CODE, newCode, cleanName, cleanMask, cleanFlick, seated } from '../js/guests.js';
test('room codes are four easy letters', () => { for (let i = 0; i < 200; i++) assert.match(newCode(Math.random), CODE); assert.ok(!CODE.test('ABCD')); });
test('names are short and plain', () => { assert.equal(cleanName('  Bartholomew the Third '), 'Bartholomew'); assert.equal(cleanName(null), ''); });
test('only real pictures get to be masks', () => {
  assert.equal(cleanMask({ src: 'data:image/webp;base64,AAAA', wash: 'red;}', eyes: 1 }, 'x').wash, 'rgb(217,207,192)');
  for (const src of ['https://x.y/z.png', 'data:image/svg+xml;base64,AAAA', 'data:image/png;base64,A"onerror=', `data:image/png;base64,${'A'.repeat(130000)}`]) assert.equal(cleanMask({ src }, 'x'), null);
});
test('flicks stay within what a finger can do', () => { const f = cleanFlick({ x: 'a', y: 1e9, deg: -5, speed: Infinity }); assert.ok(Math.abs(Math.hypot(...f.dir) - 1) < 1e-9); assert.equal(f.deg, 0); assert.ok(f.speed <= 4); });
test('seats go by who sat down first, and junk is dropped', () => { const l = seated({ b: { name: 'B', at: 2, face: '<img>' }, a: { name: 'A', at: 1, face: 'fox' }, c: 'junk' }); assert.deepEqual(l.map((p) => p.name), ['A', 'B']); assert.equal(l[1].face, null); });
