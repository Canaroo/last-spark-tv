// Browser checks in phone-sized Chromium. Parts: motion, night, fit. `npm test` runs all three side by side;
// `node tests/play.mjs fit` runs one.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from '../tools/serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const PARTS = ['motion', 'night', 'fit'], part = process.argv[2];
if (!part) {
  const { spawn } = await import('node:child_process');
  const codes = await Promise.all(PARTS.map((x) => new Promise((r) => spawn(process.execPath, [process.argv[1], x], { stdio: 'inherit' }).on('exit', r))));
  process.exit(codes.every((c) => c === 0) ? 0 : 1);
}
const port = 8123 + PARTS.indexOf(part);
const out = new URL('./out/', import.meta.url).pathname; fs.mkdirSync(out, { recursive: true });
const server = await serve(port), browser = await chromium.launch();
const errors = [];
async function open(w, h, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, ...extra });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  // The full night only needs the order of events, so its timers run 10 times faster.
  if (part === 'night') await p.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms / 10, ...a); });
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await p.goto(`http://localhost:${port}/`); return p;
}
const night = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('last-spark-1')).night);
const tap = (p, d, i) => p.click(`[data-do="${d}"]${i === undefined ? '' : `[data-i="${i}"]`}`);
// Sends readings at 60 Hz for `ms`; kind is still, shake or a tilt.
const move = (p, kind, ms) => p.evaluate(([kind, ms]) => new Promise((done) => {
  const start = performance.now();
  const id = setInterval(() => {
    const t = performance.now(), v = { still: [0, 0, 9.8], shake: [22 * Math.sin(t / 25), 2, 9.8], left: [6, 0, 7.7], right: [-6, 0, 7.7], fire: [0, -6, 7.7] }[kind];
    dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: v[0], y: v[1], z: v[2] } }));
    if (t - start > ms) { clearInterval(id); done(); }
  }, 16);
}), [kind, ms]);
const fits = async (p, what) => {
  const bad = await p.evaluate(() => {
    const W = innerWidth, H = innerHeight, r = [];
    if (document.documentElement.scrollWidth > W) r.push('page scrolls sideways');
    for (const e of document.querySelectorAll('button,.seat,.die,h2,.poster>*')) {
      const b = e.getBoundingClientRect();
      if (b.left < -1 || b.right > W + 1) r.push(`${e.className || e.textContent} off the side`);
      if (!e.closest('.full') && (b.top < -1 || b.bottom > H + 1)) r.push(`${e.className || e.textContent} off the end`);
    }
    for (const i of document.images) if (i.complete && !i.naturalWidth) r.push(`missing picture ${i.src}`);
    return r;
  });
  assert.deepEqual(bad, [], what);
};

// 1. Real motion: shake, tilt, reload mid-turn
let p;
if (part === 'motion') {
p = await open(412, 839, { deviceScaleFactor: 2 });
await p.screenshot({ path: `${out}1-home.png` });
await tap(p, 'setup');
for (const [i, n] of ['Maya', 'Sam', 'Jo', '<b>Al</b>'].entries()) await p.fill(`#name${i}`, n);
await p.screenshot({ path: `${out}2-setup.png` });
await tap(p, 'begin');
await p.screenshot({ path: `${out}3-call.png` });
for (let i = 0; i < 4; i++) await tap(p, 'call', 1);
await move(p, 'shake', 700); await move(p, 'still', 700);
assert.equal((await night(p)).phase, 'pass', 'shaking while the phone is handed over does nothing');
await p.screenshot({ path: `${out}4-pass.png` });
let tilted = 0;
for (let turn = 0; turn < 6; turn++) {
  if ((await night(p)).phase !== 'pass') break;
  await tap(p, 'take'); await move(p, 'still', 300);
  if (!turn) await p.screenshot({ path: `${out}5-shake.png` });
  await move(p, 'shake', 700); assert.equal((await night(p)).phase, 'shake', 'no roll until the shaking stops');
  await move(p, 'still', 900);
  let st = await night(p); assert.equal(st.phase, 'choose');
  if (!turn) { await p.reload(); await tap(p, 'resume'); assert.deepEqual((await night(p)).dice, st.dice, 'reloading keeps the same dice'); await move(p, 'still', 100); }
  await p.waitForSelector('[data-do=keep]');
  if (!turn) await p.screenshot({ path: `${out}6-choose.png` });
  await tap(p, 'keep'); const total = st.players.reduce((a, x) => a + x.sparks, 0) + st.fire;
  for (const d of ['left', 'fire', 'right']) if (st.dice.includes(d)) { await move(p, 'still', 700); await move(p, d, 500); tilted++; }
  if (st.dice.some((d) => d !== 'keep')) {
    await p.waitForFunction((n) => [...document.querySelectorAll('.seat b, #burnt')].reduce((a, e) => a + +e.textContent, 0) === n, total, { timeout: 3000 });
    if (!turn) await p.screenshot({ path: `${out}6b-sent.png` });
  }
  await p.waitForFunction((t) => JSON.parse(localStorage.getItem('last-spark-1')).night.dice === null, null, { timeout: 5000 });
}
assert.ok(tilted > 0, 'tilting sent sparks');
if ((await night(p)).phase === 'pass') await tap(p, 'take'); // the poster hides the table
assert.equal(await p.locator('.seat b').count(), 4, 'names are text, not markup');
console.log('ok motion turns, tilts used:', tilted);
await p.context().close();
}

