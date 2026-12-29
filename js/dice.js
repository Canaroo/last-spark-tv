// What every die can do, in plain words, for the players' phones. The phone shows these before anyone has to choose.
export const PLAIN = [['keep', 'Spark', 'you keep it.'], ['left', 'Arrow', 'it goes to that neighbor.'], ['fire', 'Flame', 'it burns. When the fire roars, 3 sides burn, not 1.']];
export const CHAOS = {
  double: { name: 'Double', shout: 'Double trouble!', you: 'your whole roll counts twice.', they: (n) => `${n}'s whole roll counts twice.` },
  reverse: { name: 'Reverse', shout: 'Reverse!', you: 'your arrows take instead of give.', they: (n) => `${n}'s arrows take instead of give.` },
  potato: { name: 'Hot potato', shout: 'Hot potato!', you: 'someone else pays for your roll.', they: (n) => `Someone else pays for ${n}'s roll.` },
  mercy: { name: 'No mercy', shout: 'No mercy!', you: 'everyone else burns 1.', they: (n) => `Everyone but ${n} burns 1. Never your last.` },
};
export const WILD = {
  steal: ['Steal 2', 'one player takes 2 from another.'], give: ['Give 2', 'one player hands 2 over.'], swap: ['Swap all', 'two players trade every spark.'],
  burn: ['Burn 2', 'someone loses 2 to the fire.'], split: ['Even up', 'two players share theirs equally.'], raid: ['Raid the fire', 'two players grab 2 each.'],
};
const cap = (t) => t[0].toUpperCase() + t.slice(1);
export const meaning = (k, n) => (n ? CHAOS[k].they(n) : cap(CHAOS[k].you));
