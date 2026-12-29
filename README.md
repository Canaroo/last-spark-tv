# Last Spark TV

Last Spark for 3 to 8 people in one room. A big screen shows the campfire, and everybody's phone is their controller:
shake to roll, swipe or tilt to send sparks, flick the cubes, vote in secret, throw marshmallows at whoever's turn it is.
Forked from the pass-the-phone game (version 0.23.0). Plain static files: no build step, nothing to install.

- `npm start`, then open http://localhost:8080/tv.html as the TV and http://localhost:8080 in other windows as phones
- `npm test` runs the unit tests, then five browser parts side by side (`node tests/tv.mjs hands` runs one)

## How it fits together

- `tv.html` + `js/main.js` is the game itself, exactly the old rules and animations. It alone decides what happens.
- `index.html` + `js/pad.js` is a phone. It holds no rules: it shows what the TV says it may do, and sends back what was done.
- `mirror()` in `main.js` reads the TV's own screen (headline, buttons, whose go it is) and tells the phones. `hear2()` checks that
  a move came from someone allowed to make it, then does what the matching button would.
- `js/room.js` opens the room, `js/net.js` carries it (Firebase when hosted, `tools/serve.mjs` on localhost), and `js/guests.js`
  cleans everything that arrives from a phone.
- A phone that sleeps for 6 seconds lets the others play for it. Rejoining, or joining from another phone with the same name, gets the seat back.
  If the TV page reloads, "Back to the campfire" reopens the same room.

## Firebase

Project `last-spark-tv`, free plan. Needs Anonymous sign-in switched on, and `database.rules.json` pasted into
Realtime Database > Rules. Paste it again whenever that file changes. Rooms hold names, masks and the state of play. "End it, close the room"
in the TV's menu wipes one straight away; otherwise it's swept up the next time that TV opens a room, half a day or more later.

For a new version, change `package.json` and `js/version.js`.

`vendor/` holds the Firebase web SDK 13.5.1 (Apache 2.0) and qrcode-generator 2.0.4 (MIT).
