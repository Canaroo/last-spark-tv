// The short jokes said during play. Each pool is dealt like a deck: no line comes back until the rest have had a go.
// They only ever sit under a plain instruction or result, never in place of one. Pure words, no DOM.
export const QUIPS = {
  // Someone else is getting your sparks (one or several, so no "it" or "them" for the sparks)
  give: ["They won't say thanks.", 'So generous. So forced.', 'Consider it a bribe.', "They didn't earn that.", "You'll want that back.", 'Smile like you meant it.', 'They already look smug.', 'Friendship is expensive.', 'Remember this moment.', 'Good deed. Terrible idea.'],
  burn: ['The fire says yum.', 'Smells expensive.', 'Gone, but toasty.', 'The fire remains hungry.', 'Nice glow, though.', 'Warm hands, empty pockets.', 'Marshmallow, anyone?', 'The fire likes you.', 'Up in smoke. Literally.', 'At least somebody ate.'],
  // Headlines once everything has been sent: five words at most
  off: ['Well, that happened.', 'No refunds.', 'And... gone.', 'Moving on. Bitterly.', 'Everyone saw that.', 'Deep breaths.', "That's showbiz.", "Don't make it weird.", 'Ouch. Anyway.', 'Pass the phone. And blame.'],
  safe: ["Enjoy it. It won't last.", 'Suspicious.', 'Everyone hates this.', 'Act humble.', 'Somebody check those dice.', 'Smugness is free.', 'Skill? No. But nice.', 'Try not to gloat.'],
  rob: ['Now for some light crime.', 'The fire looks rich.', 'And the fire left its door open.', "The fire won't miss one.", 'Sticky fingers ready?', 'Time to steal from a fire.'],
  ghost: ['Now go haunt someone.', "Go be everyone's problem.", 'Revenge is free.', 'Float around. Be annoying.', 'That sheet suits you.', 'Hold a grudge. Hold several.', 'Rattle something.', 'Make them regret it.'],
};
// Deals one line. `used` is what each pool has already said; returns { line, used }.
export function quip(pool, used = {}, rng = Math.random) {
  const all = QUIPS[pool].map((_, k) => k), said = used[pool] || [];
  let free = all.filter((k) => !said.includes(k)), kept = said;
  if (!free.length) { kept = said.slice(-1); free = all.filter((k) => !kept.includes(k)); }
  const k = free[Math.floor(rng() * free.length)];
  return { line: QUIPS[pool][k], used: { ...used, [pool]: [...kept, k] } };
}
