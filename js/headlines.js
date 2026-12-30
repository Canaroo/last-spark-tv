// The end-of-game roasts: one headline each, never two of a kind on the same screen. Pure logic, no DOM.
// Tokens: {rival}, {n} a number, {times} once / twice / 3 times, {sparks} 1 spark / 3 sparks, {round} the last round.
import { champions, grudges } from './rules.js';
export const LINES = {
  champion: [['Pyromaniac', 'Still standing. Suspicious.'], ['Smells Like Victory', 'And smoke. Mostly smoke.'], ['Last One Lit', 'Everyone else is ash.'], ['Too Hot to Handle', 'Insufferable until next game.'], ['Main Character', 'Already telling the story wrong.'], ['Certified Hot Stuff', 'Certificate not included.'], ['Camp Legend', 'Self-appointed, but still.'], ['Suspiciously Fireproof', 'Somehow never tripped.']],
  victim: [["{rival}'s ATM", 'Lost {n} to {rival}.'], ['Professional Doormat', '{rival} wiped their feet {times}.'], ['Easy Target', 'Ask {rival}. {n} lost.'], ['Free Samples', '{rival} helped themselves to {n}.'], ["{rival}'s Favorite", 'Handed over {sparks}. Adorable.'], ['Walking Donation Box', '{rival} says thanks for {n}.'], ["{rival}'s Snack", '{sparks}, gone in one bite.'], ['Generous to a Fault', '{sparks} to {rival}. Why?']],
  arson: [['Human Kindling', 'Burned {sparks} personally.'], ['Marshmallow', 'Got too close. {times}.'], ['Fire Hazard', '{sparks} up in smoke.'], ['Friend of the Fire', 'Fed it {sparks}. By hand.'], ['Extra Crispy', '{sparks}, well done.'], ['Really Wanted S\'mores', '{sparks} burned. No snacks.'], ['Smoke Signal', 'It says help. {sparks} worth.'], ['Budget Firework', '{sparks}. One sad pop.']],
  gambler: [["Should've Kept It", 'Rerolled straight into trouble.'], ['Feeling Unlucky', 'The first roll was fine.'], ['Bad Idea Machine', 'Made it worse {times}.'], ['One More Roll', 'Famous last words.'], ['Never Tell Me Odds', 'They were bad odds.'], ['Regret Enthusiast', 'Rerolled. Regretted. {times}.'], ['Dice Whisperer', 'The dice whispered no.'], ['Double or Nothing', 'It was nothing.']],
  first: [['Flash in the Pan', 'Gone before the smoke cleared.'], ['Speedrunner', 'Wrong kind of race.'], ['Early Bedtime', 'First out {times}.'], ['Blink and Miss It', 'We blinked.'], ['Damp Match', 'Barely even lit.'], ['Just Visiting', 'Out first {times}. Bye!'], ['Opening Act', 'The show went on without them.'], ['Left the Oven On', 'Had to go. Immediately.']],
  ghost: [['Haunted Menace', 'Haunted {times}. Seek help.'], ['Boo Hoo', "Lost, then made it everyone's problem."], ['Sore Loser, Floating', 'Wrecked a roll {times}.'], ['Bedsheet Bandit', 'Grabbed the dice {times}.'], ["Can't Take a Hint", 'Out, but still talking.'], ['Unfinished Business', 'The business was being annoying.'], ['Ghost With the Most', 'Mostly attitude.'], ['Petty Poltergeist', 'Petty {times}. We counted.']],
  back: [['Bad Penny', 'Keeps turning up.'], ["Wouldn't Stay Crispy", 'Back {times}. Uninvited.'], ['Trick Candle', 'Blow it out. Go on.'], ['Not Done Yet', 'We checked. {times}.'], ['Leftovers', 'Reheated {times}.'], ['Boomerang', 'Thrown out. Came back {times}.'], ['Encore Nobody Asked For', 'Performed {times}.'], ['Saved by a Neighbor', 'Send them a card.']],
  thief: [['Petty Thief', 'Robbed a campfire {times}.'], ['Sticky Fingers', 'Slightly burnt ones.'], ['Fire Pickpocket', '{sparks}, still warm.'], ['Oven Mitts', 'Reached in {times}.'], ['Finders Keepers', 'Found in the fire: {n}.'], ['Fireproof Fingers', 'Grabbed {sparks}. No gloves.'], ['Campfire Burglar', 'Took {sparks} right back.'], ["That's Mine, Actually", 'Said to a fire. {times}.']],
  guess: [['Mind Reader', '{n} right. Stop peeking.'], ['Suspiciously Correct', 'Check their sleeves.'], ['Know-It-All', 'Knew {n}. Told everyone.'], ['Crystal Ball Owner', '{n} right. Refunds denied.'], ['Told You So', 'Said it {times}. Out loud.'], ['Fortune Teller', 'The fortune was smugness.'], ['Insider Information', 'Someone talked.'], ['Called It', '{times}. We get it.']],
  wrong: [['Wildly Guessing', 'Bless their heart.'], ['Broken Crystal Ball', 'Wrong with real confidence.'], ['Terrible Fortune Teller', 'Wrong {times}. Impressive.'], ['Ask Someone Else', 'Anyone. Anyone at all.'], ['Backed the Wrong Mask', 'Did it {times}.'], ['Bad Feeling', 'Should have ignored it.'], ['Weather Forecaster', 'About as accurate.'], ['So Sure, So Wrong', 'Points for the enthusiasm.']],
  bully: [['Spark Goblin', 'Took {sparks}. No remorse.'], ["Everyone's Problem", 'Ask anyone at this table.'], ['Bad Neighbor', 'Borrowed {sparks}. Kept them.'], ['Tax Collector', 'Collected {sparks}. No receipts.'], ['Sorry, Not Sorry', '{sparks} later, still not.'], ['Lunch Money, Please', 'Collected {n} so far.'], ['Playground Menace', '{sparks} richer. Zero shame.'], ['Hide Your Sparks', '{n} went missing.']],
  close: [['Almost Famous', 'Lost by {n}. Will mention it.'], ['Best Loser', 'Technically a compliment.'], ['So Close, So Salty', 'Only {n} short.'], ['Silver Medal Energy', 'Half the fire. All the bitterness.'], ['Demanding a Recount', 'Still short by {n}.'], ['Robbed, Apparently', "They'll tell you about it."], ['Nearly Had It', 'Nearly.'], ['Second Is Fine', 'It is not fine.']],
  climb: [['Late Bloomer', 'Woke up in round {round}.'], ['Plot Twist', 'Nobody saw it. Including them.'], ['Slow Burner', 'Very slow. Then very annoying.'], ['Oh, Now You Try', 'Round {round}. Finally.'], ['Sneaky Finish', 'Where was this earlier?'], ['Last-Minute Homework', 'Somehow got a pass.'], ['Zero to Something', 'Took {round} rounds.'], ['Out of Nowhere', 'Nowhere was comfortable, too.']],
  bout: [['Playground Champion', 'Won {n} silly duels. Proudly.'], ['Undefeated-ish', 'Duels won: {n}. Friends lost: more.'], ['Button Masher', 'It worked {times}.'], ['Weirdly Competitive', 'Over marshmallows. Mostly.'], ['Thumbs of Steel', '{n} duels. No mercy.'], ['Took It Seriously', 'It was a cartoon bomb.'], ['Pick On Me', 'Go on. {n} people did.'], ['Peaked at Recess', 'Still got it. {times}.']],
  quiet: [['Wallflower', 'Barely moved. Did it well.'], ['Houseplant', 'Quiet. Warm. Mostly decorative.'], ['Was Here, Honest', 'We checked the list.'], ['Witness Protection', 'Saw nothing. Did nothing.'], ['Background Extra', 'Lovely blinking, though.'], ['Low Battery Mode', 'Saving it for next time.'], ['Garden Gnome', 'Sat there. Looked cheerful.'], ['Just Here for Snacks', 'There were no snacks.']],
  // Only when a short game gives somebody nothing else to be teased about
  extra: [['Supporting Cast', 'Vital to the plot. Probably.'], ['Moral Support', 'Mostly support. Some moral.'], ['Participation Trophy', 'Trophy not included.'], ['Technically Played', 'The records say so.'], ['Room for Improvement', 'Lots of room.'], ['Future Champion', 'Far, far future.'], ['Good Sport', 'We had to say something.'], ['Warming Up', 'Any minute now.']],
};
const TYPES = Object.keys(LINES), SHARED = new Set(['extra', 'champion']);   // everyone tied for first is a champion

