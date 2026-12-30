// Everybody duels: once a game, in the last round, the whole table plays one mini game at the same time, ghosts included.
// The winner scores points; the first one out wears the hat. Pure functions, like rules.js. The two games that suit a crowd
// use the same phones' controls as the duels (duelpad.js), and are drawn on the TV by riot.js.
import { BIG, last, worth } from './rules.js';
import { ripe } from './bouts.js';
import { TOO_SLOW, floor, trapdoors } from './games.js';
export const GAMES = {
  trap: { name: 'Trapdoor', goal: 'Tap a tile. Some will break. Last one standing wins.', how: 'You can share a tile. More cracks means more likely to break.' },
  draw: { name: 'Draw!', goal: 'Tap when your phone says NOW. Too early and you’re out.', how: 'Each go, the slower half is out.' },
};
export const IDS = Object.keys(GAMES), SECS = 25;   // how long anyone may keep the others waiting
export const prize = (s) => (s.players.length < BIG ? 2 : 3) * worth(s);
const need = (s, step) => { if (s.phase !== 'brawl' || (step && s.brawl.step !== step)) throw new Error(`Expected ${step}, was ${s.phase} ${s.brawl?.step}`); };
export const crowd = (s, awake = () => true) => s.players.map((_, i) => i).filter(awake);
// Takes the place of the last round's duel, at the same moment
export const due = (s, awake) => ripe(s) && last(s) && !s.brawled && crowd(s, awake).length > 2;
export const call = (s, awake, rng = Math.random) => ({ ...s, phase: 'brawl', bouted: true, brawled: true, brawl: { step: 'brief', game: IDS[Math.floor(rng() * IDS.length)], who: crowd(s, awake), ready: [], winner: null, first: null } });
export function ready(s, i) { need(s, 'brief'); return s.brawl.who.includes(i) && !s.brawl.ready.includes(i) ? { ...s, brawl: { ...s.brawl, ready: [...s.brawl.ready, i] } } : s; }
export const missing = (s, awake = () => true) => s.brawl.who.filter((i) => !s.brawl.ready.includes(i) && awake(i));
export function go(s) { need(s, 'brief'); return { ...s, brawl: { ...s.brawl, step: 'play' } }; }
export function won(s, winner, first) { need(s, 'play'); return { ...s, brawl: { ...s.brawl, step: 'result', winner, first: first === winner ? null : first } }; }
// Hands out the points and the hat. Nobody has used up their turn, so whoever was next still is.
export function collect(s) {
  need(s, 'result'); const { winner, first } = s.brawl, n = prize(s);
  return { ...s, phase: 'pass', brawl: null, fuss: s.turns, players: s.players.map((p, i) => (i === winner ? { ...p, score: p.score + n, brawl: n, bouts: (p.bouts || 0) + 1 } : i === first ? { ...p, hat: true } : p)) };
}

// ---- Draw!, for a crowd ----
// `got` is [who, ms after NOW] for everyone still in; -1 is too early. The quicker half stays. Null: nobody can be told apart, go again.
export function cull(got, rng = Math.random) {
  const slow = got.map(([i, v]) => [i, v, rng()]).sort((a, b) => (a[1] < 0) - (b[1] < 0) || a[1] - b[1] || a[2] - b[2]), fair = slow.filter(([, v]) => v >= 0 && v < TOO_SLOW);
  if (!fair.length) return null; const keep = Math.max(1, Math.floor(got.length / 2)), stay = fair.slice(0, keep).map(([i]) => i);
  return { stay, out: slow.map(([i]) => i).filter((i) => !stay.includes(i)) };   // worst last
}

// ---- Trapdoor, for a crowd: tiles can be shared ----
export const start = (rng) => ({ ...trapdoors(rng), on: {} });
export const stand = (f, i, t) => (i in f.on || !f.tiles.includes(t) ? f : { ...f, on: { ...f.on, [i]: t } });
export function seatRest(f, who, rng) { let g = f; for (const i of who) g = stand(g, i, f.tiles[Math.floor(rng() * f.tiles.length)]); return g; }
// One tile gives way. `up` is everyone still standing. If it takes the last of them together, they climb back out and go again;
// if it's the very last player's own tile, falling last is still winning.
export function drop(f, t, up) {
  const down = up.filter((i) => f.on[i] === t), left = up.filter((i) => f.on[i] !== t);
  if (left.length > 1 || !down.length) return { down, left, winner: left.length === 1 ? left[0] : null };
  return left.length ? { down, left, winner: left[0] } : down.length === 1 ? { down, left: [], winner: down[0] } : { down, left: down, winner: null, again: true };
}
// The next floor has fewer tiles, and never fewer than three
export const deeper = (f, rng) => ({ ...floor(f.tiles.length > 3 ? f.tiles.filter((t) => !f.falls.includes(t)) : [3, 4, 5], rng), on: {} });
