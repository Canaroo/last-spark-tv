import * as R from '../js/rules.js';
const NAMES = ['Cjt', 'Bella', 'Jo', 'Grandma', 'Al', 'Uncle Rob', 'Christopher', 'Bea'];
// A whole game, played by dice alone
export function game(n, rounds, rng = Math.random) {
  let s = R.newNight(NAMES.slice(0, n), rounds, rng);
  while (s.phase !== 'done') {
    if (s.phase === 'final') s = R.opened(s);
    else if (s.phase === 'call') { for (let i = 0; i < n; i++) if (rng() < 0.6) s = R.call(s, i, Math.floor(rng() * n)); s = R.light(s); }
    else if (s.phase === 'pass' || s.phase === 'invaded') s = R.take(s, rng);
    else if (s.phase === 'wild') s = s.wild.to === null ? R.spin(s, rng) : R.wilded(s);
    else if (s.phase === 'shake') s = R.roll(s, rng);
    else if (s.phase === 'choose') { if (R.tempted(s) && rng() < 0.7) s = R.decline(s); else if (R.invaded(s)) s = R.invade(s); else if (R.canPush(s) && rng() < 0.3) s = R.push(s, rng); else { if (R.canSpray(s) && rng() < 0.5) s = R.spray(s, R.ghosts(s)[0]); s = R.settle(s); } }
    else if (s.phase === 'showdown') { if (R.barged(s)) s = R.meddle(s, 0, rng); else s = s.duel.roll ? R.clashed(s) : R.clash(s, rng); }
    else if (s.phase === 'snuff') s = R.snuffed(s); else if (s.phase === 'roar') s = R.roared(s); else if (s.phase === 'over') s = R.advance(s, rng); else throw new Error(s.phase);
  }
  return s;
}
