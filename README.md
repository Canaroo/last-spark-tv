# Last Spark

A pass-the-phone dice game for 3 to 8 people, based on the folk idea of passing chips left, right
and to the center. Plain static files: no build step, no dependencies.

- `npm start`, then open http://localhost:8080
- `npm test` runs the rules and shake tests, then plays the game in a phone-sized browser (about a minute)
- `npm run simulate` plays thousands of rounds to check pacing and whether pushing is worth it

Rules are pure functions in `js/rules.js`; shake and tilt detection is in `js/motion.js`, and swipes to send sparks are read in `js/swipe.js`.
Phones only send motion readings over https, so shaking needs the hosted game, not a local address.
For a new version, change the number in `package.json`, `js/version.js` (shown on the home screen and in the menu) and the
cache name in `sw.js`; a test checks they agree.

## What keeps rounds short and lively

The numbers are at the top of `js/rules.js`; run `npm run simulate` after changing any of them.

- **The fire roars** once a round, at a random turn around lap two. From then on 3 sides of every die burn instead of 1,
  so sparks run out and the showdown comes. The card shows the die before and after. The first two turns of a round roll
  one die, then two. Together these keep every seat's chances about equal.
- **Invasions:** a ghost may take over a roll after everyone has seen it. All keeps scares ghosts off, and the player
  can steal a spark from the fire or spray one ghost, who is then out until the next round: sparks skip over them.
- **Wild turns** say what will happen, show it slowly spark by spark (a swap sends both whole piles across), then show before and after
  (`playWild`). A raid gives 2 sparks each and the rest stays for the winner.
- **The Council's votes** wait until the last voter has put the phone down and someone presses "Reveal the votes" (`readSlips`).
- **Robbing the fire** plays out one beat at a time (`heist` in `js/main.js`): the dice bow, the fire puffs up, a spark pops out,
  it swoops to the player, and only then does their number go up. About 8 seconds, on purpose.
- **The showdown:** when two are left, one 20-sided die (`js/d20.js`) settles it, flicked like the wild cubes. Whoever has
  fewer sparks goes first: one roll, and one more if they want it, but they must keep that. The other gets two tries to beat
  it. A tie loses, except that a 20 answers a 20. Going first wins 50.7% of the time. The winner takes the fire and second place scores half of it, rounded down. At the end a
  ghost may barge in and back a side, which rolls the other side's number again: 2 points if their side wins (doubled in the
  last round), or they can stay out of it.
- **Wild turns** replace the dice with three cubes to flick, which make a sentence: who, does what, to whom (`js/cube.js`).
  The result is picked and saved before the cube moves, so the swipe only changes the show. They never put anyone out. The
  odds depend on the table size (`WILD`), so every size sees about one a round. After 8 seconds a cube spins itself.

- **Matches:** one a round each, spent on rerolling every die (`push`). The second roll stands. Haunted rolls can't be changed.
- **The Chaos Die** (`CHAOS`, `stake`, `chaosMoves` in `js/rules.js`): once a round, before a roll, anyone may add it. Double,
  Reverse, Hot potato or No mercy. It never takes anyone else's last spark, a match can't change it, and ghosts won't haunt it.
  In simulations saving it for when the fire roars beats using it at once, and never using it is worst.
- **The Council** (`js/council.js`; `js/aim.js` picks the mask a slip points at) sits when the fire roars in the last round, and in round 3 of 5. Secret votes; most votes
  burns 2, never the last spark; a tie burns nobody. If everyone else agrees (4+ players), the target may fight on one die:
  win and each voter burns 1, lose and they burn 3. What they can't cover is `owes`: the next sparks they get burn. The
  debt goes when they run out of sparks or the round ends.

## The rules, before the first round

If anyone at the table is new to this phone (`save.knows`), the rules go round first: six short pages (`TOUR` in `js/tips.js`),
each read aloud by the next player before passing the phone. "Skip rules" is always there. Change a rule, change its page.

## Learning as you go

Each new thing introduces itself on a card the first time it happens (`js/tips.js`): the goal, the dice, your match,
becoming a ghost, being haunted, coming back, spraying, wild turns, the Council and the showdown. Each shows once per phone
(`seen` in the save), and timers and motion wait until it's closed. "Replay tips" under How to play brings them back.
Add a card for any new mechanic; the `tips` test fails if one is never met.

## Anything special is spelled out

