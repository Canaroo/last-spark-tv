// Call the roll: while somebody shakes, everybody else says whether anything will burn. Three right in a round score a
// point, and only once a round: without that limit a table of eight would score more by guessing than by playing
// (see docs/PLAYTEST.md). Pure functions, like rules.js.
import { possessed, worth } from './rules.js';
export const RIGHT = 3;
// Whoever has the dice in their hand can't also bet on them
export const roller = (s) => (possessed(s) ? s.hauntedBy : s.turn);
export const canCall = (s, i) => (s.phase === 'shake' || s.phase === 'choose') && i !== roller(s) && !!s.players[i] && s.calls !== null;
export function call(s, i, burn) { if (!canCall(s, i)) throw new Error('Not now'); return { ...s, calls: { ...s.calls, [i]: !!burn } }; }
// The dice have landed. Says who was right, as { chair: [right?, how many so far, points] }, and hands out the points.
export function judge(s) {
  const burned = s.dice.includes('fire'), res = {}, m = worth(s), players = s.players.map((p, i) => {
    if (!(i in (s.calls || {}))) return p; const ok = s.calls[i] === burned, right = (p.right || 0) + ok, pts = ok && right === RIGHT ? m : 0; res[i] = [ok, right, pts];
    return ok ? { ...p, right, ...(pts && { score: p.score + pts, guess: (p.guess || 0) + pts, called: (p.called || 0) + 1 }) } : p;
  });
  return { s: { ...s, players, calls: null }, burned, res };
}
export const open = (s) => ({ ...s, calls: {} });
