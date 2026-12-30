// Last Spark rules: pure functions, no DOM, no timers. State is plain JSON so it can be saved.
export const FACES = ['left', 'fire', 'right', 'keep', 'keep', 'keep'];
// Around the second lap (nobody knows exactly when, so no seat is worse off) the fire roars, and two of the three
// keep sides burn instead.
export const ROARING = ['left', 'fire', 'right', 'keep', 'fire', 'fire'];
// How often a ghost takes over a roll, and the fewest turns between two invasions.
export const INVADE = 0.4, INVADE_GAP = 3;
// Wild turns replace the dice with three cubes that make a sentence: who, does what, to whom. None can put anyone out.
// The chance a turn depends on the table size, so every size sees about one a round (see tools/simulate.mjs).
export const WILD = { 3: 0.5, 4: 0.17, 5: 0.1, 6: 0.07, 7: 0.055, 8: 0.045 }, WILD_GAP = 4;   // and the fewest turns between two
export const EVENTS = ['steal', 'give', 'swap', 'burn', 'split', 'raid'];
// The Chaos Die: anyone may add it to one roll a round. `staked` while it's waiting to be rolled, `chaos` once it has landed.
export const CHAOS = ['double', 'reverse', 'potato', 'mercy'];
export const MEDDLE = 0.6, BACKING = 2;   // how often a ghost barges into the showdown, and what backing the winner scores
export const START = 3, MAX_DICE = 3, ROUNDS = 5, SIDES = 20;
export const BIG = 5;   // from this many players, third place scores too and the last round isn't doubled
export const MIN_PLAYERS = 3, MAX_PLAYERS = 8;

const fresh = (name) => ({ name, score: 0, wins: 0, burned: 0, stolen: 0, called: 0, misled: 0, haunts: 0, pushes: 0, worse: 0, firsts: 0, revived: 0 });
export function newNight(names, rounds = ROUNDS, rng = Math.random) {
  if (names.length < MIN_PLAYERS || names.length > MAX_PLAYERS) throw new Error('Needs 3 to 8 players');
  return startRound({
    rounds, round: 0, grudges: {},
    players: names.map(fresh),
  }, rng);
}

// The duel comes somewhere in the second lap. In the last round it's the whole table's (brawl.js), and comes right at the start of it.
// Players sit in list order going to the left around the table. A new player starts each round.
function startRound(s, rng) {
  const n = s.players.length;
  return {
    ...s, bout: null, bouted: false, boutAt: n + (n > 3 && s.round + 1 < s.rounds ? Math.floor(rng() * n) : 0), fuss: null, round: s.round + 1, fire: 0, phase: s.rounds > 1 && s.round + 1 === s.rounds ? 'final' : 'pass',
    turns: 0, roaring: false, roarAt: Math.round(n * 1.5) + Math.floor(rng() * n), invader: null, lastInvaded: -INVADE_GAP, banished: [], sprayed: false, wild: null, lastWild: 0, took: null, duel: null, calls: {}, third: null, doused: [],
    turn: s.round % s.players.length, dice: null, staked: false, chaos: null, potato: null, council: null, pushedNow: false, hauntedBy: null, result: null, someoneOut: false,
    players: s.players.map((p) => ({ ...p, sparks: START, pushed: false, wildcard: false, bet: 0, hat: false, right: 0, guess: 0, brawl: 0 })),
  };
}


// The neighbors a spark can go to. Anyone sprayed away is out for the round, so sparks skip over them.
const neighbor = (s, i, step) => { const n = s.players.length; let k = (i + step + n) % n; while (banished(s, k) && k !== i) k = (k + step + n) % n; return k; };
export const leftOf = (s, i = s.turn) => neighbor(s, i, 1);
export const rightOf = (s, i = s.turn) => neighbor(s, i, -1);
export const alive = (s) => s.players.filter((p) => p.sparks > 0).length;
export const last = (s) => s.round === s.rounds;
// The last round counts double at small tables, unless it's the only one. With five or more there's so much in the fire by
// then that doubling it made every earlier round pointless (its winner won 84 to 89% of games; now about half).
export const doubles = (n) => n < BIG;
export const worth = (s) => (s.rounds > 1 && last(s) && doubles(s.players.length) ? 2 : 1);
// The first turn of a round is one die and the second is two, which makes going first fair.
export const diceCount = (s) => Math.min(MAX_DICE, s.players[s.turn].sparks, (s.turns ?? MAX_DICE) + 1);

