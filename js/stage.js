// The TV's side of a duel: runs each game, draws it, and says who won. What the players may do comes in through `hear`.
// Everything the phones need to know is in `state()`; they're told again whenever `tell()` is called.
import * as G from './games.js';
import { drawCourse, drawTable, fitted, ready } from './paint.js';
import { img } from './art.js';
import { sfx } from './feel.js';
const COLORS = ['#c4291a', '#2d72c4', '#ffc93c', '#1f8a58'];
export const TRIES = { boom: () => 'Exploded', stop: () => 'Stopped the bomb', dud: () => 'Nothing happened', held: () => 'Survived', fell: () => 'Fell through', burnt: () => 'Burnt it', toast: (v) => `Held ${(v / 1000).toFixed(1)} seconds`, early: () => 'Tapped too early', quick: (v) => `${v} milliseconds`, gaps: (v) => `${v} gap${v === 1 ? '' : 's'}` };
const num = (v, lo, hi) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : lo);
export const crackle = (n) => (n ? `<svg class="cracks" viewBox="0 0 100 100" aria-hidden="true"><path d="${['', 'M46 4L52 24L42 38L54 56M52 24L68 30', 'M46 2L54 22L42 40L58 58L46 78L54 98M54 22L78 30L96 24M42 40L20 44L4 38M58 58L82 64L90 84M46 78L24 84'][n]}"/></svg>` : '');

