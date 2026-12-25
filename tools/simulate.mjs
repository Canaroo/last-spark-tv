// Plays thousands of rounds to check pacing and whether Push is a real choice: npm run simulate
import * as R from '../js/rules.js';
const rnd = Math.random, N = 20000;
const loss = (s) => s.dice.filter((d) => d !== 'keep').length;
// Push once at least `t` sparks would leave (0 = push the first roll, 9 = never)
const bot = (t) => (s) => loss(s) >= t;
function round(n, bots, first = 0) {
  let s = R.newNight(Array(n).fill('x')), turns = 0;
  s.calls.forEach((_, i) => { s = R.call(s, i, 0); });
  s.turn = first;
  while (s.phase !== 'over') {
    s = R.roll(R.take(s), rnd); turns++;
    if (R.canPush(s) && bots[s.turn](s)) s = R.push(s, rnd);
    s = R.settle(s);
  }
  return { turns, winner: s.result.winner, fire: s.fire };
}
const pct = (x) => (100 * x).toFixed(1) + '%';
console.log('Pacing (everyone pushes when 2+ sparks would leave)');
for (let n = 3; n <= 8; n++) {
  const r = Array.from({ length: N }, () => round(n, Array(n).fill(bot(2))));
  const t = r.map((x) => x.turns).sort((a, b) => a - b);
  const seat = Array(n).fill(0); r.forEach((x) => seat[x.winner]++);
  console.log(`${n} players: median ${t[N / 2]} turns, slowest 5% over ${t[N * 0.95]}, fire ${(r.reduce((a, x) => a + x.fire, 0) / N).toFixed(1)}, wins by seat ${seat.map((x) => pct(x / N)).join(' ')}`);
}
console.log('\nWhen to push (one 4-player seat uses the plan, the others push at 2+; fair share 25%)');
for (const [name, t] of [['never', 9], ['first roll', 0], ['1+ leaving', 1], ['2+ leaving', 2], ['3 leaving', 3]]) {
  let w = 0;
  for (let i = 0; i < N * 2; i++) { const me = i % 4, b = Array(4).fill(bot(2)); b[me] = bot(t); if (round(4, b).winner === me) w++; }
  console.log(`${name.padEnd(12)} wins ${pct(w / N / 2)}`);
}