// What each player could be teased for, and how strongly: [{ type: { score, n, rival } }, ...]
export function merits(s) {
  const P = s.players, G = grudges(s), best = champions(s), sum = (f) => P.map((_, i) => G.filter((g) => f(g, i)).reduce((a, g) => a + g.n, 0)), out = P.map(() => ({ extra: { score: -50 } }));
  // Being the most, by a distance, is what makes something worth a headline. Being second at it is much duller.
  const rate = (type, v, weight, least, more = () => ({})) => {
    const top = Math.max(...v), avg = v.reduce((a, x) => a + x, 0) / v.length; if (top <= 0) return;
    v.forEach((x, i) => { if (x <= 0) return; const ahead = v.filter((y) => y > x).length; out[i][type] = { score: weight * (10 * x / top + 5 * (x - avg) / (top + 1)) - 3 * ahead - (x < least ? 5 : 0), n: x, ...more(i) }; });
  };
  const of = (k) => P.map((p) => p[k] || 0), lost = sum((g, i) => g.loser === i), took = sum((g, i) => g.taker === i), worst = P.map((_, i) => G.find((g) => g.loser === i));
  best.forEach((i) => { out[i].champion = { score: 1000 }; });
  rate('victim', worst.map((g) => g?.n || 0), 1.25, 3, (i) => ({ rival: worst[i].taker }));
  rate('arson', of('burned'), 1, 3); rate('gambler', of('worse'), 1.2, 1); rate('first', of('firsts'), 1.15, 1); rate('ghost', of('haunts'), 1.1, 1); rate('back', of('revived'), 1, 1); rate('thief', of('stolen'), 0.95, 1);
  rate('guess', of('called'), 1, 1); rate('wrong', of('misled'), 0.9, 1); rate('bully', took, 0.95, 3); rate('bout', of('bouts'), 1.05, 1);
  const top = Math.max(...of('score')), rest = Math.max(-1, ...P.filter((p) => p.score < top).map((p) => p.score));
  P.forEach((p, i) => { if (p.score === rest) out[i].close = { score: top - rest <= 6 ? 11 : 7, n: top - rest }; });
  // Places gained in the last round
  if (s.rounds > 1 && s.result) { const was = P.map((p, i) => p.score - Object.values(s.result.gains[i]).reduce((a, x) => a + (x || 0), 0)), place = (v, i) => v.filter((x) => x > v[i]).length; rate('climb', P.map((_, i) => Math.max(0, place(was, i) - place(of('score'), i))), 1.2, 2); }
  const busy = P.map((p, i) => lost[i] + took[i] + (p.burned || 0) + (p.haunts || 0) + (p.stolen || 0) + (p.pushes || 0)), calm = Math.min(...busy), mean = busy.reduce((a, x) => a + x, 0) / busy.length;
  busy.forEach((x, i) => { if (x === calm) out[i].quiet = { score: 5 + 8 * (mean - x) / (mean + 1) }; });
  return out;
}

