# Last Spark next to other family games

December 2026, written about version 0.20.0.

**Decided for 0.21.0:** second place gets half the fire (the final round still counts double), and the rules are read out
before round one. **Turned down:** shouting "Last spark!", bringing features in by round, and an earlier roar.

## The short version

Last Spark already has what its closest relatives lack: choices, comebacks and a big finish. Its weak spots are
**scoring, waiting and the number of things to learn**, not a shortage of chaos. Four changes would help, in this order:

1. **Second place gets half the fire, and the final round stops counting double.**
2. **Shout "Last spark!"** when someone drops to one.
3. **Bring features in round by round** instead of all at once.
4. **Make the fire roar half a lap sooner.**

## How this was done

- **Other games:** I read these in full: the Left Center Right study, Mattel's UNO No Mercy rules, reviews of Flip 7,
  Diamant and Incan Gold, and the article on waiting. Qwixx, Zombie Dice, King of Tokyo, Mario Party and Exploding
  Kittens come from search summaries only.
- **Our game:** 2,500 simulated games per table size on the real rules, and 5,000 to 9,000 for the seat checks.
- **Minutes are estimates.** I assumed a time for each step (6 seconds to pass the phone, for example). Trust the
  comparisons more than the totals. For 8 players my estimate is 42 minutes and the home screen says about 25, so
  one real game needs timing.
- Simulated players use simple habits. They can't tell us what people find funny.

## What the other games do well

