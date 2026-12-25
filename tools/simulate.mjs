// Plays thousands of rounds to check pacing and whether Push is a real choice: npm run simulate
import * as R from '../js/rules.js';
const rnd = Math.random, N = 8000;
const loss = (s) => s.dice.filter((d) => d !== 'keep').length;
// Push once at least `t` sparks would leave (0 = push the first roll, 9 = never)
const bot = (t) => (s) => loss(s) >= t;
// Ghosts back the player they called: they haunt that player's bad rolls and rivals' good ones.
function spook(s) {
  const good = loss(s) === 0, bad = loss(s) >= 2;
  return R.ghosts(s).find((g) => (s.calls[g] === s.turn ? bad : good));
}
function round(n, bots, first = 0, ghosts = true, smart = null) {
  let s = R.newNight(Array(n).fill('x')), turns = 0, haunts = 0;
  s.calls.forEach((_, i) => { s = R.call(s, i, Math.floor(rnd() * n)); });
  s.turn = first;
  while (s.phase !== 'over') {
    s = R.roll(R.take(s), rnd); turns++;
    if (R.canPush(s) && bots[s.turn](s)) s = R.push(s, rnd);
    const g = ghosts ? spook(s) : undefined;
    if (g !== undefined && (smart === null || g === smart)) { s = R.haunt(s, g, rnd); haunts++; }
    s = R.settle(s); if (s.phase === 'snuff') s = R.snuffed(s);
  }
  return { turns, winner: s.result.winner, fire: s.fire, haunts, calls: s.calls };
}
const pct = (x) => (100 * x).toFixed(1) + '%';
console.log('Pacing (everyone pushes when 2+ sparks would leave)');
for (const ghosts of [false, true]) for (let n = 3; n <= 8; n++) {
  const r = Array.from({ length: N }, () => round(n, Array(n).fill(bot(2)), 0, ghosts));
  const t = r.map((x) => x.turns).sort((a, b) => a - b);
  const seat = Array(n).fill(0); r.forEach((x) => seat[x.winner]++);
  console.log(`${ghosts ? 'ghosts' : 'none  '} ${n} players: median ${t[N / 2]} turns, slowest 5% over ${t[N * 0.95]}, haunts ${(r.reduce((a, x) => a + x.haunts, 0) / N).toFixed(1)}, fire ${(r.reduce((a, x) => a + x.fire, 0) / N).toFixed(1)}, wins by seat ${seat.map((x) => pct(x / N)).join(' ')}`);
}
console.log('\nWhen to push (one 4-player seat uses the plan, the others push at 2+; fair share 25%)');
for (const [name, t] of [['never', 9], ['first roll', 0], ['1+ leaving', 1], ['2+ leaving', 2], ['3 leaving', 3]]) {
  let w = 0;
  for (let i = 0; i < N * 2; i++) { const me = i % 4, b = Array(4).fill(bot(2)); b[me] = bot(t); if (round(4, b).winner === me) w++; }
  console.log(`${name.padEnd(12)} wins ${pct(w / N / 2)}`);
}

console.log('\nDoes haunting help your call? (4 players, only seat 0 haunts)');
for (const g of [false, true]) {
  let hit = 0; for (let i = 0; i < N * 2; i++) { const r = round(4, Array(4).fill(bot(2)), i % 4, g, 0); if (r.calls[0] === r.winner) hit++; }
  console.log(`${g ? 'haunting' : 'no ghosts'}: call right ${pct(hit / N / 2)}`);
}
