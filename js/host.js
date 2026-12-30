// The Host: a recorded voice for the big moments. Decides whether to speak, and which line; feel.js plays it.
import { LINES } from './lines.js';
import { speak, hushVoice } from './feel.js';
// How big a moment is. 4 always gets said, 3 cuts in on anything smaller, 2 waits its turn, 1 is only said when it's been quiet a while.
const SIZE = { rules: 3, bout: 3, brawl: 3, open: 3, begin: 3, again: 3, roar: 3, council: 3, duel: 3, won: 3, final: 4, awards: 4, over: 5, enough: 1, burn: 1, safe: 1, rob: 1, match: 1, chaos: 1, three: 1, asleep: 1 };
export const size = (moment) => SIZE[moment.split('.')[0]] || 2;
const QUIET = { 1: 9000, 2: 1200, 3: 0, 4: 0 }, PATIENCE = 2500;   // how long since the last word, and how long a line may wait to be said
// Deals a line that hasn't been heard until all of them have, and never the same one twice running.
export function deal(moment, used = {}, rng = Math.random) {
  const all = Object.keys(LINES[moment]), said = (used[moment] || []).filter((k) => all.includes(k)); let free = all.filter((k) => !said.includes(k)), kept = said;
  if (!free.length) { kept = said.slice(-1); free = all.filter((k) => !kept.includes(k)); if (!free.length) { free = all; kept = []; } }
  const id = free[Math.floor(rng() * free.length)]; return { id, used: { ...used, [moment]: [...kept, id] } };
}
// What to do with a new line while `now` (its size, or 0) is being said, `gap` ms after the last one ended
export const weigh = (n, now, gap) => (now ? (n > now ? 'say' : n === now && n > 1 ? 'wait' : 'drop') : gap >= QUIET[n] ? 'say' : n > 1 ? 'wait' : 'drop');

export function createHost({ allowed, memory, remember, rng = Math.random, clock = () => performance.now() }) {
  const files = new Map(); let now = 0, ended = -1e9, turn = 0, next = null, timer;
  const fetchLine = (id) => { if (!files.has(id)) files.set(id, fetch(`voice/${id}.mp3`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(() => { files.delete(id); return null; })); return files.get(id); };
  const mark = (id) => { if (id) document.body.dataset.host = id; else delete document.body.dataset.host; };
  async function start(id, n) {
    const me = ++turn; now = n; next = null; clearTimeout(timer); hushVoice(); mark(id); const asked = clock(), file = await fetchLine(id); if (me !== turn) return;
    // Slow to arrive: the moment has passed, so let it go. The rules are worth waiting for.
    let done = false; const over = () => { if (me !== turn || done) return; done = true; now = 0; ended = clock(); mark(); if (next) later(); };
    if (!file || !allowed() || (id[0] !== 'r' && clock() - asked > PATIENCE)) { over(); return; }
    // If the sound stalls, the end is never announced. Don't wait for it for ever, or The Host goes quiet for the night.
    const secs = await speak(file, over); if (me !== turn) return; if (!secs) over(); else setTimeout(over, secs * 1000 + 1500);
  }
  function later() { clearTimeout(timer); timer = setTimeout(() => { const w = next; next = null; if (w && !now && clock() < w.until && allowed()) start(w.id(), w.n); }, Math.max(0, QUIET[2] / 3)); }
  const stop = () => { turn++; now = 0; next = null; clearTimeout(timer); hushVoice(); mark(); };
  return {
    stop,
    say(moment) {
      if (!allowed()) return; const n = size(moment), what = weigh(n, now, clock() - ended); if (what === 'drop') return;
      const id = () => { const d = deal(moment, memory(), rng); remember(d.used); return d.id; };
      if (what === 'say') start(id(), n); else if (!next || n >= next.n) { next = { id, n, until: clock() + PATIENCE }; if (!now) later(); }
    },
    // A page of the rules, start to finish. Turning the page turns to the next one.
    rule(k) { const id = `r${k + 1}`; if (allowed() && LINES.rules[id] && document.body.dataset.host !== id) start(id, 3); },
    // Quietly gets the recordings in, a few at a time, so none has to be waited for
    async load() { const all = Object.values(LINES).flatMap(Object.keys); await Promise.all([0, 1, 2].map(async (k) => { for (let i = k; i < all.length; i += 3) await fetchLine(all[i]); })); },
  };
}
