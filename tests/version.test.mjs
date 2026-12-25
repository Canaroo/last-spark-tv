import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { VERSION } from '../js/version.js';
test('the version on screen is the real one, and phones fetch it', () => {
  const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  assert.equal(VERSION, JSON.parse(read('package.json')).version); assert.match(read('sw.js'), new RegExp(`last-spark-${VERSION.split('.')[1]}['"]`));
});
