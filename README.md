# Last Spark

A pass-the-phone dice game for 3 to 8 people, based on the folk idea of passing chips left, right
and to the center. Plain static files: no build step, no dependencies.

- `npm start`, then open http://localhost:8080
- `npm test` runs the rules and shake tests, then plays the game in a phone-sized browser (about a minute)
- `npm run simulate` plays thousands of rounds to check pacing and whether pushing is worth it

Rules are pure functions in `js/rules.js`; shake and tilt detection is in `js/motion.js`.
Phones only send motion readings over https, so shaking needs the hosted game, not a local address.
The font is Grandstander (SIL Open Font License, `fonts/LICENSE.txt`). All art and sound is made in code.