export function createStage({ game, el, who, rng, practice, head, tell, note, done, host, react }) {
  let stopped = false, frame = 0, again = 0; const timers = new Set();
  const later = (ms, f) => { const t = setTimeout(() => { timers.delete(t); if (!stopped) f(); }, ms); timers.add(t); return t; }, drop = (t) => { clearTimeout(t); timers.delete(t); };
  const loop = (f) => { let was = performance.now(), owed = 0, tick = 0; const go = (t) => { if (stopped) return; owed = Math.min(owed + (t - was) * 0.06, 12); was = t; let n = 0; while (owed >= 1) { owed--; n++; tick++; } f(n, tick); frame = requestAnimationFrame(go); }; frame = requestAnimationFrame(go); };
  // Nobody won: go again, but not for ever
  const level = (redo) => { if (++again > 3) { const w = rng() < 0.5 ? 0 : 1; head('Still level!', `The fire picks ${who[w].name}.`); later(2200, () => done(w)); return; } host.say('bout.again'); later(1900, redo); };
  const api = { hear() {}, state: () => ({}), stop() { stopped = true; cancelAnimationFrame(frame); timers.forEach(clearTimeout); } };
  const N = (i) => who[i].name, seed = () => Math.floor(rng() * 2 ** 31);
  api.tried = (side, m) => { const f = TRIES[m.t]; if (f) note(side, f(Math.round(num(m.v, 0, 99999)))); };

  const games = {
    flap() {
      el.innerHTML = '<canvas></canvas>'; const c = el.firstChild; ready(who.map((p) => p.look)); let r = 0, code = seed(), gate, T, sides, over;
      const fresh = (run) => ({ run, next: 0, held: new Map(), taps: new Set(), n: 0, end: Infinity, b: G.bird(), wait: 0 });
      const begin = () => { r++; code = seed(); gate = G.course(code, practice); T = 0; over = false; sides = [fresh(0), fresh(0)]; tell(); if (!practice) head('Last one flying wins', ''); }; begin();
      api.state = () => ({ r, seed: code });
      // Word from a phone: which ticks it tapped on, and how far it has got. Put back in order first, in case any overtook another.
      api.hear = (side, m) => {
        if (m.k !== 'fly' || +m.r !== r) return; let p = sides[side]; const run = +m.u || 0; if (run < p.run || (run > p.run && !practice)) return; if (run > p.run) p = sides[side] = fresh(run);
        p.held.set(+m.q, m); while (p.held.has(p.next)) { const x = p.held.get(p.next); p.held.delete(p.next++); for (const t of String(x.f || '').split(',')) if (t) p.taps.add(+t); p.n = Math.max(p.n, num(x.n, 0, 20000)); if (x.d) p.end = p.n; }
      };
      const step = (p, to) => { while (p.b.t < to && !p.b.dead) { const g = p.b.gates; p.b = G.fly(p.b, p.taps.has(p.b.t + 1), gate); if (p.taps.has(p.b.t)) sfx.flap(); if (p.b.gates > g) sfx.keep(); if (p.b.t >= p.end) p.b = { ...p.b, dead: true }; if (p.b.dead) { sfx.crunch(); return true; } } return false; };
      loop((n) => {
        const [g, w, h] = fitted(c);
        if (practice) {
          sides.forEach((p, i) => { p.wait += n; if (p.n - p.b.t > 90) step(p, p.b.t + n); if (p.n > 20 || p.end < Infinity) step(p, Math.min(p.n, p.b.t + n)); });
          sides.forEach((p, i) => drawCourse(g, i * (w / 2), w / 2 - 3, h, gate, p.b.t, [{ b: p.b, look: who[i].look }])); return;
        }
        const live = sides.filter((p) => !p.b.dead), most = Math.min(...live.map((p) => (p.end < Infinity ? p.end + 30 : p.n)));
        if (!over && live.length && (T || most > 26)) {
          T = Math.min(most, T + n + (most - T > 80 ? n : 0)); const fell = sides.map((p) => !p.b.dead && step(p, T)); fell.forEach((f, i) => { if (f) react(i, 'sad'); });
          const dead = sides.map((p) => p.b.dead); if (dead.some(Boolean)) { const [a, b] = sides.map((p) => (p.b.dead ? p.b.t : Infinity)); if (a !== b && T > Math.min(a, b)) { over = true; const w1 = a > b ? 0 : 1; head(`${N(1 - w1)} went splat!`, ''); later(1500, () => done(w1)); } else if (a === b) { over = true; head('A dead heat!', 'Same moment, same splat. Again!'); level(begin); } }
        }
        drawCourse(g, 0, w, h, gate, Math.max(...sides.map((p) => p.b.t)), sides.map((p, i) => ({ b: p.b, look: who[i].look, name: who[i].plain, side: i })).reverse(), 0.3);
      });
    },

    snip() {
      let b, busy, clock, eye = null, results = [];
      const WAY = [0, 1, 2, 3].map((i) => { const y = 74 + i * 84; return { a: `M300 ${190 + i * 16}C380 ${190 + i * 16} 380 ${y} 470 ${y}L545 ${y}`, z: `M595 ${y}L680 ${y}C770 ${y} 760 ${185 + i * 16} 800 ${185 + i * 16}`, mid: `M540 ${y}L600 ${y}`, y }; });
      const wire = (d, i, more = '') => `<path d="${d}" class="edge" ${more}/><path d="${d}" stroke="${COLORS[i]}" class="core" ${more}/>${i ? `<path d="${d}" class="p${i}" ${more}/>` : ''}`;
      const draw = () => {
        el.innerHTML = `<div class="bomb"><svg viewBox="0 0 960 400">${WAY.map((w, i) => { const cut = b.cut.includes(i); return `<g class="${cut ? 'cut' : ''}">${wire(w.a, i)}${wire(w.z, i)}${cut ? '' : wire(w.mid, i)}</g>`; }).join('')}<rect x="795" y="150" width="120" height="120" rx="14" class="post"/>${WAY.map((w, i) => `<g class="wname ${b.cut.includes(i) ? 'gone' : ''}"><rect x="400" y="${w.y - 23}" width="108" height="46" rx="10"/><text x="454" y="${w.y + 11}">${G.WIRES[i]}</text></g>`).join('')}</svg>${img('bomb', 'tnt')}${img('duck', 'duck')}${img('snips', 'cutter')}</div>`;
        const c = el.querySelector('.cutter'); if (eye === null || practice) c.style.display = 'none'; else { c.style.left = '59.5%'; c.style.top = `${WAY[eye].y / 4}%`; }
      };
      const turn = () => { eye = null; busy = false; draw(); head(`${N(b.turn)}, cut a wire`, `${N(1 - b.turn)} may give advice. Or lie.`); tell(); drop(clock); let left = G.SNIP_SECS; const t = () => { left--; if (left <= 3 && left > 0) sfx.heart(); if (left < 0) { head('Too slow!', 'A sweaty hand slips...'); cut(G.slip(b, rng)); } else clock = later(1000, t); }; clock = later(1000, t); };
      function cut(i) {
        if (busy) return; const me = b.turn, n = G.snip(b, i); if (n === b) return; busy = true; drop(clock); eye = i; b = n; draw(); sfx.snip(); tell(); const kind = b.wires[i]; el.querySelector('.bomb').classList.add('fizz'); sfx.sizzle();
        later(700, () => sfx.heart()); later(1500, () => sfx.heart());
        later(2300, () => {
          results.push([i, kind]); el.querySelector('.bomb').classList.remove('fizz');
          if (kind === 'boom') { sfx.boom(); el.querySelector('.bomb').classList.add('boom'); el.insertAdjacentHTML('beforeend', `<div class="bang">${Array.from({ length: 26 }, (_, k) => `<i style="--a:${k * 13.8}deg;--c:${['#ffc93c', '#c4291a', '#2d72c4', '#1f8a58', '#f7a3b6'][k % 5]};--d:${30 + k * 17 % 26}vh"></i>`).join('')}${img('puff')}</div>`); head(`BOOM! Sorry, ${N(me)}.`, 'The duck will be fine.'); host.say('bout.boom'); react(me, 'sad'); later(600, () => sfx.quack()); later(3200, () => done(1 - me)); }
          else if (kind === 'stop') { sfx.keep(); sfx.win(); head(`${N(me)} stopped the bomb!`, 'Smug, and still in one piece.'); react(me, 'joy'); later(2600, () => done(me)); }
          else { sfx.pfft(); head('Nothing happened', `${N(me)} lives. ${N(b.turn)} is next.`); tell(); later(2300, turn); }
        });
      }
      api.state = () => ({ turn: b.turn, cut: b.cut, seen: results, clue: b.clue, busy: !!busy });
      api.hear = (side, m) => { if (practice || busy || side !== b.turn) return; const i = num(m.i, 0, 3) | 0; if (m.k === 'eye' && !b.cut.includes(i)) { eye = i; draw(); sfx.creak(); } else if (m.k === 'snip') cut(i); };
      b = G.bomb(rng); if (practice) { busy = true; draw(); } else turn();
    },

    trap() {
      let f = G.trapdoors(rng), n = 1, open = false, gone = [], clock, shut;
      const pal = (k) => `<span class="pal2">${who[k].mask('worried')}</span>`;
      const draw = () => { el.innerHTML = `<div class="tiles">${Array.from({ length: 9 }, (_, t) => { const there = f.tiles.includes(t) && !gone.includes(t), k = f.on.indexOf(t); return there ? `<div class="tile" data-t="${t}">${img('tile')}${crackle(f.cracks[t])}${k >= 0 ? pal(k) : ''}</div>` : '<div class="hole"></div>'; }).join('')}</div>`; };
      const floor = () => { gone = []; open = true; draw(); head(n > 1 ? 'Again! Fewer tiles.' : 'Grab a tile!', `${G.TRAP_SECS} seconds. More cracks, more trouble.`); tell(); let left = G.TRAP_SECS; const t = () => { left--; if (left > 0) { sfx.count(Math.min(3, left)); head(`${left}`, `${f.tiles.length} tiles. ${G.FALLS[f.tiles.length]} will break.`); clock = later(1000, t); } else { clock = later(400, close); } }; clock = later(1000, t); };
      function close() { if (!open) return; open = false; drop(clock); const was = f; f = G.seatRest(f, rng); draw(); tell(); const slow = [0, 1].filter((k) => was.on[k] === null); head(`${G.FALLS[f.tiles.length]} tiles will break`, slow.length ? `${slow.map(N).join(' and ')} dithered, so we picked.` : 'Nobody move.'); later(1700, () => breakOne(0)); }
      const shake = (t, cls, ms, then) => { const e = el.querySelector(`[data-t="${t}"]`); e?.classList.add(cls); sfx.creak(); later(ms, () => { e?.classList.remove(cls); then(); }); };
      function breakOne(k) {
        if (k >= f.falls.length) { n++; head('Both still standing!', 'Annoying. Fewer tiles, then.'); later(2000, () => { f = G.nextFloor(f, rng); floor(); }); return; }
        const t = f.falls[k], safe = f.tiles.filter((x) => !f.falls.includes(x)), bluff = rng() < 0.45 && safe.length ? safe[Math.floor(rng() * safe.length)] : null;
        const real = () => shake(t, 'wobble', 1100 + rng() * 700, () => {
          const side = f.on.indexOf(t), e = el.querySelector(`[data-t="${t}"]`); e?.classList.add('fall'); sfx.crunch(); gone.push(t);
          if (side >= 0) { sfx.whoosh(1); head(`Down goes ${N(side)}!`, `${N(1 - side)} is still up there.`); host.say('bout.fell'); react(side, 'sad'); tell(); later(2800, () => done(1 - side)); } else { tell(); later(1000, () => breakOne(k + 1)); }
        });
        if (bluff !== null) shake(bluff, 'wobble', 1000, () => later(350, real)); else real();
      }
      api.state = () => ({ n, tiles: f.tiles, cracks: f.tiles.map((t) => f.cracks[t]), on: f.on, open, gone });
      api.hear = (side, m) => { if (practice || !open || m.k !== 'stand') return; const g = G.stand(f, side, num(m.i, 0, 8) | 0); if (g === f) return; f = g; draw(); sfx.stamp(); tell(); if (f.on.every((x) => x !== null)) { drop(clock); clock = later(900, close); } };
      if (practice) draw(); else floor();
    },

    shove() {
      el.innerHTML = '<canvas></canvas><div class="tot"><b></b><b></b></div>'; const c = el.querySelector('canvas'), looks = who.map((p) => p.look); ready(looks);
      let all = [], turn = 0, left = [G.TABLE.THROWS, G.TABLE.THROWS], aims = [{ side: 0 }, { side: 1 }], open = false, moving = false, clock, seen = '';
      const sums = () => { const t = G.tally(all), k = String(t); if (k === seen) return; seen = k; el.querySelectorAll('.tot b').forEach((e, i) => { e.textContent = t[i]; }); };
      const next = () => { open = true; moving = false; aims[turn] = { side: turn }; head(`${N(turn)} throws`, left[turn] > 1 ? `${left[turn]} marshmallows left` : 'Last marshmallow!'); tell(); drop(clock); clock = later(G.TABLE.SECS * 1000, () => { head('Zzz...', `${N(turn)} dropped it.`); toss(turn, (rng() - 0.5) * 0.8, 0.2 + rng() * 0.6); }); };
      const toss = (side, aim, power) => { drop(clock); all = G.throwOne(all, side, aim, power, rng); aims[side] = { side }; sfx.whoosh(power); if (practice) return; left[side]--; open = false; moving = true; tell(); };
      const settled = () => { moving = false; turn = 1 - turn; if (left[0] + left[1] > 0) { later(700, next); return; } const t = G.tally(all), w = G.best(all); if (w === null) { head('Nobody hit anything', 'Impressive. Again.'); level(() => { all = []; left = [1, 1]; turn = 0; next(); }); return; } head(t[0] === t[1] ? `Level! ${N(w)} is closest.` : `${t[w]} to ${t[1 - w]}!`, ''); react(1 - w, 'sad'); later(2600, () => done(w)); };
      api.state = () => ({ turn, left: [...left], open: practice || open });
      api.hear = (side, m) => {
        if (m.k === 'aim') { if (practice || (open && side === turn)) aims[side] = { side, aim: num(m.x, -1, 1), power: num(m.y, 0, 1) }; }
        else if (m.k === 'throw') { if (practice) { if (all.filter((x) => x.side === side).length >= 3) all = all.filter((x) => x.side !== side); toss(side, num(m.x, -1, 1), num(m.y, 0, 1)); } else if (open && side === turn) toss(side, num(m.x, -1, 1), num(m.y, 0, 1)); }
      };
      loop((n, tick) => { let hit = 0; const off = all.filter((m) => m.off).length; for (let i = 0; i < n; i++) hit = Math.max(hit, G.slide(all, rng)); if (hit > 0.12) sfx.pat(); if (all.filter((m) => m.off).length > off) { sfx.singe(); if (!practice) head('Straight into the fire!', ''); } sums(); if (moving && G.resting(all)) settled(); const [g, w, h] = fitted(c); drawTable(g, w, h, all, looks, practice ? [{ ...aims[0], x: 38 }, { ...aims[1], x: 62 }] : open ? [aims[turn]] : null, tick); });
      if (!practice) next();
    },

    toast() {
      let r = 0, burn = 0, on, held, go, clock, late; const look = (h) => (h === null ? 'raw' : h >= burn ? 'burnt' : h > 6500 ? 'brown' : h > 3200 ? 'gold' : 'raw');
      const draw = (show = []) => { el.innerHTML = `<div class="roast ${go ? 'on' : ''}">${[0, 1].map((i) => `<div class="spit s${i}"><i></i>${img(`mallow-${show[i] ? look(held[i]) : 'raw'}`, 'toasty')}${show[i] && held[i] >= burn ? '<span class="ablaze"></span>' : ''}<b>${show[i] ? (held[i] >= burn ? 'Burnt!' : `${(held[i] / 1000).toFixed(1)} s`) : go ? '?' : on[i] ? 'Holding' : 'Not holding'}</b></div>`).join('')}<div class="coals"><i class="flames"></i><i class="flames"></i><i class="flames"></i></div></div>`; };
      const begin = () => { r++; on = [false, false]; held = [null, null]; go = false; burn = G.burnsAt(rng); draw(); if (!practice) head('Both hold on', 'It starts when you’re both holding.'); tell(); drop(late); if (!practice) late = later(20000, () => { if (!go) start(); }); };
      const start = () => { drop(late); go = true; draw(); head('Toasting...', 'It burns at some point. Nobody knows when.'); tell(); const siz = () => { sfx.sizzle(); clock = later(900, siz); }; siz(); later(burn + 4000, () => { held = held.map((h) => h ?? burn); reveal(); }); };
      let shown = 0; function reveal() {
        if (shown === r) return; shown = r; drop(clock); const w = G.toasted(held, burn), first = held[0] >= held[1] ? 1 : 0; go = false; head('Let’s see...', `It was going to burn at ${(burn / 1000).toFixed(1)} seconds.`); draw();
        later(1500, () => { draw(first ? [false, true] : [true, false]); held[first] >= burn ? sfx.fwoosh() : sfx.keep(); }); later(3200, () => { draw([true, true]); held[1 - first] >= burn ? sfx.fwoosh() : sfx.keep(); if (held.some((h) => h >= burn)) host.say('bout.burnt'); if (w === null) { head(held[0] >= burn ? 'Both burnt!' : 'Dead level!', 'Fresh marshmallows. Again.'); level(begin); } else { head(held[1 - w] >= burn ? `${N(1 - w)} burnt it!` : `${N(w)} held longer!`, ''); react(1 - w, 'sad'); later(2400, () => done(w)); } });
      }
      let hush; api.state = () => ({ r, go, burn, on });
      api.hear = (side, m) => {
        if (practice) return; if (m.k === 'hold' || m.k === 'free') { if (go || held.some((h) => h !== null) || shown === r) return; on[side] = m.k === 'hold'; draw(); drop(hush); if (on.every(Boolean)) hush = later(700, () => { if (on.every(Boolean) && !go) start(); }); }
        else if (m.k === 'off' && +m.r === r && go && held[side] === null) { held[side] = num(m.v, 0, 60000); if (held.every((h) => h !== null)) later(500, reveal); }
      };
      begin();
    },

    draw() {
      let n = 0, list = [], score = [0, 0], got, over, clocks = [];
      const paint = (word, cls = '') => { el.innerHTML = `<div class="shout ${cls}"><b>${word}</b></div><div class="pips">${[0, 1].map((i) => `<p class="s${i}">${got && got[i] !== null ? (got[i] < 0 ? 'Too early!' : got[i] >= G.TOO_SLOW ? 'Asleep' : `${got[i]} ms`) : ''}<span>${'<i class="on"></i>'.repeat(score[i])}${'<i></i>'.repeat(2 - score[i])}</span></p>`).join('')}</div>`; };
      const begin = () => { n++; got = [null, null]; over = false; list = G.words(rng); paint('...'); head(score[0] + score[1] ? (score[0] === score[1] ? 'One each!' : `${N(score[0] > score[1] ? 0 : 1)} leads`) : 'First to two', 'Watch your own phone, not this.'); tell(); clocks = list.map(([w, at]) => later(at + 120, () => { if (over) return; paint(w, w === 'NOW' ? 'now' : 'fake'); w === 'NOW' ? sfx.count(0) : sfx.slap(); })); clocks.push(later(list.at(-1)[1] + G.TOO_SLOW + 1500, () => { got = got.map((x) => x ?? G.TOO_SLOW); settle(); })); };
      function settle() {
        if (over) return; over = true; clocks.forEach(drop); const w = got[0] === -1 && got[1] === null ? 1 : got[1] === -1 && got[0] === null ? 0 : G.quicker(got); if (got.includes(-1)) host.say('bout.early');
        if (w === null) { paint('Again!'); head(got[0] < 0 ? 'Both too early!' : 'Too close to call!', ''); level(begin); return; }
        score[w]++; paint(who[w].name, `s${w}`); tell(); sfx.keep(); head(got[1 - w] === -1 ? `${N(1 - w)} jumped the gun!` : `${N(w)} was quicker!`, ''); react(1 - w, 'sad'); later(2300, () => (score[w] === 2 ? done(w) : begin()));
      }
      api.state = () => ({ n, words: list, score: [...score], over: !!over });
      api.hear = (side, m) => { if (practice || over || m.k !== 'tap' || +m.n !== n || got[side] !== null) return; got[side] = Math.round(num(m.v, -1, G.TOO_SLOW)); if (got[side] < 0) settle(); else if (got.every((x) => x !== null)) settle(); else later(1600, () => { if (!over && got[side] !== null) { got = got.map((x) => x ?? G.TOO_SLOW); settle(); } }); };
      if (practice) paint('NOW', 'now'); else begin();
    },
  };
  games[game](); return api;
}