function need(s, phase) { if (s.phase !== phase) throw new Error(`Expected ${phase}, was ${s.phase}`); }

// The last round is announced before it starts.
export function opened(s) { need(s, 'final'); return { ...s, phase: 'pass' }; }

// The player picks up the phone, or the ghost does after an invasion.
export function take(s, rng = Math.random) {
  if (s.phase === 'invaded') return { ...s, phase: 'shake' };
  need(s, 'pass');
  const t = s.turns || 0, ready = s.took !== t && t >= s.players.length && t - (s.lastWild || 0) >= WILD_GAP && wildWho(s).length;
  return ready && rng() < WILD[s.players.length] ? { ...s, phase: 'wild', wild: { who: null, what: null, to: null }, lastWild: t } : { ...s, phase: 'shake' };
}
// Wrong person tapped: back to the hand-over. Taking the phone again can't be used to fish for a wild turn.
export function untake(s) {
  need(s, 'shake'); if (possessed(s)) throw new Error('The ghost has it');
  return { ...s, phase: 'pass', staked: false, took: s.turns || 0 };
}
const pickOne = (list, rng) => list[Math.floor(rng() * list.length)];
// What `who` doing `what` to `to` moves, as [from, to, how many], where a place is a player's number or 'fire'.
// Empty when it can't happen as it says on the cube, or would cost someone their last spark.
export function wildMoves(s, { who, what, to } = s.wild) {
  const a = s.players[who].sparks, b = s.players[to].sparks, d = a - b, even = (n) => (n ? [d > 0 ? [who, to, n] : [to, who, n]] : []);
  if (who === to || !a || banished(s, to) || (!b && what !== 'give')) return [];   // a gift can bring a ghost back
  return {
    steal: () => (b > 2 ? [[to, who, 2]] : []),
    give: () => (a > 2 ? [[who, to, 2]] : []),
    swap: () => even(Math.abs(d) > 1 ? Math.abs(d) : 0),   // trading 2 for 1 isn't worth the ceremony
    burn: () => (b > 2 ? [[to, 'fire', 2]] : []),
    split: () => even(Math.floor(Math.abs(d) / 2)),   // an odd one stays with whoever had more
    raid: () => (s.fire > 3 ? [['fire', who, 2], ['fire', to, 2]] : []),
  }[what]();
}
// What each cube could still land on, given the ones before it.
export const wildTo = (s, who, what) => s.players.map((_, to) => to).filter((to) => wildMoves(s, { who, what, to }).length);
export const wildWhat = (s, who) => EVENTS.filter((what) => wildTo(s, who, what).length);
export const wildWho = (s) => s.players.map((_, i) => i).filter((i) => s.players[i].sparks && wildWhat(s, i).length);
// Spins the next cube: who, then what, then to whom.
export function spin(s, rng) {
  need(s, 'wild'); const { who, what, to } = s.wild;
  if (who === null) return { ...s, wild: { ...s.wild, who: pickOne(wildWho(s), rng) } };
  if (what === null) return { ...s, wild: { ...s.wild, what: pickOne(wildWhat(s, who), rng) } };
  if (to !== null) throw new Error('Already spun');
  return { ...s, wild: { ...s.wild, to: pickOne(wildTo(s, who, what), rng) } };
}
export function wilded(s) {
  need(s, 'wild'); let { grudges } = s; const players = s.players.map((p) => ({ ...p })); let fire = s.fire;
  for (const [from, to, n] of wildMoves(s)) { if (from === 'fire') fire -= n; else players[from].sparks -= n; const lost = to === 'fire' ? n : 0; if (!lost) players[to].sparks += n; fire += lost; if (from !== 'fire' && to !== 'fire') grudges = rob(grudges, from, to, n - lost); }
  players.forEach((p, i) => { if (p.sparks && !s.players[i].sparks) p.revived = (p.revived || 0) + 1; });
  return pass({ ...s, players, fire, grudges, wild: null, turns: (s.turns || 0) + 1, fuss: (s.turns || 0) + 1 });
}
// Who cost whom how many sparks, all night. Keys are "loser-taker".
export const rob = (g = {}, loser, taker, n) => (n && loser !== taker ? { ...g, [`${loser}-${taker}`]: (g[`${loser}-${taker}`] || 0) + n } : g);
export const grudges = (s) => Object.entries(s.grudges || {}).map(([k, n]) => { const [loser, taker] = k.split('-').map(Number); return { loser, taker, n }; }).sort((a, b) => b.n - a.n);

