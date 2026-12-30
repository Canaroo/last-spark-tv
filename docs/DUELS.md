# Duels: the plan

**Built, in version 0.5.0.** Rules in `js/bouts.js`, games in `js/games.js`, the TV side in `js/stage.js`, the phone side in `js/duelpad.js`.

Status: waiting for your decision. Nothing is built yet.

## The short version

- **Once a round**, on somebody's turn in the second lap, the fire demands a duel.
- **That player picks who to fight**, instead of rolling dice.
- **A random mini game** settles it. Everyone else, ghosts included, bets on the winner.
- **The winner takes 2 sparks from the loser.** Nobody can lose their last spark.
- **A correct bet scores 1 point.** A wrong bet earns public shame.
- **Six games**: your four, plus two I'd add.

## 1. What starts a duel

**My pick: one duel a round, on its own, at a surprise moment in the second lap.**

I simulated 2,500 five-round games at each table size, with players who play simply.

| Players | Rounds with a wild turn | Rounds that reach a second lap |
| --- | --- | --- |
| 3 | 79% | 96% |
| 4 | 77% | 100% |
| 5 | 75% | 100% |
| 6 | 70% | 100% |
| 8 | 69% | 100% |

| Option | For | Against |
| --- | --- | --- |
| **Own event, once a round (my pick)** | Nearly every round has one. Everyone learns to expect it. Wild turns stay as they are. | One more thing to learn |
| An option during a wild turn | Nothing new to trigger | About one round in four has none, and it uses up turns people already like |
| A 7th wild cube action | Fits "who does what to whom" | Under one a game. Too rare for six games' worth of fun |
| Decide the showdown with a duel | Big finish | The 20-sided die is quick, and luck gives everyone a chance. I'd leave it alone |

**Why the player picks their opponent:** it starts arguments. Each name shows its history, such as "Took 3 sparks from you",
which the game already keeps count of. Begging, threats and alliances follow.

**When it won't happen:** in the first lap, once only two are lit (that's the showdown), straight after a Council or
wild turn, or against someone whose phone is asleep.

## 2. What's at stake

**My pick: the winner takes 2 sparks from the loser, but never their last one.** If the loser can't cover it, the fire
pays the difference, as long as it has sparks.

- **The loser really loses something**, so it matters. But being bad at a mini game never knocks anyone out.
- **Someone on their last spark can fight with nothing to lose.** A good comeback story.
- **It doesn't upset the game.** In the same simulation with 4 or more players, rounds stayed the same length (within
  a third of a turn) and the jackpot changed by less than half a spark. With 3 players, rounds ran about half a turn shorter.

I'd avoid paying the winner in points. Points come from winning the jackpot, and a duel prize would make that matter less.

**Bets:** 1 point if you're right, 2 in the final round. Bets are secret until everyone has picked.

**Shame for picking wrong:** a sad trombone made from a paper tube, your mask sobs on the TV, and you wear a paper
**"WRONG" hat** until your next turn. The Host has opinions.

## 3. How every duel runs (about 60 to 90 seconds)

| Step | On the TV | Duelists' phones | Everyone else's phones |
| --- | --- | --- | --- |
| 1. The challenge | "The fire wants a duel! Dad, pick someone." | Dad picks from the lit players | "Beg, or volunteer someone else." |
| 2. The game | Name, one-line goal, a short looping demo | The same goal, and **Practice** | The same goal |
| 3. Practice and bets | Both practising, live, and who's still to bet | Practise as long as you like, then **I'm ready** | Watch, then **bet** |
| 4. Go | 3, 2, 1. Bets revealed: masks line up behind their pick | Play | Cheer, boo, throw marshmallows |
| 5. Result | Winner, sparks moving one by one, bets paid, shame handed out | "You won! +2 sparks" | "Called it! +1 point" or the hat |

- Bettors watch the practice, so a terrible practice run changes the odds. So does pretending to be terrible.
- It starts only when **both duelists are ready and every bet is in**. After 30 seconds, the others can go on without a missing bettor.
- If a duelist's phone drops out for 10 seconds, the duel is off, nobody loses anything, and bets are returned.
- Every game uses **taps and drags only**. No shaking and no microphone, so nobody is left out.
- Games are dealt like cards: no repeats until all six have been played.

## 4. The games

### 1. Flap or Flop (your flappy bird)
> **Tap to flap. Last one flying wins.**

