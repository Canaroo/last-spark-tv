// Browser checks in phone-sized Chromium. Parts: motion, night, fit, family, clear, sound, burn, council, tips, duel, heist, wild. `npm test` runs them all side by side;
// `node tests/play.mjs fit` runs one.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { game } from './game.mjs';
import { measure } from './listen.mjs';
import { legible } from './legible.mjs';
import { IDS } from '../js/tips.js';
import { serve } from '../tools/serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const PARTS = ['motion', 'night', 'fit', 'family', 'clear', 'sound', 'burn', 'council', 'tips', 'duel', 'heist', 'wild', 'swipe', 'chaos'], part = process.argv[2];
if (!part) {
  const { spawn } = await import('node:child_process');
  const codes = await Promise.all(PARTS.map((x) => new Promise((r) => spawn(process.execPath, [process.argv[1], x], { stdio: 'inherit' }).on('exit', r))));
  process.exit(codes.every((c) => c === 0) ? 0 : 1);
}
// A made-up recording: a second of quiet, then two seconds of low, rushing air.
function blowing() {
  const rate = 48000, n = rate * 3, b = Buffer.alloc(44 + n * 2); let v = 0;
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) { v += (Math.random() * 2 - 1 - v) * 0.02; b.writeInt16LE(Math.max(-1, Math.min(1, v * (i < rate ? 0.02 : 5))) * 30000, 44 + i * 2); }
  const f = new URL('./out/blow.wav', import.meta.url).pathname; fs.mkdirSync(new URL('./out/', import.meta.url), { recursive: true }); fs.writeFileSync(f, b); return f;
}
const port = 8123 + PARTS.indexOf(part);
const out = new URL('./out/', import.meta.url).pathname; fs.mkdirSync(out, { recursive: true });
const server = await serve(port), browser = await chromium.launch(part === 'family' ? { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${blowing()}`] } : {});
const errors = [];
const feel = (p) => p.evaluate(async () => (await import('/js/feel.js')).feelState());
async function open(w, h, extra = {}, fresh = false) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, ...extra });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  // Most parts play as people who've seen the first-time cards already
  if (!fresh) await p.addInitScript((ids) => { if (!localStorage['last-spark-1']) localStorage['last-spark-1'] = JSON.stringify({ seen: Object.fromEntries(ids.map((i) => [i, true])) }); }, IDS);
  // The full night only needs the order of events, so its timers run 10 times faster.
  if (part === 'night') await p.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms / 10, ...a); });
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await p.goto(`http://localhost:${port}/`); return p;
}
// Changes the saved night, then reopens it
const jump = async (p, patch) => { await p.evaluate((x) => { const v = JSON.parse(localStorage['last-spark-1']); const { sparks = {}, ...rest } = x; Object.assign(v.night, rest); for (const [i, k] of Object.entries(sparks)) v.night.players[i].sparks = k; localStorage['last-spark-1'] = JSON.stringify(v); }, patch); await p.reload(); await tap(p, 'resume'); };
const D = (who, more = {}) => ({ who, up: 0, rolls: [null, null], tries: [0, 0], done: false, ghost: null, backed: null, blame: null, ...more });
const phase = (p, x, not) => p.waitForFunction(([x, not]) => (JSON.parse(localStorage.getItem('last-spark-1')).night.phase === x) !== !!not, [x, not], { timeout: 30000 });
const night = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('last-spark-1')).night);
// The panel slides in with pauses between its steps, which look like standing still, so wait for it to finish first.
const settled = (p) => p.waitForFunction(() => !document.getAnimations().some((a) => a.animationName === 'slide' && a.playState === 'running'));
// Most parts skip the rules; the `tips` part reads them
const tap = async (p, d, i) => { await settled(p); await p.click(`[data-do="${d}"]${i === undefined ? '' : `[data-i="${i}"]`}`); if (d === 'begin' && await p.locator('.skip').count()) await p.click('.skip'); };
// Sends readings at 60 Hz for `ms`; kind is still, shake or a tilt.
const move = (p, kind, ms) => p.evaluate(([kind, ms]) => new Promise((done) => {
  const start = performance.now();
  const id = setInterval(() => {
    const t = performance.now(), v = { still: [0, 0, 9.8], shake: [22 * Math.sin(t / 25), 2, 9.8], left: [6, 0, 7.7], right: [-6, 0, 7.7], fire: [0, -6, 7.7], pass: [16 * Math.exp(-(((t - start - 300) / 60) ** 2)) - 17 * Math.exp(-(((t - start - 900) / 70) ** 2)), 3 * Math.sin(t / 200), 9.8] }[kind];
    dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: v[0], y: v[1], z: v[2] } }));
    if (t - start > ms) { clearInterval(id); done(); }
  }, 16);
}), [kind, ms]);
const seats = async (p, n) => { while (await p.locator('.camp .seat').count() < n) await tap(p, 'add'); while (await p.locator('.camp .seat').count() > n) await tap(p, 'less'); };
// Buttons and headlines are five words at most, not counting names
const wordy = (p) => p.evaluate(() => { const names = [...new Set([...document.querySelectorAll('[data-name]')].map((i) => i.value).concat((JSON.parse(localStorage.getItem('last-spark-1'))?.night?.players || []).map((q) => q.name)))].filter(Boolean);
  return [...document.querySelectorAll('#app button,#app h2')].map((e) => { let t = [...e.childNodes].filter((n) => n.nodeName !== 'SMALL').map((n) => n.textContent).join(' '); for (const n of names) t = t.replaceAll(n, ''); return t.trim(); }).filter((t) => t.split(/\s+/).length > 5); });
