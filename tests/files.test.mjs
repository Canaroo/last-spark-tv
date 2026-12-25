import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
test('the offline list holds every file the game uses, and nothing that is gone', () => {
  const listed = [...read('sw.js').match(/FILES = \[(.*?)\]/s)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((f) => f !== './').sort();
  const real = ['css', 'js', 'art', 'icons', 'fonts'].flatMap((d) => fs.readdirSync(new URL(`../${d}/`, import.meta.url)).map((f) => `${d}/${f}`))
    .filter((f) => !f.endsWith('.txt')).concat('manifest.webmanifest').sort();
  assert.deepEqual(listed, real);
});
