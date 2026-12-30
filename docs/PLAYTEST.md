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

## Nobody waits (0.7.0)

Measured in 0.5.0: a phone had something to press 12 to 29% of the time, and the longest wait was over four minutes.

| Found | What changed |
| --- | --- |
| Nothing to do on somebody else's roll | **Call the roll:** guess "Burns" or "Safe" until the dice land. Three right in a round score a point |
| The last round decided 82 to 90% of games with 5 or more players | It isn't doubled there any more. Its winner now wins 45 to 50% of games, and the leader going in holds on about 60% of the time |
| At 8 players somebody often finished on 0 | Third place scores a quarter of the fire (5 or more players) |
| Only two people ever duel | **Everybody duels** once, in the last round, ghosts too: Trapdoor or Draw! for the whole table |
| Late arrivals sat out the whole game | They join at the next round, level with last place. The rules are on their phone while they wait |
| A reloaded phone had to press Join again | It walks back to its seat by itself |
| Anyone could end the Council's argument | It takes half the table |
| Every heist, wild turn and candle took as long the tenth time as the first | Full show the first time in a game, about 40% shorter after that |
| Swapping 2 sparks for 1 | Not worth a wild turn. A swap has to move at least 2 |

**Why guessing scores only once a round.** Simulated, 2,000 games a row. "Never guesses" is how often somebody who ignores guessing still wins.

| Players | A point for every 3 right | At most one a round (built) | Fair share |
| --- | --- | --- | --- |
| 4 | 8% | 14% | 25% |
| 6 | 5% | 13% | 17% |
| 8 | 3% | 11% | 13% |

The prize for beating everybody is 2 points at small tables (4 once doubled) and 3 at big ones: about a third of a jackpot.

## Guessing, in plain words (0.7.1)

"I chose Safe and they passed. Is it not safe anymore?" The buttons said Burns and Safe, and Safe sounded like the roller
loses nothing. They now ask the real question: **Will they roll a flame?** Flame / No flame, with a crossed-out flame in
place of the yellow spark. "Passing doesn't count." sits underneath, and each phone's first guess gets an example instead:
Pass, pass, keep? That's "No flame". The rule itself hasn't changed.

## The big finish (0.8.0)

| Found in the review | What changed |
| --- | --- |
| The ending was the weakest screen: small text on an empty page | Awards come one at a time, last place first, filling the TV. Then the winner, a crown and paper confetti, at sunrise |
| Your award was only on the TV | It lands on your phone as a poster the moment the TV reads it out, never before, and stays there to screenshot |
| The story had a setting but no arc | The night passes: dusk in round one, midnight in between, dawn in the last round |
| One person could skip everybody's awards | "Next" skips one card, and never in the first second and a half |
| A tie for first gave one winner an award and teased the rest | Everyone tied for first gets a champion's award, and no two players get the same line |

Each card is up for about 4 seconds, so the ceremony takes about 25 seconds at 3 players and 45 at 8.
The three skies come from `tools/assets.py` (`python3 tools/assets.py scene`).

## Readable at every hour (0.8.1)

Every TV screen measured at dusk, midnight and dawn (`node tests/tv.mjs skies dusk|night|dawn`): words need 4.5 to 1 against what's behind them, labels 3 to 1 around their edge.

| Found | What changed |
| --- | --- |
| Words passed at all three hours, but the yellow jackpot sat right on the yellow sun | The sun moved left, away from the fire, and yellow labels got a dark outline |
| Matches nearly vanished against the sky and mountains | Each match sits on a scrap of white paper above the spark number |
| With five players, a match touched the round counter | Small tables sit slightly lower |
| Ghosts and the +1 / -3 badges had soft white edges on a pale morning sky | Both have a dark rim |