Announce it (a full screen that waits for a tap), keep it visible (a chip at the top while it's true), then show it
paying off (the sum on the score screen). The fire always says what the winner gets, in points.

## Two styles, on purpose

- **Sculpted papier-mache** is for masks, candles, ghosts, the fire, the title and the dice.
- **Paper and card** is for everything you read or tap. Torn edges and grain go on borders and backdrops only; behind a
  word it's always one plain colour. Dice carry a flat, bold symbol on their front face.
- **Ink** goes round what you play with, and nothing else: masks, dice, flick cubes, moving sparks, spark counts, the
  current player's ring, green buttons. It's a warm charcoal (`#2b2030`), uneven on purpose, painted into the pictures by
  `ink` in `tools/assets.py` (`python3 tools/assets.py inked`) and by `inkEdge` in `js/papier.js` for home-made masks.
- Characters move in held poses (`steps()`). Things you touch, throw or drop move smoothly.
- One meaning per colour: mustard is yours and prizes, blue is passed on, red burns, orange is the fire, teal is ghosts, green means go.

When sparks move, the masks act it out (`react` in `js/main.js`): joy for getting one, anger at the neighbor
you had to give one to, tears for one lost to the fire, which leaps up (`flare`). `phone` in `js/art.js` draws the
little phone that shows which way to tip.

`tests/legible.mjs` measures the text on every main screen (part `clear` of `tests/play.mjs`). It fails if
contrast drops under 4.5:1, the background behind a word is busy, or the letters are under 16px.
It also fails if a button or headline is over five words, not counting names.

## The papier-mache look

`npm run art` sculpts every picture into `art/` (about a minute; needs
`pip install numpy scipy pillow resvg-py fonttools brotli`). `tools/paper.py` is the machine: it puffs up
flat shapes, covers them in torn newsprint, paints and lights them. `tools/assets.py` holds the shapes and
colours. `python3 tools/assets.py fox` redoes only names containing "fox". The game just moves finished
pictures, always in held poses (CSS `steps()`), so it stays quick on phones.
There are 16 animals, two for each of 8 players; only the ones being worn are loaded.

Fonts: Londrina Solid and Grandstander (SIL Open Font License, see `fonts/`). All art and sound is made in code.

## A shake has to be meant

`js/motion.js` wants at least six hard swings that keep reversing, over about half a second, and then a rest. Passing,
turning, bumping or carrying the phone doesn't add up to that (`tests/motion.test.mjs` tries each). The numbers are at the
top of the file: lower `HARD` if real shakes are missed, raise it if passing the phone ever rolls.
After 8 seconds of shaking comes a loud 3, 2, 1 and a long beep, and then the dice roll by themselves (`LONG`).
"Not Maya?" takes back a mistaken tap, and handing back never changes the odds.

## Ghosts, masks and candles

- **Ghosts:** a player with no sparks may take over someone's roll. Rules in `js/rules.js`.
- **Home-made masks:** `js/maker.js` is the painting screen; `js/papier.js` turns a drawing or photo into
  papier-mache on the phone, using `art/tex.webp`. Photos are repainted first
  (`behind` paints out the room, `repaint` mixes seven paints and draws dark lines), so they never look like a photo. Masks are saved in the phone's browser only (`js/faces.js`).
- **Sound:** there is no music. `js/sound.js` makes a quiet campfire that grows with the fire on the table, and every
  effect, from filtered noise and struck-wood tones; there are no audio files. `js/feel.js` starts it on the first tap, stops
  it when the app is hidden, and holds the sound and buzz switches. Keep new sounds papery, wooden or fiery, never beeps.
  `node tests/play.mjs sound` plays each one into memory and checks its loudness on a phone speaker.
- **Haunting is a choice when it would cost the ghost:** if the roll about to be snatched would give that ghost sparks
  (`tempted`), they can haunt as usual or take the sparks (`decline`). The roll then stands, so it can't be rerolled.
- **Headlines:** at the end of a game everyone gets a roast (`js/headlines.js`: 15 kinds, 8 lines each). `merits` scores what
  each player stood out for, `assign` picks the set that suits the whole table with no kind used twice, and `headlines`
  remembers the lines this phone has used. To add one, keep titles to 5 words, captions to 8, and never say "he" or "she".
- **Blowing out the candle:** `js/blow.js` listens for a steady, low rush of air. Nothing is recorded or sent,
  and there is always a button instead.

After adding or removing files, run `node tools/offline-list.mjs`. `node tests/play.mjs family` tests this section.
