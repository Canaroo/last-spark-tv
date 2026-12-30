// The TV's side of the duel for everybody (brawl.js has the rules). Like stage.js, but with a crowd: `up` is who is still in.
// Phones time their own taps and pick their own tiles; what they say comes in through `hear`.
import * as G from './games.js';
import * as W from './brawl.js';
import { img } from './art.js';
import { crackle } from './stage.js';
import { sfx } from './feel.js';
const num = (v, lo, hi) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : lo);
export function createRiot({ game, el, who, rng, name, mask, head, note, out, react, tell, done, host }) {
  let up = [...who], first = null, stopped = false, tired = 0; const timers = new Set();
  const later = (ms, f) => { const t = setTimeout(() => { timers.delete(t); if (!stopped) f(); }, ms); timers.add(t); return t; }, drop = (t) => { clearTimeout(t); timers.delete(t); };
  const list = (a) => (a.length > 3 ? `${a.length} of you` : a.map(name).join(a.length > 2 ? ', ' : ' and ').replace(/, ([^,]*)$/, ' and $1'));
  const gone = (a) => { for (const i of a) { out(i); react(i, 'sad'); } first ??= a.at(-1); }, api = { state: () => ({}), hear() {}, get up() { return up; }, stop() { stopped = true; timers.forEach(clearTimeout); } };
  // Round and round without a winner: enough is enough
  const pickOne = () => { const w = up[Math.floor(rng() * up.length)]; head('Enough!', `The fire picks ${name(w)}.`); later(2400, () => done(w, first)); };
  const games = {
    draw() {
      let n = 0, words = [], got = new Map(), over = true, clocks = [], hurry = null;
      const paint = (w, cls = '') => { el.innerHTML = `<div class="shout ${cls}"><b>${w}</b></div>`; };
      const begin = () => {
        n++; got = new Map(); over = false; hurry = null; words = G.words(rng); up.forEach((i) => note(i, '')); paint('...'); head(up.length === 2 ? 'Down to two!' : `${up.length} still in`, 'Watch your own phone, not this.'); tell();
        clocks = words.map(([w, at]) => later(at + 120, () => { if (over) return; paint(w, w === 'NOW' ? 'now' : 'fake'); w === 'NOW' ? sfx.count(0) : sfx.slap(); })); clocks.push(later(words.at(-1)[1] + G.TOO_SLOW + 1200, settle));
      };
      function settle() {
        if (over) return; over = true; clocks.forEach(drop); drop(hurry); const r = W.cull(up.map((i) => [i, got.get(i) ?? G.TOO_SLOW]), rng);
        up.forEach((i) => { const v = got.get(i); note(i, v < 0 ? 'Too early!' : v === undefined || v >= G.TOO_SLOW ? 'Too slow' : `${v} ms`); });
        if (!r) { if (++tired > 2) { pickOne(); return; } paint('Again!'); head(up.some((i) => got.get(i) < 0) ? 'All too early!' : 'Anybody home?', 'That go never happened.'); later(2200, begin); return; }
        if (r.out.some((i) => got.get(i) < 0)) host.say('bout.early'); gone(r.out); up = r.stay; tell(); sfx.keep(); paint(up.length === 1 ? name(up[0]) : `${up.length} left`);
        head(up.length === 1 ? `${name(up[0])} was quickest!` : `Out: ${list(r.out)}`, up.length === 1 ? '' : 'The slower half is gone.'); later(2700, () => (up.length === 1 ? done(up[0], first) : begin()));
      }
      api.state = () => ({ n, words, over });
      api.hear = (i, m) => {
        if (over || m.k !== 'tap' || +m.n !== n || !up.includes(i) || got.has(i)) return; const v = Math.round(num(m.v, -1, G.TOO_SLOW)); got.set(i, v); note(i, v < 0 ? 'Too early!' : 'Tapped'); if (v < 0) sfx.womp(); else sfx.stamp();
        // Once enough people have tapped, whoever hasn't is in the slower half anyway. A moment's grace for a slow line
        if (got.size === up.length) { drop(hurry); hurry = later(500, settle); } else if (!hurry && [...got.values()].filter((x) => x >= 0).length >= Math.max(1, Math.floor(up.length / 2))) hurry = later(1500, settle);
      };
      begin();
    },
    trap() {
      let f = W.start(rng), n = 1, open = false, holes = [], clock;
      const draw = () => { el.innerHTML = `<div class="tiles">${Array.from({ length: 9 }, (_, t) => { const on = up.filter((i) => f.on[i] === t); return f.tiles.includes(t) && !holes.includes(t) ? `<div class="tile" data-t="${t}">${img('tile')}${crackle(f.cracks[t])}${on.length ? `<span class="pals p${Math.min(on.length, 5)}">${on.map((i) => mask(i, 'worried')).join('')}</span>` : ''}</div>` : '<div class="hole"></div>'; }).join('')}</div>`; };
      const floor = () => { if (n > 7) { pickOne(); return; } holes = []; open = true; draw(); let left = G.TRAP_SECS; const t = () => { head(`${up.length} still in. Grab a tile! ${left}`, `${G.FALLS[f.tiles.length]} of ${f.tiles.length} will break.`); if (left-- > 0) { sfx.count(Math.min(3, left + 1)); clock = later(1000, t); } else clock = later(300, close); }; t(); tell(); };
      function close() { if (!open) return; open = false; drop(clock); f = W.seatRest(f, up, rng); draw(); tell(); head(`${G.FALLS[f.tiles.length]} tiles will break`, 'Nobody move.'); later(1500, () => crack(0)); }
      function crack(k) {
        if (k >= f.falls.length) { n++; head(`${up.length} still standing`, 'Annoying. Fewer tiles, then.'); later(1700, () => { f = W.deeper(f, rng); floor(); }); return; }
        const t = f.falls[k], e = el.querySelector(`[data-t="${t}"]`), on = up.some((i) => f.on[i] === t); e.classList.add('wobble'); sfx.creak();
        later(on ? 1300 + rng() * 600 : 700, () => {
          const r = W.drop(f, t, up); e.classList.remove('wobble'); e.classList.add('fall'); sfx.crunch(); holes.push(t);
          if (r.again) { n++; head(`${list(r.down)} fell together!`, 'So they go again.'); later(2400, () => { f = W.deeper(f, rng); floor(); }); return; }
          const lost = r.down.filter((i) => i !== r.winner); if (lost.length) { sfx.whoosh(1); head(`Down go${lost.length > 1 ? '' : 'es'} ${list(lost)}!`, ''); if (first === null) host.say('bout.fell'); gone(lost); } up = r.left; tell();
          if (r.winner !== null) { up = [r.winner]; later(lost.length ? 2300 : 900, () => done(r.winner, first)); return; } later(lost.length ? 1700 : 500, () => crack(k + 1));
        });
      }
      api.state = () => ({ n, tiles: f.tiles, cracks: f.tiles.map((t) => f.cracks[t]), on: f.on, open, gone: holes });
      api.hear = (i, m) => { if (!open || m.k !== 'stand' || !up.includes(i)) return; const g = W.stand(f, i, num(m.i, 0, 8) | 0); if (g === f) return; f = g; draw(); sfx.stamp(); tell(); if (up.every((x) => x in f.on)) { drop(clock); clock = later(700, close); } };
      floor();
    },
  };
  games[game](); return api;
}
