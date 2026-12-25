// The Council: once a game, when the fire roars, everyone votes in secret on who feeds it. Pure functions, like rules.js.
import { FACES } from './rules.js';
export const ARGUE = 20, BALLOT = 8;   // seconds to talk it over, and to vote
export const PAY = 2, LOSE = 3, BACKFIRE = 1;
// The final round, plus the third of a five-round game
export const due = (s) => s.round === s.rounds || (s.rounds === 5 && s.round === 3);
// Nobody can be voted down to nothing, so one spark is safe. Ghosts are too, but they still vote.
export const targets = (s, voter = -1) => s.players.map((_, i) => i).filter((i) => i !== voter && s.players[i].sparks > 1);
const need = (s, phase) => { if (s.phase !== phase) throw new Error(`Expected ${phase}, was ${s.phase}`); };
// After the roar. The phone goes round so that whoever plays next votes last and simply keeps it.
export function summon(s) {
  need(s, 'pass'); if (!due(s) || s.councilled === s.round || targets(s).length < 2) return s;
  return { ...s, phase: 'council', councilled: s.round, council: { votes: s.players.map(() => null), fight: false, die: null } };
}
export const voter = (s) => { const n = s.players.length; for (let k = 1; k <= n; k++) { const i = (s.turn + k) % n; if (s.council.votes[i] === null) return i; } return null; };
export function argued(s) { need(s, 'council'); return { ...s, phase: 'ballot' }; }
// -1 is a vote never cast
export function vote(s, to) {
  need(s, 'ballot'); const i = voter(s); if (to !== -1 && !targets(s, i).includes(to)) throw new Error('No such target');
  const next = { ...s, council: { ...s.council, votes: s.council.votes.map((v, k) => (k === i ? to : v)) } };
  return voter(next) === null ? { ...next, phase: 'slips' } : next;
}
// Who was picked (null for a tie, or if nobody voted), and whether everyone else agreed on it.
// With three players only two could ever agree, so there it never counts as everyone.
export function tally(s) {
  const n = s.players.length, count = Array(n).fill(0); s.council.votes.forEach((v) => { if (v >= 0) count[v]++; });
  const top = Math.max(...count), who = top && count.filter((c) => c === top).length === 1 ? count.indexOf(top) : null;
  return { count, who, all: who !== null && n > 3 && top === n - 1 };
}
// The order the slips are opened in: blanks first, and the one that settles it last
export function slips(s) {
  const { count } = tally(s), left = [...count], out = Array(s.council.votes.filter((v) => v === -1).length).fill(-1), tail = [];
  while (left.some(Boolean)) { const top = Math.max(...left), i = left.lastIndexOf(top); left[i]--; tail.unshift(i); }
  return [...out, ...tail];
}
const back = (s) => ({ ...s, phase: 'pass', council: null });
// Burns up to n, never the last one. A debt keeps what couldn't be paid.
function burn(s, i, n, debt = false) {
  const paid = Math.min(n, Math.max(0, s.players[i].sparks - 1));
  return { ...s, fire: s.fire + paid, players: s.players.map((p, k) => (k === i ? { ...p, sparks: p.sparks - paid, owes: (p.owes || 0) + (debt ? n - paid : 0) } : p)) };
}
// What this step burns, as [player, sparks], so the screen can show it
export function costs(s) {
  const { who } = tally(s), c = s.council, cap = (i, n) => Math.min(n, Math.max(0, s.players[i].sparks - 1)); if (who === null) return [];
  if (c.die === 'keep') return targets(s, who).map((i) => [i, cap(i, BACKFIRE)]);
  return [[who, cap(who, c.die ? LOSE : PAY)]];
}
export function opened(s) {
  need(s, 'slips'); const { who, all } = tally(s); if (who === null) return back(s);
  return all ? { ...s, phase: 'verdict' } : back(burn(s, who, PAY));
}
export function pay(s) { need(s, 'verdict'); if (s.council.fight) throw new Error('Too late'); return back(burn(s, tally(s).who, PAY)); }
export function fight(s) { need(s, 'verdict'); return { ...s, council: { ...s.council, fight: true } }; }
export function dare(s, rng) { need(s, 'verdict'); if (!s.council.fight || s.council.die) throw new Error('Not now'); return { ...s, council: { ...s.council, die: FACES[Math.floor(rng() * 6)] === 'keep' ? 'keep' : 'fire' } }; }
export function dared(s) {
  need(s, 'verdict'); const { who } = tally(s), { die } = s.council; if (!die) throw new Error('Not rolled');
  return back(die === 'keep' ? targets(s, who).reduce((a, i) => burn(a, i, BACKFIRE), s) : burn(s, who, LOSE, true));
}
