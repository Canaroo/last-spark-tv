import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LINES } from '../js/lines.js';
globalThis.document ??= { addEventListener() {}, hidden: false, body: { dataset: {} } };
const { deal, weigh, size } = await import('../js/host.js');
const root = new URL('../', import.meta.url), main = fs.readFileSync(new URL('js/main.js', root), 'utf8');
test('every line has a recording, and there are no strays', () => {
  const want = Object.values(LINES).flatMap(Object.keys).map((k) => `${k}.mp3`).sort(), have = fs.readdirSync(new URL('voice/', root)).sort(); assert.deepEqual(have, want);
  for (const f of have) assert.ok(fs.statSync(new URL(`voice/${f}`, root)).size > 4000, f);
});
test('the script and the lines in the game are the same words', () => { const doc = fs.readFileSync(new URL('docs/NARRATOR.md', root), 'utf8').replaceAll('**', ''); for (const m of Object.values(LINES)) for (const t of Object.values(m)) assert.ok(doc.includes(t), t); });
test('nothing repeats until everything has been said, and never twice running', () => {
  for (const m of Object.keys(LINES)) { const n = Object.keys(LINES[m]).length; let used = {}, last; const heard = []; for (let k = 0; k < n * 3; k++) { const d = deal(m, used); used = d.used; if (n > 1) assert.notEqual(d.id, last); last = d.id; heard.push(d.id); } assert.equal(new Set(heard.slice(0, n)).size, n, m); }
  assert.ok(deal('open', { open: ['gone'] }).id);
});
test('big moments cut in, small ones keep quiet', () => {
  assert.equal(weigh(3, 2, 0), 'say'); assert.equal(weigh(1, 2, 0), 'drop'); assert.equal(weigh(2, 2, 0), 'wait'); assert.equal(weigh(1, 0, 3000), 'drop'); assert.equal(weigh(1, 0, 20000), 'say'); assert.equal(weigh(3, 0, 0), 'say'); assert.equal(size('verdict.tie'), 2);
});
test('every moment is used by the game', () => {
  for (const m of Object.keys(LINES)) { const [a, b] = m.split('.'); if (a === 'rules') assert.match(main, /host\.rule\(/); else assert.ok(main.includes(`'${m}'`) || main.includes(`\`${a}.\${`), `${m} ${b}`); }
});
