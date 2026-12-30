// Duels: once a round, on somebody's turn in the second lap, the fire asks for one. That player picks who to fight, a mini
// game settles it, and everyone else bets. Pure functions, like rules.js. (The showdown at the end of a round is `s.duel`;
// these live in `s.bout`, so the two can't be mixed up.) What happens inside each game is in games.js.
import { alive, gain, pass, rob, worth } from './rules.js';
export const STAKE = 2, BET = 1;
// `goal` is read out on the TV and on every phone. Two short sentences at the most.
export const GAMES = {
  flap: { name: 'Flap or Flop', goal: 'Tap to flap. Last one flying wins.', how: "Don't hit the logs. Don't hit the ground. The gaps get smaller." },
  snip: { name: 'Snip!', goal: "Take turns cutting a wire. Don't go boom.", how: 'Two wires explode. One stops the bomb and wins. One does nothing. You each know one bad wire.' },
  trap: { name: 'Trapdoor', goal: "Grab a tile before time's up. Last to fall wins.", how: 'First tap keeps the tile. More cracks means more likely to break.' },
  shove: { name: 'Marshmallow Shove', goal: 'Three marshmallows each. Most points wins.', how: 'Rings score 3, 2 and 1. Knocking theirs away is encouraged.' },
  toast: { name: 'Golden Brown', goal: 'Hold to toast. Let go before it burns.', how: 'The longest toast that isn’t burnt wins. Nobody knows when it burns.' },
  draw: { name: 'Draw!', goal: 'Tap when it says NOW. Too early loses.', how: 'First to win two goes. It will try to trick you.' },
};
export const IDS = Object.keys(GAMES);
const need = (s, step) => { if (s.phase !== 'bout' || (step && s.bout.step !== step)) throw new Error(`Expected ${step}, was ${s.phase} ${s.bout?.step}`); };
// `boutAt` is the turn a duel may start from, somewhere in the second lap (see startRound in rules.js)
// Everyone the player whose turn it is may fight: lit, and with their phone awake
export const foes = (s, awake = () => true) => s.players.map((_, i) => i).filter((i) => i !== s.turn && s.players[i].sparks && awake(i));
// Never straight after a wild turn, the roar or a Council: one big thing at a time
export const due = (s, awake = () => true) => s.phase === 'pass' && s.boutAt != null && !s.bouted && s.turns >= s.boutAt && s.fuss !== s.turns && alive(s) > 2 && awake(s.turn) && foes(s, awake).length > 0;
export const call = (s) => ({ ...s, phase: 'bout', bouted: true, bout: { step: 'pick', who: [s.turn, null], game: null, bets: s.players.map(() => null), ready: [false, false], winner: null } });
// The games are dealt like cards: none comes back until all of them have been played
export function deal(dealt = [], rng = Math.random) {
  let free = IDS.filter((g) => !dealt.includes(g)), kept = dealt; if (!free.length) { kept = dealt.slice(-1); free = IDS.filter((g) => !kept.includes(g)); }
  const game = free[Math.floor(rng() * free.length)]; return { game, dealt: [...kept, game] };
}
export function challenge(s, foe, rng) {
  need(s, 'pick'); if (!foes(s).includes(foe)) throw new Error('Not them');
  const d = deal(s.dealt, rng); return { ...s, dealt: d.dealt, bout: { ...s.bout, step: 'brief', who: [s.turn, foe], game: d.game } };
}
export const bettors = (s) => s.players.map((_, i) => i).filter((i) => !s.bout.who.includes(i));
// Bets can be changed until the duel starts
export function bet(s, i, side) { need(s, 'brief'); if (!bettors(s).includes(i) || (side !== 0 && side !== 1)) throw new Error('No such bet'); return { ...s, bout: { ...s.bout, bets: s.bout.bets.map((b, k) => (k === i ? side : b)) } }; }
export function ready(s, i) { need(s, 'brief'); const k = s.bout.who.indexOf(i); if (k < 0) throw new Error('Not fighting'); return { ...s, bout: { ...s.bout, ready: s.bout.ready.map((r, j) => r || j === k) } }; }
export const missing = (s) => bettors(s).filter((i) => s.bout.bets[i] === null);
export function fight(s) { need(s, 'brief'); if (!s.bout.ready.every(Boolean)) throw new Error('Not ready'); return { ...s, bout: { ...s.bout, step: 'play' } }; }
// What `side` winning moves: the loser pays what they can above their last spark, and the fire makes up the rest if it can
export function stake(s, side) {
  const [win, lose] = side ? [...s.bout.who].reverse() : s.bout.who, paid = Math.min(STAKE, Math.max(0, s.players[lose].sparks - 1)), fire = Math.min(STAKE - paid, s.fire); return { win, lose, paid, fire };
}
export function won(s, side) { need(s, 'play'); return { ...s, bout: { ...s.bout, step: 'result', winner: side } }; }
export const right = (s, i) => s.bout.bets[i] !== null && s.bout.bets[i] === s.bout.winner;
export function collect(s) {
  need(s, 'result'); const { win, lose, paid, fire } = stake(s, s.bout.winner), players = s.players.map((p) => ({ ...p })), m = BET * worth(s);
  players[lose].sparks -= paid; const burned = gain(players, win, paid + fire); players[win].bouts = (players[win].bouts || 0) + 1;
  for (const i of bettors(s)) { if (s.bout.bets[i] === null) continue; const p = players[i]; if (right(s, i)) { p.score += m; p.bet = (p.bet || 0) + m; p.called = (p.called || 0) + 1; } else { p.hat = true; p.misled = (p.misled || 0) + 1; } }
  return pass({ ...s, players, fire: s.fire - fire + burned, grudges: rob(s.grudges, lose, win, Math.min(paid, paid + fire - burned)), bout: null, turns: s.turns + 1, fuss: s.turns + 1 });
}
// Somebody's phone went to sleep: nobody loses anything, and whoever's turn it is rolls as usual
export function off(s) { need(s); return { ...s, phase: 'pass', bout: null, fuss: s.turns }; }