const fits = async (p, what) => {
  const bad = await p.evaluate(() => {
    const W = innerWidth, H = innerHeight, r = [];
    if (document.documentElement.scrollWidth > W) r.push('page scrolls sideways');
    // The showdown is one tall stack: nothing in it may run into its neighbour
    const pile = [...document.querySelectorAll('.duelling>*')].filter((e) => e.offsetHeight && e.textContent + e.innerHTML); pile.forEach((e, k) => { if (k && pile[k - 1].getBoundingClientRect().bottom > e.getBoundingClientRect().top + 2) r.push(`${e.id || e.className} overlaps`); });
    const spook = document.querySelector('#spook .mask'), h = document.querySelector('.duelling>h2'); if (spook && spook.getBoundingClientRect().top < h.getBoundingClientRect().bottom - 2) r.push('ghost over the headline');
    for (const e of document.querySelectorAll('button,.seat,.fighter,.num,.die,.delta,h2,.poster>*')) {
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
for (const [i, n] of ['Maya', 'Sam', 'Jo', '<b>Al</b>'].entries()) await p.fill(`#name${i}`, n);
await p.screenshot({ path: `${out}2-setup.png` });
await tap(p, 'begin');
await move(p, 'shake', 700); await move(p, 'still', 700);
assert.equal((await night(p)).phase, 'pass', 'shaking while the phone is handed over does nothing');
await p.screenshot({ path: `${out}4-pass.png` });
let tilted = 0;
for (const dice of [['left', 'fire', 'right'], ['fire', 'keep', 'fire'], ['keep', 'right', 'keep']]) {
  // A real shake first, then known dice so every direction gets tested
  await jump(p, { phase: 'pass', turn: 0, turns: 3, roarAt: 99, dice: null, hauntedBy: null, fire: 0, sparks: { 0: 5, 1: 3, 2: 3, 3: 3 } });
  await tap(p, 'take'); await move(p, 'still', 300); if (!tilted) await p.screenshot({ path: `${out}5-shake.png` });
  await move(p, 'shake', 700); assert.equal((await night(p)).phase, 'shake', 'no roll until the shaking stops');
  await move(p, 'still', 900); const st = await night(p); assert.equal(st.phase, 'choose'); assert.equal(st.dice.length, 3);
  if (!tilted) { await p.reload(); await tap(p, 'resume'); assert.deepEqual((await night(p)).dice, st.dice, 'reloading keeps the same dice'); }
  await jump(p, { dice }); await move(p, 'still', 100); await p.waitForSelector('.cue .phone:not(.do-shake)');
  assert.equal(await p.locator('[data-do=send],[data-do=keep]').count(), 0, 'tilting needs no button');
  if (!tilted) await p.screenshot({ path: `${out}6-choose.png` });
  if (dice[1] === 'keep') { await move(p, 'still', 700); await move(p, 'left', 500); assert.match(await p.textContent('#head'), /^Other way!/); assert.equal(await p.locator('[data-do=send]').count(), 1, 'a wrong tilt offers the button'); await p.screenshot({ path: `${out}6c-wrong.png` }); }
  for (const d of ['left', 'fire', 'right']) if (dice.includes(d)) {
    await move(p, 'still', 700); assert.equal(await p.locator(`.phone.do-${d}`).count(), 1, 'the little phone shows this tilt');
    await move(p, d, 500); tilted++;
    // The fire leaps and the player is sad, or the neighbor's delighted and the player's cross
    await p.waitForSelector(d === 'fire' ? '#fire.surge' : `.seat:not(.now).acting img[src*="-joy"]`, { timeout: 2000 });
    await p.waitForSelector(`.seat.now.acting img[src*="-${d === 'fire' ? 'sad' : 'angry'}"]`, { timeout: 2000 });
  }
  await p.waitForFunction(() => [...document.querySelectorAll('.seat>b, #burnt')].reduce((a, e) => a + +e.textContent, 0) === 14, null, { timeout: 3000 });
  await phase(p, 'pass');
}
assert.equal(tilted, 5);
// Nobody tilts: after a while the button turns up by itself
await jump(p, { phase: 'choose', turn: 0, dice: ['left', 'keep', 'keep'], sparks: { 0: 3 } }); await move(p, 'still', 100);
await p.waitForSelector('.phone.do-left'); await p.waitForSelector('[data-do=send]', { timeout: 11000 }); await tap(p, 'send'); await phase(p, 'pass');
// The one reroll asks first, and tilting does nothing until that's answered
await jump(p, { phase: 'choose', turn: 0, dice: ['left', 'keep', 'keep'], pushed: false, sparks: { 0: 3 } }); await move(p, 'still', 100); await p.waitForSelector('.phone.do-left'); await tap(p, 'push');
assert.match(await p.textContent('#head'), /ONLY match/); await p.screenshot({ path: `${out}6h-reroll.png` }); await move(p, 'still', 500); await move(p, 'left', 500); assert.equal((await night(p)).phase, 'choose', 'no tilt while deciding');
await tap(p, 'unpush'); await move(p, 'still', 700); await move(p, 'left', 500); await phase(p, 'pass');
// The wrong person tapped: hand it back, and passing the phone on never rolls
await jump(p, { phase: 'shake', turn: 0, turns: 9, roarAt: 99, dice: null, sparks: { 0: 3, 1: 3, 2: 3, 3: 3 } }); await move(p, 'still', 200); await move(p, 'pass', 1500); await move(p, 'still', 700);
assert.equal((await night(p)).phase, 'shake', 'moving the phone across the table is not a shake'); await tap(p, 'untake'); await phase(p, 'pass'); await tap(p, 'take'); assert.equal((await night(p)).phase, 'shake');
// Shaking for too long: a countdown, then it rolls without waiting for a stop
const long = move(p, 'shake', 11600); await p.waitForSelector('#time', { timeout: 9500 }); await p.waitForTimeout(450); assert.equal(await p.textContent('#time b'), '3'); await p.screenshot({ path: `${out}6i-count.png` });
await p.waitForFunction(() => document.querySelector('#time b')?.textContent === '1'); assert.equal((await night(p)).phase, 'shake'); await p.waitForFunction(() => JSON.parse(localStorage.getItem('last-spark-1')).night.phase !== 'shake', null, { timeout: 2500 });
assert.equal(await p.locator('#time').count(), 0); await long;
// A wild turn: three cubes, flicked. Shaking does nothing, a tiny nudge does nothing, a hard swipe spins longer than a soft one
const swipe = async (dx, dy, ms) => { const b = await p.locator('.live .cube3').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2, n = Math.max(2, Math.round(ms / 16)); await p.mouse.move(x, y); await p.mouse.down(); for (let k = 1; k <= n; k++) { await p.mouse.move(x + dx * k / n, y + dy * k / n); await p.waitForTimeout(ms / n); } await p.mouse.up(); };
const landed = async (k) => { const t = Date.now(); await p.waitForSelector(`#lot-${k}.done`, { timeout: 6000 }); return Date.now() - t; };
await jump(p, { phase: 'wild', turn: 0, wild: { who: null, what: null, to: null }, fire: 6, sparks: { 0: 3, 1: 4, 2: 5, 3: 1 } }); await p.waitForTimeout(500); await p.screenshot({ path: `${out}w1-ready.png` });
await move(p, 'shake', 700); await move(p, 'still', 700); await swipe(8, 0, 60); assert.equal((await night(p)).wild.who, null, 'only a real flick counts');
await swipe(60, 0, 700); const who = (await night(p)).wild.who; assert.notEqual(who, null); const soft = await landed('who');
await p.reload(); await tap(p, 'resume'); await p.waitForSelector('#lot-what.live'); assert.equal((await night(p)).wild.who, who, 'reloading keeps what was spun'); await p.waitForTimeout(400);
await swipe(190, -120, 45); await p.waitForTimeout(260); await p.screenshot({ path: `${out}w2-spinning.png` }); const hard = await landed('what') + 260; assert.ok(hard > soft, `soft ${soft}, hard ${hard}`); await p.screenshot({ path: `${out}w3-landed.png` });
await swipe(20, -150, 120); await landed('to'); await p.waitForTimeout(500); await p.screenshot({ path: `${out}w4-sentence.png` });
await p.waitForSelector('.panel.wild'); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}w5-table.png` }); await phase(p, 'wild', true);
// Nobody flicks: it goes by itself
await jump(p, { phase: 'wild', turn: 0, wild: { who: 1, what: 'steal', to: null }, sparks: { 0: 3, 1: 4, 2: 5, 3: 3 } }); await p.waitForTimeout(7000); assert.equal((await night(p)).wild.to, null); await p.waitForFunction(() => JSON.parse(localStorage.getItem('last-spark-1')).night.wild?.to !== null, null, { timeout: 3000 }); await phase(p, 'wild', true);
await jump(p, { phase: 'shake', turn: 0, dice: null, sparks: { 0: 3, 1: 3, 2: 3, 3: 3 } }); assert.equal(await p.locator('.seat>b').count(), 4, 'names are text, not markup');
console.log('ok motion turns, tilts used:', tilted);
await p.context().close();
}

// 2. A whole night with buttons only, pushing sometimes
if (part === 'night') {
p = await open(412, 839, { reducedMotion: 'reduce', deviceScaleFactor: 2 });
await tap(p, 'less'); await p.click('[data-r="3"]'); await tap(p, 'begin');
let barges = 0, turns = 0, duel = false, pushed = 0, sat = false; const saw = {};
for (;;) {
  const st = await night(p); saw[st.phase] = (saw[st.phase] || 0) + 1;
  if (st.phase === 'done') break;
  if (st.phase === 'snuff') { await tap(p, 'pinch'); await phase(p, 'snuff', true); }
  else if (st.phase === 'roar') await tap(p, 'roared');
  else if (st.phase === 'council') { await tap(p, 'argued'); sat = true; }
  else if (st.phase === 'ballot') { await tap(p, 'unseal'); await p.locator('.seat.open').first().click(); await tap(p, 'hurl'); const n = st.council.votes.filter((v) => v === null).length; await p.waitForFunction((k) => { const x = JSON.parse(localStorage['last-spark-1']).night; return x.phase !== 'ballot' || x.council.votes.filter((v) => v === null).length < k; }, n); }
  else if (st.phase === 'slips') { await p.click('[data-do=read]', { force: true }); await phase(p, 'slips', true); }
  else if (st.phase === 'verdict') { await tap(p, 'settle'); await phase(p, 'verdict', true); }
  else if (st.phase === 'final') { await p.screenshot({ path: `${out}7b-final.png` }); assert.equal(st.round, 3); await tap(p, 'opened'); }
  else if (st.phase === 'wild') { for (const k of ['who', 'what', 'to']) if (st.wild[k] === null) { await p.click('[data-do=flick]'); await p.waitForSelector(`#lot-${k}.done`); } await phase(p, 'wild', true); }
  else if (st.phase === 'showdown') {
    if (!duel) { duel = true; await p.screenshot({ path: `${out}7-duel.png` }); }
    const { duel: d } = st; if (d.done) { if (Number.isInteger(d.ghost)) { const b = p.locator('[data-do=meddle]').nth(barges++ % 3); await b.waitFor(); await b.click(); } await phase(p, 'showdown', true); continue; }
    if (d.up === 0 && d.tries[0] === 1) { await tap(p, turns % 2 ? 'hold' : 'again'); if (turns % 2) continue; } await tap(p, 'toss'); await p.waitForFunction(() => document.querySelector('[data-do=toss],[data-do=hold],[data-do=meddle],.total') || JSON.parse(localStorage['last-spark-1']).night.phase !== 'showdown');
  }
  else if (st.phase === 'pass' || st.phase === 'invaded') { await tap(p, 'take'); turns++; }
  else if (st.phase === 'shake') {
    await tap(p, 'roll'); await phase(p, 'choose');
  } else if (st.phase === 'choose') {
    const b = p.locator('[data-do=push],[data-do=send],[data-do=spray],[data-do=keep]').first(), gone = phase(p, 'choose', true).catch(() => {});
    await Promise.race([b.waitFor({ timeout: 6000 }).catch(() => {}), gone]);
    if ((await night(p)).phase !== 'choose') continue;
    if (turns % 2 && await p.locator('[data-do=push]').count()) { await tap(p, 'push'); assert.match(await p.textContent('#head'), /ONLY match/); await tap(p, 'repush'); pushed++; await p.waitForFunction(() => { const n = JSON.parse(localStorage.getItem('last-spark-1')).night; return n.pushedNow || n.phase !== 'choose'; }); continue; }
    for (const d of ['send', 'spray']) if (await p.locator(`[data-do=${d}]`).count()) { await tap(p, d); break; }
    await gone; await phase(p, 'choose', true);
  } else { if (st.round === 3) await p.screenshot({ path: `${out}8b-double.png` }); if (st.round === 1) await p.screenshot({ path: `${out}8-over.png` }); await tap(p, 'next'); }
}
await p.screenshot({ path: `${out}9-done.png` });
assert.ok(duel && pushed);
assert.equal(saw.showdown >= 3, true, 'every round ends in a showdown'); assert.ok(await p.locator('.grudges>div').count() >= 1);
console.log('ok whole night, turns:', turns, 'pushes:', pushed, 'invasions:', saw.invaded || 0, 'wild turns:', saw.wild || 0, 'barged in:', barges, 'council sat:', sat);
await p.waitForFunction(() => JSON.parse(localStorage['last-spark-1']).night.roasted); await p.waitForTimeout(200); await tap(p, 'rematch'); assert.equal((await night(p)).round, 1);
await p.context().close();
}

// 3. Every screen fits, 3 and 8 players, small to large
if (part === 'fit') {
for (const [w, h] of [[360, 640], [412, 839], [720, 900]]) for (const n of [3, 8]) {
  p = await open(w, h, { reducedMotion: 'reduce' });
  await seats(p, n);
  for (let i = 0; i < n; i++) await p.fill(`#name${i}`, 'Wwwwwwwwwwww');
  await fits(p, `setup ${w}`); await tap(p, 'begin');
  await fits(p, `pass ${w}x${h} ${n}`); if (n === 8) await p.screenshot({ path: `${out}fit-pass-${w}.png` });
  for (const [what, patch, wait] of [['choose', { phase: 'choose', dice: ['left', 'fire', 'right'], turns: 3, fire: 4 }, '[data-do=send]'], ['spray', { phase: 'choose', dice: ['keep', 'keep', 'keep'], turns: 3, fire: 4, sparks: n === 8 ? { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 } : { 1: 0 } }, '[data-do=spray]'],
    ['roarshake', { phase: 'shake', roaring: true, round: 3, dice: null, fire: 12 }, '.note'], ['final', { phase: 'final' }, '.times'], ['roar', { phase: 'roar' }, '.six'], ['wild', { phase: 'wild', wild: { who: null, what: null, to: null } }, '.lot.live'], ['wild2', { phase: 'wild', wild: { who: 0, what: 'raid', to: null } }, '#lot-to.live'], ...['swap', 'raid', 'burn'].map((what) => [what, { phase: 'wild', fire: 12, wild: { who: 0, what, to: 2 }, sparks: { 0: 13, 2: 14 } }, '.deal']), ['invaded', { phase: 'invaded', hauntedBy: 1 }, '.swoop'], ['showdown', { phase: 'showdown', duel: D([0, 2]) }, '#d20'], ['barge', { phase: 'showdown', duel: D([0, 2], { up: 1, rolls: [12, 16], tries: [2, 2], done: true, ghost: 1 }) }, '[data-do=meddle]']]) {
    await jump(p, patch); await p.waitForSelector(wait); await fits(p, `${what} ${w}x${h} ${n}`); if (n === 8) await p.screenshot({ path: `${out}fit-${what}-${w}.png` });
  }
  // The tilt guide, with the longest names
  await jump(p, { phase: 'choose', hauntedBy: null, dice: ['left', 'fire', 'right'], pushedNow: true, sparks: { 1: 3 } }); await move(p, 'still', 60); await p.waitForSelector('.phone.do-left'); await p.waitForTimeout(100);
  await fits(p, `tilt ${w}x${h} ${n}`); await p.screenshot({ path: `${out}fit-tilt-${w}-${n}.png` });
  await p.context().close();
}
console.log('ok layouts');
}
// 4. Home-made masks, ghosts and blowing out the candle
if (part === 'family') {
p = await open(412, 839, { deviceScaleFactor: 2 });
const S = () => p.evaluate(() => JSON.parse(localStorage.getItem('last-spark-1')));
const masks = () => p.evaluate(() => JSON.parse(localStorage.getItem('last-spark-masks') || '[]'));
const mk = (v, x) => p.click(`[data-mk="${v}"]${x ? `[data-v="${x}"]` : ''}`);
await p.fill('#name0', 'Maya'); await p.fill('#name1', 'Sam');
await tap(p, 'pick', 0); await p.waitForTimeout(400); await p.screenshot({ path: `${out}m1-picker.png` }); await tap(p, 'make');
await p.waitForSelector('[data-mk=shape][aria-pressed=true]');
await mk('shape', 'cat'); await mk('paint', '#2c8f9b'); await mk('fill'); await mk('paint', '#f3c02f');
const box = await p.locator('#mk').boundingBox(), at = (x, y) => [box.x + box.width * x, box.y + box.height * y];
const drag = async (...pts) => { await p.mouse.move(...at(...pts[0])); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(...at(...q), { steps: 5 }); await p.mouse.up(); };
await drag([.3, .3], [.5, .22], [.7, .3]); await mk('paint', '#c93a22'); await drag([.35, .7], [.5, .8], [.65, .7]); await mk('size'); await mk('paint', '#2b1d2e');
await drag([.12, .55], [.3, .6]); await drag([.12, .66], [.3, .65]); await drag([.88, .55], [.7, .6]); await drag([.88, .66], [.7, .65]);
await p.waitForTimeout(200); await p.screenshot({ path: `${out}m2-maker.png` });
const px = await p.evaluate(() => { const c = document.querySelector('#mk').getContext('2d'); return [[200, 90], [5, 200], [120, 260]].map(([x, y]) => [...c.getImageData(x, y, 1, 1).data]); });
assert.ok(px[0][0] > 120 && px[0][2] < 140, 'yellow paint is yellow'); assert.equal(px[1][3], 0, 'outside the mask is empty');
await mk('save'); await p.waitForSelector('.camp');
assert.equal((await masks()).length, 1); assert.equal((await S()).faces[0], (await masks())[0].id);
await tap(p, 'pick', 1); await tap(p, 'make'); await p.waitForSelector('[data-mk=shape][aria-pressed=true]');
await mk('camera'); await p.waitForSelector('#mkSnap:not([hidden])'); await p.waitForTimeout(500); await p.screenshot({ path: `${out}m3-selfie.png` });
await mk('snap'); await p.waitForTimeout(300); await p.screenshot({ path: `${out}m4-photo.png` }); await mk('save'); await p.waitForSelector('.camp');
assert.equal((await masks()).length, 2); assert.equal((await masks())[1].eyes, false);
// A mask from before the ink line gets one, once, and keeps its paint
const before = (await masks())[0].src; await p.evaluate(() => { const m = JSON.parse(localStorage.getItem('last-spark-masks')); delete m[0].inked; localStorage.setItem('last-spark-masks', JSON.stringify(m)); }); await p.reload();
await p.waitForFunction(() => JSON.parse(localStorage.getItem('last-spark-masks'))[0].inked); assert.notEqual((await masks())[0].src, before); assert.equal((await masks()).length, 2);
console.log('ok masks, bytes each:', (await masks()).map((m) => m.src.length).join(' '));
await p.screenshot({ path: `${out}m5-setup.png` });
await tap(p, 'begin');

// Sam (seat 1) has one spark and is about to lose it
await jump(p, { turn: 1, turns: 5, roarAt: 99, fire: 5, phase: 'choose', dice: ['fire'], sparks: { 1: 1 } });
await p.click('[data-do=send]'); await p.waitForSelector('[data-do=mic]'); await p.screenshot({ path: `${out}m7-snuff.png` });
await tap(p, 'mic'); await p.waitForTimeout(100); assert.equal((await feel(p)).heard, false, 'no fire noise while the microphone listens');
await p.waitForFunction(() => /rotate\((?!0deg)/.test(document.querySelector('#wick')?.style.transform || ''), null, { timeout: 6000 }); await p.screenshot({ path: `${out}m8-blow.png` });
await p.waitForSelector('.snuff .ghost', { timeout: 6000 }); await p.waitForTimeout(900); await p.screenshot({ path: `${out}m9-ghost.png` });
await p.waitForFunction(() => JSON.parse(localStorage.getItem('last-spark-1')).night.phase === 'pass'); assert.equal((await S()).mic, 'yes'); assert.equal((await feel(p)).heard, true, 'and it comes back');
console.log('ok blew the candle out');
// Sam's ghost takes over Maya's roll
await jump(p, { phase: 'choose', turn: 0, dice: ['keep', 'keep', 'fire'], invader: 1, sparks: { 0: 4 } });
await phase(p, 'invaded'); assert.match(await p.textContent('.poster h2'), /Sam's ghost/); await p.waitForTimeout(1600); await p.screenshot({ path: `${out}n1-invaded.png` });
await tap(p, 'take'); assert.match(await p.textContent('.panel h2'), /Sam/); await p.screenshot({ path: `${out}n2-ghostroll.png` }); await tap(p, 'roll');
await phase(p, 'choose'); assert.equal(await p.locator('[data-do=push]').count(), 0, 'no push on a ghost roll'); // A roll that would bring the ghost back: they can take it instead, and then nobody can reroll it
{ const rescue = { phase: 'choose', turn: 0, dice: ['left', 'left', 'keep'], invader: 1, hauntedBy: null, pushedNow: false, turns: 6, roarAt: 99, fire: 3, sparks: { 0: 4, 1: 0 } };
  await jump(p, rescue); await p.waitForSelector('[data-do=accept]'); await p.waitForTimeout(200); await p.screenshot({ path: `${out}n4-tempted.png` }); await fits(p, 'tempted'); assert.match(await p.textContent('.hint'), /brings Sam back with 2 sparks/);
  await tap(p, 'accept'); await p.waitForSelector('[data-do=send]'); assert.equal(await p.locator('[data-do=push]').count(), 0); await p.click('[data-do=send]'); await p.waitForFunction(() => JSON.parse(localStorage['last-spark-1']).night.phase !== 'choose'); assert.equal((await night(p)).players[1].sparks, 2, 'the ghost is back');
  await jump(p, rescue); await p.waitForSelector('[data-do=haunt]'); await tap(p, 'haunt'); assert.equal((await night(p)).phase, 'invaded'); }
console.log('ok invasion');
// Three keeps: spray, and the ghosts are gone from the table
await jump(p, { phase: 'choose', turn: 0, hauntedBy: null, dice: ['keep', 'keep', 'keep'], sparks: { 0: 4, 3: 0 } });
await p.waitForSelector('[data-do=spray]'); await p.screenshot({ path: `${out}n3-spray.png` }); assert.equal(await p.locator('[data-do=spray]').count(), 2, 'one button per ghost'); await tap(p, 'spray', 1); await p.waitForTimeout(800); await p.screenshot({ path: `${out}n4-spraying.png` });
await phase(p, 'choose', true); assert.deepEqual((await S()).night.banished, [1]); await jump(p, { phase: 'shake', turn: 0 }); assert.equal(await p.locator('#seat1 .asleep').count(), 1); assert.equal(await p.textContent('#seat1>b'), 'Out'); assert.equal(await p.locator('#seat3 .ghost').count(), 1, 'the other ghost stays'); console.log('ok ghost spray');
// Removing a mask in use falls back to an animal
await tap(p, 'menu'); await tap(p, 'leave'); await tap(p, 'pick', 0);
await p.locator('[data-do=bin]').first().click(); await p.locator('text=Really?').click(); assert.equal((await masks()).length, 1);
await tap(p, 'close'); await p.reload(); await tap(p, 'resume'); await p.waitForSelector('.mask');
for (const [w, h] of [[360, 640], [412, 839]]) {
  const q = await open(w, h, { reducedMotion: 'reduce' });  await tap(q, 'pick', 0); await tap(q, 'make'); await q.waitForSelector('[data-mk=shape][aria-pressed=true]');
  await fits(q, `maker ${w}`); await q.screenshot({ path: `${out}fit-maker-${w}.png` }); await q.context().close();
}
}
// 5. Everything you read must stand out from what is behind it, even with a full table on a small phone
if (part === 'sound') {
  // Every sound, played into memory and measured
  const p = await open(412, 839), one = (...a) => [a[0] + (a[1] ?? ''), 3, [a]];
  const jobs = [...'press tap slap slide rattle shake die drop pat stamp keep singe breath match steal pfft boo spray roar wild heart joy sad angry win horn'.split(' ').map((n) => one(n)), one('flick', 'left'), one('flick', 'right'), one('fwoosh', 1), one('fwoosh', 3), one('whoosh', 1), one('clack', 1), one('knock', 3), one('knock', 2), one('knock', 1), one('win', true),
    ['low', 8, [['bed', 0.1]]], ['high', 8, [['bed', 1]]], ['pile', 3, [['bed', 1], ['fwoosh', 3], ['die'], ['joy'], ['wild'], ['rattle', 1], ['roar']]]];
  const m = await p.evaluate(measure, jobs), { low, high, pile, ...sounds } = m; assert.ok(!Object.values(m).some((x) => x.nan));
  assert.ok(pile.peak < 0 && Object.values(m).every((x) => x.peak < 0), 'nothing distorts, even all at once');
  assert.deepEqual(Object.entries(sounds).filter(([, x]) => x.phone < low.phone + 3).map(([k]) => k), [], 'every sound clears the small fire, on a phone speaker');
  assert.ok(high.all > low.all + 3, `a big fire is louder: ${low.all} to ${high.all}`); assert.ok(high.all < sounds.die.loud - 6, 'even a big fire stays under the dice');
  const L = sounds.flickleft, R = sounds.flickright; assert.ok(L.early > L.late * 1.3 && R.late > R.early * 1.3, `left falls and right rises: ${L.early}>${L.late}, ${R.early}>${R.late}`); assert.ok(Math.abs(L.loud - R.loud) < 5);
  assert.ok(sounds.fwoosh3.loud > sounds.fwoosh1.loud + 2, 'the third spark hits harder'); assert.ok(sounds.knock3.late > sounds.knock2.late && sounds.knock2.late > sounds.knock1.late, 'the countdown gets deeper');
  assert.ok(Object.values(sounds).every((x) => Math.max(sounds.horn.loud, sounds.knock1.loud) >= x.loud - 1), 'nothing is louder than the countdown'); console.log('ok every sound measured');
  // Asleep until the first tap; then the fire follows the game, and the speaker button is always there
  assert.equal((await feel(p)).state, undefined); await tap(p, 'add'); await p.waitForTimeout(300); assert.equal((await feel(p)).state, 'running'); await tap(p, 'less');
  await tap(p, 'begin'); await p.waitForSelector('[data-do=take]'); const cold = (await feel(p)).heat;
  const seen = []; for (const [ph, more] of [['pass'], ['shake'], ['roar', { roaring: true }], ['final'], ['wild', { wild: { who: null, what: null, to: null } }], ['snuff', { out: 1, then: 'pass' }], ['shake', { fire: 9, roaring: true }]]) {
    await jump(p, { phase: ph, ...more }); await tap(p, 'resume').catch(() => {}); await p.waitForTimeout(150); if (await p.locator('.top .mute:visible').count() !== 1) seen.push(ph); }
  assert.deepEqual(seen, [], 'screens without the speaker button'); assert.ok((await feel(p)).heat > cold + 0.5, 'nine sparks burning is a bigger fire');
  const pressed = () => p.getAttribute('#app .mute', 'aria-pressed'); await tap(p, 'mute'); await p.waitForTimeout(500); assert.equal(await pressed(), 'false'); assert.equal((await feel(p)).state, 'suspended'); assert.equal((await feel(p)).buzzing, true);
  await p.screenshot({ path: `${out}s1-muted.png` }); await p.reload(); assert.equal(await pressed(), 'false', 'remembered'); await p.screenshot({ path: `${out}s2-home.png` }); await tap(p, 'mute'); await p.waitForTimeout(300); assert.equal((await feel(p)).state, 'running');
  await tap(p, 'resume'); await tap(p, 'menu'); await p.waitForTimeout(200); await p.screenshot({ path: `${out}s3-menu.png` }); await p.click('[data-do=buzz]'); assert.equal((await feel(p)).buzzing, false); await p.click('[data-do=sound]'); assert.equal(await pressed(), 'false');
  // An older save with its one switch off keeps both off
  await p.evaluate(() => { const v = JSON.parse(localStorage['last-spark-1']); v.sound = false; delete v.buzz; localStorage['last-spark-1'] = JSON.stringify(v); }); await p.reload(); const f = await feel(p); assert.deepEqual([f.on, f.buzzing], [false, false]);
  console.log('ok sound follows the game'); await p.context().close();
}
if (part === 'burn') {
  const NAMES = ['Cjt', 'Bella', 'Jo', 'Grandma', 'Al', 'Uncle Rob', 'Christopher', 'Bea'], put = (p, night) => p.evaluate((n) => { const v = JSON.parse(localStorage['last-spark-1'] || '{}'); n.players.forEach((q, i) => { q.face = v.faces[i] ?? ['fox', 'frog', 'owl', 'lion', 'rabbit', 'elephant', 'bear', 'cow'][i]; }); v.night = n; v.names = n.players.map((q) => q.name); localStorage['last-spark-1'] = JSON.stringify(v); }, night);
  // Everyone's roast and both buttons on one screen, however many play and however small the phone
  const bad = [];
  for (const [w, h] of [[412, 839], [360, 740], [360, 640]]) {
    const p = await open(w, h, { reducedMotion: 'reduce' }); await tap(p, 'add'); await tap(p, 'less');
    for (const n of [3, 4, 5, 6, 7, 8]) for (const go of [1, 2]) {
      const g = game(n, 5); if (go === 2) { const [a, b] = g.players.map((_, i) => i).sort((x, y) => g.players[y].score - g.players[x].score); g.players[b].score = g.players[a].score; } await put(p, g); await p.reload(); await tap(p, 'results'); await p.waitForFunction(() => JSON.parse(localStorage['last-spark-1']).night.roasted);
      bad.push(...(await p.evaluate(() => { const r = [], H = innerHeight, box = document.querySelector('.burn').getBoundingClientRect(); for (const e of document.querySelectorAll('.label,.burn .row button,.crowned h2,.crowned .hero')) { const b = e.getBoundingClientRect(); if (b.top < box.top - 4 || b.bottom > H || b.left < 0 || b.right > innerWidth || (!e.matches('.hero') && e.scrollWidth > e.clientWidth + 1)) r.push(`${e.className || e.tagName} "${e.textContent}" ${Math.round(b.top)}-${Math.round(b.bottom)}`); if (e.className === 'label' && b.height > 45) r.push(`wraps: ${e.textContent}`); } return r; })).map((x) => `${w}x${h} ${n}p ${x}`));
      if (go === 1 && [3, 4, 6, 8].includes(n)) await p.screenshot({ path: `${out}burn-${h}-${n}.png` });
      // The unluckiest draw: everyone gets the longest headline, a two-line caption and a three-figure score
      if (go === 2) bad.push(...(await p.evaluate(() => { document.querySelectorAll('.roasts li').forEach((li) => { li.querySelector('.label').textContent = 'Encore Nobody Asked For'; li.querySelector('p').textContent = 'The business was being annoying.'; li.querySelector(':scope>b').textContent = '128'; }); const r = [], hit = (a, b) => a.right > b.left; for (const li of document.querySelectorAll('.roasts li')) { const l = li.querySelector('.label').getBoundingClientRect(); if (l.height > 45 || hit(l, li.querySelector(':scope>b').getBoundingClientRect())) r.push('longest headline does not fit'); } for (const b of document.querySelectorAll('.burn .row button')) if (b.getBoundingClientRect().bottom > innerHeight) r.push('buttons off the page'); return [...new Set(r)]; })).map((x) => `${w}x${h} ${n}p ${x}`));
    }
    await p.context().close();
  }
  assert.deepEqual(bad, []); console.log('ok roasts fit');
  // The credits: last place first, the winner last; a tap skips, and only skips
  const p = await open(360, 640); await tap(p, 'add'); await tap(p, 'less'); await put(p, game(8, 5)); await p.reload(); await tap(p, 'results');
  assert.equal(await p.locator('.roasts .wait').count(), 8); await p.waitForFunction(() => document.querySelectorAll('.roasts .wait').length === 6); assert.equal(await p.locator('.roasts li').last().evaluate((e) => e.classList.contains('wait')), false); assert.equal(await p.locator('.roasts li').first().evaluate((e) => e.classList.contains('wait')), true);
  await p.waitForTimeout(400); await p.screenshot({ path: `${out}burn-reveal.png` });
  await p.click('[data-do=rematch]'); await p.waitForFunction(() => !document.querySelector('.roasts .wait')); assert.equal((await night(p)).phase, 'done', 'a tap during the credits only skips'); await p.waitForTimeout(200);
  await p.locator('.roasts li').nth(3).click(); await p.waitForTimeout(100); assert.equal(await p.locator('.roasts li').nth(3).locator('p').evaluate((e) => getComputedStyle(e).opacity), '1', 'tap a player to read their caption again');
  const said = await p.locator('.label').allTextContents(); assert.equal(new Set(said).size, 8); await tap(p, 'home'); await p.reload(); await tap(p, 'results'); assert.deepEqual(await p.locator('.label').allTextContents(), said, 'the same after reopening'); assert.equal(await p.locator('.roasts .wait').count(), 0);
  await tap(p, 'rematch'); assert.equal((await night(p)).heads, undefined); assert.ok(Object.keys(await p.evaluate(() => JSON.parse(localStorage['last-spark-1']).told)).length === 8); console.log('ok the credits roll'); await p.context().close();
}
if (part === 'clear') {
const weak = []; let count = 0;
// The colour below is `--char` in the style sheet
// Everything you play with has a dark edge all round, whatever it's sitting on: parchment, its own colour, the tray or the ground
{
  const q = await open(412, 839), poor = await q.evaluate(async () => {
    const { ANIMALS } = await import('/js/art.js'), lin = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b), hex = (h) => lum(...[1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))), out = [];
    const jobs = [...ANIMALS.flatMap(([n, w]) => ['happy', 'worried', 'out', 'joy', 'sad', 'angry'].map((m) => [`${n}-${m}`, ['#fffaf0', w]])), ['ghost', ['#fffaf0', '#2c7f86', '#80594a']], ['token', ['#fffaf0', '#80594a', '#2b5d50']], ...['keep', 'send', 'fire', 'back', 'wild'].map((d) => [`die-${d}`, ['#e2c497', '#fffaf0']])];
    for (const [n, backs] of jobs) {
      const i = new Image(); i.src = `art/${n}.webp`; await i.decode(); const w = i.width, c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, w, w).data, solid = (x, y) => x >= 0 && y >= 0 && x < w && y < w && d[(y * w + x) * 4 + 3] > 200, L = [];
      for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (solid(x, y) && !(solid(x - 2, y) && solid(x + 2, y) && solid(x, y - 2) && solid(x, y + 2))) { const k = (y * w + x) * 4; L.push(lum(d[k], d[k + 1], d[k + 2])); }
      for (const b of backs) { const B = hex(b), share = L.filter((v) => (Math.max(v, B) + 0.05) / (Math.min(v, B) + 0.05) < 1.8).length / L.length; if (share > 0.05) out.push(`${n} on ${b}: ${Math.round(share * 100)}% of its edge blends in`); }
    }
    return out;
  });
  assert.deepEqual(poor, []); console.log('ok every piece stands out'); await q.context().close();
}
for (const [w, h, n] of [[412, 839, 4], [412, 839, 8], [360, 640, 8]]) {
  p = await open(w, h, { reducedMotion: 'reduce' });
  const look = async (what) => { const long = await wordy(p); assert.deepEqual(long, [], `${what}: more than five words`); const r = await legible(p); count += r.length; assert.ok(r.length > 1, what); for (const t of r) if (t.contrast < 4.5 || t.busy > 12 || t.size < 16) weak.push(`${what} ${w}x${h} ${n}p: "${t.text}" contrast ${t.contrast}, busy ${t.busy}, size ${t.size}`); await p.screenshot({ path: `${out}clear-${what}-${w}-${n}.png` }); };
  await look('home'); await seats(p, n);
  for (let i = 0; i < n; i++) await p.fill(`#name${i}`, ['Maya', 'Sam', 'Jo', 'Grandma', 'Al', 'Uncle Rob', 'Christopher', 'Bea'][i]);
  await look('camp'); await tap(p, 'pick', 0); await look('picker'); await tap(p, 'close'); await settled(p); await p.click('[data-do=begin]'); for (let k = 0; k < 7; k++) { await look(`rules${k + 1}`); await p.click('.tour .go'); } await look('pass'); await tap(p, 'take'); await look('shake');
  await jump(p, { phase: 'choose', turns: 3, dice: ['left', 'fire', 'right'], fire: 3 }); await p.waitForSelector('[data-do=send]'); await look('choose');
  await tap(p, 'push'); await look('strike'); for (const chaos of ['mercy', 'potato']) { await jump(p, { chaos, potato: null, pushedNow: true }); await p.waitForSelector('#tell'); await p.waitForTimeout(900); await look(chaos); } await jump(p, { chaos: null, pushedNow: false });
  { const votes = Array(n).fill(null), hot = { round: 5, rounds: 5, turns: 20, roaring: true, pushedNow: false }; await p.evaluate(() => { const v = JSON.parse(localStorage['last-spark-1']); v.night.players[2].owes = 2; localStorage['last-spark-1'] = JSON.stringify(v); }); await jump(p, { ...hot, phase: 'council', council: { votes, fight: false, die: null } }); await look('council'); await jump(p, { phase: 'ballot' }); await look('ballotpass'); await tap(p, 'unseal'); await p.waitForTimeout(150); await look('ballot');
  await jump(p, { phase: 'slips', council: { votes: votes.map((_, i) => (i === 2 ? 0 : 2)), fight: false, die: null } }); await look('gather'); await p.click('[data-do=read]', { force: true }); await p.waitForTimeout(3600); await look('reading'); await jump(p, { phase: 'verdict', council: { votes: votes.map((_, i) => (i === 2 ? 0 : 2)), fight: false, die: null } }); await look('verdict'); await tap(p, 'fight'); await look('fight'); await jump(p, { phase: 'shake', turn: 2, council: null }); await look('owing'); await jump(p, { round: 1, rounds: 3, roaring: false, turn: 0 }); await p.evaluate(() => { const v = JSON.parse(localStorage['last-spark-1']); v.night.players[2].owes = 0; localStorage['last-spark-1'] = JSON.stringify(v); }); }
  await jump(p, { roaring: true, phase: 'choose', dice: ['keep', 'keep', 'keep'], sparks: { 2: 0, 3: 0 } }); await p.waitForSelector('[data-do=spray]'); await look('spray');
  await jump(p, { dice: ['keep', 'keep', 'keep'], fire: 4, sparks: { 2: 3, 3: 3 } }); await p.waitForFunction(() => /rob the fire/.test(document.querySelector('#head').textContent)); assert.match(await p.textContent('#acts'), /1 spark from the fire/); await look('rob'); await jump(p, { phase: 'choose', turn: 0, fire: 3, sparks: { 2: 0, 3: 0 } });
  await jump(p, { phase: 'wild', wild: { who: null, what: null, to: null } }); await look('wild'); await jump(p, { phase: 'wild', wild: { who: 0, what: 'raid', to: null } }); await look('wild2'); for (const what of ['swap', 'raid']) { await jump(p, { phase: 'wild', fire: 9, wild: { who: 0, what, to: 1 }, sparks: { 0: 3, 1: 6 } }); await look(what); }
  await jump(p, { phase: 'invaded', hauntedBy: 2 }); await look('invaded'); await jump(p, { phase: 'roar' }); await look('roar'); await jump(p, { phase: 'final', round: 5 }); await look('final'); await jump(p, { phase: 'shake', hauntedBy: null, round: 5, rounds: 5, turns: 20, fire: 9, banished: [2] }); await look('double');
  await jump(p, { phase: 'snuff', then: 'pass', out: 2 }); await look('snuff');
  await jump(p, { phase: 'over', result: { winner: 1, gains: Array.from({ length: n }, (_, i) => ({ fire: i === 1 ? 18 : 0, ghost: i === 2 ? 4 : 0 })) } }); await look('over');
  await jump(p, { phase: 'showdown', duel: D([0, 1]) }); await look('showdown'); await jump(p, { phase: 'showdown', duel: D([0, 1], { rolls: [10, null], tries: [1, 0] }) }); await look('hold'); await jump(p, { phase: 'showdown', duel: D([0, 1], { up: 1, rolls: [10, 4], tries: [1, 1] }) }); await look('beat'); await jump(p, { phase: 'showdown', duel: D([0, 1], { up: 1, rolls: [10, 16], tries: [1, 1], done: true, ghost: 2 }) }); await p.waitForSelector('[data-do=meddle]'); await look('barge');
  await tap(p, 'menu'); await look('menu'); await p.click('dialog [data-do=how]'); await look('how');
  await p.evaluate(() => { const v = JSON.parse(localStorage['last-spark-1']); Object.assign(v.night, { grudges: { '0-1': 7, '2-3': 4, '1-0': 1 } }); v.night.phase = 'over'; v.night.round = v.night.rounds; localStorage['last-spark-1'] = JSON.stringify(v); });
  await p.reload(); await tap(p, 'resume'); await tap(p, 'next'); await look('done');
  await p.context().close();
}
assert.deepEqual(weak, []);
console.log('ok readable,', count, 'pieces of text');
}

