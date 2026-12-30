// Plays thousands of rounds to check pacing and whether Push is a real choice: npm run simulate
import * as R from '../js/rules.js';
import * as C from '../js/council.js';
import * as B from '../js/bouts.js';
const rnd = Math.random, N = 4000;
const loss = (s) => s.dice.filter((d) => d !== 'keep').length;
// Push once at least `t` sparks would leave (0 = push the first roll, 9 = never)
const bot = (t) => (s) => loss(s) >= t;
const duels = { all: 0, first: 0, led: 0, won: 0 }, did = {}, sat = { council: 0, all: 0 };
// Seven in ten votes go to whoever has most, the rest anywhere. Anyone everybody picks fights back.
function council(s) {
  s = C.summon({ ...s, round: s.rounds }); if (s.phase !== 'council') return s; sat.council++; s = C.argued(s);
  while (s.phase === 'ballot') { const t = C.targets(s, C.voter(s)); s = C.vote(s, rnd() < 0.7 ? t.reduce((a, b) => (s.players[b].sparks > s.players[a].sparks ? b : a)) : t[Math.floor(rnd() * t.length)]); }
  s = C.opened(s); if (s.phase === 'verdict') { sat.all++; s = C.dared(C.dare(C.fight(s), rnd)); } return s;
}
function round(n, bots, first = 0) {
  let s = R.newNight(Array(n).fill('x')), out = 0, sprays = 0, roarAt = 0, wilds = 0, clashes = 0, barges = 0, bouts = 0;
  s.turn = first;
  while (s.phase !== 'over') {
if (s.phase === 'showdown') { while (!s.duel.done) { clashes++; s = R.canHold(s) && s.duel.rolls[0] > 11 ? R.hold(s) : R.toss(s, rnd); } if (R.barged(s)) { s = R.meddle(s, R.ahead(s), rnd); barges++; duels.led++; duels.won += R.ahead(s) === s.duel.backed.side; } duels.all++; duels.first += !R.ahead(s); s = R.snuffed(R.crown(s)); continue; }
    // A duel: anyone lit, and a coin decides it
    if (B.due(s)) { const f = B.foes(s); s = B.challenge(B.call(s), f[Math.floor(rnd() * f.length)], rnd); for (const i of B.bettors(s)) s = B.bet(s, i, rnd() < 0.5 ? 0 : 1); s = B.collect(B.won(B.fight(B.ready(B.ready(s, s.bout.who[0]), s.bout.who[1])), rnd() < 0.5 ? 0 : 1)); bouts++; if (s.phase === 'roar') { roarAt = s.turns; s = council(R.roared(s)); } continue; }
    s = R.take(s, rnd);
    if (s.phase === 'wild') { s = R.spin(R.spin(R.spin(s, rnd), rnd), rnd); did[s.wild.what] = (did[s.wild.what] || 0) + 1; s = R.wilded(s); wilds++; if (s.phase === 'roar') { roarAt = s.turns; s = council(R.roared(s)); } continue; }
    s = R.roll(s, rnd);
    if (R.tempted(s)) s = R.decline(s);   // nobody haunts their own rescue
    if (R.invaded(s)) s = R.roll(R.take(R.invade(s)), rnd);
    else if (R.canSpray(s)) { s = R.spray(s, R.ghosts(s)[0]); sprays++; }
    else if (R.canPush(s) && bots[s.turn](s)) s = R.push(s, rnd);
    s = R.settle(s); if (s.phase === 'snuff') { out ||= s.turns; s = R.snuffed(s); } if (s.phase === 'roar') { roarAt = s.turns; s = council(R.roared(s)); }
  }
  return { turns: s.turns, winner: s.result.winner, fire: s.fire, haunts: s.players.reduce((a, p) => a + p.haunts, 0), sprays, out, roarAt, wilds, clashes, barges, bouts };
}
const pct = (x) => (100 * x).toFixed(1) + '%';

console.log('Pacing (everyone pushes when 2+ sparks would leave)');
for (let n = 3; n <= 8; n++) {
  const r = Array.from({ length: N }, () => round(n, Array(n).fill(bot(2)))), mean = (f) => r.reduce((a, x) => a + f(x), 0) / N;
  const t = r.map((x) => x.turns).sort((a, b) => a - b), seat = Array(n).fill(0); r.forEach((x) => seat[x.winner]++);
  console.log(`${n} players: median ${t[N / 2]} turns, slowest 5% over ${t[N * 0.95]}, first out at ${mean((x) => x.out).toFixed(0)}, showdown ${mean((x) => x.clashes).toFixed(1)} flicks (ghost in ${pct(mean((x) => x.barges))}), roared in ${pct(mean((x) => +!!x.roarAt))}, invasions ${mean((x) => x.haunts).toFixed(1)} (none in ${pct(mean((x) => +!x.haunts))}), wild turns ${mean((x) => x.wilds).toFixed(2)} (none in ${pct(mean((x) => +!x.wilds))}), sprayed ${pct(mean((x) => x.sprays))}, fire ${mean((x) => x.fire).toFixed(1)}, wins by seat ${seat.map((x) => pct(x / N)).join(' ')}`);
}
console.log('\nRounds with a duel:', [3, 4, 5, 6, 7, 8].map((n) => `${n} players ${pct(Array.from({ length: N }, () => round(n, Array(n).fill(bot(2))).bouts).reduce((a, x) => a + x, 0) / N)}`).join(', '));
console.log('\nWild cubes:', did);
console.log('\nWhen to push (one 4-player seat uses the plan, the others push at 2+; fair share 25%)');
for (const [name, t] of [['never', 9], ['first roll', 0], ['1+ leaving', 1], ['2+ leaving', 2], ['3 leaving', 3]]) {
  let w = 0;
  for (let i = 0; i < N * 2; i++) { const me = i % 4, b = Array(4).fill(bot(2)); b[me] = bot(t); if (round(4, b).winner === me) w++; }
  console.log(`${name.padEnd(12)} wins ${pct(w / N / 2)}`);
}

console.log(`\nThe Council sat ${sat.council} times; everyone picked the same person ${pct(sat.all / sat.council)}`);
console.log(`Showdowns: whoever goes first wins ${pct(duels.first / duels.all)}; a ghost who backs the leader is right ${pct(duels.won / duels.led)}`);