| Game | What makes it work | Where it falls short | What it means for us |
|---|---|---|---|
| **Left Center Right** | Learned in a minute. Being out of chips doesn't put you out. | [No decisions at all](https://arxiv.org/html/2407.05069v1). | We kept the comeback and added choices. Keep the simplicity. |
| **UNO Show 'Em No Mercy** | Big, mean, obvious swings: [stacked penalties and hand swaps](https://service.mattel.com/instruction_sheets/HVW18-Eng.pdf). Everyone watches for a missed "UNO!" | 25 cards and you're out. One buyer found it [too fast for younger players](https://www.staples.com/ptd/review/24621134). | The Chaos Die covers the swings. The shout is worth borrowing. |
| **Flip 7** (2025 [Spiel des Jahres finalist](https://www.spiel-des-jahres.de/en/?p=31102)) | One question, "one more card?", and just [three action cards](https://www.meeplemountain.com/reviews/flip-7). Anyone who doesn't bust scores, every round. | Almost entirely chance. | Few special things, and points for more than one person. |
| **Incan Gold / Diamant** | [Everyone decides stay or leave together](https://opinionatedgamers.com/2011/11/22/incan-gold-review/). Reviewers found it [as fast with eight players as with three](https://www.shutupandsitdown.com/review-diamant/), and full of table talk. | Not much strategy. | Nobody waits. This is our biggest gap. |
| **Qwixx** | [Everyone takes part in every roll](https://www.lib.uidaho.edu/games/items/games_0142.html). | Quieter, less social. | Give people a job on other players' turns. |
| **Zombie Dice** | [About 10 minutes](https://www.tabletopgaming.co.uk/?p=508), easy to teach. | Some reviewers see almost no decisions. | Short games forgive a lot of luck. |
| **King of Tokyo** | Loud dice fights, about 30 minutes. | [Being knocked out is a common complaint](https://boardgamereview.co.uk/game-reviews/king-of-tokyo-2nd-edition-review/). | Our ghosts already address this. |
| **Mario Party** | Wild reversals. | Players resent [a late bonus deciding the game](https://robotsoverdinosaurs.net/?p=152802). | A warning about our double-points final round. |

Two ideas run through all of it:

- **The people are the entertainment.** Exploding Kittens' co-creator calls their games
  [toolsets "so that you are entertained by your family"](https://www.bnnbloomberg.ca/exploding-kittens-founder-on-his-board-game-philosophy-1.1987506).
- **Waiting is fine if you have something at stake.** One designer separates
  ["plan time" from "dead time"](https://www.gamedeveloper.com/design/down-time-vs-dead-time-in-sequential-games). Only the second one is boring.

## What Last Spark already gets right

- **More choice than Left Center Right:** the match, the Chaos Die, the all-sparks choice and the vote.
- **Shorter rounds:** a 5-player round takes about 17 rolls. Left Center Right takes about 40
  (a [published study](https://arxiv.org/html/2407.05069v2) says 50 turns, counting players with no chips, and my simulation agrees).
- **Real comebacks:** with 5 players, 29% of round winners had been a ghost earlier in that round.
- **Fair seats:** every seat wins within about 3% of its fair share. In three-player Left Center Right the best seat
  wins 36.5% of games and the worst 30.7%.
- **A peak at the end:** every round finishes on a showdown.

## The gaps

### 1. The last round decides nearly everything, and many people score nothing

Only the round winner scores, and the last round counts double.

| | 4 players, 5 rounds | 6 players, 3 rounds | 8 players, 3 rounds |
|---|---|---|---|
| Last round's winner is the champion | 76% | 94% | 95% |
| Players who finish on 0 points | 0.9 | 3.5 | 5.4 |

With eight players, the first two rounds barely matter, and five or six people go home with nothing.

### 2. Long waits with nothing to do

| | 4 players | 6 players | 8 players |
|---|---|---|---|
| Typical wait between your turns (estimate) | 1 min | 1 min 45 s | 2 min 30 s |

Ghosts can haunt, but with 8 players there are only about two hauntings a round for the whole table.

### 3. A lot to learn in the first round

There are 11 first-time cards. A new player can meet the match, Chaos Die, ghosts, spraying, wild turns and the
showdown within minutes. Each is simple. Together they aren't "easy to remember".

## What I would change

### 1. Second place gets half the fire; no double final round

- **Rule on screen:** "Winner takes the fire. Runner-up gets half."
- **Why:** reaching the final two now always pays, and every round counts the same. The showdown itself stays even.

| 8 players, 3 rounds | Today | Changed |
|---|---|---|
| Last round's winner is the champion | 95% | 49% |
| Leader still gets overtaken in the last round | 79% | 32% |
| Players who finish on 0 points | 5.4 | 3.4 |
| Games that end in a tie | 2% | 12% |

- **What the others do:** in Flip 7 and Diamant several people can score each round, and neither doubles the last one.
- **The case against:** one Incan Gold reviewer says kids love it because one lucky round can put them back in the game.
  Doubling does that too. But our prize already varies a lot, and the leader would still be caught about a third of the time.
- **Trade-offs:** the final round loses its "double points" drama, and ties for champion become more common at big tables.
- **Middle option:** keep the double and add only the runner-up prize. Fewer people finish on 0 (3.4), but the last
  round still decides 90% of 8-player games.

### 2. Shout "Last spark!"

- **Rule:** when you drop to one spark, shout "Last spark!" If someone else shouts it first, you lose your match.
- **Why:** it's UNO's best habit, and it's the name of the game. Everyone has a reason to watch every roll.
- **How often:** about 3 times a round with 4 players and 9 with 8 players.
- **On the phone:** a "Caught!" button that lasts until the next player rolls, the same cut-off UNO uses. The table
  settles any argument.
- **Risk:** at big tables it may come up too often. Someone who has already used their match has nothing to lose.

### 3. Bring features in round by round

- **Round 1:** dice, match and ghosts. **Round 2:** wild turns and the Chaos Die. **Final round:** the Council.
- **Why:** no new rules, less to take in at once, and each round feels bigger than the last. This also gives the
  final round something special if the double goes.
- **Trade-off:** regular players may want everything from the start, so add an "All in" switch. One-round games would
  have everything on. I haven't simulated this one.

### 4. The fire roars half a lap sooner

- **Why:** games run roughly 5 to 10% shorter, and seats stay fair (within 5%).
- **Don't go further:** halving the wait saved more time, but with 8 players seats then ranged from 12% below to 12%
  above their fair share.

### One to think about: point instead of voting in secret

- **Rule:** at the Council, the phone counts "3, 2, 1, point!" and everyone points at once.
- **Why:** one Incan Gold fan swapped the cards for hand signals on a count of three, and says it keeps everyone focused
  and the game moving. It would also save passing the phone to every voter.
- **Trade-off:** you'd lose the secret slips and the slow reveal, which you asked for and which work well. I'd only try
  it if the Council drags with six or more.

## What I would leave out

- **More Chaos Die sides, dice or special events.** Flip 7 shows three is plenty.
- **Being knocked out for good.** It's a common complaint about King of Tokyo.
- **Betting on rolls.** You already removed the opening vote, and it would slow every turn.
- **Hidden cards or a second phone.** Both lose the pick-up-and-play feel.

## What only a real game can tell us

1. How long does a game really take?
2. When do people look away or pick up their own phone?
3. Which rule does someone have to ask about twice?
4. What makes the whole table shout?