// 8. Striking a match, and the Council, with real drags
if (part === 'council') {
const drag = async (p, sel, to, shot) => {
  const a = await p.locator(sel).first().boundingBox(), b = await p.locator(`#seat${to} > .mask`).boundingBox(), x = a.x + a.width / 2, y = a.y + a.height / 2, tx = b.x + b.width / 2, ty = b.y + b.height / 2;
  await p.mouse.move(x, y); await p.mouse.down(); for (let k = 1; k <= 6; k++) { await p.mouse.move(x + (tx - x) * k / 12, y + (ty - y) * k / 12); await p.waitForTimeout(16); }
  assert.equal(await p.locator('.seat.lit').getAttribute('id'), `seat${to}`, 'half way there and already lit'); if (shot) { await p.waitForTimeout(250); await p.screenshot({ path: `${out}${shot}.png` }); } await p.mouse.up();
};
const shot = (p, n) => p.screenshot({ path: `${out}${n}.png` });
p = await open(412, 839, { deviceScaleFactor: 2 }); await seats(p, 5);
for (const [i, n] of ['Maya', 'Sam', 'Jo', 'Grandma', 'Al'].entries()) await p.fill(`#name${i}`, n); await tap(p, 'begin');
const roll = { phase: 'choose', turn: 0, turns: 6, roarAt: 99, fire: 4, hauntedBy: null, invader: null, pushedNow: false, dice: ['left', 'fire', 'right'], sparks: { 0: 5, 1: 3, 2: 0, 3: 4, 4: 2 } };
await jump(p, roll); await p.waitForSelector('[data-do=push]'); await shot(p, 'c1-roll'); await tap(p, 'push'); await p.waitForTimeout(200); await shot(p, 'c2-strike'); assert.equal(await p.locator('.strike button').count(), 2, 'save it or reroll'); await tap(p, 'repush'); await p.waitForFunction(() => JSON.parse(localStorage['last-spark-1']).night.players[0].pushed);
await jump(p, { ...roll, dice: ['left'] }); await p.waitForTimeout(1500); assert.equal(await p.locator('[data-do=push]').count(), 0, 'one match a round');
await jump(p, { phase: 'roar', roaring: true, roarAt: 1, round: 5, rounds: 5, turn: 2, dice: null, sparks: { 0: 6, 1: 3, 2: 1, 3: 2, 4: 0 } }); await tap(p, 'roared'); await p.waitForTimeout(900); await shot(p, 'c6-council');
const clock = +(await p.textContent('#clock')); await tap(p, 'menu'); await p.waitForTimeout(2300); assert.ok(clock - +(await p.textContent('#clock')) <= 1, 'the menu stops the clock'); await p.click('dialog [data-do=close]'); await tap(p, 'argued');
assert.equal((await night(p)).phase, 'ballot'); await p.waitForTimeout(900); await shot(p, 'c7-pass');
for (const [v, to] of [[3, 0], [4, 0], [0, 1], [1, 0]]) { await tap(p, 'unseal'); await settled(p); if (v === 0) assert.equal(await p.locator('.seat.open').count(), 2); await drag(p, '#slip', to, v === 3 && 'c8-vote'); await p.waitForFunction((k) => JSON.parse(localStorage['last-spark-1']).night.council.votes[k] !== null, v); assert.equal(await p.locator('.votes').count(), 0, 'nobody sees a running count'); }
await tap(p, 'unseal'); await p.reload(); await tap(p, 'resume'); await p.waitForSelector('[data-do=unseal]', { timeout: 3000 }); await tap(p, 'unseal'); await drag(p, '#slip', 0); await phase(p, 'slips');
await p.waitForTimeout(1500); await shot(p, 'c9a-down'); await p.waitForTimeout(3000); assert.equal(await p.locator('#slip,.votes').count(), 0, 'nothing is read until somebody asks'); await p.click('[data-do=read]', { force: true }); await p.waitForTimeout(5200); await shot(p, 'c9-slips'); await p.waitForFunction(() => /last slip/.test(document.querySelector('#head')?.textContent), null, { timeout: 15000 }); await p.waitForTimeout(400); await shot(p, 'c9b-last'); await phase(p, 'verdict'); await p.waitForTimeout(700); await shot(p, 'c10-verdict');
const bench = await night(p); await tap(p, 'fight'); await p.waitForTimeout(600); await shot(p, 'c11-fight'); await move(p, 'still', 300); await move(p, 'shake', 800); await move(p, 'still', 600); await p.waitForFunction(() => JSON.parse(localStorage['last-spark-1']).night.council?.die); await phase(p, 'verdict', true); let st = await night(p); assert.equal(st.phase, 'pass'); assert.ok(st.players[0].sparks === 6 && st.players[1].sparks === 2 || st.players[0].sparks === 3);
// Both endings of a fight, on the poorest player who can be picked
for (const [die, want, owes] of [['keep', [5, 2, 1, 2, 0], 0], ['fire', [6, 3, 1, 1, 0], 2]]) { await p.evaluate(([b, die]) => { const v = JSON.parse(localStorage['last-spark-1']); v.night = { ...b, council: { votes: [3, 3, 3, 0, 3], fight: true, die } }; localStorage['last-spark-1'] = JSON.stringify(v); }, [bench, die]); await p.reload(); await tap(p, 'resume'); await p.waitForTimeout(3300); await shot(p, `c12-${die}`); await phase(p, 'verdict', true); st = await night(p); assert.deepEqual(st.players.map((q) => q.sparks), want); assert.equal(st.players[3].owes, owes); }
// The debt burns what lands on them, on screen as well as in the rules
await jump(p, { phase: 'choose', turn: 2, dice: ['left', 'left', 'left'], pushedNow: true, council: null, sparks: { 2: 4 } }); await tap(p, 'send').catch(() => {}); await p.waitForTimeout(900); await shot(p, 'c13-iou'); await phase(p, 'choose', true); st = await night(p); assert.equal(st.players[3].sparks, 2); assert.equal(st.players[3].owes, 0);
// Nobody votes: eight seconds each, then it moves on
await jump(p, { phase: 'ballot', turn: 0, council: { votes: [null, 0, 0, 0, 0], fight: false, die: null }, sparks: { 0: 4, 1: 4, 2: 0, 3: 1, 4: 1 } }); await tap(p, 'unseal'); assert.equal(await p.locator('.seat.open').count(), 1); await p.waitForFunction(() => JSON.parse(localStorage['last-spark-1']).night.phase === 'slips', null, { timeout: 12000 }); assert.equal((await night(p)).council.votes[0], -1);
await jump(p, { phase: 'verdict', council: { votes: [1, 0, 0, 0, 0], fight: false, die: null } }); await tap(p, 'settle'); await phase(p, 'verdict', true); assert.equal((await night(p)).players[0].sparks, 2); console.log('ok matches, votes, fights and debts');
await p.context().close();
for (const [w, h, n] of [[360, 640, 8], [412, 839, 8], [320, 568, 3]]) {
  p = await open(w, h, { reducedMotion: 'reduce' }); await seats(p, n); for (let i = 0; i < n; i++) await p.fill(`#name${i}`, 'Christopher'); await tap(p, 'begin'); const base = { turn: 0, turns: 9, roarAt: 9, roaring: true, round: 5, rounds: 5, fire: 6, sparks: { 0: 3, 1: 12, 2: 2 } };
  await p.evaluate(() => { const v = JSON.parse(localStorage['last-spark-1']); v.night.players[2].owes = 2; localStorage['last-spark-1'] = JSON.stringify(v); });
  const see = async (k) => { await p.waitForTimeout(250); await fits(p, `${k} ${w}x${h}`); assert.deepEqual(await wordy(p), []); await shot(p, `cf-${k}-${w}x${h}-${n}`); };
  await jump(p, { ...base, phase: 'choose', dice: ['left', 'right', 'left'] }); await tap(p, 'push'); await see('strike');
  const votes = Array(n).fill(null); await jump(p, { ...base, phase: 'council', council: { votes, fight: false, die: null } }); await see('council'); await jump(p, { ...base, phase: 'ballot' }); await see('pass'); await tap(p, 'unseal'); await see('ballot');
  const all = votes.map((_, i) => (i === 1 ? 0 : 1)); await jump(p, { ...base, phase: 'slips', council: { votes: all, fight: false, die: null } }); await see('gather'); await p.click('[data-do=read]', { force: true }); await p.waitForTimeout(3600); await see('slips'); if (n > 3) { const v = votes.map((_, i) => (i === 2 ? 0 : 2)); await jump(p, { ...base, phase: 'verdict', council: { votes: v, fight: false, die: null } }); await see('verdict'); await tap(p, 'fight'); await see('fight'); }
  await p.context().close();
}
console.log('ok the Council fits');
}

