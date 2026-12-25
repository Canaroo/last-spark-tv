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
export const MEDDLE = 0.4;   // how often a ghost barges into a clash, once a showdown at most
export const START = 3, MAX_DICE = 3, CALL_POINTS = 3, ROUNDS = 5;
export const MIN_PLAYERS = 3, MAX_PLAYERS = 8;

export function newNight(names, rounds = ROUNDS, rng = Math.random) {
  if (names.length < MIN_PLAYERS || names.length > MAX_PLAYERS) throw new Error('Needs 3 to 8 players');
  return startRound({
    rounds, round: 0, grudges: {},
    players: names.map((name) => ({ name, score: 0, wins: 0, burned: 0, stolen: 0, called: 0, haunts: 0, pushes: 0, worse: 0, firsts: 0, revived: 0 })),
  }, rng);
}

// Players sit in list order going to the left around the table. A new player starts each round.
function startRound(s, rng) {
  const n = s.players.length, last = worth({ ...s, round: s.round + 1 }) > 1;
  return {
    ...s, round: s.round + 1, fire: 0, phase: last ? 'final' : 'call', calls: s.players.map((_, i) => i),   // everyone backs themselves until they say otherwise
    turns: 0, roaring: false, roarAt: Math.round(n * 1.5) + Math.floor(rng() * n), invader: null, lastInvaded: -INVADE_GAP, banished: [], sprayed: false, wild: null, lastWild: 0, took: null, duel: null,
    turn: s.round % s.players.length, dice: null, aims: null, council: null, pushedNow: false, hauntedBy: null, result: null, someoneOut: false,
    players: s.players.map((p) => ({ ...p, sparks: START, pushed: false, owes: 0 })),
  };
}

// Gives a player sparks. Any they owe the fire (see council.js) burn on arrival. Changes `players`; returns how many burned.
export function gain(players, i, n) { const p = players[i], burned = Math.min(p.owes || 0, n); p.sparks += n - burned; if (burned) p.owes -= burned; return burned; }

// The neighbors a spark can go to. Anyone sprayed away is out for the round, so sparks skip over them.
const neighbor = (s, i, step) => { const n = s.players.length; let k = (i + step + n) % n; while (banished(s, k) && k !== i) k = (k + step + n) % n; return k; };
export const leftOf = (s, i = s.turn) => neighbor(s, i, 1);
export const rightOf = (s, i = s.turn) => neighbor(s, i, -1);
export const alive = (s) => s.players.filter((p) => p.sparks > 0).length;
// The last round counts double, unless it's the only one.
export const worth = (s) => (s.rounds > 1 && s.round === s.rounds ? 2 : 1);
// The first turn of a round is one die and the second is two, which makes going first fair.
export const diceCount = (s) => Math.min(MAX_DICE, s.players[s.turn].sparks, (s.turns ?? MAX_DICE) + 1);

function need(s, phase) { if (s.phase !== phase) throw new Error(`Expected ${phase}, was ${s.phase}`); }

// The last round is announced before anyone guesses.
export function opened(s) { need(s, 'final'); return { ...s, phase: 'call' }; }
export function call(s, who, pick) { need(s, 'call'); return { ...s, calls: s.calls.map((c, i) => (i === who ? pick : c)) }; }
export function light(s) { need(s, 'call'); return { ...s, phase: 'pass' }; }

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
  return { ...s, phase: 'pass', took: s.turns || 0 };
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
    swap: () => even(Math.abs(d)),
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
  for (const [from, to, n] of wildMoves(s)) { if (from === 'fire') fire -= n; else players[from].sparks -= n; const lost = to === 'fire' ? n : gain(players, to, n); fire += lost; if (from !== 'fire' && to !== 'fire') grudges = rob(grudges, from, to, n - lost); }
  players.forEach((p, i) => { if (p.sparks && !s.players[i].sparks) p.revived = (p.revived || 0) + 1; });
  return pass({ ...s, players, fire, grudges, wild: null, turns: (s.turns || 0) + 1 });
}
// Who cost whom how many sparks, all night. Keys are "loser-taker".
const rob = (g = {}, loser, taker, n) => (n && loser !== taker ? { ...g, [`${loser}-${taker}`]: (g[`${loser}-${taker}`] || 0) + n } : g);
export const grudges = (s) => Object.entries(s.grudges || {}).map(([k, n]) => { const [loser, taker] = k.split('-').map(Number); return { loser, taker, n }; }).sort((a, b) => b.n - a.n);