// The final two settle it with one 20-sided die. The first may roll once more but must keep that. Then the second gets
// two tries to beat it. A tie isn't enough, which makes up for knowing the target, except that a 20 always does it.
// Whoever has more sparks goes second.
export function duel(s) {
  const n = s.players.length, sp = (i) => s.players[i].sparks, who = s.players.map((_, k) => (s.turn + k + 1) % n).filter(sp).sort((a, b) => sp(a) - sp(b));
  return { who, up: 0, rolls: [null, null], tries: [0, 0], done: false, ghost: null, backed: null, blame: null };
}
const beats = ([a, b]) => b > a || b === SIDES;
export const ahead = (s) => (beats(s.duel.rolls) ? 1 : 0);
export function toss(s, rng) {
  need(s, 'showdown'); if (s.duel.done) throw new Error('All rolled');
  const i = s.duel.up, set = (v, x) => v.map((q, k) => (k === i ? x : q)), d = { ...s.duel, rolls: set(s.duel.rolls, 1 + Math.floor(rng() * SIDES)), tries: set(s.duel.tries, s.duel.tries[i] + 1) };
  if (!i) { if (d.tries[0] === 2 || d.rolls[0] === SIDES) d.up = 1; return { ...s, duel: d }; }
  d.done = beats(d.rolls) || d.tries[1] === 2; const g = s.players.map((_, k) => k).filter((k) => !s.players[k].sparks && !banished(s, k));
  if (d.done && g.length && rng() < MEDDLE) d.ghost = pickOne(g, rng);
  return { ...s, duel: d };
}
export const canHold = (s) => s.phase === 'showdown' && s.duel.up === 0 && s.duel.tries[0] === 1;
export function hold(s) { if (!canHold(s)) throw new Error('Nothing to keep'); return { ...s, duel: { ...s.duel, up: 1 } }; }
export const barged = (s) => s.phase === 'showdown' && Number.isInteger(s.duel.ghost);
// The ghost backs one of the two (0 or 1), whose rival rolls again, or stays out of it (null).
export function meddle(s, side, rng) {
  if (!barged(s)) throw new Error('No ghost here'); if (side === null) return { ...s, duel: { ...s.duel, ghost: null } };
  const g = s.duel.ghost, before = ahead(s), rolls = s.duel.rolls.map((v, i) => (i === side ? v : 1 + Math.floor(rng() * SIDES)));
  const next = { ...s, players: s.players.map((p, i) => (i === g ? { ...p, haunts: (p.haunts || 0) + 1 } : p)), duel: { ...s.duel, rolls, ghost: null, backed: { ghost: g, side } } };
  if (ahead(next) !== before) next.duel.blame = g;   // changed who won: that's a grudge
  return next;
}
// The winner takes everything.
export function crown(s) {
  need(s, 'showdown'); if (!s.duel.done || barged(s)) throw new Error('Not settled yet');
  const w = s.duel.who[ahead(s)], l = s.duel.who[1 - ahead(s)], n = s.players[l].sparks;
  const next = { ...s, grudges: rob(s.grudges, l, s.duel.blame ?? w, n), players: s.players.map((p, i) => (i === w ? { ...p, sparks: p.sparks + n } : i === l ? { ...p, sparks: 0 } : p)) };
  return { ...finish(next), phase: 'snuff', then: 'over', out: l, ghosted: false };
}
// The next player with sparks is up, and the fire may start to roar. With two left, they have it out.
export function pass(s) {
  if (alive(s) === 2) return { ...s, phase: 'showdown', duel: duel(s) };
  const n = s.players.length; let t = leftOf(s);
  while (!s.players[t].sparks) t = (t + 1) % n;
  const roar = !s.roaring && s.turns >= (s.roarAt ?? 2 * n);
  // A silly hat for a bad bet comes off when its owner's turn comes round
  const players = s.players[t].hat ? s.players.map((p, i) => (i === t ? { ...p, hat: false } : p)) : s.players;
  return { ...s, players, turn: t, roaring: !!s.roaring || roar, phase: roar ? 'roar' : 'pass' };
}