// 2. A whole night with buttons only, pushing sometimes
if (part === 'night') {
p = await open(412, 839, { reducedMotion: 'reduce', deviceScaleFactor: 2 });
await tap(p, 'setup'); await tap(p, 'drop', 3); await p.click('[data-r="3"]'); await tap(p, 'begin');
let turns = 0, duel = false, pushed = 0;
for (;;) {
  const st = await night(p);
  if (st.phase === 'done') break;
  if (st.phase === 'call') await tap(p, 'call', st.calls.indexOf(null));
  else if (st.phase === 'pass') { await tap(p, 'take'); turns++; }
  else if (st.phase === 'shake') {
    if (!duel && await p.locator('body.duel').count()) { duel = true; await p.screenshot({ path: `${out}7-duel.png` }); }
    await tap(p, 'roll'); await p.waitForFunction(() => JSON.parse(localStorage.getItem('last-spark-1')).night.phase === 'choose');
  } else if (st.phase === 'choose') {
    const b = p.locator('[data-do=push],[data-do=send]').first();
    await Promise.race([b.waitFor({ timeout: 6000 }).catch(() => {}), p.waitForFunction(() => JSON.parse(localStorage.getItem('last-spark-1')).night.phase !== 'choose', null, { timeout: 6000 }).catch(() => {})]);
    if ((await night(p)).phase !== 'choose') continue;
    if (await p.locator('[data-do=push]').count()) {
      if (turns % 2) { await tap(p, 'push'); pushed++; await p.waitForFunction(() => JSON.parse(localStorage.getItem('last-spark-1')).night.pushedNow); continue; }
      await tap(p, 'keep');
    }
    if (await p.locator('[data-do=send]').count()) await tap(p, 'send');
    await p.waitForFunction(() => JSON.parse(localStorage.getItem('last-spark-1')).night.phase !== 'choose', null, { timeout: 6000 });
  } else { if (st.round === 1) await p.screenshot({ path: `${out}8-over.png` }); await tap(p, 'next'); }
}
await p.screenshot({ path: `${out}9-done.png` });
assert.ok(duel && pushed);
console.log('ok whole night, turns:', turns, 'pushes:', pushed);
await tap(p, 'rematch'); assert.equal((await night(p)).round, 1);
await p.context().close();
}

// 3. Every screen fits, 3 and 8 players, small to large
if (part === 'fit') {
for (const [w, h] of [[360, 640], [412, 839], [720, 900]]) for (const n of [3, 8]) {
  p = await open(w, h, { reducedMotion: 'reduce' });
  await tap(p, 'setup');
  while (await p.locator('.names li').count() < n) await tap(p, 'add');
  while (await p.locator('.names li').count() > n) await tap(p, 'drop', 0);
  for (let i = 0; i < n; i++) await p.fill(`#name${i}`, 'Wwwwwwwwwwww');
  await fits(p, `setup ${w}`); await tap(p, 'begin');
  await fits(p, `call ${w}x${h} ${n}`); if (n === 8) await p.screenshot({ path: `${out}fit-call-${w}.png` });
  for (let i = 0; i < n; i++) await tap(p, 'call', 0);
  await fits(p, `pass ${w}x${h} ${n}`); if (n === 8) await p.screenshot({ path: `${out}fit-pass-${w}.png` });
  await tap(p, 'take'); await tap(p, 'roll'); await p.waitForSelector('[data-do=keep]');
  await fits(p, `choose ${w}x${h} ${n}`); if (n === 8) await p.screenshot({ path: `${out}fit-choose-${w}.png` });
  await p.context().close();
}
console.log('ok layouts');
}
assert.deepEqual(errors, []);
await browser.close(); server.close();
