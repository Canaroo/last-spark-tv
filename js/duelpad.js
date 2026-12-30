// A duelist's phone: the controls for each game. Practice runs entirely here (apart from the two games the TV draws live)
// and just tells the TV how it went; the real thing follows what the TV says in `update`.
import * as G from './games.js';
import { drawCourse, fitted, ready } from './paint.js';
import { img } from './art.js';
import { crackle } from './stage.js';
import { sfx, buzz } from './feel.js';
const HUES = ['#c4291a', '#2d72c4', '#ffc93c', '#1f8a58'];

export function createPad({ el, game, side, look, practice, send, names }) {
  let st = null, stopped = false, frame = 0; const timers = new Set(), rng = Math.random, off = new AbortController();
  const later = (ms, f) => { const t = setTimeout(() => { timers.delete(t); if (!stopped) f(); }, ms); timers.add(t); return t; }, drop = (t) => { clearTimeout(t); timers.delete(t); };
  const tell = (m) => send({ g: 'bout', ...m }), tried = (t, v = 0) => tell({ k: 'try', t, v }), on = (e, k, f) => e.addEventListener(k, f, { signal: off.signal });
  const api = { update(x) { st = x; }, stop() { stopped = true; off.abort(); cancelAnimationFrame(frame); timers.forEach(clearTimeout); } };
  on(el, 'contextmenu', (e) => e.preventDefault());
  const other = names[1 - side];
  // A bar that runs down, so nobody has to look up to see how long is left
  const bar = (secs) => `<div class="fuse"><i style="animation-duration:${secs}s"></i></div>`;

  const games = {
    flap() {
      el.innerHTML = '<canvas></canvas><p class="over"></p>'; const c = el.firstChild, msg = el.lastChild; ready([look]); let gate, b, run = 0, q, taps, tap, sentAt, going = false, was, owed, resting = false, r = -1;
      const begin = (seed) => { run++; gate = G.course(seed, practice); b = G.bird(); q = 0; taps = []; tap = false; sentAt = 0; was = performance.now(); owed = 0; going = !practice; resting = false; msg.textContent = practice ? 'Tap to start' : ''; };
      const post = (d) => { tell({ k: 'fly', r, u: practice ? run : 0, q: q++, n: b.t, f: taps.join(','), ...(d && { d: 1 }) }); taps = []; sentAt = b.t; };
      const loop = (t) => {
        if (stopped) return; owed = Math.min(owed + (t - was) * 0.06, 9); was = t; if (!going) owed = 0;
        while (owed >= 1 && b && !b.dead && going) { owed--; const g = b.gates; b = G.fly(b, tap, gate); if (tap) taps.push(b.t); tap = false; if (b.gates > g) sfx.keep(); if (b.t - sentAt >= 12 && !b.dead) post(); if (b.dead) { post(1); sfx.crunch(); going = false; resting = true; if (practice) { tried('gaps', b.gates); msg.textContent = `Splat! ${b.gates} gap${b.gates === 1 ? '' : 's'}.`; later(1100, () => begin(st.seed)); } else msg.textContent = 'Splat! Look at the TV.'; } }
        if (b) { const [g, w, h] = fitted(c, 900); drawCourse(g, 0, w, h, gate, b.t, [{ b, look }]); } frame = requestAnimationFrame(loop);
      };
      on(el, 'pointerdown', (e) => { e.preventDefault(); if (resting || !b) return; if (practice && !going) { going = true; was = performance.now(); msg.textContent = ''; } tap = true; sfx.flap(); });
      api.update = (x) => { st = x; if (x.r !== r) { r = x.r; begin(x.seed); } }; frame = requestAnimationFrame(loop);
    },

    snip() {
      let mine = practice && G.bomb(rng), eye = null, was = '', said = '';
      const wire = (i, b) => { const cut = b.cut.includes(i), bad = b.clue === i; return `<button class="wire w${i} ${cut ? 'cut' : ''}" data-w="${i}" style="--c:${HUES[i]}" ${cut || bad || !b.my ? 'disabled' : ''} aria-pressed="${eye === i}"><i></i><span>${G.WIRES[i]}</span>${bad ? '<em>Explodes</em>' : cut ? '<em>Cut</em>' : ''}</button>`; };
      const paint = () => {
        const b = practice ? { cut: mine.cut, clue: mine.clue[side], my: !said } : { cut: st.cut, clue: st.clue[side], my: st.turn === side && !st.busy }, last = st?.seen?.at(-1);
        const top = practice ? (said || 'Practice bomb. Cut one.') : b.my ? 'Your turn. Pick a wire.' : st.busy ? 'Hold your breath...' : `${other} is choosing. Advise them. Badly, if you like.`;
        el.innerHTML = `<p class="bark">${top}</p>${b.my && !practice ? bar(G.SNIP_SECS) : ''}<div class="wires">${[0, 1, 2, 3].map((i) => wire(i, b)).join('')}</div>${said ? '<button class="go" data-new>New bomb</button>' : b.my ? `<button class="go" data-snip ${eye === null ? 'disabled' : ''}>${eye === null ? 'Pick a wire' : `Snip ${G.WIRES[eye].toLowerCase()}!`}</button>` : `<p class="secret">Your secret: <b>${G.WIRES[b.clue]}</b> explodes.</p>`}`;
      };
      on(el, 'click', (e) => {
        const b = e.target.closest('button'); if (!b || b.disabled) return; if ('w' in b.dataset) { eye = +b.dataset.w; sfx.tap(); if (!practice) tell({ k: 'eye', i: eye }); el.querySelectorAll('[data-w]').forEach((x) => x.setAttribute('aria-pressed', +x.dataset.w === eye)); const s = el.querySelector('[data-snip]'); s.disabled = false; s.textContent = `Snip ${G.WIRES[eye].toLowerCase()}!`; }
        else if ('new' in b.dataset) { mine = G.bomb(rng); eye = null; said = ''; paint(); }
        else if ('snip' in b.dataset && eye !== null) { sfx.snip(); if (!practice) { tell({ k: 'snip', i: eye }); b.disabled = true; eye = null; return; } mine = G.snip({ ...mine, turn: side }, eye); const kind = mine.wires[eye]; tried(kind); if (kind === 'boom') sfx.boom(); else sfx.keep(); said = { boom: 'Boom! You would have lost.', stop: 'You stopped it! You would have won.', dud: `Nothing. Next it would be ${other}'s turn.` }[kind]; eye = null; paint(); }
      });
      api.update = (x) => { st = x; if (practice) return; const k = JSON.stringify([x.turn, x.cut, x.busy]); if (k === was) return; was = k; eye = null; if (x.turn === side && !x.busy) buzz([120, 60, 120]); paint(); }; if (practice) paint();
    },

    trap() {
      let f = null, clock, note = '', lockedN = 0, wasOpen = '', bad = [];
      const grid = (v, text, fuse) => { el.innerHTML = `<p class="bark">${text}</p>${fuse ? bar(G.TRAP_SECS) : '<div class="fuse off"></div>'}<div class="tiles">${Array.from({ length: 9 }, (_, t) => { const k = v.tiles.indexOf(t), there = k >= 0 && !v.gone.includes(t), who = v.on.indexOf(t); return there ? `<button class="tile ${who === side ? 'me' : who >= 0 ? 'them' : ''}" data-t="${t}" ${who >= 0 || v.shut ? 'disabled' : ''}>${img('tile')}${crackle(v.cracks[k])}${who >= 0 ? `<b>${who === side ? 'You' : 'Taken'}</b>` : ''}</button>` : '<div class="hole"></div>'; }).join('')}</div>`; };
      const view = () => ({ tiles: f.tiles, cracks: f.tiles.map((t) => f.cracks[t]), on: f.on, gone: bad });
      const mine = () => { f = G.trapdoors(rng); bad = []; grid(view(), 'Practice. Tap a tile to stand on it.'); };
      const crack = () => { let i = 0; const next = () => { if (i >= f.falls.length) { grid({ ...view(), shut: true }, 'You survived! That would be one floor done.'); tried('held'); later(2200, mine); return; } const t = f.falls[i++]; bad = [...bad, t]; sfx.crunch(); if (f.on[side] === t) { f = { ...f, on: [null, null] }; grid({ ...view(), shut: true }, 'Down you go! That would be a loss.'); tried('fell'); later(2200, mine); return; } grid({ ...view(), shut: true }, 'Hold on...'); later(800, next); }; grid({ ...view(), shut: true }, 'Locked in. Now some tiles break...'); later(1100, next); };
      on(el, 'pointerdown', (e) => { const b = e.target.closest('[data-t]'); if (!b || b.disabled) return; const t = +b.dataset.t; sfx.stamp(); if (practice) { if (f.on[side] !== null) return; f = G.stand(f, side, t); crack(); } else if (st.open && st.on[side] === null) tell({ k: 'stand', i: t }); });
      api.update = (x) => { st = x; if (practice) return; const fresh = `${x.n}${x.open}` !== wasOpen; const me = x.on[side], safe = me !== null && !x.gone.includes(me); if (fresh && x.open) buzz([90, 50, 90]);
        const text = x.open ? (me === null ? 'Tap a tile. First tap counts!' : 'Locked in. No take-backs.') : safe ? 'Eyes on the TV. Pray.' : 'Down you go!'; if (fresh || !x.open) grid({ ...x, shut: !x.open || me !== null }, text, x.open); else { const l = el.querySelector('.fuse i'), spent = l?.getAnimations()[0]?.currentTime; grid({ ...x, shut: me !== null }, text, true); const a = el.querySelector('.fuse i')?.getAnimations()[0]; if (a && spent) a.currentTime = spent; } wasOpen = `${x.n}${x.open}`; };
      if (practice) mine();
    },

    shove() {
      let at = null, aim = 0, power = 0, sentAt = 0, was = '';
      const paint = () => { const my = practice || (st.open && st.turn === side); el.innerHTML = `<p class="bark">${practice ? 'Watch the TV as you throw.' : my ? 'Your throw!' : st.open ? `${other} is aiming. Distract them.` : 'Watch it roll...'}</p><div class="chute ${my ? '' : 'idle'}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="line" d=""/></svg><div class="pull"><i class="rod"></i>${img(side ? 'mallow-mint' : 'mallow-pink')}</div><p class="say2">${my ? 'Drag down, aim, let go' : ''}</p><div class="power"><i></i></div></div>`; };
      const show = () => { const p = el.querySelector('.pull'), h = el.querySelector('.chute')?.clientHeight || 300; if (!p) return; p.style.transform = `translate(${aim * -34}px,${power * h * 0.36}px)`; el.querySelector('.power i').style.height = `${power * 100}%`; const l = el.querySelector('.line'); l.setAttribute('d', power > 0.05 ? `M50 40L${50 + aim * 26} ${40 - power * 38}` : ''); };
      on(el, 'pointerdown', (e) => { if (!e.target.closest('.chute') || !(practice || (st.open && st.turn === side))) return; e.preventDefault(); at = [e.clientX, e.clientY, e.pointerId]; try { el.setPointerCapture(e.pointerId); } catch { /* gone already */ } });
      on(el, 'pointermove', (e) => { if (!at || e.pointerId !== at[2]) return; const h = el.querySelector('.chute').clientHeight; power = Math.max(0, Math.min(1, (e.clientY - at[1]) / (h * 0.42))); aim = Math.max(-1, Math.min(1, (at[0] - e.clientX) / 90)); show(); if (performance.now() - sentAt > 110) { sentAt = performance.now(); tell({ k: 'aim', x: +aim.toFixed(2), y: +power.toFixed(2) }); } });
      const up = (e, cancel) => { if (!at || e.pointerId !== at[2]) return; at = null; if (!cancel && power > 0.1) { tell({ k: 'throw', x: +aim.toFixed(3), y: +power.toFixed(3) }); sfx.whoosh(power); buzz(40); } else tell({ k: 'aim', x: 0, y: 0 }); aim = power = 0; show(); };
      on(el, 'pointerup', (e) => up(e)); on(el, 'pointercancel', (e) => up(e, true));
      api.update = (x) => { st = x; const k = `${x.turn}${x.open}`; if (k === was) return; was = k; at = null; aim = power = 0; paint(); if (!practice && x.open && x.turn === side) buzz([120, 60, 120]); };
    },

    toast() {
      let down = false, t0 = 0, burn = 0, live = false, finished = false, r = -1, tick; const COL = ['#fff6ea', '#f3c069', '#a9602c', '#6b3a22'];
      const paint = (pic, text, cls = '') => { el.innerHTML = `<p class="bark">${text}</p><div class="grill ${cls}">${img(`mallow-${pic}`)}<b>${cls === 'burn' ? 'Burnt!' : live ? 'Holding' : 'Press and hold'}</b></div>`; };
      const shade = (ms) => (ms > 6500 ? 'brown' : ms > 3200 ? 'gold' : 'raw'); let shown = '';
      const begin = (b) => { burn = b; t0 = performance.now(); live = true; finished = false; shown = ''; const go = () => { if (!live) return; const ms = performance.now() - t0; if (ms >= burn) { end(burn); return; } if (!down && ms > 1200) { end(Math.round(ms)); return; } const k = shade(ms); if (k !== shown) { shown = k; paint(k, down ? 'Toasting. Let go before it burns.' : 'Grab it again, quick!', 'hot'); } if (ms > 2500) navigator.vibrate?.(8); tick = later(80, go); }; go(); };
      const end = (ms) => { live = false; finished = true; drop(tick); const lost = ms >= burn; if (lost) { sfx.fwoosh(); buzz([300]); } else sfx.keep(); paint(lost ? 'burnt' : shade(ms), practice ? (lost ? `It burnt at ${(burn / 1000).toFixed(1)} seconds. It changes every time.` : `${(ms / 1000).toFixed(1)} seconds. It would have burnt at ${(burn / 1000).toFixed(1)}.`) : lost ? 'Up in flames. Look innocent.' : `${(ms / 1000).toFixed(1)} seconds. Say nothing.`, lost ? 'burn' : 'safe'); if (practice) tried(lost ? 'burnt' : 'toast', ms); else tell({ k: 'off', r, v: Math.round(ms) }); };
      on(el, 'pointerdown', (e) => { if (!e.target.closest('.grill')) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* gone already */ } down = true; if (practice) { if (!live) begin(G.burnsAt(rng)); return; } if (!st.go && !finished) { tell({ k: 'hold' }); sfx.tap(); el.querySelector('.bark').textContent = `Good. Waiting for ${other} to hold too.`; el.querySelector('.grill b').textContent = 'Holding'; el.querySelector('.grill').classList.add('hot'); } });
      const up = () => { if (!down) return; down = false; if (live) { const ms = performance.now() - t0; if (ms > 1200) end(Math.round(ms)); return; } if (!practice && !st.go && !finished) { tell({ k: 'free' }); paint('raw', 'Hold your marshmallow over the fire.'); } }; on(el, 'pointerup', up); on(el, 'pointercancel', up);
      api.update = (x) => { st = x; if (practice) return; if (x.r !== r) { r = x.r; live = finished = false; drop(tick); paint('raw', down ? `Good. Waiting for ${other} to hold too.` : 'Hold your marshmallow over the fire.'); if (down) tell({ k: 'hold' }); } if (x.go && !live && !finished) begin(x.burn); };
      if (practice) paint('raw', 'Practice. Let go before it burns.');
    },

    draw() {
      let n = 0, list = [], now = 0, done = true, clocks = [];
      const paint = (word, text, cls = '') => { el.innerHTML = `<p class="bark">${text}</p><div class="shout ${cls}"><b>${word}</b></div>`; };
      const finish = (v) => { if (done) return; done = true; clocks.forEach(drop); if (v < 0) sfx.womp(); else sfx.keep(); const text = v < 0 ? 'Too early!' : v >= G.TOO_SLOW ? 'Hello? Anyone?' : `${v} ms`; paint(text, practice ? 'Tap the box to try again.' : 'Look at the TV.', v < 0 ? 'bad2' : 'safe'); if (practice) { tried(v < 0 ? 'early' : 'quick', v); done = null; later(700, () => { done = true; }); } else tell({ k: 'tap', n, v }); };
      const run = (words) => { list = words; now = 0; done = false; clocks.forEach(drop); paint('Wait...', 'Tap when it says NOW'); clocks = list.map(([w, at]) => later(at, () => { if (done) return; paint(w, 'Tap when it says NOW', w === 'NOW' ? 'now' : 'fake'); if (w === 'NOW') requestAnimationFrame(() => { now = performance.now(); buzz(60); }); else sfx.slap(); })); clocks.push(later(list.at(-1)[1] + G.TOO_SLOW, () => finish(G.TOO_SLOW))); };
      on(el, 'pointerdown', (e) => { if (!e.target.closest('.shout')) return; e.preventDefault(); if (done === null) return; if (done) { if (practice) run(G.words(rng)); return; } finish(now ? Math.max(1, Math.round(e.timeStamp > 0 && e.timeStamp <= performance.now() ? e.timeStamp - now : performance.now() - now)) : -1); });
      api.update = (x) => { st = x; if (practice || x.n === n) return; n = x.n; run(x.words); }; if (practice) paint('Tap to try', 'Practice. Tap when it says NOW.');
    },
  };
  games[game](); return api;
}