// 9. A table that has never played: each new thing introduces itself once, and nothing runs on behind the card
if (part === 'tips') {
// Someone new at the table: the rules go round, a page each, before the first round
for (const [w, h, n] of [[412, 839, 3], [360, 640, 8]]) {
  const p = await open(w, h, {}, true), who = n === 8 ? Array.from({ length: 8 }, (_, i) => `Christophe${i}`) : ['Maya', 'Sam', 'Jo']; await seats(p, n); for (const [i, x] of who.entries()) await p.fill(`#name${i}`, x); await settled(p); await p.click('[data-do=begin]');
  for (let k = 0; k < 7; k++) {
    await p.waitForSelector(`.dots i:nth-child(${k + 1}).on`); await p.waitForTimeout(150); assert.match(await p.textContent('.reader'), new RegExp(who[k % n])); assert.deepEqual(await wordy(p), []);
    assert.deepEqual(await p.evaluate(() => { const l = document.querySelector('.leaf'), g = document.querySelector('.tour .go').getBoundingClientRect(); return [l.scrollHeight > l.clientHeight + 1, g.bottom > innerHeight, [...document.querySelectorAll('.tour img')].some((i) => !i.complete || !i.naturalWidth)]; }), [false, false, false], `page ${k + 1} at ${w}`);
    if (k === 1) { await p.click('.tour [data-i="-1"]'); await p.waitForSelector('.dots i:nth-child(1).on'); await p.click('.tour .go'); }
    await p.click('.tour .go');
  }
  await phase(p, 'pass'); await tap(p, 'take'); await phase(p, 'shake'); assert.equal(await p.evaluate(() => document.querySelector('#tip').open), false, 'the first two cards were in the rules');
  await tap(p, 'menu'); await p.click('dialog [data-do=leave]'); await settled(p); await p.click('[data-do=begin]'); await p.waitForTimeout(300); assert.equal(await p.locator('.tour').count(), 0, 'everyone knows the rules now');
  await tap(p, 'menu'); await p.click('dialog [data-do=leave]'); await p.fill('#name0', 'Newbie'); await settled(p); await p.click('[data-do=begin]'); await p.waitForSelector('.tour'); await p.click('.skip'); await phase(p, 'pass'); await p.context().close();
}
console.log('ok the rules go round');
const met = new Set(), card = async (p, id, says) => {
  await p.waitForSelector('#tip[open]'); const t = await p.textContent('#tip'); assert.match(t, says, id); await p.waitForTimeout(350); await p.screenshot({ path: `${out}t-${id}-${p.viewportSize().width}.png` });
  const bad = await p.evaluate(() => { const b = document.querySelector('#tip').getBoundingClientRect(), g = document.querySelector('#tip .go').getBoundingClientRect(), names = JSON.parse(localStorage['last-spark-1']).night.players.map((q) => q.name); let h = document.querySelector('#tip h2').textContent; for (const n of names) h = h.replaceAll(n, ''); return [b.top < 0 || g.bottom > innerHeight || document.querySelector('#tip').scrollHeight > document.querySelector('#tip').clientHeight + 1 ? 'does not fit' : '', h.trim().split(/\s+/).filter((w) => /\w/.test(w)).length > 5 ? 'long headline' : '', [...document.querySelectorAll('#tip img')].some((i) => !i.complete || !i.naturalWidth) ? 'missing picture' : ''].filter(Boolean); }); assert.deepEqual(bad, [], id);
  met.add(id);
}, learn = async (p) => { await p.click('[data-do=learned]'); await p.waitForFunction(() => !document.querySelector('#tip').open); };
const quiet = async (p, why) => { await p.waitForTimeout(250); assert.equal(await p.locator('#tip[open]').count(), 0, why); };
for (const [w, h, n, who] of [[412, 839, 4, ['Maya', 'Sam', 'Jo', 'Al']], [360, 640, 8, Array(8).fill('Christopher')]]) {
  met.clear(); p = await open(w, h, { deviceScaleFactor: 2, reducedMotion: 'reduce' }, true); await seats(p, n); for (let i = 0; i < n; i++) await p.fill(`#name${i}`, who[i]); await tap(p, 'begin');
  await card(p, 'start', /last two lit fight for the fire/); await learn(p); await p.reload(); await tap(p, 'resume'); await card(p, 'round', /Not one lap of the table.*two candles are lit.*everyone relights/); await learn(p); await p.reload(); await tap(p, 'resume'); await quiet(p, 'once is enough'); assert.match(await p.textContent('.lit'), /^[48] still lit\. Round ends at 2\.$/); await tap(p, 'take');
  await card(p, 'roll', /goes to that neighbor/); if (w === 412) { await move(p, 'shake', 700); await move(p, 'still', 500); assert.equal((await night(p)).phase, 'shake', 'no rolling behind the card'); } await learn(p);
  const base = { turns: 6, roarAt: 99, fire: 4, hauntedBy: null, invader: null, pushedNow: false, turn: 0 };
  await jump(p, { ...base, phase: 'choose', dice: ['left', 'fire', 'right'] }); await card(p, 'match', /don't have to take this roll/); if (w === 412) { await move(p, 'left', 600); assert.equal((await night(p)).phase, 'choose', 'no tilting behind the card'); } await learn(p); await p.waitForSelector('[data-do=push]');
  await jump(p, { ...base, phase: 'shake', dice: null }); await tap(p, 'stake'); await card(p, 'chaos', /everyone else burns 1/); assert.ok(!(await night(p)).staked, 'nothing goes in behind the card'); await learn(p); await p.waitForSelector('.die.odd');
  await jump(p, { ...base, staked: false, phase: 'snuff', out: 1, then: 'pass', sparks: { 1: 0 } }); await tap(p, 'pinch'); await card(p, 'ghost', /ghosts still play/); assert.equal((await night(p)).phase, 'snuff'); await learn(p); await phase(p, 'pass');
  await jump(p, { ...base, phase: 'invaded', hauntedBy: 1 }); await card(p, 'haunt', /throws .+'s dice again/); await learn(p); await quiet(p, 'once'); await jump(p, { ...base, turn: 0, phase: 'choose', dice: ['left'], pushedNow: true }); await tap(p, 'send').catch(() => {}); await card(p, 'back', /lit again/); await learn(p); await phase(p, 'pass'); assert.equal((await night(p)).players[1].sparks, 1);
  await jump(p, { ...base, phase: 'choose', dice: ['keep', 'keep'], sparks: { 1: 0 } }); await card(p, 'spray', /take back 1 spark/); await learn(p); await p.waitForSelector('[data-do=spray]');
  await jump(p, { ...base, phase: 'wild', wild: { who: null, what: null, to: null } }); await card(p, 'wild', /three cubes/); await learn(p);
  await jump(p, { ...base, phase: 'council', wild: null, roaring: true, round: 3, rounds: 3, council: { votes: Array(n).fill(null), fight: false, die: null }, sparks: { 0: 3, 1: 3, 2: 3 } }); await card(p, 'council', /vote in secret/); await p.waitForTimeout(1500); assert.equal(await p.textContent('#clock'), '20', 'the clock waits'); await learn(p); await p.waitForFunction(() => +document.querySelector('#clock').textContent < 20);
  await jump(p, { phase: 'verdict', council: { votes: Array.from({ length: n }, (_, i) => (i ? 0 : 1)), fight: false, die: null } }); await p.waitForSelector('[data-do=fight]'); await quiet(p, 'that screen explains itself');
  await jump(p, { ...base, council: null, phase: 'showdown', duel: D([0, 1]), sparks: Object.fromEntries(Array.from({ length: n }, (_, i) => [i, i < 2 ? 3 : 0])) }); await card(p, 'duel', /must keep it/); await learn(p); await p.reload(); await tap(p, 'resume'); await quiet(p, 'once');
  assert.deepEqual([...met].sort(), [...IDS].sort(), 'every card was met'); await tap(p, 'menu'); await p.click('dialog [data-do=how]'); await p.click('[data-do=replay]'); assert.equal(await p.isDisabled('[data-do=replay]'), true); await p.click('dialog [data-do=close]'); await p.reload(); await tap(p, 'resume'); await p.waitForSelector('#tip[open]'); await p.keyboard.press('Escape'); await p.waitForFunction(() => JSON.parse(localStorage['last-spark-1']).seen.duel); await p.context().close();
}
console.log('ok every card shows once, waits, and fits');
}

// 10. The showdown: flicks with a real finger, numbers decided in advance
if (part === 'duel') {
p = await open(412, 839, { deviceScaleFactor: 2 }); for (const [i, n] of ['Dad', 'Lena', 'Jo', 'Maya'].entries()) await p.fill(`#name${i}`, n); await tap(p, 'begin');
const force = (p, ...n) => p.evaluate((list) => { let i = 0; const real = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (a) => { if (i < list.length) { a[0] = Math.floor(list[i++] * 2 ** 32); return a; } return real(a); }; }, n), die = (n) => (n - 0.5) / 20;
const swipe = async (p, dx = 150, dy = -60) => { const b = await p.locator('#d20').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await p.mouse.move(x, y); await p.mouse.down(); for (let k = 1; k <= 5; k++) { await p.mouse.move(x + dx * k / 5, y + dy * k / 5); await p.waitForTimeout(12); } await p.mouse.up(); };
const shot = (n) => p.screenshot({ path: `${out}${n}.png` }), start = { phase: 'showdown', fire: 12, turns: 9, turn: 3, wild: null, hauntedBy: null, duel: D([0, 1]), sparks: { 0: 2, 1: 3, 2: 0, 3: 0 } };
const until = (sel) => p.waitForSelector(sel), says = async (re) => assert.match(await p.textContent('#head') + ' ' + await p.textContent('#does'), re);
// Exactly the way it was described: Dad rolls 10, tries again, gets 4 and is stuck with it. Lena beats it first time.
await jump(p, start); await force(p, die(10), die(4), die(11), 0.99); await says(/Dad, flick the die!.*Sparks don't count here.*Highest number wins/); await p.waitForTimeout(500); await shot('d1-start');
await swipe(p); await p.waitForTimeout(500); await shot('d2-spin'); await until('[data-do=again]'); assert.equal(await p.textContent('#seat0 .num'), '10'); await says(/Only a 10, Dad.*must keep it/); await shot('d3-ten');
await swipe(p); await p.waitForTimeout(300); assert.deepEqual((await night(p)).duel.tries, [1, 0], 'a stray swipe throws nothing away'); await p.reload(); await tap(p, 'resume'); await force(p, die(4), die(11), 0.99); assert.equal(await p.textContent('#seat0 .num'), '10', 'a reload remembers'); await tap(p, 'again'); await swipe(p, -160, 20);
await p.waitForFunction(() => /beat that 4/.test(document.querySelector('#head').textContent)); await says(/Pass Lena the phone.*5 or more/); await shot('d4-beat'); await swipe(p); await until('.total'); await says(/Lena wins the round/); assert.match(await p.textContent('.totals'), /Lena: 0 \+ 12 = 12.*Dad: 0 \+ 6 = 6/s); await p.waitForTimeout(900); await shot('d5-win'); await phase(p, 'snuff'); let st = await night(p); assert.equal(st.out, 0); assert.equal(st.players[1].score, 12);
// Lena misses twice, and a tie is a miss. Then a ghost: help Dad, help Lena, or stay out.
const end = async (...n) => { await jump(p, { ...start, players: st.players.map((q) => ({ ...q, score: 0, haunts: 0 })), duel: D([0, 1], { up: 1, rolls: [14, 9], tries: [1, 1] }) }); await force(p, ...n); await says(/Last chance, Lena.*15 or more/); await swipe(p); };
await end(die(14), 0, 0); await until('[data-do=meddle]'); await says(/Jo's ghost barges in.*Dad is winning.*you score 2/); assert.equal(await p.locator('[data-do=meddle]').count(), 3); await p.waitForTimeout(400); await shot('d6-ghost'); await p.reload(); await tap(p, 'resume'); await until('[data-do=meddle]'); await force(p, die(3)); await p.click('[data-do=meddle][data-i="1"]'); await until('.total'); await says(/Lena wins.*Jo backed the winner: \+2/); await p.waitForTimeout(500); await shot('d7-backed'); await phase(p, 'snuff'); st = await night(p); assert.deepEqual(st.players.map((q) => q.score), [6, 12, 2, 0]);
await end(die(14), 0, 0); await until('[data-do=meddle]'); await p.click('[data-do=meddle][data-i=""]'); await until('.total'); await says(/Dad wins the round/); await phase(p, 'snuff'); st = await night(p); assert.deepEqual(st.players.map((q) => q.score), [12, 6, 0, 0]);
// A 20
await jump(p, start); await force(p, die(20)); await swipe(p); await p.waitForFunction(() => /TWENTY/.test(document.querySelector('#head').textContent)); await p.waitForTimeout(300); await shot('d8-twenty'); await p.waitForFunction(() => /a 20/.test(document.querySelector('#does').textContent));
// A game saved by the last version, mid-showdown and mid-guess
await jump(p, { phase: 'showdown', duel: { who: [0, 1], stake: 2, roll: [2, 5] }, sparks: { 0: 2, 1: 3, 2: 0, 3: 0 } }); await says(/Dad, flick/); await jump(p, { phase: 'call', calls: [0, 1, 2, 3], turn: 0 }); await until('[data-do=take]');
await p.context().close(); console.log('ok the showdown');
// Every side shows its own number, square to the front, with its name on the box
const q = await open(360, 640); const same = await q.evaluate(async () => { const { createD20, sides } = await import('/js/d20.js'); const c = document.createElement('canvas'); c.style.cssText = 'width:300px;height:300px;position:fixed;left:0;top:0;z-index:99'; document.body.append(c); const d = createD20(c), out = new Set(); for (const n of sides()) { d.show(n); out.add(c.toDataURL()); } const t = []; for (let i = 0; i < 60; i++) { const a = performance.now(); d.drag([1, 0.3], i * 5); c.getContext('2d').getImageData(0, 0, 1, 1); t.push(performance.now() - a); } t.sort((a, b) => a - b); return [new Set(sides()).size, out.size, t[30]]; }); assert.deepEqual(same.slice(0, 2), [20, 20]); console.log('ok 20 sides, ms to draw:', same[2].toFixed(1)); await q.context().close();
}

// 11. Robbing the fire: every step can be followed, and the numbers move when the spark does
if (part === 'heist') {
const rob = { phase: 'choose', turn: 0, turns: 4, roarAt: 99, wild: null, invader: null, hauntedBy: null, dice: ['keep', 'keep', 'keep'], fire: 6, sparks: { 0: 3, 1: 2, 2: 2, 3: 2 } }, nums = (p) => p.evaluate(() => [+document.querySelector('#seat0>b').textContent, +document.querySelector('#burnt').textContent]);
const head = (p, re) => p.waitForFunction((x) => new RegExp(x).test(document.querySelector('#head')?.textContent), re, { timeout: 15000 });
for (const [w, h, n, more] of [[412, 839, 4, {}], [360, 640, 8, { round: 5, rounds: 5 }], [412, 839, 3, { reducedMotion: 'reduce' }]]) {
  const { reducedMotion, ...patch } = more; p = await open(w, h, reducedMotion ? { reducedMotion } : {}); await seats(p, n); for (const [i, x] of ['Dad', 'Lena', 'Jo'].entries()) await p.fill(`#name${i}`, x); await tap(p, 'begin');
  const m = patch.round ? 2 : 1, shot = (k) => p.screenshot({ path: `${out}h-${w}-${n}-${k}.png` }); await jump(p, { ...rob, ...patch, sparks: Object.fromEntries(Array.from({ length: n }, (_, i) => [i, i ? 2 : 3])) });
  await head(p, 'All sparks'); let t0 = Date.now(); await p.waitForTimeout(700); assert.deepEqual(await nums(p), [3, 6 * m], 'nothing moves before it is explained'); assert.equal(await p.locator('.delta').count(), 0); await fits(p, 'bow'); await shot(1);
  await head(p, 'rob the fire'); assert.deepEqual(await nums(p), [3, 6 * m]); await p.waitForTimeout(500); await shot(2); await p.waitForSelector('.fire .delta'); await p.waitForTimeout(600); assert.deepEqual(await nums(p), [3, 5 * m], 'it has left the fire but not landed'); await shot(3); if (!reducedMotion) { await p.waitForTimeout(1000); await shot(4); }
  await head(p, 'Got one'); const t1 = Date.now(); assert.deepEqual(await nums(p), [4, 5 * m]); assert.match(await p.textContent('#acts'), /Dad had 3. Now 4/); await p.waitForTimeout(500); await fits(p, 'got one'); await shot(5);
  await phase(p, 'choose', true); assert.ok(Date.now() - t1 > 2400, 'time to read the result'); assert.ok(Date.now() - t0 < 11000, 'but not all night'); assert.equal((await night(p)).players[0].sparks, 4); assert.equal((await night(p)).fire, 5);
  if (n === 4) {   // Owing the fire, choosing it over a ghost, and leaving halfway through
    await jump(p, { ...rob, players: (await night(p)).players.map((q, i) => ({ ...q, sparks: 3, owes: i ? 0 : 1 })) }); await head(p, 'wants it back'); await p.waitForTimeout(700); await shot('owes'); await phase(p, 'choose', true); let st = await night(p); assert.deepEqual([st.players[0].sparks, st.fire, st.players[0].owes], [3, 6, 0]);
    await jump(p, { ...rob, sparks: { 0: 3, 1: 0, 2: 2, 3: 2 } }); await tap(p, 'keep'); await head(p, 'rob the fire'); assert.equal(await p.isVisible('.dice'), true); await p.reload(); await tap(p, 'resume'); await tap(p, 'keep'); await head(p, 'Got one'); await phase(p, 'choose', true); st = await night(p); assert.deepEqual([st.players[0].sparks, st.fire], [4, 5], 'robbed once, not twice');
    await jump(p, { ...rob, dice: ['keep'] }); await head(p, '^A spark'); await head(p, 'Got one');
  }
  await p.context().close(); console.log(`ok robbing the fire ${w} ${n}p`);
}
}

// 12. Every wild turn says what it does, does it slowly, and ends on the right numbers. Three tables at once.
if (part === 'wild') {
const deeds = { swap: [[6, 3], 9, /3 for Lena's 6. They trade everything/], raid: [[5, 8], 5, /2 sparks each/], split: [[4, 5], 9, /9 between them/], steal: [[5, 4], 9, /takes 2 sparks from/], give: [[1, 8], 9, /hands 2 sparks to/], burn: [[3, 4], 11, /loses 2 sparks to the fire/], owing: [[5, 3], 10, /trade everything/] };
await Promise.all([['swap', 'raid', 'owing'], ['split', 'steal'], ['give', 'burn']].map(async (jobs, k) => {
  const p = await open(k ? 412 : 360, k ? 839 : 640, k === 2 ? { reducedMotion: 'reduce' } : {}); await seats(p, 4); for (const [i, x] of ['Dad', 'Lena', 'Jo'].entries()) await p.fill(`#name${i}`, x); await tap(p, 'begin');
  for (const job of jobs) {
    const [ends, fire, said] = deeds[job], what = job === 'owing' ? 'swap' : job, now = () => p.evaluate(() => [0, 1].map((i) => +document.querySelector(`#seat${i}>b`).textContent)), shot = (n) => p.screenshot({ path: `${out}x-${job}-${n}.png` });
    await jump(p, { phase: 'wild', turn: 2, turns: 6, roarAt: 99, fire: 9, wild: { who: 0, what, to: 1 }, players: (await night(p)).players.map((q, i) => ({ ...q, sparks: [3, 6, 2, 2][i], owes: job === 'owing' && !i ? 1 : 0 })) });
    const t = Date.now(); await p.waitForTimeout(700); assert.match(await p.textContent('#tell'), said); assert.deepEqual(await now(), [3, 6], 'read first, then it happens'); await fits(p, job); { const [l, r] = [await p.locator('.pal').first().boundingBox(), await p.locator('.pal').last().boundingBox()]; assert.ok(l.x + l.width <= r.x && Math.abs(l.y - r.y) < 2 && l.width > 60, 'both sides stand next to each other'); } await shot(1); await p.waitForTimeout(what === 'swap' ? 3100 : 3000); await shot(2);
    await p.waitForSelector('.pal.done', { timeout: 12000 }); const t1 = Date.now(); assert.deepEqual(await now(), ends, job); await p.waitForTimeout(600); await fits(p, job); await shot(3); const fireNow = +(await p.textContent('#burnt')); assert.equal(fireNow, fire); if (job === 'raid') assert.match(await p.textContent('#tell'), /other 5 stay in the fire/);
    await phase(p, 'wild', true); assert.ok(Date.now() - t1 > 3000, 'time to read it'); assert.ok(Date.now() - t < 15000, 'but not forever'); const st = await night(p); assert.deepEqual([st.players[0].sparks, st.players[1].sparks, st.fire], [...ends, fire], `${job} saved`);
  }
  await p.context().close();
})); console.log('ok all six wild turns');
}
// Swipes, with a real touchscreen finger. First on a phone that never reports motion, then on one that does.
if (part === 'swipe') {
for (const [w, h, n, moves] of [[412, 839, 4, false], [360, 640, 8, true], [412, 839, 3, true]]) {
  const p = await open(w, h); await seats(p, n); await tap(p, 'begin');
  const cdp = await p.context().newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const drag = async (dx, dy, { hold, from = '.dice' } = {}) => { const b = await p.locator(from).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await touch('touchStart', x, y); for (let k = 1; k <= 8; k++) { await touch('touchMove', x + dx * k / 8, y + dy * k / 8); await p.waitForTimeout(12); } if (hold) await hold(); await touch('touchEnd'); };
  const base = { phase: 'choose', turn: 0, turns: 3, roarAt: 99, hauntedBy: null, pushed: false, fire: 0, sparks: { 0: 5, 1: 3, 2: 3 } }, ready = () => p.waitForSelector('#how'), id = `${w}-${n}`;
  await jump(p, { ...base, dice: ['left', 'fire', 'right'] }); if (moves) await move(p, 'still', 100); await ready();
  assert.equal(await p.textContent('#head'), moves ? 'Swipe or tilt left' : 'Swipe left'); assert.match(await p.textContent('#how'), / gets 1\. ./); assert.equal(await p.locator('[data-do=send]').count(), moves ? 0 : 1); await p.waitForTimeout(700); await fits(p, `swipe ${id}`); await p.screenshot({ path: `${out}s1-${id}.png` });
  // A tap, a wobble and a swipe down send nothing, and neither does one that starts on a button
  await drag(9, -9); await drag(0, 60); await drag(-120, 0, { from: '[data-do=push]' }); assert.equal(await p.locator('.die.gone').count(), 0);
  // Any order. The dice follow the finger and the one who'd get them lights up; coming back sends nothing
  await drag(0, -110, { hold: async () => { assert.equal(await p.locator('.die.led').count(), 1); assert.equal(await p.locator('#fire.wanted').count(), 1); await p.screenshot({ path: `${out}s2-${id}.png` }); } });
  await p.waitForSelector('#fire.surge', { timeout: 2000 }); assert.equal(await p.locator('.die.gone').count(), 1); assert.equal(await p.locator('.led,.wanted').count(), 0);
  await drag(-90, 0, { hold: async () => { assert.equal(await p.locator('.seat.wanted').count(), 1); } }); assert.equal(await p.locator('.die.gone').count(), 2); assert.match(await p.textContent('#head'), /^Swipe (or tilt )?right$/);
  await drag(-90, 0); assert.match(await p.textContent('#head'), /^Other way!/); assert.equal((await night(p)).phase, 'choose'); await p.screenshot({ path: `${out}s3-${id}.png` });
  if (moves) { await move(p, 'still', 700); await move(p, 'right', 500); } else await drag(90, 0);   // and tilting still finishes the job
  await phase(p, 'pass'); const t = await night(p); assert.deepEqual([t.players[0].sparks, t.players[1].sparks + t.players[n - 1].sparks, t.fire], [2, 8, 1]);
  // Two the same way go together, and nothing can be swiped while a match is being struck
  await jump(p, { ...base, dice: ['right', 'keep', 'right'] }); if (moves) await move(p, 'still', 100); await ready(); await tap(p, 'push'); await drag(120, 0); assert.equal(await p.locator('.die.gone,#how,.tip').count(), 0); await tap(p, 'unpush'); await ready();
  await drag(120, 0); await phase(p, 'pass'); assert.equal((await night(p)).players[0].sparks, 3); await p.context().close();
}
console.log('ok swiping sparks');
}
// The Chaos Die: in and out, every side, the match, a reload halfway, and three table sizes side by side
if (part === 'chaos') {
await Promise.all([[412, 839, 4], [360, 640, 8], [412, 839, 3]].map(async ([w, h, n]) => {
  const p = await open(w, h, {}, false); await seats(p, n); const names = n === 8 ? Array(8).fill('Christopher') : ['Maya', 'Sam', 'Jo', 'Al'].slice(0, n); for (const [i, q] of names.entries()) await p.fill(`#name${i}`, q); await tap(p, 'begin');
  const id = `${w}-${n}`, see = async (k) => { await settled(p); await p.waitForTimeout(150); await p.screenshot({ path: `${out}k-${k}-${id}.png` }); await fits(p, `${k} ${id}`); assert.deepEqual(await wordy(p), []); await p.screenshot({ path: `${out}k-${k}-${id}.png` }); };
  const base = { turn: 0, turns: 8, roarAt: 99, hauntedBy: null, invader: null, pushedNow: false, fire: 4, potato: null, staked: false, chaos: null }, full = Object.fromEntries(Array.from({ length: n }, (_, i) => [i, i ? 3 : 5]));
  const free = () => p.evaluate(() => { const v = JSON.parse(localStorage['last-spark-1']); v.night.players.forEach((q) => { q.pushed = q.wildcard = false; }); localStorage['last-spark-1'] = JSON.stringify(v); });
  const now = async () => { const t = await night(p); return [...t.players.map((q) => q.sparks), t.fire]; }, shown = () => p.evaluate(() => [...document.querySelectorAll('.seat>b:not(.gone)')].map((e) => +e.textContent));
  const play = async (chaos, dice, more = {}) => { await free(); await jump(p, { ...base, phase: 'choose', chaos, dice, sparks: full, ...more }); await p.waitForSelector('#tell'); };
  const done = async () => { const t = await p.waitForFunction(() => /\. (Now|Still) /.test(document.querySelector('#tell')?.textContent || ''), null, { timeout: 15000 }); void t; const mid = await shown(); await see('after'); await phase(p, 'choose', true); const end = await now(); assert.deepEqual(mid, end.slice(0, n), 'the numbers on the table match the rules'); return end; };
  await free(); await jump(p, { ...base, phase: 'shake', sparks: full }); await see('offer'); await tap(p, 'stake'); assert.equal((await night(p)).staked, true); assert.equal(await p.locator('.die.odd').count(), 1); await see('in'); await tap(p, 'stake'); assert.equal((await night(p)).staked, false); await tap(p, 'stake');
  await tap(p, 'roll'); await p.waitForSelector('#tell', { timeout: 9000 }); let st = await night(p); assert.ok(st.chaos); assert.equal(st.players[0].wildcard, true);
  const rest = Array(n - 3).fill(3);
  await play('double', ['left', 'fire', 'keep']); assert.match(await p.textContent('#tell'), /You lose 4/); await see('double'); await tap(p, 'unleash'); assert.deepEqual(await done(), [1, 5, ...rest, 3, 6]);
  await play('reverse', ['left', 'right', 'fire']); assert.match(await p.textContent('#tell'), /You grab 2.* 1 still burns/); await see('reverse'); await tap(p, 'unleash'); assert.deepEqual(await done(), [6, 2, ...rest, 2, 5]);
  await play('mercy', ['keep', 'keep', 'keep']); await see('mercy'); await tap(p, 'unleash'); assert.deepEqual(await done(), [6, ...Array(n - 1).fill(2), 3 + n - 1]);
  // Hot potato: throw the die itself, close the app halfway, and it carries on
  await play('potato', ['fire', 'fire', 'keep']); await see('potato'); await p.click('#seat1 > .mask'); assert.match(await p.textContent('#tell'), /pays 2/); await see('potato-aim');
  { const a = await p.locator('#odd').boundingBox(), b = await p.locator('#seat2 > .mask').boundingBox(), x = a.x + a.width / 2, y = a.y + a.height / 2; await p.mouse.move(x, y); await p.mouse.down(); for (let k = 1; k <= 8; k++) await p.mouse.move(x + (b.x + b.width / 2 - x) * k / 9, y + (b.y + b.height / 2 - y) * k / 9); await p.mouse.up(); }
  await p.waitForFunction(() => JSON.parse(localStorage['last-spark-1']).night.potato === 2); await p.reload(); await tap(p, 'resume'); const e = await done(); assert.equal(e[2], 1); assert.equal(e[0], 5); assert.equal(e[n], 6);
  // The match rerolls the dice but never the Chaos Die
  await play('potato', ['fire', 'fire', 'fire']); await tap(p, 'push'); assert.match(await p.textContent('[data-do=repush]'), /Chaos Die stays/); assert.equal(await p.locator('.throw,.picking').count(), 0); await see('strike'); await tap(p, 'unpush'); await p.waitForSelector('.throw'); await tap(p, 'push'); await tap(p, 'repush'); await p.waitForFunction(() => JSON.parse(localStorage['last-spark-1']).night.pushedNow); assert.equal((await night(p)).chaos, 'potato'); await p.waitForSelector('#tell'); assert.equal(await p.locator('[data-do=push]').count(), 0);
  await jump(p, { ...base, phase: 'shake' }); await free(); await p.context().close();
})); console.log('ok the Chaos Die');
}
assert.deepEqual(errors, []);
await browser.close(); server.close();