// The final two roll one die each. The higher takes the stake, which goes up by one every clash, ties included.
export function clash(s, rng) {
  need(s, 'showdown'); if (s.duel.roll) throw new Error('Already rolled');
  const next = { ...s, duel: { ...s.duel, roll: [0, 1].map(() => 1 + Math.floor(rng() * 6)), ghost: null, blame: null } };
  const g = s.players.map((_, i) => i).filter((i) => !s.players[i].sparks && !banished(s, i));
  if (g.length && !s.duel.meddled && clashResult(next) && rng() < MEDDLE) next.duel.ghost = pickOne(g, rng);
  return next;
}
export const barged = (s) => s.phase === 'showdown' && Number.isInteger(s.duel.ghost);
// The ghost picks one of the two numbers (0 or 1) to be rolled again.
export function meddle(s, k, rng) {
  if (!barged(s)) throw new Error('No ghost here');
  const g = s.duel.ghost, before = clashResult(s), roll = s.duel.roll.map((v, i) => (i === k ? 1 + Math.floor(rng() * 6) : v));
  const next = { ...s, players: s.players.map((p, i) => (i === g ? { ...p, haunts: (p.haunts || 0) + 1 } : p)), duel: { ...s.duel, roll, ghost: null, meddled: true } };
  const after = clashResult(next); if (after && after.winner !== before.winner) next.duel.blame = g;   // changed who won: that's a grudge
  return next;
}
export function clashResult(s) {
  const { who, roll, stake } = s.duel; if (roll[0] === roll[1]) return null;
  const w = roll[0] > roll[1] ? 0 : 1;
  return { winner: who[w], loser: who[1 - w], n: Math.min(stake, s.players[who[1 - w]].sparks) };
}
export function clashed(s) {
  need(s, 'showdown'); if (barged(s)) throw new Error('The ghost goes first');
  const c = clashResult(s), next = { ...s, duel: { ...s.duel, stake: s.duel.stake + 1, roll: null } };
  if (!c) return next;
  next.players = s.players.map((p, i) => ({ ...p, sparks: p.sparks - (i === c.loser ? c.n : 0) })); next.fire = s.fire + gain(next.players, c.winner, c.n);
  next.grudges = rob(s.grudges, c.loser, s.duel.blame ?? c.winner, c.n);
  return next.players[c.loser].sparks ? next : { ...finish(next), phase: 'snuff', then: 'over', out: c.loser, ghosted: false };
}
// The next player with sparks is up, and the fire may start to roar. With two left, they have it out.
function pass(s) {
  if (alive(s) === 2) return { ...s, phase: 'showdown', duel: { who: s.players.map((_, i) => i).filter((i) => s.players[i].sparks), stake: 1, roll: null } };
  const n = s.players.length; let t = leftOf(s);
  while (!s.players[t].sparks) t = (t + 1) % n;
  const roar = !s.roaring && s.turns >= (s.roarAt ?? 2 * n);
  return { ...s, turn: t, roaring: !!s.roaring || roar, phase: roar ? 'roar' : 'pass' };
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
  const next = { ...s, dice: throwDice(s, rng), aims: null, pushedNow: false, invader: null, phase: 'choose' };
  if (possessed(s)) return next;   // the ghost's own roll
  // A ghost may be about to snatch this roll. All keeps scares them off.
  const g = ghosts(next), turns = s.turns || 0;
  if (g.length && !clean(next) && turns - (s.lastInvaded ?? -INVADE_GAP) >= INVADE_GAP && rng() < INVADE) next.invader = g[Math.floor(rng() * g.length)];
  return next;
}
// All keeps, however many dice: take a spark back from the fire, or spray one ghost away.
export const clean = (s) => allKeep(s) && !possessed(s);
export const canSpray = (s) => s.phase === 'choose' && !s.sprayed && clean(s) && ghosts(s).length > 0;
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

// Everyone has one match a round (`pushed` once it's burnt). It buys a reroll, or the right to aim this roll's arrows at anyone.
export const canPush = (s) => s.phase === 'choose' && !allKeep(s) && !s.pushedNow && !possessed(s) && !invaded(s) && !s.players[s.turn].pushed;