export const faces = (s) => (s.roaring ? ROARING : FACES);
const throwDice = (s, rng) => Array.from({ length: diceCount(s) }, () => faces(s)[Math.floor(rng() * 6)]);
const allKeep = (s) => s.dice.every((d) => d === 'keep');
export const possessed = (s) => Number.isInteger(s.hauntedBy);

// Players with no sparks are ghosts, and a neighbor's spark revives them. Once sprayed they're out until the next round.
export const banished = (s, i) => (s.banished || []).includes(i);
export const ghosts = (s) => s.players.map((_, i) => i).filter((i) => i !== s.turn && !s.players[i].sparks && !banished(s, i));

export function roll(s, rng) {
  need(s, 'shake');
  const next = { ...s, dice: throwDice(s, rng), pushedNow: false, invader: null, staked: false, chaos: null, potato: null, phase: 'choose' };
  if (possessed(s)) return next;   // the ghost's own roll
  // Ghosts won't touch a roll with the Chaos Die in it
  if (s.staked) return { ...next, chaos: pickOne(CHAOS, rng), players: s.players.map((p, i) => (i === s.turn ? { ...p, wildcard: true } : p)) };
  // A ghost may be about to snatch this roll. All keeps scares them off.
  const g = ghosts(next), turns = s.turns || 0;
  if (g.length && !clean(next) && turns - (s.lastInvaded ?? -INVADE_GAP) >= INVADE_GAP && rng() < INVADE) next.invader = g[Math.floor(rng() * g.length)];
  return next;
}
// All keeps, however many dice: take a spark back from the fire, or spray one ghost away.
export const clean = (s) => allKeep(s) && !possessed(s);
export const canSpray = (s) => s.phase === 'choose' && !s.chaos && !s.sprayed && clean(s) && ghosts(s).length > 0;
export function spray(s, ghost) {
  if (!canSpray(s) || !ghosts(s).includes(ghost)) throw new Error('No spray');
  return { ...s, sprayed: true, banished: [...(s.banished || []), ghost] };
}

// The ghost takes over: whatever was rolled no longer counts, and the ghost rolls instead.
export const invaded = (s) => s.phase === 'choose' && Number.isInteger(s.invader);
export function invade(s) {
  if (!invaded(s)) throw new Error('No ghost here');
  return {
    ...s, phase: 'invaded', hauntedBy: s.invader, invader: null, lastInvaded: s.turns || 0,
    players: s.players.map((p, i) => (i === s.invader ? { ...p, haunts: (p.haunts || 0) + 1 } : p)),
  };
}

// How many sparks the roll would give the ghost who's about to snatch it. Haunting it would throw their own rescue away,
// so then it's up to them: haunt as usual, or decline and let the roll stand (the player can't reroll it either).
export const tempted = (s) => (invaded(s) ? (leftOf(s) === s.invader ? outcome(s).left : 0) + (rightOf(s) === s.invader ? outcome(s).right : 0) : 0);
export function decline(s) {
  if (!tempted(s)) throw new Error('Nothing to gain');
  return { ...s, invader: null, lastInvaded: s.turns || 0, pushedNow: true };
}

// Everyone has one match a round (`pushed` once it's burnt). It buys one reroll.
export const canPush = (s) => s.phase === 'choose' && !allKeep(s) && !s.pushedNow && !possessed(s) && !invaded(s) && !s.players[s.turn].pushed;

