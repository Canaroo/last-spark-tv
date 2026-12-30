// One TV and a handful of phones, all real pages. Parts: hands, gone, night, small, crowd. With no part, runs them side by side.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { serve } from '../tools/serve.mjs';
import { legible } from './legible.mjs';
import { IDS } from '../js/tips.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const PARTS = ['hands', 'gone', 'night', 'small', 'crowd', 'ghost'], part = process.argv[2];
if (!part) { const codes = await Promise.all(PARTS.map((x) => new Promise((r) => spawn(process.execPath, [process.argv[1], x], { stdio: 'inherit' }).on('exit', r)))); process.exit(codes.every((c) => c === 0) ? 0 : 1); }
const port = 8230 + PARTS.indexOf(part), url = `http://localhost:${port}/`, out = new URL('./out/', import.meta.url).pathname; fs.mkdirSync(out, { recursive: true });
const server = await serve(port), browser = await chromium.launch(), errors = [], KEY = 'last-spark-tv-1';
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
  await t.evaluate(([k, x]) => { const v = JSON.parse(localStorage[k]), { sparks = {}, ...rest } = x; v.night.players.forEach((p, i) => { p.score = [31, 24, 18, 12, 9, 6, 3, 0][i]; }); Object.assign(v.night, { roarAt: 99, turns: 6, turn: 0, hauntedBy: null, invader: null, pushed: false, pushedNow: false, staked: false, chaos: null, potato: null, council: null, duel: null, wild: null, dice: null }, rest); for (const [i, n] of Object.entries(sparks)) v.night.players[i].sparks = n; localStorage[k] = JSON.stringify(v); }, [KEY, patch]);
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
  await p.waitForTimeout(700); await p.screenshot({ path: `${out}${part}-${name}.png` });
  const bad = await p.evaluate((floor) => {
    const o = [], tv = document.body.classList.contains('tv'), scope = document.querySelector('dialog[open]') || document.querySelector('#app');
    for (const e of scope.querySelectorAll('*')) {
      const n = [...e.childNodes].find((x) => x.nodeType === 3 && x.textContent.trim()); if (!n || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('.delta,button[data-do],.gone') && tv || e.closest('.picks')) continue;
      const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect(), f = parseFloat(getComputedStyle(e).fontSize), t = n.textContent.trim().slice(0, 30); if (!r.width) continue;
      if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) o.push(`off screen: ${t}`); if (f < floor - 0.1) o.push(`small ${f.toFixed(0)}: ${t}`);
      if (tv) { const c = e.closest('.board,.panel,.invite,.sheet,.leaf'); if (c) { const b = c.getBoundingClientRect(); if (r.left < b.left - 2 || r.right > b.right + 2) o.push(`spills: ${t}`); } }
    }
    // Words on top of other words
    if (tv) { const tags = [...scope.querySelectorAll('.seat .tag,.lit,.say h2,.say p,.fire b,.panel>h2,.poster h2,.poster p')].filter((e) => e.checkVisibility({ opacityProperty: true })).map((e) => [e.textContent.trim().slice(0, 20), e.getBoundingClientRect(), e]); for (const [i, [a, r, x]] of tags.entries()) for (const [b, q, y] of tags.slice(i + 1)) if (!x.contains(y) && !y.contains(x) && r.left < q.right - 3 && q.left < r.right - 3 && r.top < q.bottom - 3 && q.top < r.bottom - 3) o.push(`overlap: ${a} / ${b}`); }
    const kit = [...scope.querySelectorAll('.kitbar span')].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect()); if (kit.some((r) => Math.abs(r.top - kit[0].top) > 2)) o.push('the kit wraps');
    const h = scope.querySelector('.panel>h2'), tools = scope.querySelector('.top .tools'); if (tv && h && tools) { const g = document.createRange(); g.selectNodeContents(h); const r = g.getBoundingClientRect(), q = tools.getBoundingClientRect(); if (r.right > q.left && r.top < q.bottom && r.left < q.right) o.push('headline under the sound button'); }
    return [...new Set(o)];
  }, floor);
  // Cubes and the room code's stamp have a drawn edge that muddles the reading
  for (const x of await legible(p)) if (!/^[B-Z]{4}$/.test(x.text) && x.contrast < 4.5 && x.text.length > 1) bad.push(`contrast ${x.contrast}: ${x.text}`);
  if (bad.length) errors.push(`${name}: ${bad.join('; ')}`);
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
if (part === 'gone') {
  const t = await TV(), P = []; for (let i = 0; i < 3; i++) P.push(await join(t.code, i)); await start(P); await says(P[0], /Your roll/); const code = t.code;
  await P[0].close(); await t.waitForFunction(() => /fell asleep/.test(document.querySelector('#wait').textContent), null, { timeout: 12000 }); await says(P[1], /Playing for Maya/); await P[1].click('[data-k=roll]'); await phase(t, 'choose'); console.log('ok others play for a sleeping phone');
  await jump(t, { phase: 'shake', sparks: { 0: 3, 1: 3, 2: 3 } }); assert.equal(await t.evaluate(() => document.querySelector('.code')?.textContent ?? null), null); await t.waitForTimeout(500);
  const back = await join(code, 0); await says(back, /Your roll/); await t.waitForFunction(() => !document.querySelector('#wait').textContent); await says(P[1], /Maya's turn/); console.log('ok same room after the TV reloads, and a new phone with the old name gets its seat');
  await P[1].reload(); await P[1].click('[data-join]'); await says(P[1], /Maya's turn/); const late = await join(code, 4); await says(late, /next game/); console.log('ok a phone reload, and a latecomer waits');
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
if (part === 'night') {
  // A whole three-round game with everyone pressing whatever they're offered
  const t = await TV([1280, 720], { fresh: true, fast: true }), P = await Promise.all([0, 1, 2, 3].map((i) => join(t.code, i))); await t.waitForFunction(() => document.querySelectorAll('.camp .seat').length === 4); await Promise.any(P.map((p) => p.waitForSelector('[data-k=rounds]'))); await t.waitForTimeout(500); const host = (await Promise.all(P.map((p) => p.locator('[data-k=rounds]').count()))).indexOf(3); await P[host].click('[data-k=rounds][data-i="1"]'); await P[host].click('[data-k=begin]');
  await t.evaluate(() => { window.said = []; new MutationObserver(() => { const h = document.body.dataset.host; if (h) window.said.push(h); }).observe(document.body, { attributes: true, attributeFilter: ['data-host'] }); });
  const seen = new Set(); let key = '', since = Date.now(); const t0 = Date.now();
  for (;;) {
    const st = await night(t); if (st) { seen.add(st.phase); if (st.phase === 'done') break; } const k = JSON.stringify([st, await t.textContent('#app')]); if (k !== key) { key = k; since = Date.now(); }
    if (Date.now() - since > 15000 || Date.now() - t0 > 170000) { await t.screenshot({ path: `${out}night-stuck.png` }); throw new Error(`stuck at ${st?.phase}, turn ${st?.turns}, seen ${[...seen]}`); }
    await Promise.all(P.map((p) => p.evaluate(() => {
      const q = (s) => [...document.querySelectorAll(`.main ${s}:not([disabled])`)], hit = (l) => l[Math.floor(Math.random() * l.length)]?.click();
      if (q('[data-vote]').length) return hit(q('[data-vote]')); if (q('[data-pick]').length) return hit(q('[data-pick]')); if (q('[data-throw]').length) return hit(q('[data-throw]')); if (q('[data-aim]').length) return hit(q('[data-aim]'));
      const all = q('[data-k]').filter((b) => b.dataset.k !== 'home'), go = all.filter((b) => b.classList.contains('go')); hit(go.length && Math.random() < 0.7 ? go : all);
    }))); await t.waitForTimeout(120);
  }
  assert.ok(seen.has('showdown') && seen.has('over')); const said = await t.evaluate(() => window.said), bits = new Set(said.map((x) => x.slice(0, 2))); for (const k of ['r', '03', '22', '24', '26']) assert.ok([...bits].some((b) => b.startsWith(k)), `The Host said nothing for ${k}: ${said}`); const end = await night(t), top = Math.max(...end.players.map((p) => p.score)), tied = end.players.filter((p) => p.score === top).length > 1; assert.equal(said.filter((x) => x.startsWith('26')).at(-1) === '26-5', tied, `tie line, scores ${end.players.map((p) => p.score)}`); console.log(`scores ${end.players.map((p) => p.score)}`); console.log(`ok The Host spoke ${said.length} times: ${said.join(' ')}`); await Promise.all(P.map((p) => p.waitForSelector('[data-k=rematch],[data-k=hurry]'))); await P[0].click('[data-k=hurry]', { timeout: 1500 }).catch(() => {}); await P[0].waitForSelector('[data-k=home]'); await t.waitForTimeout(900); await t.screenshot({ path: `${out}night-done.png` }); await Promise.all(P.map((p) => says(p, /Again|Game over|heat|TV/))); await P[0].click('[data-k=home]'); await t.waitForSelector('.lobby'); await t.click('[data-do=shut]'); await says(P[1], /put the fire out/, '.join'); console.log(`ok a whole game: ${[...seen].join(', ')}`);
}
if (part === 'small' || part === 'crowd') {
  const n = part === 'crowd' ? 8 : 3, size = part === 'crowd' ? [1920, 1080] : [1366, 640], floor = Math.floor(size[1] / 720 * 20), t = await TV(size), P = []; await sound(t, 'empty', floor);
  for (let i = 0; i < n; i++) P.push(await join(t.code, i, i % 2 ? [320, 568] : [412, 915])); await sound(t, 'lobby', floor); for (const i of [0, 1]) await sound(P[i], `p${i}-lobby`, 16);
  await P[0].click('[data-k=begin]'); for (let i = 0; i < 7; i++) { await sound(t, `tour${i}`, floor); if (i < 6) await t.evaluate(() => [...document.querySelectorAll('[data-do=turn],[data-do=leaf],.go[data-do]')].at(-1).click()); } await start([{ click: (q) => (q.includes('light') ? P[0].evaluate(() => 0) : 0) }]); await t.evaluate(() => document.querySelector('[data-do=light]')?.click());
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
  const gains = votes.map((_, i) => ({ fire: i === 1 ? 24 : 0, ghost: i === 2 ? 4 : 0, half: i === 0 ? 12 : 0 })); await see('over', { phase: 'over', round: 2, result: { winner: 1, gains } }); await see('final', { phase: 'final', round: 5 }); await jump(t, { phase: 'over', ...hot, result: { winner: 1, gains } }); await t.waitForTimeout(500); await t.evaluate(() => document.querySelector('[data-do=next]').click()); await phase(t, 'done'); await t.waitForTimeout(1500); await sound(t, 'done', floor); for (const i of [0, 1]) await sound(P[i], `p${i}-done`, 16);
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
await browser.close(); server.close?.();
if (errors.length) { console.log(`${part} problems:\n${[...new Set(errors)].join('\n')}`); process.exit(1); } process.exit(0);