const arrows = (s) => s.dice.filter((d) => d === 'left' || d === 'right').length;
// Anyone but yourself, and nobody who's been sprayed. A ghost will do nicely.
export const aimable = (s) => s.players.map((_, i) => i).filter((i) => i !== s.turn && !banished(s, i));
export const canAim = (s) => canPush(s) && arrows(s) > 0;
export const toAim = (s) => (s.aims ? arrows(s) - s.aims.length : 0);
// Throws one arrow's spark. The first throw burns the match, and from then on every arrow has to be aimed.
export function aim(s, to) {
  if (!(s.aims ? toAim(s) : canAim(s)) || !aimable(s).includes(to)) throw new Error('Nothing to aim');
  return { ...s, aims: [...(s.aims || []), to], pushedNow: true, players: s.players.map((p, i) => (i === s.turn ? { ...p, pushed: true } : p)) };
}

// Reject the roll and shake again. The second result stands.
export function push(s, rng) {
  if (!canPush(s)) throw new Error('No push left');
  const dice = throwDice(s, rng), leaving = (d) => d.filter((f) => f !== 'keep').length, worse = leaving(dice) > leaving(s.dice) ? 1 : 0;
  return {
    ...s, dice, pushedNow: true,
    players: s.players.map((p, i) => (i === s.turn ? { ...p, pushed: true, pushes: (p.pushes || 0) + 1, worse: (p.worse || 0) + worse } : p)),
  };
}

export function outcome(s) {
  const count = (f) => s.dice.filter((d) => d === f).length;
  return {
    left: s.aims ? 0 : count('left'), right: s.aims ? 0 : count('right'), fire: count('fire'),
    steal: !s.sprayed && clean(s) && s.fire > 0 ? 1 : 0,
  };
}

// Accept the dice: sparks move, then either the round ends or the next player with sparks is up.
export function settle(s) {
  need(s, 'choose'); if (toAim(s)) throw new Error('Still aiming');
  const o = outcome(s), me = s.turn, aims = s.aims || [];
  const players = s.players.map((p) => ({ ...p }));
  players[me].sparks -= o.left + o.right + o.fire + aims.length;
  let singed = gain(players, me, o.steal), mad = s.grudges; const wrong = possessed(s) ? s.hauntedBy : null;
  // A ghost's roll is the ghost's fault, wherever the sparks went. A spark that burned on arrival is nobody's.
  const give = (to, n) => { const b = gain(players, to, n); singed += b; mad = rob(mad, me, wrong ?? to, wrong === null ? n - b : n); };
  give(leftOf(s), o.left); give(rightOf(s), o.right); for (const to of aims) give(to, 1); if (wrong !== null) mad = rob(mad, me, wrong, o.fire);
  players[me].burned += o.fire;
  players[me].stolen += o.steal;
  // Kept for the headlines at the end: who came back, and who went out before anyone else this round
  players.forEach((p, i) => { if (p.sparks && !s.players[i].sparks) p.revived = (p.revived || 0) + 1; });
  const first = !players[me].sparks && !s.someoneOut; if (first) players[me].firsts = (players[me].firsts || 0) + 1;
  if (!players[me].sparks) players[me].owes = 0;   // out of sparks, out of debt
  const next = { ...s, players, someoneOut: s.someoneOut || first, grudges: mad, fire: s.fire + o.fire - o.steal + singed, dice: null, aims: null, pushedNow: false, hauntedBy: null, invader: null, sprayed: false, turns: (s.turns || 0) + 1 };
  // Losing your last spark means blowing out your candle before the game goes on.
  const snuff = (n) => (players[me].sparks ? n : { ...n, phase: 'snuff', then: n.phase, out: me, ghosted: possessed(s) });
  if (alive(next) === 1) return snuff(finish(next));
  return snuff(pass(next));
}

export function snuffed(s) { need(s, 'snuff'); return { ...s, phase: s.then }; }

export function roared(s) { need(s, 'roar'); return { ...s, phase: 'pass' }; }

function finish(s) {
  const winner = s.players.findIndex((p) => p.sparks > 0);
  const m = worth(s);
  const gains = s.players.map((_, i) => ({
    fire: i === winner ? s.fire * m : 0,
    call: s.calls[i] === winner ? CALL_POINTS * m : 0,
  }));
  return {
    ...s, phase: 'over', result: { winner, gains },
    players: s.players.map((p, i) => ({
      ...p, score: p.score + gains[i].fire + gains[i].call,
      wins: p.wins + (i === winner ? 1 : 0), called: p.called + (gains[i].call ? 1 : 0),
    })),
  };
}

export function advance(s, rng = Math.random) {
  need(s, 'over');
  return s.round === s.rounds ? { ...s, phase: 'done' } : startRound(s, rng);
}

export function champions(s) {
  const best = Math.max(...s.players.map((p) => p.score));
  return s.players.map((_, i) => i).filter((i) => s.players[i].score === best);
}