// Reject the roll and shake again. The second result stands.
export function push(s, rng) {
  if (!canPush(s)) throw new Error('No push left');
  const dice = throwDice(s, rng), leaving = (d) => d.filter((f) => f !== 'keep').length, worse = leaving(dice) > leaving(s.dice) ? 1 : 0;
  return {
    ...s, dice, pushedNow: true,
    players: s.players.map((p, i) => (i === s.turn ? { ...p, pushed: true, pushes: (p.pushes || 0) + 1, worse: (p.worse || 0) + worse } : p)),
  };
}

// ---- the Chaos Die ----
// It joins in once everyone has had an ordinary turn, so nobody meets it on their very first roll.
export const chaosOpen = (s) => s.round > 1 || (s.turns || 0) >= s.players.length;
export const canStake = (s) => s.phase === 'shake' && !possessed(s) && !s.players[s.turn].wildcard && chaosOpen(s);
export function stake(s) { if (!canStake(s)) throw new Error('Not now'); return { ...s, staked: !s.staked }; }   // in, or back out again
const leaving = (s) => s.dice.filter((d) => d !== 'keep');
// Who could be handed the whole roll: anyone with a spark to spare
export const catchers = (s) => (s.chaos === 'potato' && leaving(s).length ? s.players.map((_, i) => i).filter((i) => i !== s.turn && s.players[i].sparks > 1) : []);
// Every spark a chaos roll moves, one at a time and in order, as [from, to]. It can take the roller's last spark but never anyone else's.
export function chaosMoves(s, to = s.potato) {
  const me = s.turn, held = s.players.map((p) => p.sparks), moves = [], out = leaving(s); let fire = s.fire;
  const move = (a, b) => { if (a === b) return; if (a === 'fire') { if (fire < 1) return; fire--; } else { if (held[a] <= (a === me ? 0 : 1)) return; held[a]--; } moves.push([a, b]); };
  const goes = (i, d) => (d === 'fire' ? 'fire' : d === 'left' ? leftOf(s, i) : rightOf(s, i));
  if (!out.length) for (let k = 0; k < (s.chaos === 'double' ? 2 : 1); k++) move('fire', me);
  if (s.chaos === 'double') for (const d of [...out, ...out]) move(me, goes(me, d));
  else if (s.chaos === 'reverse') for (const d of out) if (d === 'fire') move(me, 'fire'); else move(goes(me, d), me);
  else if (s.chaos === 'potato') { const who = Number.isInteger(to) ? to : me; for (const d of out) move(who, goes(who, d)); }
  else { for (const d of out) move(me, goes(me, d)); for (let k = 1; k < s.players.length; k++) move((me + k) % s.players.length, 'fire'); }
  return moves;
}
export function handOver(s, to) { if (!catchers(s).includes(to)) throw new Error("They can't take it"); return { ...s, potato: to }; }

export function outcome(s) {
  const count = (f) => s.dice.filter((d) => d === f).length;
  return {
    left: count('left'), right: count('right'), fire: count('fire'),
    steal: !s.sprayed && clean(s) && s.fire > 0 ? 1 : 0,
  };
}

