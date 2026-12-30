# Playtest log

## Night one on a real TV (0.3.0, fixed in 0.4.0)

| What players said | Likely cause | What changed |
| --- | --- | --- |
| Text cut off at the bottom | TV picture shorter than expected, or edges cropped | Every TV panel shrinks until its words fit; "Edges cut off?" button on the first screen and in the menu |
| Words invisible, marshmallows black | A browser's dark mode repainting the page | Both pages refuse dark mode; a warning if a browser does it anyway |
| Marshmallows only hit people | They always aimed at the current player | About half go in the fire |
| One match per round wasn't clear | The round had no visible start | A card opens every round; phones always show what's left |
| Scores vanished too fast | One phone could move everyone on | Everyone presses Ready; after 30 seconds the rest can go without a sleeper |
| Couldn't shake to roll | iPhone permission refused, or threshold too high | Gentler shake, "Now stop!" cue, a shake test before the game, plain help, Roll button always there |
| Chaos Die confusing | Offered on turn one; no reason given when it couldn't act | Joins after one full lap; all four results on the TV; says why and what happens instead |
| Blowing out didn't work | Threshold too high | About a third of the loudness, a bit over half the time, and a meter |
| Wild cubes spun by themselves | An 8 second timer | Timer removed; "why you" on screen |
| Who's winning overall? | Totals only between rounds | Total points strip on every play screen |
| Ghost spray unclear | Only the sprayer saw it | Explained on the TV and on every phone, including the ghost's |
| The fire's purpose | Called "Win 6 pts" | It's the jackpot everywhere |

## The big review (0.5.0, repairs in 0.5.1)

Two games played at human speed by simulated phones: 4 players took 20 minutes for 3 rounds, 7 players about 22 minutes for 2.

| Found | What changed |
| --- | --- |
| "Leave the game" froze the table on that player's turn, and in duels | Leaving counts as asleep at once: others play on, duels are called off |
| Swiping during "Strike your ONLY match?" sent the spark anyway | No swiping while it asks |
| The phone still said "Swipe" after the sparks had gone | It says who got what |
| Phones held sideways cut off the buttons | "Turn me upright!" |
| "Roaring" and "x2" covered the top player's sparks | They moved to the right, next to the sound button |
| The fire's +1 floated in the sky | It sits on the jackpot |
| "20 or more" on a 20-sided die | "a 20" |
| The lobby promised half the real time | Measured times |

## Clear phones and TV (0.6.0)

| Found in the review | What changed |
| --- | --- |
| Players looked for themselves after every turn, because the ring spun | Everybody keeps the same chair; the light moves |
| Phones named a side ("left") while the TV showed names | Your own dice are on your phone, beside the mask of whoever gets them |
| Things happened to people without them noticing | "What just happened to you" pops up on that phone alone |
| Seven pages of rules before the first roll | Four. Match, Chaos Die, wild turns, duels and the Council teach themselves when they turn up |
| "Owes" was explained nowhere and rarely happened | Gone. A lost Council fight burns down to the last spark |
| Jokes were bigger than the news | The news is the headline |
| Swelling masks hid the jackpot, and the barging ghost hid the die | They keep clear, and `tests/tv.mjs clear` checks it |
