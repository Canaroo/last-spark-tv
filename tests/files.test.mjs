import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const root = new URL('../', import.meta.url), read = (f) => fs.readFileSync(new URL(f, root), 'utf8');
test('every file a page or module asks for is there', () => {
  for (const f of ['index.html', 'tv.html']) for (const [, p] of read(f).matchAll(/(?:src|href)="([^"]+)"/g)) assert.ok(fs.existsSync(new URL(p, root)), `${f}: ${p}`);
  for (const f of fs.readdirSync(new URL('js/', root))) for (const [, p] of read(`js/${f}`).matchAll(/(?:from|import\()\s*'(\.[^']+)'/g)) assert.ok(fs.existsSync(new URL(p, new URL('js/', root))), `${f}: ${p}`);
});
test('the version on screen is the real one', () => assert.equal(read('js/version.js').match(/'([^']+)'/)[1], JSON.parse(read('package.json')).version));
test('the database rules are proper JSON, and shut by default', () => { const { rules } = JSON.parse(read('database.rules.json')); assert.equal(rules['.read'], false); assert.equal(rules['.write'], false); });