// Accept the dice: sparks move, then either the round ends or the next player with sparks is up.
export function settle(s) {
  need(s, 'choose');
  if (s.chaos && s.potato === null && catchers(s).length) throw new Error('Who gets the potato?');
  const o = s.chaos ? { left: 0, right: 0, fire: 0, steal: 0 } : outcome(s), me = s.turn;
  const players = s.players.map((p) => ({ ...p }));
  players[me].sparks -= o.left + o.right + o.fire;
  players[me].sparks += o.steal; let singed = 0, mad = s.grudges; const wrong = possessed(s) ? s.hauntedBy : null;
  // A ghost's roll is the ghost's fault, wherever the sparks went. A spark that burned on arrival is nobody's.
  const give = (to, n) => { players[to].sparks += n; mad = rob(mad, me, wrong ?? to, n); };
  give(leftOf(s), o.left); give(rightOf(s), o.right); if (wrong !== null) mad = rob(mad, me, wrong, o.fire);
  players[me].burned += o.fire;
  players[me].stolen += o.steal;
  if (s.chaos) {
    const moves = chaosMoves(s); for (const [a, b] of moves) { if (a === 'fire') { singed--; players[me].stolen++; } else players[a].sparks--; if (b === 'fire') { singed++; players[a].burned++; } }
    // Whatever one player does to another with it is the roller's doing
    for (const [a, b] of moves) { if (b !== 'fire') players[b].sparks++; if (a !== 'fire') mad = a === me ? (b === 'fire' ? mad : rob(mad, me, b, 1)) : rob(mad, a, me, 1); }
  }
  // Kept for the headlines at the end: who came back, and who went out before anyone else this round
  players.forEach((p, i) => { if (p.sparks && !s.players[i].sparks) p.revived = (p.revived || 0) + 1; });
  const first = !players[me].sparks && !s.someoneOut; if (first) players[me].firsts = (players[me].firsts || 0) + 1;
  const next = { ...s, players, someoneOut: s.someoneOut || first, grudges: mad, fire: s.fire + o.fire - o.steal + singed, dice: null, chaos: null, potato: null, pushedNow: false, hauntedBy: null, invader: null, sprayed: false, turns: (s.turns || 0) + 1 };
  // Losing your last spark means blowing out your candle before the game goes on.
  const snuff = (n) => (players[me].sparks ? n : { ...n, phase: 'snuff', then: n.phase, out: me, ghosted: possessed(s) });
  if (alive(next) === 1) return snuff(finish(next));
  if (alive(next) === 2 && !players[me].sparks && s.players.length >= BIG) next.third = me;
  return snuff(pass(next));
}

export function snuffed(s) { need(s, 'snuff'); return { ...s, phase: s.then }; }

export function roared(s) { need(s, 'roar'); return { ...s, phase: 'pass', fuss: s.turns }; }

// Whoever loses the showdown still takes half the fire, rounded down.
export const half = (s) => Math.floor(s.fire / 2);
// At a big table so does whoever went out just before it, with a quarter.
export const quarter = (s) => Math.floor(s.fire / 4);

function finish(s) {
  const winner = s.players.findIndex((p) => p.sparks > 0);
  const m = worth(s), b = s.duel?.backed, second = s.duel ? s.duel.who.find((i) => i !== winner) : -1;
  const gains = s.players.map((_, i) => ({
    fire: i === winner ? s.fire * m : 0,
    half: i === second ? half(s) * m : 0,
    third: i === s.third && i !== winner && i !== second ? quarter(s) * m : 0,
    ghost: b?.ghost === i && s.duel.who[b.side] === winner ? BACKING * m : 0,
    bet: s.players[i].bet || 0, guess: s.players[i].guess || 0, brawl: s.players[i].brawl || 0,   // already in the score: only here so the round adds up
  }));
  return {
    ...s, phase: 'over', result: { winner, gains },
    players: s.players.map((p, i) => ({
      ...p, score: p.score + gains[i].fire + gains[i].half + gains[i].third + gains[i].ghost,
      wins: p.wins + (i === winner ? 1 : 0), called: p.called + (gains[i].ghost ? 1 : 0), misled: (p.misled || 0) + (b?.ghost === i && !gains[i].ghost ? 1 : 0),
    })),
  };
}

export function advance(s, rng = Math.random) {
  need(s, 'over');
  return s.round === s.rounds ? { ...s, phase: 'done' } : startRound(s, rng);
}

// Latecomers sit down between rounds, level with whoever is last. Not once the final round is over: there's nothing left to join.
export const roomFor = (s) => (last(s) ? 0 : MAX_PLAYERS - s.players.length);
export function sitDown(s, names) {
  need(s, 'over'); const low = Math.min(...s.players.map((p) => p.score));
  return { ...s, players: [...s.players, ...names.slice(0, roomFor(s)).map((name) => ({ ...fresh(name), score: low, late: s.round + 1 }))] };
}

export function champions(s) {
  const best = Math.max(...s.players.map((p) => p.score));
  return s.players.map((_, i) => i).filter((i) => s.players[i].score === best);
}
