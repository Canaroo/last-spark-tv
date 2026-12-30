// One TV and a handful of phones, all real pages. Parts: hands, gone, night, small, crowd. With no part, runs them side by side.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { serve } from '../tools/serve.mjs';
import { handy } from './hands.mjs';
import { legible } from './legible.mjs';
import { IDS } from '../js/tips.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const PARTS = ['hands', 'gone', 'night', 'small', 'crowd', 'ghost', 'duels', 'duels2', 'fuss', 'mend', 'clear', 'seats', 'waits', 'riot', 'big', 'finale'], part = process.argv[2];
if (!part) { const codes = await Promise.all(PARTS.map((x) => new Promise((r) => spawn(process.execPath, [process.argv[1], x], { stdio: 'inherit' }).on('exit', r)))); process.exit(codes.every((c) => c === 0) ? 0 : 1); }
const port = 8230 + PARTS.indexOf(part) + 20 * (process.argv[3]?.length || 0), url = `http://localhost:${port}/`, out = new URL('./out/', import.meta.url).pathname; fs.mkdirSync(out, { recursive: true });
const server = await serve(port), browser = await chromium.launch(), errors = [], KEY = 'last-spark-tv-1';
process.on('uncaughtException', (e) => { console.log(`FAILED ${e.message}\n${e.stack.split('\n').filter((x) => /tv\.mjs/.test(x)).join('\n')}\n${[...new Set(errors)].filter((x) => !/404/.test(x)).join('\n').slice(0, 3000)}`); process.exit(1); });
const NAMES = ['Maya', 'Christopher', 'Jo', 'Grandma Jo', 'Al', 'Uncle Robert', 'Bea', 'Maximilianus'];
const page = async (opts, who, fast) => {
  const p = await (await browser.newContext(opts)).newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => errors.push(`${who}: ${e.message} ${e.stack.split('\n').slice(1, 4).join(' ')}`)); p.on('console', (m) => m.type() === 'error' && errors.push(`${who}: ${m.text()}`));
  if (fast) await p.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms / 6, ...a); });
  return p;
};
const TV = async ([w, h] = [1280, 720], { fresh = false, fast = false } = {}) => {
  const t = await page({ viewport: { width: w, height: h } }, 'TV', fast);
  if (!fresh) await t.addInitScript(([k, ids]) => { if (!localStorage[k]) localStorage[k] = JSON.stringify({ seen: Object.fromEntries(ids.map((i) => [i, true])) }); }, [KEY, IDS]);
  await t.goto(`${url}tv.html`); await t.click('[data-do=open]'); t.code = await t.textContent('.code'); return t;
};
const join = async (code, i, size = [390, 844]) => {
  const p = await page({ viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true }, NAMES[i]);
  await p.goto(`${url}?${code}`); await p.fill('#name', NAMES[i]); await p.click('[data-join]'); await p.waitForSelector('.badge'); return p;
};
const night = (t) => t.evaluate((k) => JSON.parse(localStorage[k]).night, KEY);
const phase = (t, x, not) => t.waitForFunction(([k, x, not]) => (JSON.parse(localStorage[k]).night.phase === x) !== !!not, [KEY, x, not], { timeout: 25000 });
// Changes the saved game, then reloads the TV, as if someone had pulled its plug
const jump = async (t, patch) => {
  await t.evaluate(([k, x]) => { const v = JSON.parse(localStorage[k]), { sparks = {}, each = {}, ...rest } = x; v.night.players.forEach((p, i) => { p.score = [31, 24, 18, 12, 9, 6, 3, 0][i]; p.hat = false; }); Object.assign(v.night, { roarAt: 99, turns: 6, turn: 0, boutAt: 99, bout: null, bouted: false, dealt: [], hauntedBy: null, invader: null, pushed: false, pushedNow: false, staked: false, chaos: null, potato: null, council: null, duel: null, wild: null, dice: null, calls: null, brawl: null, third: null, doused: [] }, rest); for (const [i, o] of Object.entries(each)) Object.assign(v.night.players[i], o); for (const [i, n] of Object.entries(sparks)) v.night.players[i].sparks = n; localStorage[k] = JSON.stringify(v); }, [KEY, patch]);
  await t.reload(); await t.click('[data-do=open]'); await t.waitForSelector('[data-do=resume]', { state: 'attached' }); await t.evaluate(() => document.querySelector('[data-do=resume]').click());
};
const D = (who, more = {}) => ({ who, up: 0, rolls: [null, null], tries: [0, 0], done: false, ghost: null, backed: null, blame: null, ...more });
const start = async (P) => { await P[0].click('[data-k=begin]'); await P[0].click('[data-k=light]'); await P[0].click('[data-k=take]'); };
const wave = (p, kind, ms) => p.evaluate(([kind, ms]) => new Promise((done) => {
  const t0 = performance.now(), id = setInterval(() => { const t = performance.now(), [x, y, z] = { still: [0, 0, 9.8], shake: [22 * Math.sin(t / 25), 2, 9.8], right: [-6, 0, 7.7] }[kind]; dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x, y, z } })); if (t - t0 > ms) { clearInterval(id); done(); } }, 16);
}), [kind, ms]);
const swipe = async (p, dx, dy) => { const b = await p.locator('.surface').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y + dy / 2, { steps: 3 }); await p.mouse.move(x + dx, y + dy, { steps: 3 }); await p.mouse.up(); };
const says = (p, re, s = '.main') => p.waitForFunction(([s, r]) => new RegExp(r).test(document.querySelector(s)?.textContent.replace(/\s+/g, ' ') || ''), [s, re.source]);
// Anything off the edge, cut short, or too small to read from the sofa?
async function sound(p, name, floor) {
  await p.waitForFunction(() => !document.querySelector('#flash')?.getAnimations().length); await p.waitForTimeout(700); await p.screenshot({ path: `${out}${part}-${name}.png` });
  const bad = await p.evaluate((floor) => {
    const o = [], tv = document.body.classList.contains('tv'), scope = document.querySelector('dialog[open]') || document.querySelector('#app');
    for (const e of scope.querySelectorAll('*')) {
      const n = [...e.childNodes].find((x) => x.nodeType === 3 && x.textContent.trim()); if (!n || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('.delta,button[data-do],.gone') && tv || e.closest('.picks,.leaf2')) continue;
      const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect(), f = parseFloat(getComputedStyle(e).fontSize), t = n.textContent.trim().slice(0, 30); if (!r.width) continue;
      if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) o.push(`off screen: ${t}`); if (f < floor - 0.1) o.push(`small ${f.toFixed(0)}: ${t}`);
      if (tv) { const c = e.closest('.board,.panel,.invite,.sheet,.leaf'); if (c) { const b = c.getBoundingClientRect(); if (r.left < b.left - 2 || r.right > b.right + 2) o.push(`spills: ${t}`); } }
    }
    // Words on top of other words
    if (tv) { const tags = [...scope.querySelectorAll('.seat .tag,.lit,.say h2,.say p,.fire b,.panel>h2,.poster h2,.poster p')].filter((e) => e.checkVisibility({ opacityProperty: true })).map((e) => [e.textContent.trim().slice(0, 20), e.getBoundingClientRect(), e]); for (const [i, [a, r, x]] of tags.entries()) for (const [b, q, y] of tags.slice(i + 1)) if (!x.contains(y) && !y.contains(x) && r.left < q.right - 3 && q.left < r.right - 3 && r.top < q.bottom - 3 && q.top < r.bottom - 3) o.push(`overlap: ${a} / ${b}`); }
    const kit = [...scope.querySelectorAll('.kitbar span')].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect()); if (kit.some((r) => Math.abs(r.top - kit[0].top) > 2)) o.push('the kit wraps');
    if (tv) for (const c of scope.querySelectorAll('.top .chips em,.top>span')) for (const b of scope.querySelectorAll('.seat>b,.seat .mask')) { const q = c.getBoundingClientRect(), r = b.getBoundingClientRect(); if (q.width && r.width && Math.min(q.right, r.right) - Math.max(q.left, r.left) > 3 && Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 3) o.push(`${c.textContent} covers a player`); }
    const h = scope.querySelector('.panel>h2'), tools = scope.querySelector('.top .tools'); if (tv && h && tools) { const g = document.createRange(); g.selectNodeContents(h); const r = g.getBoundingClientRect(), q = tools.getBoundingClientRect(); if (r.right > q.left && r.top < q.bottom && r.left < q.right) o.push('headline under the sound button'); }
    return [...new Set(o)];
  }, floor);
  // Cubes and the room code's stamp have a drawn edge that muddles the reading
  for (const x of await legible(p)) if (!/^[B-Z]{4}$/.test(x.text) && x.contrast < 4.5 && x.text.length > 1 && !/^(Red|Blue|Yellow|Green)$/.test(x.text)) bad.push(`contrast ${x.contrast}: ${x.text}`);
  if (bad.length) errors.push(`${name}: ${bad.join('; ')}`);
}

