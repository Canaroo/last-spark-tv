# Phase 2 plan: look, words and motion

Status: approved and built in version 0.10.0. Added on the way: 16 animal masks, painted selfie masks, a shake that has
to be deliberate ("Not Maya?" hands the phone back), a warning before the round's one reroll, and a before-and-after
picture of the dice when the fire roars.

## 1. Screens

Five core screens. Special moments are full-screen cards over the table, and each waits for a tap.

| Screen | Focal point | Words on it |
| --- | --- | --- |
| **1. Camp** (home and names together) | The mask circle | "Last Spark", "Who's in?", "Light it" |
| **2. Guess** | One row of masks per player | "Who's last standing?", "Right guess: 3 points", "Lock it in" |
| **3. Pass** | The next player's mask | "Pass to Maya", "I'm Maya" |
| **4. Table** | Before the roll: the dice tray. After: the fire | See below |
| **5. Score** | The winner's mask | "Fire starter: Maya!", "Again" |

Camp opens with four seats filled in ("Player 1" and so on), so a game can start in two taps.

**Words on the table**

| Moment | Now | New |
| --- | --- | --- |
| Roll | Shake it, Maya! | Shake it. |
| Reroll | Push your luck | Feeling lucky? |
| Send | Send them | Let go |
| Pass left | Tip left to Sam | Gift Sam |
| Pass right | Tip right to Jo | Dump on Jo |
| Burn | Tip it forward, into the fire | To the flames. |
| All keeps | You keep them all | Untouchable. |
| No sparks left | Ghosted, Maya! | Ghosted, Maya! |
| Loses the showdown | Crispy, Maya! | Crispy, Maya! |

Names replace "left" and "right" because people know where Sam is sitting faster than they work out left from right.
The moving phone picture shows which way to tip.

**Special cards**

| Card | Words |
| --- | --- |
| Final round | "Final round!", "x2", "Every point counts double." |
| Fire roars | "The fire roars!", the changed die, "3 of 6 sides burn" |
| Ghost takes over | "Sam's ghost!", "Hand Sam the phone" |
| Wild turn | The event's name, its icon and one short line |
| Showdown | "Showdown!", "Winner gets 18 points" |

## 2. Design tokens

**Colours.** One meaning each, everywhere.

| Name | Value | Means |
| --- | --- | --- |
| Soot | `#1d1426` | Words, outlines |
| Parchment | `#fffaf0` | Behind words |
| Mustard | `#ffc93c` | Yours, and prizes |
| Burnt orange | `#d9601a` | The fire (new) |
| Ember red | `#c4291a` | Burns, danger |
| Dusty teal | `#2c7f86` | Ghosts (new) |
| Blue | `#1f5fa8` | Passed on |
| Green | `#19734a` | Go |

**Paper.** Grain and torn edges go on the border of a card, never behind the words.

- Card: parchment, with a torn-edge outline and a 2px darker lip.
- Shadow, resting: `0 2px 0` darker shade, then `0 6px 10px #1d142640`.
- Button: a 6px cardboard side. Pressing drops it 5px and the shadow closes up.
- Dice: chunky papier-mache cubes, slightly uneven, in a shallow tray. The symbol stays flat and bold.

**Type.** Londrina Solid for shouting (names, headlines), Grandstander for everything else. Both are already in the game.
Smallest word 16px. Spark counts 34px or more. The next player's name fills the width.

**Motion.**

| Name | Curve and time | Used for |
| --- | --- | --- |
| Press | `ease-out`, 80ms | Buttons |
| Bounce | `cubic-bezier(.3,1.6,.5,1)`, 420ms | Dice landing |
| Throw | `cubic-bezier(.3,0,.6,1)`, 550ms, along an arc | Sparks |
| Puppet | `steps(6)` to `steps(9)` | Masks, fire, ghosts |

Things you touch move smoothly. Characters keep their stop-motion.

## 3. Shake, tilt and pass cues

- **Shake:** the phone picture rattles over the tray. Dice jump with each real jolt.
- **Tilt:** the phone picture tips the right way while sparks lean toward the person getting them.
- **Wrong way:** the picture shakes its head, and a "Let go" button appears.
- **Pass:** the mask slides off toward the next seat and an arrow points that way. Dice stay locked until "I'm Maya".
- **Landing:** a 4px screen thud, a cardboard sound and a 25ms buzz. A burn gets a longer buzz.
- **iPhone:** one "Enable Shake" button at the start. If refused, everything works by tapping.
- **Reduced motion:** no thud or bounce, and everything stays readable.

## Checks

The existing tests stay: every screen fits 360 x 640 with 8 long names, words have at least 4.5:1 contrast with
nothing busy behind them. Added: no button or prompt over 5 words (names not counted), and 60 frames a second on a
slowed-down phone.
