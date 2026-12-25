// Last Spark rules: pure functions, no DOM, no timers. State is plain JSON so it can be saved.
export const FACES = ['left', 'fire', 'right', 'keep', 'keep', 'keep'];
export const START = 3, MAX_DICE = 3, CALL_POINTS = 3, ROUNDS = 5;
export const MIN_PLAYERS = 3, MAX_PLAYERS = 8;

export function newNight(names, rounds = ROUNDS) {
  if (names.length < MIN_PLAYERS || names.length > MAX_PLAYERS) throw new Error('Needs 3 to 8 players');
  return startRound({
    rounds, round: 0,
    players: names.map((name) => ({ name, score: 0, wins: 0, burned: 0, stolen: 0, called: 0, haunts: 0 })),
  });
}

// Players sit in list order going to the left around the table. A new player starts each round.
function startRound(s) {
  return {
    ...s, round: s.round + 1, fire: 0, phase: 'call', calls: s.players.map(() => null),
    turn: s.round % s.players.length, dice: null, pushedNow: false, hauntedBy: null, result: null,
    players: s.players.map((p) => ({ ...p, sparks: START, pushed: false, haunted: false })),
  };
}

export const leftOf = (s, i = s.turn) => (i + 1) % s.players.length;
export const rightOf = (s, i = s.turn) => (i + s.players.length - 1) % s.players.length;
export const alive = (s) => s.players.filter((p) => p.sparks > 0).length;
export const worth = (s) => (s.round === s.rounds ? 2 : 1);
export const diceCount = (s) => Math.min(MAX_DICE, s.players[s.turn].sparks);

function need(s, phase) { if (s.phase !== phase) throw new Error(`Expected ${phase}, was ${s.phase}`); }

export function call(s, who, pick) {
  need(s, 'call');
  const calls = s.calls.map((c, i) => (i === who ? pick : c));
  return { ...s, calls, phase: calls.includes(null) ? 'call' : 'pass' };
}

export function take(s) { need(s, 'pass'); return { ...s, phase: 'shake' }; }

const throwDice = (n, rng) => Array.from({ length: n }, () => FACES[Math.floor(rng() * 6)]);

export function roll(s, rng) {
  need(s, 'shake');
  return { ...s, dice: throwDice(diceCount(s), rng), pushedNow: false, hauntedBy: null, phase: 'choose' };
}

export const canPush = (s) => s.phase === 'choose' && !s.pushedNow && !s.players[s.turn].pushed;

// Reject the roll and shake again. The second result stands.
export function push(s, rng) {
  if (!canPush(s)) throw new Error('No push left');
  return {
    ...s, dice: throwDice(diceCount(s), rng), pushedNow: true,
    players: s.players.map((p, i) => (i === s.turn ? { ...p, pushed: true } : p)),
  };
}

// Players with no sparks are ghosts. Each may force one reroll a round, one haunting per turn.
export const ghosts = (s) => (s.phase !== 'choose' || Number.isInteger(s.hauntedBy) ? []
  : s.players.map((_, i) => i).filter((i) => i !== s.turn && !s.players[i].sparks && !s.players[i].haunted));

export function haunt(s, ghost, rng) {
  if (!ghosts(s).includes(ghost)) throw new Error('That ghost cannot haunt now');
  return {
    ...s, dice: throwDice(diceCount(s), rng), pushedNow: false, hauntedBy: ghost,
    players: s.players.map((p, i) => (i === ghost ? { ...p, haunted: true, haunts: (p.haunts || 0) + 1 } : p)),
  };
}

export function outcome(s) {
  const count = (f) => s.dice.filter((d) => d === f).length;
  return {
    left: count('left'), right: count('right'), fire: count('fire'),
    steal: s.pushedNow && s.fire > 0 && count('keep') === s.dice.length ? 1 : 0,
  };
}

// Accept the dice: sparks move, then either the round ends or the next player with sparks is up.
export function settle(s) {
  need(s, 'choose');
  const o = outcome(s), me = s.turn;
  const players = s.players.map((p) => ({ ...p }));
  players[me].sparks += o.steal - o.left - o.right - o.fire;
  players[me].burned += o.fire;
  players[me].stolen += o.steal;
  players[leftOf(s)].sparks += o.left;
  players[rightOf(s)].sparks += o.right;
  const next = { ...s, players, fire: s.fire + o.fire - o.steal, dice: null, pushedNow: false, hauntedBy: null };
  // Losing your last spark means blowing out your candle before the game goes on.
  const snuff = (n) => (players[me].sparks ? n : { ...n, phase: 'snuff', then: n.phase, out: me });
  if (alive(next) === 1) return snuff(finish(next));
  let t = leftOf(next, me);
  while (!players[t].sparks) t = (t + 1) % players.length;
  return snuff({ ...next, turn: t, phase: 'pass' });
}

export function snuffed(s) { need(s, 'snuff'); return { ...s, phase: s.then }; }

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

export function advance(s) {
  need(s, 'over');
  return s.round === s.rounds ? { ...s, phase: 'done' } : startRound(s);
}

export function champions(s) {
  const best = Math.max(...s.players.map((p) => p.score));
  return s.players.map((_, i) => i).filter((i) => s.players[i].score === best);
}