Your masks, with paper wings, dodge burnt logs and toasting forks. Both fly the same course. The gaps tighten, so it's over within about 40 seconds.

**One change:** each player flies on **their own phone**, and the TV shows both together about half a second behind.
A tap takes a moment to reach the TV, and TVs add their own delay. Flying by watching the TV would feel broken.

### 2. Snip! (your bomb)
> **Take turns cutting a wire. Don't go boom.**

A ridiculous bomb: an alarm clock, a rubber duck and far too much tape. Of four wires, 2 explode, 1 stops the bomb and wins, and 1 does nothing.
Exploding means confetti, soot, and a duck that lands on the loser's head.

**One change:** before it starts, each phone secretly shows **one wire that explodes**, a different one for each player.
- **It makes it fair.** With no clues, whoever cuts first wins only 42% of the time. With clues, it's exactly 50/50.
- **It lets people lie.** "Trust me, cut the red one."

You get 10 seconds a turn. Dither, and your sweaty hand cuts one for you. Wires differ by color **and** pattern.

### 3. Trapdoor (your vanishing panels)
> **Grab a tile before time's up. Last to fall wins.**

| Turn | Tiles | How many break |
| --- | --- | --- |
| 1 | 9 | 3 |
| 2 | 6 | 3 |
| 3 | 3 | 2 |

You get 5 seconds, one player per tile, and your first tap locks it. No pick means the game picks for you. Tiles then break one at a time with a horrible pause
between each. If you both fall, whoever fell last wins. By turn 3 somebody must fall, so it always ends.

**One change:** tiles show **cracks**. More cracks, more likely to break, but never certain. If every tile were the same, there'd be no
reason to race. Now you'll both want the same one.

### 4. Marshmallow Shove (your shuffleboard)
> **Three marshmallows each. Closest to the middle scores most.**

Slide to aim, pull the plunger back, let go. Marshmallows squash, bounce, roll and knock each other about on the TV. You take turns, and the player who was challenged throws last.

- **Scoring:** rings worth 3, 2 and 1, counted once everything stops. On a tie, the closest marshmallow wins.
- **Telling them apart:** one side is pink with stripes, the other plain mint, each with its owner's mask on top.

### 5. Golden Brown (new)
> **Hold to toast. Let go before it burns.**

Both hold a finger on the phone to toast a marshmallow. It turns gold, then brown, then bursts into flames at a moment nobody knows. **The longest toast that doesn't burn wins.**
Nobody sees when the other let go until the reveal. If both burn, toast again.

**Why add it:** it's pure nerve, it's over in 15 seconds, and it's the most campfire thing possible.

### 6. Draw! (new)
> **Tap when it says NOW. Too early loses.**

Best of three. The fire tries to trick you first: "NOT YET", "COW", "NOPE", "NO". Tap on a cow and you lose that go.

**Why add it:** ten seconds, no skill to learn, and the whole room yells. Each phone times its own player, so a slow connection doesn't matter.

### Ideas I left out
- **Hold still while everyone distracts you:** needs motion sensors, which some phones refused last time.
- **Tapping as fast as you can:** the same person wins every time.
- **Trivia:** wrong mood, and it runs out.

## 5. Making sure people understand it

- One page is added to the rules before the game: "Once a round, two of you will duel."
- The first duel of the night gets a short card on what's at stake. After that, one line on the TV every time: "Winner takes 2 sparks from the loser."
- Every game's goal is one or two short sentences, as quoted above, on the TV and on every phone.
- **A "Try the duels" button in the lobby**, so you can play any of them without starting a game.
- The Host gets about 25 new lines: the challenge, each game's rules, the result, and the shaming.

## 6. What it adds

- **Time:** about 5 to 8 minutes over a five-round game.
- **Testing:** I'd check fairness by simulating each game thousands of times, and play every one with simulated phones. I can't judge
  whether it *feels* good, so flap speed, throw strength and toast timing will need your hands.
- **Release:** all six together as version 0.5.0.

## 7. Your decisions

| | My pick | Other choices |
| --- | --- | --- |
| **A. When** | Once every round, own event | Every other round, or as a wild turn option |
| **B. Opponent** | The player picks | The fire picks both |
| **C. Prize** | Winner takes 2 sparks, never the last | Loser burns 2 into the jackpot; or the winner gains and the loser loses nothing |
| **D. Bets** | 1 point if right, shame if wrong | Wrong bets also lose a point |
| **E. Games** | All six | Your four only |
