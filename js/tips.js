// First-time cards: each new thing introduces itself once, the moment it matters, then never again unless asked.
// Pure words, no DOM. Pictures are named here and drawn in main.js. Names arrive already made safe for HTML.
import { PAY } from './council.js';
// Each one is a headline (five words at most, names aside), a line of plain talk, and up to three things to know.
const CARDS = {
  start: () => ({ pic: 'fire', title: 'Be the last one lit', text: "Everyone starts with 3 sparks. Every roll can cost you some. The last player with a spark wins what's in the fire.", go: 'Got it' }),
  roll: () => ({ title: 'What the dice do', text: 'You roll one die for each spark you risk.', list: [['keep', '<b>Spark:</b> you keep it.'], ['left', '<b>Arrow:</b> it goes to that neighbor.'], ['fire', '<b>Flame:</b> it burns for the prize.']], go: "Let's roll" }),
  match: ({ aim, tilt }) => ({ pic: 'match', title: "Don't like it? Fight it.", text: "You don't have to take this roll. You get <b>one match a round</b>. Strike it to:", list: [['dice', '<b>Reroll</b> all your dice, or'], ['spark', `<b>Aim:</b> ${aim ? 'send your arrows to anyone you like.' : 'when you roll arrows, send them to anyone.'}`]], after: `Happy with it? ${tilt ? 'Tilt the phone to send' : 'Just send'} your sparks off.`, go: 'Got it' }),
  aim: () => ({ pic: 'spark', title: 'Who deserves a spark?', text: 'It keeps a friend in the game, or brings a ghost back. Just maybe not the player in the lead.', after: 'Everyone else: start begging.', go: 'Got it' }),
  ghost: ({ who }) => ({ mask: 'out', title: `You're not done, ${who}!`, text: "You're a ghost now, and ghosts still play.", list: [['haunt', '<b>Haunt:</b> now and then you hijack a roll and throw it again.'], ['spark', '<b>Come back:</b> any spark sent your way revives you.']], after: 'So be nice to your neighbors.', go: 'Boo!' }),
  haunt: ({ who, victim }) => ({ mask: 'out', title: 'A ghost stole that roll!', text: `${who} throws ${victim}'s dice again, and ${victim} pays for whatever lands.`, after: `If an arrow points at ${who}, they come back to life.`, go: 'Spooky' }),
  back: ({ who }) => ({ mask: 'joy', title: `${who} is back!`, text: "One spark is all it takes. They're lit again and roll on their next turn.", go: 'Welcome back' }),
  spray: ({ fire }) => ({ pic: 'can', title: 'All sparks! Your pick.', text: 'You lose nothing, and you get to choose:', list: [['can', "<b>Spray a ghost:</b> no haunting and no coming back this round."], ...(fire ? [['fire', '<b>Rob the fire:</b> take back 1 spark.']] : [])], go: 'Got it' }),
  wild: () => ({ pic: 'wild', title: 'No dice this turn!', text: 'Flick three cubes instead: <b>who</b>, <b>does what</b>, <b>to whom</b>. Then it really happens.', after: "It can't knock anyone out. Friendships may vary.", go: 'Bring it on' }),
  council: ({ fight }) => ({ pic: 'fire', title: 'The fire wants feeding', text: 'Together, you choose who pays. Talk it over, then pass the phone and vote in secret. Ghosts vote too.', list: [['fire', `<b>Most votes:</b> burns ${PAY} sparks, but never their last.`], ['keep', '<b>A tie:</b> nobody burns.'], ...(fight ? [['dice', '<b>Everyone picks you?</b> You can fight back.']] : [])], go: "Let's argue" }),
  duel: () => ({ pic: 'duel', title: 'Only two left!', text: 'Sparks no longer count. The highest number adds <b>the whole fire</b> to their score.', list: [['keep', '<b>First player:</b> roll. Not happy? Roll once more, but you must keep it.'], ['back', '<b>Second player:</b> two tries to beat it. A tie loses.'], ['haunt', '<b>Ghosts</b> may barge in at the end.']], go: 'Bring it on' }),
};
export const IDS = Object.keys(CARDS);
export const card = (id, about = {}) => CARDS[id](about);