// The set of headlines that suits the whole table best, with no type used twice (bar "extra", if a tiny game runs dry)
export function assign(list) {
  const seen = new Map();
  const go = (i, used) => {
    if (i === list.length) return { sum: 0, picks: [] };
    const key = `${i}:${used}`; if (seen.has(key)) return seen.get(key);
    let best = null;
    for (const [type, m] of Object.entries(list[i])) {
      const bit = 1 << TYPES.indexOf(type); if (used & bit && !SHARED.has(type)) continue;
      const rest = go(i + 1, used | bit), sum = m.score - (used & bit && type === 'extra' ? 40 : 0) + rest.sum; if (!best || sum > best.sum) best = { sum, picks: [type, ...rest.picks] };
    }
    seen.set(key, best); return best;
  };
  return go(0, 0).picks;
}

const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
export function fill(text, { n, rival, round }) {
  const t = text.replaceAll('{rival}', rival ?? '').replaceAll('{sparks}', `${n} spark${n === 1 ? '' : 's'}`).replaceAll('{times}', times(n)).replaceAll('{n}', n).replaceAll('{round}', round);
  return t.replace(/(^|[.!?] )([a-z])/g, (_, a, b) => a + b.toUpperCase());
}
// Headlines for a finished game. `told` remembers which lines this phone has used, so none repeats until the rest have had a go.
// Returns { heads, told }: heads are small and plain, to be saved with the game.
export function headlines(s, told = {}, rng = Math.random) {
  const list = merits(s), next = { ...told }, here = new Set();   // `here`: nobody reads the same line as somebody else tonight
  const heads = assign(list).map((type, i) => {
    const m = list[i][type], all = LINES[type].map((_, k) => k), vars = { n: m.n, rival: s.players[m.rival]?.name, round: s.rounds };
    const fits = all.filter((k) => fill(LINES[type][k][0], vars).length <= 23 && fill(LINES[type][k][1], vars).length <= 38), pool = fits.length ? fits : all;
    let used = next[type] || [], free = pool.filter((k) => !used.includes(k));
    if (!free.length) { used = used.slice(-1); free = pool.filter((k) => !used.includes(k)); if (!free.length) free = pool; }
    const mine = free.filter((k) => !here.has(`${type}${k}`)), spare = pool.filter((k) => !here.has(`${type}${k}`)); free = mine.length ? mine : spare.length ? spare : free;
    const line = free[Math.floor(rng() * free.length)]; here.add(`${type}${line}`); next[type] = [...used, line];
    return { type, line, ...(m.n === undefined ? {} : { n: m.n }), ...(m.rival === undefined ? {} : { rival: m.rival }) };
  });
  return { heads, told: next };
}
export const words = (s, h) => LINES[h.type][h.line].map((t) => fill(t, { n: h.n, rival: s.players[h.rival]?.name, round: s.rounds }));
