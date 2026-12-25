# Last Spark

A pass-the-phone dice game for 3 to 8 people, based on the folk idea of passing chips left, right
and to the center. Plain static files: no build step, no dependencies.

- `npm start`, then open http://localhost:8080
- `npm test` runs the rules and shake tests, then plays the game in a phone-sized browser (about a minute)
- `npm run simulate` plays thousands of rounds to check pacing and whether pushing is worth it

Rules are pure functions in `js/rules.js`; shake and tilt detection is in `js/motion.js`.
Phones only send motion readings over https, so shaking needs the hosted game, not a local address.
## What keeps rounds short and lively

The numbers are at the top of `js/rules.js`; run `npm run simulate` after changing any of them.

- **The fire roars** at a random turn around lap two, and half of every die burns. The first two turns roll one die,
  then two. Together these keep every seat's chances about equal.
- **Invasions:** a ghost may take over a roll after everyone has seen it. All keeps scares ghosts off, and the player
  can steal a spark from the fire or spray one ghost, who is then out until the next round: sparks skip over them.
- **The showdown:** when two are left they roll a die each. The higher takes the stake, which rises every clash. Once a showdown, a ghost may
  barge in and choose whose number is rolled again.
- **Wild turns** replace the dice: one spin picks one of six events, a second picks who. They never put anyone out.

## Anything special is spelled out

Announce it (a full screen that waits for a tap), keep it visible (a chip at the top while it's true), then show it
paying off (the sum on the score screen). The fire always says what the winner gets, in points.

## Two styles, on purpose

- **Sculpted papier-mache** is for what's alive or scenery: masks, candles, ghosts, the fire, the title.
- **Flat cut paper** is for everything you read or tap: solid colour, crisp edges, never a texture.
- One meaning per colour: yellow is yours, blue is passed on, red burns, green means go.

When sparks move, the masks act it out (`react` in `js/main.js`): joy for getting one, anger at the neighbor
you had to give one to, tears for one lost to the fire, which leaps up (`flare`). `phone` in `js/art.js` draws the
little phone that shows which way to tip.

`tests/legible.mjs` measures the text on every main screen (part `clear` of `tests/play.mjs`). It fails if
contrast drops under 4.5:1, the background behind a word is busy, or the letters are under 14px.

## The papier-mache look

`npm run art` sculpts every picture into `art/` (about a minute; needs
`pip install numpy scipy pillow resvg-py fonttools brotli`). `tools/paper.py` is the machine: it puffs up
flat shapes, covers them in torn newsprint, paints and lights them. `tools/assets.py` holds the shapes and
colours. `python3 tools/assets.py fox` redoes only names containing "fox". The game just moves finished
pictures, always in held poses (CSS `steps()`), so it stays quick on phones.

Fonts: Londrina Solid and Grandstander (SIL Open Font License, see `fonts/`). All art and sound is made in code.

## Ghosts, masks and candles

- **Ghosts:** a player with no sparks may take over someone's roll. Rules in `js/rules.js`.
- **Home-made masks:** `js/maker.js` is the painting screen; `js/papier.js` turns a drawing or photo into
  papier-mache on the phone, using `art/tex.webp`. Masks are saved in the phone's browser only (`js/faces.js`).
- **Blowing out the candle:** `js/blow.js` listens for a steady, low rush of air. Nothing is recorded or sent,
  and there is always a button instead.

After adding or removing files, run `node tools/offline-list.mjs`. `node tests/play.mjs family` tests this section.