// Practise with a robot's hands, or let them play for real
const hands = (p, game, ms = 0) => p.evaluate(handy, [game, ms]);
const bout = (game, more = {}) => ({ step: 'brief', who: [0, 1], game, bets: [null, null, null, null], ready: [false, false], winner: null, ...more }), step = (t, x, ms = 60000) => t.waitForFunction(([k, x]) => (JSON.parse(localStorage[k]).night.bout?.step || 'none') === x, [KEY, x], { timeout: ms });

if (part === 'duels' || part === 'duels2') {
  const two = part === 'duels2', size = two ? [960, 440] : [960, 540], floor = Math.floor(size[1] / 720 * 20), t = await TV(size), P = []; for (let i = 0; i < 4; i++) P.push(await join(t.code, i, [[320, 568], [390, 844], [360, 640], [320, 568]][i])); await start(P);
  const list = process.argv[3]?.split(',') || (two ? ['shove', 'toast', 'draw'] : ['flap', 'snip', 'trap']), all = (name) => Promise.all([sound(t, name, floor), ...P.map((p, i) => sound(p, `${name}-p${i}`, 16))]);
  if (!two) { await jump(t, { phase: 'bout', fire: 9, round: 2, bout: bout(null, { step: 'pick', who: [0, null] }), sparks: { 0: 3, 1: 3, 2: 0, 3: 1 } }); await says(P[0], /Pick a fight/); await says(P[2], /Ghosts can't be picked/); await all('pick'); await P[0].click('[data-k=foe][data-i="1"]'); await step(t, 'brief'); }
  for (const g of list) {
    await jump(t, { phase: 'bout', fire: 9, round: 2, bout: bout(g), sparks: { 0: 3, 1: 3, 2: 0, 3: 1 } }); await P[0].waitForSelector(`.a-${g}.brief`); await P[1].waitForSelector(`.a-${g}.brief`); await P[2].waitForSelector('[data-bet]'); await all(`${g}-brief`);
    // Practice runs for a moment, then says how it went on the TV
    await Promise.all([hands(P[0], g, 7000), hands(P[1], g, 7000)]); if (g !== 'shove') await t.waitForFunction(() => document.querySelector('#note0')?.textContent, null, { timeout: 15000 }); else await t.waitForTimeout(2500); await all(`${g}-practice`);
    await P[0].click('[data-ready]'); await P[2].click('[data-bet="0"]'); await P[3].click('[data-bet="1"]'); await says(P[2], /Bet placed/); await says(P[0], /Waiting for Christopher/); await t.waitForTimeout(1000); assert.equal((await night(t)).bout.step, 'brief', 'waits for both to be ready'); await P[1].click('[data-ready]'); await step(t, 'play'); await t.waitForTimeout(900); await all(`${g}-go`);
    await Promise.all([hands(P[0], g), hands(P[1], g)]); await P[0].waitForSelector(`.a-${g}.play`); await t.waitForTimeout(g === 'flap' ? 100 : 1500); await all(`${g}-play`);
    for (let k = 0, on = true; on && k < 24; k++) { on = await step(t, 'result', 1700).then(() => false, () => true); if (on) await t.screenshot({ path: `${out}${part}-${g}-t${k}.png` }); } await step(t, 'result', 30000); const n = await night(t), w = n.bout.winner; await t.waitForTimeout(4600); await all(`${g}-result`);
    await says(P[w], /You won!/); await says(P[1 - w], /You lost/); await says(P[2 + w], /Called it/); await says(P[3 - w], /Wrong/); await phase(t, 'bout', true); const a = await night(t); assert.deepEqual([a.players[w].sparks, a.players[1 - w].sparks], [5, 1], 'the winner takes two'); assert.equal(a.players[3 - w].hat, true); assert.equal(a.players[2 + w].hat, false); console.log(`ok ${g}, won by ${NAMES[w]}`);
  }
  await t.waitForTimeout(1500); await all('after');
}
if (part === 'fuss') {
  { const t = await TV([960, 440]), P = []; for (let i = 0; i < 8; i++) P.push(await join(t.code, i, [320, 568])); await start(P); await jump(t, { turn: 7, phase: 'bout', bout: { step: 'pick', who: [7, null], game: null, bets: Array(8).fill(null), ready: [false, false], winner: null } }); await says(P[7], /Pick a fight/); await sound(t, 'pick8', 12); await sound(P[7], 'pick8-p', 16); const low = await P[7].evaluate(() => Math.max(...[...document.querySelectorAll('.picks button')].map((b) => b.getBoundingClientRect().bottom))); assert.ok(low <= 568, `last name ends at ${low}`); await jump(t, { turn: 7, phase: 'bout', bout: { step: 'brief', who: [7, 5], game: 'toast', bets: Array(8).fill(null), ready: [false, false], winner: null }, sparks: { 5: 2 } }); await t.waitForTimeout(900); await sound(t, 'brief8', 12); await Promise.all([t, ...P].map((p) => p.context().close())); console.log('ok eight players'); }
  const t = await TV([960, 540]), P = []; for (let i = 0; i < 4; i++) P.push(await join(t.code, i, [320, 568])); await start(P); const only = { phase: 'bout', fire: 3, round: 2, sparks: { 0: 3, 1: 1, 2: 2, 3: 0 } };
  // Someone on their last spark can fight, and the fire makes up what they can't pay
  await jump(t, { ...only, bout: bout('draw') }); await says(t, /Christopher has none to spare, so the fire pays 2/, '#foot'); await sound(t, 'poor', 15); await P[0].click('[data-ready]'); await P[1].click('[data-ready]'); await P[2].click('[data-bet="0"]'); await P[3].click('[data-bet="0"]'); await step(t, 'play'); await P[0].waitForSelector('.a-draw.play', { timeout: 9000 }); await P[0].bringToFront(); await hands(P[0], 'draw'); await step(t, 'result', 50000); await t.waitForTimeout(3500); await sound(t, 'poorpaid', 15); await phase(t, 'bout', true); const a = await night(t); assert.deepEqual([a.players[0].sparks, a.players[1].sparks, a.fire], [5, 1, 1]); console.log('ok one spark left');
  // Somebody won't bet: after half a minute the duel can start without them. A bystander can't meddle.
  await t.addInitScript(() => { const d = Date.now; let skip = 0; window.later2 = (ms) => { skip += ms; }; Date.now = () => d() + skip; });
  await jump(t, { ...only, bout: bout('snip') }); await P[0].click('[data-ready]'); await P[1].click('[data-ready]'); await P[2].click('[data-bet="1"]'); await P[2].evaluate(async (c) => { for (const x of [{ k: 'ready' }, { k: 'late' }, { k: 'snip', i: 0 }]) await fetch('/_db', { method: 'POST', body: JSON.stringify({ op: 'set', path: `rooms/${c}/moves/z${Math.random().toString(36).slice(2)}`, val: { uid: localStorage.uid, g: 'bout', ...x }, uid: localStorage.uid }) }); }, t.code); await t.waitForTimeout(1500); assert.equal((await night(t)).bout.step, 'brief'); await says(t, /Still to bet: Grandma Jo/, '#foot'); await t.evaluate(() => later2(31000)); await P[0].waitForSelector('[data-late]'); await sound(P[0], 'late', 16); await P[0].click('[data-late]'); await step(t, 'play'); console.log('ok a missing bet holds nobody up');
  // The TV restarts in the middle: back to the practice, nobody hurt
  await t.reload(); await t.click('[data-do=open]'); await t.waitForSelector('[data-do=resume]', { state: 'attached' }); await t.evaluate(() => document.querySelector('[data-do=resume]').click()); await step(t, 'brief'); await P[0].waitForSelector('[data-ready]'); console.log('ok a restarted TV');
  // A duelist's phone falls asleep
  await P[1].evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await P[1].context().close(); await t.waitForFunction(() => /duel's off/.test(document.querySelector('#head')?.textContent), null, { timeout: 40000 }); await sound(t, 'off', 15); await phase(t, 'bout', true); const b = await night(t); assert.deepEqual([b.players[0].sparks, b.players[1].sparks], [3, 1], 'nobody loses anything'); console.log('ok a sleeping phone calls it off');
  // Trying them from the lobby, with only two people, leaves the real game alone
  const u = await TV([960, 540]), Q = []; for (let i = 0; i < 2; i++) Q.push(await join(u.code, i, [320, 568])); await sound(u, 'lobby', 15); await sound(Q[0], 'lobby-p', 16); const was = await u.evaluate((k) => JSON.stringify(JSON.parse(localStorage[k]).night), KEY); await Q[0].click('[data-k=gymnasium]'); await Q[0].waitForSelector('[data-k=gym]'); await sound(u, 'gym', 15); await sound(Q[0], 'gym-p0', 16); await sound(Q[1], 'gym-p1', 16);
  await Q[0].click('[data-k=gym][data-i=draw]'); await Q[0].waitForSelector('.a-draw'); await Q[1].waitForSelector('.a-draw'); await sound(u, 'gymbrief', 15); await Q[0].click('[data-ready]'); await Q[1].click('[data-ready]'); await Q[0].waitForSelector('.a-draw.play', { timeout: 12000 }); await Promise.all([hands(Q[0], 'draw'), hands(Q[1], 'draw')]); for (let k = 0; k < 6 && !await says(Q[0], /You won|You lost/).then(() => 1, () => 0); k++); await sound(u, 'gymresult', 15); await Q[0].waitForSelector('[data-k=gym]', { timeout: 12000 }); assert.equal(await u.evaluate((k) => JSON.stringify(JSON.parse(localStorage[k]).night), KEY), was, 'practice is never saved'); await Q[0].click('[data-k=ungym]'); await says(Q[0], /boss|Try the duels|friends|players/i); console.log('ok trying them out');
}

if (part === 'hands') {
  const t = await TV(), P = []; for (let i = 0; i < 4; i++) P.push(await join(t.code, i)); await says(P[0], /boss/); await says(P[1], /You're in/); await P[0].evaluate(() => { document.querySelector('[data-k=rounds][data-i="3"]').click(); document.querySelector('[data-k=begin]').click(); }); await P[0].click('[data-k=light]'); await P[0].click('[data-k=take]'); assert.equal((await night(t)).rounds, 3, 'two quick presses both count');
  await says(P[0], /Your roll/); await says(P[1], /Maya's turn/); assert.equal(await P[1].locator('[data-k]').count(), 0, 'nobody else gets a button');
  // Someone sneaky sends a roll anyway
  await P[1].evaluate(async (c) => { await fetch('/_db', { method: 'POST', body: JSON.stringify({ op: 'set', path: `rooms/${c}/moves/x1`, val: { uid: localStorage.uid, g: 'do', k: 'roll', i: '' }, uid: localStorage.uid }) }); }, t.code); await t.waitForTimeout(500); assert.equal((await night(t)).phase, 'shake', 'out of turn is ignored');
  await wave(P[1], 'shake', 900); await wave(P[0], 'still', 200); await wave(P[0], 'shake', 1300); await wave(P[0], 'still', 500); await phase(t, 'choose'); console.log('ok only the right phone rolls, by shaking');
  await jump(t, { phase: 'choose', dice: ['left', 'keep', 'keep'], sparks: { 0: 3, 1: 3, 2: 3, 3: 3 } }); await t.waitForSelector('#app.swipes,.lot.live'); await t.waitForTimeout(400); await P[0].waitForSelector('.surface'); await P[0].screenshot({ path: `${out}hands-swipe.png` }); await swipe(P[0], -140, 4); await phase(t, 'choose', true); assert.equal((await night(t)).players[1].sparks, 4);
  await jump(t, { phase: 'choose', dice: ['right', 'keep', 'keep'], sparks: { 0: 3, 1: 3, 2: 3, 3: 3 } }); await t.waitForSelector('#app.swipes,.lot.live'); await t.waitForTimeout(400); await P[0].waitForSelector('.surface'); await wave(P[0], 'still', 500); await wave(P[0], 'right', 900); await phase(t, 'choose', true); assert.equal((await night(t)).players[3].sparks, 4); console.log('ok swipes and tilts');
  await jump(t, { phase: 'ballot', council: { votes: [null, null, null, null], fight: false, die: null }, sparks: { 0: 4, 1: 4, 2: 4, 3: 4 } });
  await Promise.all(P.map((p) => p.waitForSelector('[data-pick]'))); await P[2].screenshot({ path: `${out}hands-vote.png` }); assert.equal(await P[0].locator('[data-pick="0"]').count(), 0, 'no voting for yourself');
  for (const [i, p] of P.entries()) { await p.click(`[data-pick="${i === 1 ? 0 : 1}"]`); await p.click('[data-vote]'); await says(p, /Vote's in|Council|TV/); } await phase(t, 'ballot', true); assert.deepEqual((await night(t)).council.votes, [1, 0, 1, 1]); console.log('ok everyone votes at once, in secret');
  await phase(t, 'verdict'); await P[1].waitForSelector('[data-k=dare],[data-k=settle]'); assert.equal(await P[0].locator('[data-k]').count(), 0);
  await jump(t, { phase: 'wild', wild: { who: null, what: null, to: null }, sparks: { 0: 3, 1: 3, 2: 3, 3: 3 } }); await t.waitForSelector('#app.swipes,.lot.live'); await t.waitForTimeout(400); await P[0].waitForSelector('.surface'); await P[0].screenshot({ path: `${out}hands-flick.png` }); await swipe(P[0], 150, -20); await t.waitForFunction((k) => JSON.parse(localStorage[k]).night.wild?.who !== null, KEY); console.log('ok flicked the cubes');
  await jump(t, { phase: 'showdown', duel: D([1, 2]), sparks: { 0: 0, 1: 3, 2: 3, 3: 0 } }); await says(P[2], /Christopher's turn/); await P[1].waitForSelector('.surface'); await swipe(P[1], 20, -160); await t.waitForFunction((k) => JSON.parse(localStorage[k]).night.duel?.rolls[0] !== null, KEY); console.log('ok flicked the showdown die');
  // A wild turn waits for its player, however long that takes
  await jump(t, { phase: 'wild', wild: { who: null, what: null, to: null }, sparks: { 0: 3, 1: 3, 2: 3, 3: 3 } }); await t.waitForTimeout(9500); assert.equal((await night(t)).wild.who, null, 'the cubes never spin by themselves'); console.log('ok a wild turn waits');
  // Everyone has to say they're ready before the next round
  await jump(t, { phase: 'over', round: 1, result: { winner: 1, gains: P.map((_, i) => ({ fire: i === 1 ? 9 : 0, half: 0, ghost: 0 })) } }); for (const p of P.slice(0, 3)) await p.click('[data-k=next]'); await says(P[0], /Waiting for Grandma Jo/); await t.waitForTimeout(600); assert.equal((await night(t)).phase, 'over'); await P[3].click('[data-k=next]'); await phase(t, 'over', true); assert.equal((await night(t)).round, 2); console.log('ok the next round waits for everyone');
  await jump(t, { phase: 'shake', sparks: { 0: 3, 1: 3, 2: 3, 3: 3 } }); await says(P[1], /Maya's turn/); await P[1].click('[data-cheer=angry]'); await t.waitForSelector('.heckle'); await P[2].click('[data-cheer=mallow]'); await t.waitForSelector('.mallow'); await t.waitForTimeout(800); await t.screenshot({ path: `${out}hands-mallow.png` }); assert.equal((await night(t)).phase, 'shake'); console.log('ok boos and marshmallows');
}
// The repairs from the big review (0.5.1), one by one
if (part === 'mend') {
  const t = await TV([960, 540]), P = []; for (let i = 0; i < 4; i++) P.push(await join(t.code, i, [390, 664])); await start(P); const sparks = { 0: 3, 1: 3, 2: 3, 3: 3 };
  const leave = async (p) => { await p.evaluate(() => document.querySelector('[data-menu]').click()); await p.evaluate(() => document.querySelector('[data-leave]').click()); }, back = async (p) => { await p.goto(`${url}?${t.code}`); await p.click('[data-join]'); await p.waitForSelector('.badge b.n'); };
  await jump(t, { phase: 'shake', turn: 1, sparks }); await says(P[1], /Your roll/); await leave(P[1]); await says(t, /Christopher left/, '#wait'); await says(P[0], /Playing for Christopher, who left/); await sound(t, 'left', 15); await P[0].click('[data-k=roll]'); await phase(t, 'choose'); await back(P[1]); await t.waitForFunction(() => !document.querySelector('#wait').textContent); console.log('ok someone who leaves holds nobody up');
  await jump(t, { phase: 'bout', bout: bout('trap'), sparks }); await P[1].waitForSelector('.a-trap'); await leave(P[1]); await says(t, /Christopher left. Nobody/, '#tell'); await phase(t, 'bout', true); await back(P[1]);
  await jump(t, { phase: 'bout', bout: bout('flap'), sparks }); await P[0].click('[data-ready]'); await P[1].click('[data-ready]'); await P[2].click('[data-bet="0"]'); await P[3].click('[data-bet="0"]'); await P[1].waitForSelector('.a-flap.play', { timeout: 9000 }); await leave(P[1]); await phase(t, 'bout', true); await back(P[1]); console.log('ok leaving a duel calls it off');
  await jump(t, { phase: 'choose', dice: ['left', 'fire', 'keep'], sparks }); await P[0].waitForSelector('[data-k=push]'); await P[0].click('[data-k=push]'); await says(P[0], /ONLY match\? ?You must keep the new roll/); assert.equal(await P[0].locator('.surface').count(), 0); await sound(P[0], 'match', 16);
  // Even a swipe sent anyway does nothing
  await P[0].evaluate((c) => fetch('/_db', { method: 'POST', body: JSON.stringify({ op: 'set', path: `rooms/${c}/moves/z1`, val: { uid: localStorage.uid, g: 'swipe', k: 'left' }, uid: localStorage.uid }) }), t.code); await t.waitForTimeout(900); assert.equal(await t.textContent('#seat0>b'), '3'); await P[0].click('[data-k=unpush]'); await P[0].waitForSelector('.surface'); console.log('ok no sending sparks while the match is in question');
  await swipe(P[0], -140, 4); await says(P[0], /Swipe up/); await t.screenshot({ path: `${out}mend-burnbadge.png` }); await swipe(P[0], 4, -140); await says(P[0], /Christopher got 1\. 1 burned/); assert.equal(await P[0].locator('.surface').count(), 0); await P[0].screenshot({ path: `${out}mend-gave.png` }); console.log('ok the phone says where the sparks went');
  await jump(t, { phase: 'showdown', duel: D([0, 1], { rolls: [19, null], tries: [1, 0], up: 1 }), sparks: { 0: 2, 1: 3, 2: 0, 3: 0 } }); await says(t, /Two tries to roll a 20\./, '#does');
  await P[2].setViewportSize({ width: 844, height: 390 }); assert.ok(await P[2].locator('#upright').isVisible()); await P[2].screenshot({ path: `${out}mend-side.png` }); await P[2].setViewportSize({ width: 390, height: 664 }); assert.ok(!await P[2].locator('#upright').isVisible()); const u = await page({ viewport: { width: 390, height: 300 }, hasTouch: true, isMobile: true }, 'typing'); await u.goto(url); assert.ok(!await u.locator('#upright').isVisible(), 'the keyboard is not a turn'); console.log('ok sideways phones');
  // The badges never sit on a player, however many there are
  for (const n of [4, 5, 6, 7, 8]) { while (P.length < n) P.push(await join(t.code, P.length, [360, 640])); if (n > 4) { await t.evaluate(() => { document.querySelector('[data-do=leave]')?.click(); }); await t.reload(); await t.click('[data-do=open]'); await t.waitForFunction((n) => document.querySelectorAll('.camp .seat').length === n, n); await P[0].waitForSelector('[data-k=begin]'); await P[0].click('[data-k=begin]'); await t.waitForTimeout(500); if (await P[0].locator('[data-k=light]').count()) await P[0].click('[data-k=light]'); await phase(t, 'over', true); }
    await jump(t, { phase: 'choose', round: 5, rounds: 5, roaring: true, dice: ['left', 'fire', 'fire'], sparks: Object.fromEntries(P.map((_, i) => [i, 3])) }); await t.waitForTimeout(2500); await sound(t, `chips${n}`, 15); } console.log('ok badges clear of everyone');
}
if (part === 'gone') {
  const t = await TV(), P = []; for (let i = 0; i < 3; i++) P.push(await join(t.code, i)); await start(P); await says(P[0], /Your roll/); const code = t.code;
  await P[0].close(); await t.waitForFunction(() => /fell asleep/.test(document.querySelector('#wait').textContent), null, { timeout: 12000 }); await says(P[1], /Playing for Maya/); await P[1].click('[data-k=roll]'); await phase(t, 'choose'); console.log('ok others play for a sleeping phone');
  await jump(t, { phase: 'shake', sparks: { 0: 3, 1: 3, 2: 3 } }); assert.equal(await t.evaluate(() => document.querySelector('.code')?.textContent ?? null), null); await t.waitForTimeout(500);
  const back = await join(code, 0); await says(back, /Your roll/); await t.waitForFunction(() => !document.querySelector('#wait').textContent); await says(P[1], /Maya's turn/); console.log('ok same room after the TV reloads, and a new phone with the old name gets its seat');
  await P[1].reload(); await says(P[1], /Maya's turn/); const late = await join(code, 4); await says(late, /next round/); console.log('ok a phone reload, and a latecomer waits');
  // A browser that repaints pages for the dark leaves this one alone
  const cdp = await t.context().newCDPSession(t); await cdp.send('Emulation.setAutoDarkModeOverride', { enabled: true }); assert.equal(await t.evaluate(async () => (await import('./js/dark.js')).repainted()), false); await cdp.send('Emulation.setAutoDarkModeOverride', {}); console.log('ok dark mode leaves the game alone');
  await t.evaluate(() => document.querySelector('[data-do=menu]').click()); await t.click('[data-do=shut]'); await says(P[1], /put the fire out/, '.join'); console.log('ok closing the room');
  // iPhones ask before they share shaking. Said no: it says so and how to fix it. Said yes: the test works.
  const t2 = await TV(); for (const [say, want] of [['denied', /Shaking is switched off.*Roll button works/], ['granted', /Give your phone a shake/]]) {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await c.addInitScript((say) => { DeviceMotionEvent.requestPermission = async () => say; }, say); const p = await c.newPage(); await p.goto(`${url}?${t2.code}`); await p.fill('#name', 'Pat'); await p.click('[data-join]'); await p.waitForSelector('.badge'); if (say === 'granted') await wave(p, 'still', 400); await says(p, want); await p.screenshot({ path: `${out}gone-${say}.png` }); await c.close();
  }
  console.log('ok iPhone shake permission, refused and allowed');
  // Sound that stalls half way: The Host gives up on that line instead of falling silent for good
  await t2.addInitScript(() => { Object.defineProperty(AudioScheduledSourceNode.prototype, 'onended', { set() {} }); }); await t2.evaluate(() => localStorage.clear()); await t2.reload(); await t2.click('[data-do=open]'); await t2.waitForFunction(() => document.body.dataset.host); await t2.waitForFunction(() => !document.body.dataset.host, null, { timeout: 12000 }); console.log('ok The Host survives a sound that stalls');
}
// Presses "Next" through the awards until the last page is up
const curtain = async (t, P) => { for (let k = 0; k < 90 && !(await night(t)).roasted; k++) { await P[0].click('[data-k=hurry]', { timeout: 400 }).catch(() => {}); await t.waitForTimeout(300); } await P[0].waitForSelector('[data-k=home]'); };
if (part === 'night') {
  // A whole three-round game with everyone pressing whatever they're offered
  const t = await TV([1280, 720], { fresh: true, fast: true }), P = await Promise.all([0, 1, 2, 3].map((i) => join(t.code, i))); await t.waitForFunction(() => document.querySelectorAll('.camp .seat').length === 4); await Promise.any(P.map((p) => p.waitForSelector('[data-k=rounds]'))); await t.waitForTimeout(500); const host = (await Promise.all(P.map((p) => p.locator('[data-k=rounds]').count()))).indexOf(3); await P[host].click('[data-k=rounds][data-i="1"]'); await P[host].click('[data-k=begin]');
  await t.evaluate(() => { window.said = []; new MutationObserver(() => { const h = document.body.dataset.host; if (h) window.said.push(h); }).observe(document.body, { attributes: true, attributeFilter: ['data-host'] }); });
  for (const p of P) await hands(p); const seen = new Set(); let key = '', since = Date.now(); const t0 = Date.now();
  for (;;) {
    const st = await night(t); if (st) { seen.add(st.phase); if (st.phase === 'done') break; } const k = JSON.stringify([st, await t.textContent('#app')]); if (k !== key) { key = k; since = Date.now(); }
    if (Date.now() - since > 25000 || Date.now() - t0 > 200000) { await t.screenshot({ path: `${out}night-stuck.png` }); throw new Error(`stuck at ${st?.phase}, turn ${st?.turns}, seen ${[...seen]}`); }
    await Promise.all(P.map((p) => p.evaluate(() => {
      const q = (s) => [...document.querySelectorAll(`.main ${s}:not([disabled])`)], hit = (l) => l[Math.floor(Math.random() * l.length)]?.click();
      const c = q('[data-call]'); if (c.length && !c.some((x) => x.getAttribute('aria-pressed') === 'true')) return hit(c); const b = q('[data-bet]'); if (b.length && !b.some((x) => x.getAttribute('aria-pressed') === 'true')) return hit(b); if (q('[data-ready]').length && Math.random() < 0.1) return hit(q('[data-ready]'));
      if (q('[data-vote]').length) return hit(q('[data-vote]')); if (q('[data-pick]').length) return hit(q('[data-pick]')); if (q('[data-throw]').length) return hit(q('[data-throw]')); if (q('[data-aim]').length) return hit(q('[data-aim]'));
      const all = q('[data-k]').filter((b) => b.dataset.k !== 'home'), go = all.filter((b) => b.classList.contains('go')); hit(go.length && Math.random() < 0.7 ? go : all);
    }))); await t.waitForTimeout(120);
  }
  await curtain(t, P);
  assert.ok((await night(t)).players.some((p) => p.right || p.called || p.misled), 'nobody guessed'); assert.ok(seen.has('showdown') && seen.has('over') && seen.has('brawl'), `saw ${[...seen]}`); const said = await t.evaluate(() => window.said), bits = new Set(said.map((x) => x.slice(0, 2))); for (const k of ['03', '22', '24', '26', '35', '36']) assert.ok([...bits].some((b) => b.startsWith(k)), `The Host said nothing for ${k}: ${said}`); const end = await night(t), top = Math.max(...end.players.map((p) => p.score)), tied = end.players.filter((p) => p.score === top).length > 1; assert.equal(said.filter((x) => x.startsWith('26')).at(-1) === '26-5', tied, `tie line, scores ${end.players.map((p) => p.score)}`); console.log(`scores ${end.players.map((p) => p.score)}`); console.log(`ok The Host spoke ${said.length} times: ${said.join(' ')}`); await Promise.all(P.map((p) => p.waitForSelector('[data-k=rematch],[data-k=hurry]'))); await t.waitForTimeout(900); await t.screenshot({ path: `${out}night-done.png` }); await Promise.all(P.map((p) => says(p, /Again|Game over|heat|TV/))); await P[0].click('[data-k=home]'); await t.waitForSelector('.lobby'); await t.click('[data-do=shut]'); await says(P[1], /put the fire out/, '.join'); console.log(`ok a whole game: ${[...seen].join(', ')}`);
}
if (part === 'small' || part === 'crowd') {
  const n = part === 'crowd' ? 8 : 3, size = part === 'crowd' ? [1920, 1080] : [1366, 640], floor = Math.floor(size[1] / 720 * 20), t = await TV(size), P = []; await sound(t, 'empty', floor);
  for (let i = 0; i < n; i++) P.push(await join(t.code, i, i % 2 ? [320, 568] : [412, 915])); await sound(t, 'lobby', floor); for (const i of [0, 1]) await sound(P[i], `p${i}-lobby`, 16);
  await P[0].click('[data-k=begin]'); for (let i = 0; i < 4; i++) { await sound(t, `tour${i}`, floor); if (i < 3) await t.evaluate(() => [...document.querySelectorAll('[data-do=turn],[data-do=leaf],.go[data-do]')].at(-1).click()); } await start([{ click: (q) => (q.includes('light') ? P[0].evaluate(() => 0) : 0) }]); await t.evaluate(() => document.querySelector('[data-do=light]')?.click());
  const all = Object.fromEntries(NAMES.slice(0, n).map((_, i) => [i, 3])), hot = { round: 5, rounds: 5, fire: 12 }, votes = Array(n).fill(null);
  const see = async (name, patch, wait = 0, who = [0, 1]) => { await jump(t, { sparks: all, ...patch }); await t.waitForTimeout(wait); await Promise.all([sound(t, name, floor), ...who.map((i) => P[i].waitForTimeout(900).then(() => sound(P[i], `p${i}-${name}`, 16)))]); };   // the flash that says it's your turn has to finish first
  await see('shake', { phase: 'shake', turn: 1, ...hot }); await see('choose', { phase: 'choose', dice: ['left', 'fire', 'right'], ...hot }, 3800); await see('rob', { phase: 'choose', dice: ['keep', 'keep', 'keep'], fire: 6 }, 2600); await see('spray', { phase: 'choose', turn: 1, dice: ['keep', 'keep', 'keep'], fire: 6, sparks: { ...all, 0: 0, 2: 3, ...(n > 3 && { 3: 0, 4: 0 }) } }, 2600);
  await see('chaos', { phase: 'choose', dice: ['left', 'right', 'keep'], staked: true, chaos: 'potato', potato: null, wildcard: true }, 4200); for (const i of [0, 1]) assert.match(await P[i].textContent('.main'), i ? /Hot potato!.*Someone else pays/ : /Hot potato!.*Pick who pays/);
  await see('staked', { phase: 'shake', staked: true, turn: 0 }); assert.ok(await t.evaluate(() => { const o = document.querySelector('.dice').getBoundingClientRect(); return [...document.querySelectorAll('.die i')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= o.left && r.right <= o.right && r.bottom <= o.bottom; }); }), 'the dice stay in the tray'); assert.match(await P[0].textContent('.odds2'), /Double.*Reverse.*Hot potato.*No mercy/);
  for (const i of [1, 0]) { if (i) await P[i].click('[data-cheat]'); else { await P[i].click('[data-menu]'); await P[i].click('dialog [data-cheat]'); } await P[i].waitForTimeout(500); await P[i].screenshot({ path: `${out}${part}-p${i}-cheat.png` }); const box = await P[i].evaluate(() => { const c = document.querySelector('.cheat'), g = document.querySelector('dialog .go').getBoundingClientRect(), first = c.querySelector('h2').getBoundingClientRect().top >= 0; c.scrollTop = 1e6; const last = [...c.querySelectorAll('li')].at(-1).getBoundingClientRect(); return { first, last: last.bottom <= g.top + 2, go: g.bottom <= innerHeight, wide: c.scrollWidth <= c.clientWidth + 1, small: Math.min(...[...c.querySelectorAll('p,h3,b')].map((e) => parseFloat(getComputedStyle(e).fontSize))) }; }); assert.deepEqual({ ...box, small: box.small >= 16 }, { first: true, last: true, go: true, wide: true, small: true }, 'the cheat sheet scrolls, and Got it stays put'); assert.match(await P[i].textContent('.cheat'), /Flame.*Chaos.*Raid the fire/); await P[i].click('dialog [data-close]'); }
  await see('invaded', { phase: 'invaded', hauntedBy: 1, sparks: { ...all, 1: 0 } });
  await see('council', { phase: 'council', council: { votes, fight: false, die: null } }); await see('ballot', { phase: 'ballot', council: { votes, fight: false, die: null } }); await see('slips', { phase: 'slips', council: { votes: votes.map((_, i) => (i === 1 ? 0 : 1)), fight: false, die: null } }, 2600, [0]); await see('verdict', { phase: 'verdict', council: { votes: votes.map((_, i) => (i === 1 ? 0 : 1)), fight: false, die: null } });
  await see('wild', { phase: 'wild', wild: { who: null, what: null, to: null } }); await see('wild2', { phase: 'wild', wild: { who: 1, what: 'steal', to: null } }, 0); assert.equal(await P[1].textContent('.deeds .hit'), 'Steal 2'); await see('roar', { phase: 'roar', roaring: true }); await see('snuff', { phase: 'snuff', out: 1, then: 'pass', sparks: { ...all, 1: 0 } });
  const two = Object.fromEntries(Object.keys(all).map((i) => [i, +i < 2 ? 3 : 0])); await see('duel', { phase: 'showdown', duel: D([1, 0]), sparks: two, ...hot }); await see('hold', { phase: 'showdown', duel: D([1, 0], { rolls: [10, null], tries: [1, 0] }), sparks: two, ...hot }); await see('beat', { phase: 'showdown', duel: D([1, 0], { up: 1, rolls: [10, 4], tries: [1, 1] }), sparks: two, ...hot }, 0, [0]);
  const gains = votes.map((_, i) => ({ fire: i === 1 ? 24 : 0, ghost: i === 2 ? 4 : 0, half: i === 0 ? 12 : 0 })); await see('over', { phase: 'over', round: 2, result: { winner: 1, gains } }); await see('final', { phase: 'final', round: 5 }); await jump(t, { phase: 'over', ...hot, result: { winner: 1, gains } }); await t.waitForTimeout(500); await t.evaluate(() => document.querySelector('[data-do=next]').click()); await phase(t, 'done'); await curtain(t, P); await sound(t, 'done', floor); for (const i of [0, 1]) await sound(P[i], `p${i}-done`, 16);
  console.log(`ok looked at every screen with ${n} players`);
}
if (part === 'ghost') {
  // Christopher (1) is the ghost, Maya (0) loses the roll, Jo (2) looks on
  const t = await TV([960, 540]), P = [], sizes = [[390, 844], [320, 568], [360, 740], [390, 844]]; for (let i = 0; i < 4; i++) P.push(await join(t.code, i, sizes[i])); await start(P);
  const base = { turns: 6, round: 2, turn: 0, fire: 9, sparks: { 0: 3, 1: 0, 2: 3, 3: 3 } }, two = { 0: 3, 1: 0, 2: 0, 3: 3 };
  const check = async (name, ghost, maya, other) => { await says(P[1], ghost); await says(P[0], maya); await says(P[2], other); await Promise.all([sound(t, name, 14), ...[0, 1, 2].map((i) => P[i].waitForTimeout(900).then(() => sound(P[i], `${name}-p${i}`, 16)))]); };
  await jump(t, { ...base, phase: 'invaded', hauntedBy: 1 }); await check('steal', /You stole Maya's roll!.*Maya pays, not you\. An arrow.*Take over the dice/, /Christopher stole your roll!.*you still pay/, /Christopher stole Maya's roll!/);
  await P[1].click('[data-k=take]'); await check('roll', /Shake Maya's dice!.*You're a ghost|Shake Maya's dice!/, /you still pay/, /Maya still pays/); assert.match(await P[1].textContent('.kitbar'), /You're a ghost/); assert.doesNotMatch(await P[1].textContent('.kitbar'), /match/);
  await jump(t, { ...base, phase: 'choose', hauntedBy: 1, dice: ['left', 'fire', 'keep'] }); await P[1].waitForSelector('.surface'); await check('send', /These are Maya's sparks\. This one brings you back!/, /you still pay/, /Maya still pays/);
  await jump(t, { ...base, phase: 'choose', invader: 1, dice: ['left', 'fire', 'keep'] }); await P[1].waitForSelector('[data-k=accept]'); await check('save', /Maya's roll saves you!.*you're back in.*Haunt it.*Take the spark/, /Your roll saves Christopher!/, /Maya's roll saves Christopher!/);
  const barge = { ...base, phase: 'showdown', sparks: two, duel: D([0, 3], { up: 1, rolls: [12, 9], tries: [1, 2], done: true, ghost: 1 }) };
  await jump(t, barge); await P[1].waitForSelector('[data-k=meddle]'); await check('side', /Who should win\?.*Maya is ahead, 12 to 9.*you score 2 points.*Help Maya.*Grandma Jo rolls again.*No points for you/, /barges in/, /picks who should win/);
  await P[1].click('[data-k=meddle][data-i="0"]'); await says(P[1], /You're backing Maya!.*Grandma Jo has to roll again/); await says(P[0], /ghost backs you!/); await says(P[3], /wants Maya.*you have to roll again/); await says(P[2], /Christopher backs Maya!/); await t.screenshot({ path: `${out}ghost-back.png` }); await P[1].screenshot({ path: `${out}ghost-back-p1.png` }); await P[3].screenshot({ path: `${out}ghost-back-p3.png` });
  await says(P[1], /You picked the winner!.*\+2 points|Wrong pick/); await P[1].waitForTimeout(400); await P[1].screenshot({ path: `${out}ghost-result-p1.png` });
  const right = /picked the winner/.test(await P[1].textContent('.main')); await phase(t, 'showdown', true); assert.equal((await night(t)).result.gains[1].ghost, right ? 2 : 0, 'the phone and the score agree');
  await jump(t, barge); await P[1].click('[data-k=meddle][data-i=""]'); await says(P[1], /stayed out of it/); console.log('ok every ghost moment, on every phone');
}
// Everybody keeps their chair, and whoever's turn it is still fits there with their number and name
if (part === 'seats') {
  const t = await TV([960, 540]), P = []; for (let i = 0; i < 8; i++) P.push(await join(t.code, i)); await start(P);
  const base = (await night(t)).players, at = {};
  for (const n of [8, 7, 6, 5, 4, 3]) {
    const cut = (v) => v.slice(0, n); await t.evaluate(([k, n]) => { const v = JSON.parse(localStorage[k]); v.night.players = v.night.players.slice(0, n); v.night.uids = v.night.uids.slice(0, n); localStorage[k] = JSON.stringify(v); }, [KEY, n]);
    for (let turn = 0; turn < n; turn++) {
      await jump(t, { phase: 'shake', turn, round: 5, rounds: 5, roaring: true, sparks: { 0: 12 } }); await t.waitForSelector('.seat.now'); await sound(t, `n${n}t${turn}`, 15);
      const spots = await t.evaluate(() => [...document.querySelectorAll('.seat')].map((e) => `${e.style.left} ${e.style.top}`).join('|')); at[n] ||= spots; assert.equal(spots, at[n], 'nobody changes chairs');
      const bad = await t.evaluate(() => { const o = [], pot = document.querySelector('#fire>b').getBoundingClientRect(), S = [...document.querySelectorAll('.seat')].map((e) => [e.querySelector('.tag').textContent, [...e.querySelectorAll(':scope>b,.mask,.tag')].map((x) => x.getBoundingClientRect())]); const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4; const st = document.querySelector('#strip').getBoundingClientRect(); S.forEach(([n, R], i) => { if (R.some((r) => r.top < 0)) o.push(`${n} is cut off`); if (R.some((r) => hit(r, pot))) o.push(`${n} covers the jackpot`); if (R.some((r) => hit(r, st))) o.push(`${n} under the scores`); S.slice(i + 1).forEach(([m, Q]) => { if (R.some((r) => Q.some((q) => hit(r, q)))) o.push(`${n} touches ${m}`); }); }); for (const e of document.querySelectorAll('.strip li span:not(.mask)')) if (e.scrollWidth > e.clientWidth + 1) o.push(`cut short: ${e.textContent}`); return o; }); if (bad.length) errors.push(`${n} players, turn ${turn}: ${bad.join('; ')}`);
    }
  }
  console.log('ok everyone keeps their chair, 3 to 8 players');
}
// Your own dice on your own phone, and what just happened to you
if (part === 'clear') {
  const t = await TV([960, 540]), P = []; for (let i = 0; i < 4; i++) P.push(await join(t.code, i, [[320, 568], [390, 844], [360, 640], [320, 568]][i])); 
  // Four pages of rules, each read out by its own recording, and the phones say who's holding them
  await P[0].click('[data-k=begin]'); const heard = [];
  for (let i = 0; i < 4; i++) { await t.waitForFunction((id) => document.body.dataset.host === id, `r${2 * i + 1}`); heard.push(await t.evaluate(() => document.body.dataset.host)); await sound(t, `tour${i}`, 15); await says(P[(i + 1) % 4], /has the rules/); await sound(P[(i + 1) % 4], `tour${i}-p`, 16); if (i < 3) await P[i].click('[data-k=leaf][data-i="1"]'); }
  await P[3].click('[data-k=leaf][data-i="1"]'); await P[0].click('[data-k=take]'); console.log(`ok four pages of rules, read out: ${heard}`);
  const shot = (p, n) => p.screenshot({ path: `${out}clear-${n}.png` }), on = (re) => says({ waitForFunction: (...a) => t.waitForFunction(...a) }, re, '#app'), news = (i, re) => says(P[i], re, '.news');
  await jump(t, { phase: 'choose', dice: ['left', 'fire', 'keep'] }); await P[0].waitForSelector('.tray'); await shot(P[0], 'tray'); await P[0].waitForSelector('.zone'); await sound(P[0], 'zones', 16); await sound(t, 'aim', 15);
  assert.equal(await P[0].locator('.zone').count(), 3); await says(P[0], /Swipe them off/); await says(P[0], /Burns.*Christopher.*Keep/); await on(/Christopher gets 1/);
  await swipe(P[0], -120, 4); await news(1, /\+1 from Maya/); await shot(P[1], 'got'); await says(P[0], /Swipe up/); await swipe(P[0], 4, -110); await on(/Christopher got 1\. 1 burned/); await says(P[0], /Christopher got 1\. 1 burned/); await shot(t, 'gave'); await shot(P[0], 'gave-p0');
  assert.equal(await P[2].locator('.news').count(), 0, 'only the one it happened to'); console.log('ok your dice, and where they go');
  // Three the same way, with the mask of whoever gets them
  await jump(t, { phase: 'choose', turn: 3, dice: ['right', 'right', 'left'], sparks: { 2: 0 } }); await P[3].waitForSelector('.zone'); await sound(P[3], 'zones3', 16); await swipe(P[3], 120, 4); await news(2, /\+2 from Grandma Jo\. You're back!/); await sound(P[2], 'back', 16);
  await jump(t, { phase: 'choose', turn: 0, dice: ['keep', 'fire', 'left'], chaos: 'mercy', sparks: { 0: 3, 1: 3, 2: 3, 3: 3 } }); await P[0].waitForSelector('[data-k=unleash]'); await sound(P[0], 'chaos', 16); await P[0].click('[data-k=unleash]'); await news(2, /No mercy: you burned 1/); await sound(P[2], 'mercy', 16);
  await jump(t, { phase: 'choose', turn: 0, dice: ['left', 'fire', 'left'], chaos: 'reverse', sparks: { 0: 3, 1: 3, 2: 3 } }); await P[0].waitForSelector('[data-k=unleash]'); await sound(t, 'reverse', 15); await P[0].click('[data-k=unleash]'); await news(1, /Maya took 2 from you/);
  await jump(t, { phase: 'choose', turn: 0, dice: ['left', 'fire', 'left'], chaos: 'potato', sparks: { 0: 3, 1: 3, 2: 4 } }); await P[0].click('[data-aim="2"]'); await P[0].click('[data-throw]'); await news(2, /Hot potato! Maya's roll cost you 3/); console.log('ok the Chaos Die says what it did to you');
  // A ghost with my dice: I see them too
  await jump(t, { phase: 'choose', turn: 0, hauntedBy: 1, dice: ['right', 'fire', 'keep'], sparks: { 1: 0 } }); await P[1].waitForSelector('.zone'); await P[0].waitForSelector('.tray'); await sound(P[0], 'robbed', 16); await swipe(P[1], 4, -120); await news(0, /Christopher's ghost cost you 1/); await sound(P[0], 'robbed2', 16);
  // The end of a wild turn, on the phone that flicked it
  await jump(t, { phase: 'wild', turn: 0, wild: { who: 2, what: 'steal', to: null }, sparks: { 0: 3, 1: 4, 2: 3 } }); await says(P[0], /Steal 2!.*Last flick/); await sound(P[0], 'wild3', 16); await jump(t, { phase: 'wild', turn: 0, wild: { who: 2, what: 'steal', to: 1 } }); await P[0].waitForSelector('.deeds .hit'); await sound(P[0], 'wildend', 16);
  await news(1, /Jo stole 2 from you/); await news(2, /You stole 2 from Christopher/); await sound(P[1], 'stolen', 16); console.log('ok wild turns, on every phone');
  await jump(t, { phase: 'slips', round: 5, rounds: 5, council: { votes: [2, 2, 0, 0], fight: false, die: null, ready: true } }); await jump(t, { phase: 'slips', round: 5, rounds: 5, council: { votes: [2, 2, -1, 0], fight: false, die: null }, sparks: { 2: 4 } }); await t.waitForFunction(() => /feeds the fire/.test(document.querySelector('#head')?.textContent), null, { timeout: 30000 }); await news(2, /The Council burned 2 of yours/); console.log('ok the Council');
  // Nobody's mask hides the jackpot when it swells
  await jump(t, { phase: 'choose', turn: 0, dice: ['left', 'fire', 'fire'] }); await P[0].waitForSelector('.zone'); for (const [dx, dy] of [[-120, 4], [4, -120]]) { await swipe(P[0], dx, dy); for (let k = 0; k < 9; k++) { await t.waitForTimeout(130); const hid = await t.evaluate(() => { const q = document.querySelector('#fire>b')?.getBoundingClientRect(); return !!q && [...document.querySelectorAll('.acting .mask,.acting>b')].some((e) => { const r = e.getBoundingClientRect(); return Math.min(r.right, q.right) - Math.max(r.left, q.left) > 10 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 10; }); }); if (hid) { await t.screenshot({ path: `${out}clear-swell.png` }); errors.push('a mask covers the jackpot'); break; } } }
  // Nor does a ghost hide the big die
  await jump(t, { phase: 'showdown', sparks: { 1: 0, 2: 0 }, duel: D([0, 3], { up: 1, rolls: [12, 9], tries: [1, 2], done: true, ghost: 1 }) }); await P[1].waitForSelector('[data-k=meddle]'); await t.waitForTimeout(900); await t.screenshot({ path: `${out}clear-barge.png` });
  const over = await t.evaluate(() => { const a = document.querySelector('#spook .mask').getBoundingClientRect(), b = document.querySelector('#d20').getBoundingClientRect(); return Math.min(a.right, b.right) - Math.max(a.left, b.left); }); assert.ok(over < 6, `the ghost covers ${over} of the die`); console.log('ok nothing hides what matters');
}
const HD = [960, 540], tvFloor = 15;
if (part === 'waits') {
  const t = await TV(HD), P = []; for (let i = 0; i < 4; i++) P.push(await join(t.code, i, [[390, 844], [320, 568], [360, 640], [375, 667]][i])); await start(P);
  // Everyone but the roller guesses, and may change their mind until the dice land
  await says(P[1], /Will they roll a flame/); assert.equal(await P[0].locator('.calls').count(), 0, 'not the roller');
  await jump(t, { phase: 'shake', each: { 1: { right: 2 }, 2: { right: 2 }, 3: { right: 0 } }, sparks: { 3: 0 } }); await says(P[3], /Will they roll a flame/); await P[1].click('[data-call="1"]'); await P[2].click('[data-call="0"]'); await P[3].click('[data-call="0"]'); await P[3].click('[data-call="1"]'); await t.waitForFunction(() => document.querySelectorAll('.guess').length === 3);
  await P[1].waitForSelector('[data-call="1"][aria-pressed=true]'); await says(P[1], /Pass, pass, keep/); await Promise.all([sound(t, 'guess', tvFloor), ...P.map((p, i) => sound(p, `guess-p${i}`, 16))]); const was = (await night(t)).players.map((p) => p.score);
  await P[0].click('[data-k=roll]'); await t.waitForSelector('.guess.yes,.guess.no'); await t.waitForTimeout(150); await t.screenshot({ path: `${out}waits-landed.png` }); const s = await night(t), burned = s.dice.includes('fire');
  assert.equal(s.players[1].score, was[1] + (burned ? 1 : 0)); assert.equal(s.players[2].score, was[2] + (burned ? 0 : 1)); assert.equal(s.calls, null); await says(P[burned ? 1 : 2], /Called it! (Flame!|No flames\.).*\+1 point/s); await says(P[burned ? 2 : 1], /Nope/); await P[burned ? 1 : 2].screenshot({ path: `${out}waits-right.png` }); assert.equal(await t.locator('.guess.nope').count(), 1);
  // The example is for the first guess only. After that, the short reminder
  await jump(t, { phase: 'shake' }); await says(P[1], /Passing doesn't count/); await sound(P[1], 'guess-again', 16); console.log('ok guesses');
  // Half the table has to want the vote
  await jump(t, { phase: 'council', round: 3, council: { votes: [null, null, null, null], fight: false, die: null } }); await says(P[1], /Vote now/); await P[1].click('[data-k=argued]'); await says(P[1], /Waiting for 1 more/); await t.waitForTimeout(700); assert.equal((await night(t)).phase, 'council'); await Promise.all([sound(t, 'hasty', tvFloor), sound(P[1], 'hasty-p1', 16), sound(P[2], 'hasty-p2', 16)]); await P[2].click('[data-k=argued]'); await phase(t, 'ballot'); console.log('ok half the table');
  // A reloaded phone is back in its seat without a touch
  await jump(t, { phase: 'shake' }); await P[1].reload(); await says(P[1], /Maya's turn/); assert.equal(await P[1].locator('[data-join]').count(), 0); console.log('ok back by itself');
  // Too late for this round, in time for the next
  const late = await join(t.code, 4, [320, 568]); await says(late, /in next round/); await says(late, /The rules, 1 of 4/); await sound(late, 'late', 16); await late.click('[data-leaf]'); await says(late, /2 of 4/); await sound(late, 'late2', 16); await late.click('[data-cheer=joy]'); await t.waitForSelector('.heckle:has-text("Al")');
  await jump(t, { phase: 'over', round: 2, fire: 8, result: { winner: 0, gains: [8, 0, 0, 0].map((fire, i) => ({ fire, half: i === 1 ? 4 : 0, third: 0, ghost: 0, bet: 0, guess: i === 2 ? 1 : 0, brawl: 0 })) } }); await t.waitForSelector('#door:has-text("Al")'); await sound(t, 'door', tvFloor);
  for (const p of P) await p.click('[data-k=next]'); await phase(t, 'pass'); const n = await night(t); assert.equal(n.players.length, 5); assert.equal(n.players[4].name, 'Al'); assert.equal(n.players[4].score, 12); assert.equal(new Set(n.players.map((p) => p.face)).size, 5); await t.waitForSelector('.joined:has-text("Al")'); await sound(t, 'joined', tvFloor); await late.waitForSelector('.kitbar'); await jump(t, { phase: 'shake', turn: 4 }); await says(late, /Your roll/); console.log('ok a latecomer plays');
}
if (part === 'riot') {
  const n = +process.argv[3] || 4, t = await TV(HD), P = []; for (let i = 0; i < n; i++) P.push(await join(t.code, i, [[320, 568], [390, 844]][i % 2])); await start(P); const all = (name, k = 2) => Promise.all([sound(t, name, tvFloor), ...P.slice(0, k).map((p, i) => sound(p, `${name}-p${i}`, 16))]);
  for (const game of ['trap', 'draw']) {
    await jump(t, { phase: 'brawl', round: n > 4 ? 3 : 5, turn: 1, turns: 7, brawled: true, bouted: true, sparks: { 0: 3, 1: 3, 2: 0 }, brawl: { step: 'brief', game, who: [...Array(n).keys()], ready: [], winner: null, first: null } });
    await says(P[2], /Everybody duels/); await P[0].click('[data-ready]'); await says(P[0], /Waiting for/); await all(`${game}-brief`); const before = (await night(t)).players.map((p) => p.score);
    for (const p of P.slice(1)) await p.click('[data-ready]'); await t.waitForSelector('.riot.play #stage .tiles,.riot.play #stage .shout', { timeout: 9000 }); await P[1].waitForSelector('.arena'); for (const p of P) await hands(p, game); await t.waitForTimeout(game === 'trap' ? 1500 : 900); await t.screenshot({ path: `${out}riot-${game}-play.png` }); await P[1].screenshot({ path: `${out}riot-${game}-play-p1.png` });
    const step = (x) => t.waitForFunction(([k, x]) => (JSON.parse(localStorage[k]).night.brawl?.step || 'none') === x, [KEY, x], { timeout: 110000 }); t.waitForSelector('.mob .out', { timeout: 60000 }).then(() => t.screenshot({ path: `${out}riot-${game}-out.png` })).catch(() => {});
    await step('result'); const w = (await night(t)).brawl, pts = n > 4 ? 3 : 4; await says(P[w.winner], /You beat everybody/); if (w.first !== null) await says(P[w.first], /First one out/); await all(`${game}-result`); await step('none'); const s = await night(t); assert.equal(s.players[w.winner].score, before[w.winner] + pts); if (w.first !== null) assert.ok(s.players[w.first].hat); assert.equal(s.turn, 1); assert.notEqual(s.phase, 'brawl'); console.log(`ok ${game} for ${n}`);
  }
}
if (part === 'big') {
  const t = await TV(HD), P = []; for (let i = 0; i < 6; i++) P.push(await join(t.code, i, [[320, 568], [390, 844]][i % 2])); await start(P);
  await jump(t, { phase: 'final', round: 3, turns: 0 }); assert.ok(!/double/.test(await t.textContent('.final'))); assert.equal(await t.locator('.times,.x2').count(), 0); await sound(t, 'final', tvFloor);
  await jump(t, { phase: 'choose', round: 3, turns: 12, turn: 2, fire: 12, dice: ['fire'], pushedNow: true, sparks: { 0: 2, 1: 0, 2: 1, 3: 0, 4: 3, 5: 0 } }); await P[2].click('[data-k=send]'); await phase(t, 'snuff'); await t.waitForSelector('.snuff:has-text("Third place")'); assert.match(await t.textContent('#how'), /3 points/); await Promise.all([sound(t, 'third', tvFloor), sound(P[2], 'third-p2', 16)]);
  await P[2].click('[data-k=pinch]'); await phase(t, 'showdown'); await t.waitForSelector('.prize:has-text("Third")'); await sound(t, 'prize', tvFloor);
  for (let k = 0; k < 40 && (await night(t)).phase === 'showdown'; k++) { for (const p of P) for (const b of ['toss', 'hold', 'meddle']) { const e = p.locator(`[data-k=${b}]`).first(); if (await e.count()) await e.click({ timeout: 500 }).catch(() => {}); } await t.waitForTimeout(500); }
  await phase(t, 'snuff'); const l = (await night(t)).out; await P[l].click('[data-k=pinch]'); await phase(t, 'over'); const s = await night(t); assert.equal(s.result.gains[2].third, 3); assert.equal(s.result.gains[s.result.winner].fire, 13); await says(P[0], /Check the scores/); await sound(t, 'scores', tvFloor); console.log('ok third place, and nothing doubled');
}
if (part === 'finale') {
  const t = await TV(HD), P = []; for (let i = 0; i < 8; i++) P.push(await join(t.code, i, [[320, 568], [390, 844]][i % 2])); await start(P); const sky = (x) => t.waitForFunction((x) => document.body.dataset.hour === x && document.querySelector('#scene').src.includes(x === 'night' ? 'scene.webp' : `scene-${x}`), x);
  // The night passes
  for (const [round, x] of [[1, 'dusk'], [2, 'night'], [3, 'dawn']]) { await jump(t, { phase: 'shake', round, rounds: 3 }); await sky(x); await t.waitForTimeout(2600); assert.equal(await t.locator('.sky2').count(), 0); await sound(t, `sky-${x}`, tvFloor); } console.log('ok dusk, midnight, dawn');
  const end = async (scores) => { await jump(t, { phase: 'over', round: 3, rounds: 3, heads: null, roasted: false, each: Object.fromEntries(scores.map((score, i) => [i, { score }])), result: { winner: 0, gains: scores.map(() => ({ fire: 0, half: 0, third: 0, ghost: 0, bet: 0, guess: 0, brawl: 0 })) } }); await t.evaluate(() => document.querySelector('[data-do=next]').click()); await phase(t, 'done'); };
  // Last place first, and no phone knows before the room does
  await end([31, 24, 18, 12, 9, 6, 3, 0]); await t.waitForSelector('.bill.open'); await Promise.all([sound(t, 'awards', tvFloor), sound(P[0], 'awards-p0', 16)]); for (const p of P) assert.equal(await p.locator('.award').count(), 0);
  await t.waitForSelector('.rank:has-text("Last place")'); const t0 = Date.now(); await P[7].waitForSelector('.award'); assert.equal(await P[0].locator('.award').count(), 0); await Promise.all([sound(t, 'last', tvFloor), sound(P[7], 'last-p7', 16)]); assert.equal(await P[7].textContent('.award h2'), await t.textContent('.bill .label'), 'the same award on both');
  await t.waitForSelector('.rank:has-text("7th place")'); assert.ok(Date.now() - t0 > 3500, 'nobody pressed, so it had its time'); await P[0].click('[data-k=hurry]'); await t.waitForSelector('.rank:has-text("6th place")', { timeout: 2500 }); await P[0].waitForTimeout(300); assert.equal(await P[0].locator('.award').count(), 0);
  for (let k = 0; k < 60 && !(await t.locator('.bill.win').count()); k++) { if (await t.locator('.rank:has-text("Second")').count()) await t.screenshot({ path: `${out}finale-second.png` }); await P[0].click('[data-k=hurry]', { timeout: 400 }).catch(() => {}); await t.waitForTimeout(250); }
  await P[0].waitForSelector('.award.won'); await t.waitForTimeout(700); await t.screenshot({ path: `${out}finale-win.png` }); await sound(P[0], 'win-p0', 16); assert.match(await t.textContent('.win'), /Maya wins!.*31 points/s);
  await curtain(t, P); assert.equal(await t.locator('.also li').count(), 7); await sound(t, 'wall', tvFloor); await sound(P[1], 'wall-p1', 16); await sound(P[0], 'wall-p0', 16); console.log('ok the awards, one at a time');
  // A tie for first, and one for last
  await end([20, 20, 20, 12, 9, 6, 3, 3]); await t.waitForSelector('.rank:has-text("Tied for 7th")'); for (let k = 0; k < 60 && !(await t.locator('.bill.win').count()); k++) { await P[1].click('[data-k=hurry]', { timeout: 400 }).catch(() => {}); await t.waitForTimeout(250); }
  assert.match(await t.textContent('.win'), /3-way tie!.*20 points each/s); await says(P[1], /Joint winner/); await t.waitForTimeout(600); await t.screenshot({ path: `${out}finale-tie.png` }); await curtain(t, P); assert.equal(await t.locator('.also li').count(), 8); await sound(t, 'wall-tie', tvFloor); console.log('ok a tie');
  await P[0].click('[data-k=rematch]'); await phase(t, 'pass'); await sky('dusk'); for (const p of P.slice(0, 2)) await p.waitForSelector('.award', { state: 'detached' }); console.log('ok again');
}
await browser.close(); server.close?.();
if (errors.length) { console.log(`${part} problems:\n${[...new Set(errors)].join('\n')}`); process.exit(1); } process.exit(0);
