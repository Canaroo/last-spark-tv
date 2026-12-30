import { cube, pose, plan, spinCube, flicker } from './cube.js';
import * as R from './rules.js';
import { createMotion } from './motion.js';
import { ANIMALS, mask, tile, img, bonfire, fireSize, phone, arrow, icon, preload } from './art.js';
import * as C from './council.js';
import * as B from './bouts.js';
import * as K from './calls.js';
import * as W from './brawl.js';
import { createRiot } from './riot.js';
import { createStage } from './stage.js';
import { createD20 } from './d20.js';
import { lit } from './aim.js';
import { swipeWay } from './swipe.js';
import { card, IDS, TOUR } from './tips.js';
import { quip } from './quips.js';
import { openRoom } from './room.js';
import { cleanFlick } from './guests.js';
import qrcode from '../vendor/qrcode.js';
import * as F from './faces.js';
import { makerHtml, startMaker, closeMaker, inkOld } from './maker.js';
import { createBlow, listen } from './blow.js';
import { sfx, wake, setSound, setBuzz, fireBed } from './feel.js';
import { headlines, words as roastOf } from './headlines.js';
import { CHAOS } from './dice.js';
import { fit, shrink } from './fit.js';
import { repainted } from './dark.js';
import { createHost } from './host.js';
import { VERSION } from './version.js';

const $ = (q) => document.querySelector(q), app = $('#app'), menu = $('#menu'), tip = $('#tip');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, calm ? ms / 3 : ms));
const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

// ---- saved data ----
// The stylesheet's small-phone rules would kick in on a TV that's merely short
for (const sheet of document.styleSheets) if (/style\.css/.test(sheet.href)) for (let i = sheet.cssRules.length - 1; i >= 0; i--) if (/(width|height):/.test(sheet.cssRules[i].media?.mediaText || '')) sheet.deleteRule(i);
const KEY = 'last-spark-tv-1';
let save = { names: ['', '', '', ''], faces: [], mic: null, rounds: 0, sound: true, night: null };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* start fresh */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
save.seen ??= {};   // the first-time cards already shown
save.knows ??= [];   // who has heard the rules on this phone
save.buzz ??= save.sound;   // one switch used to do both
setSound(save.sound); setBuzz(save.buzz);
// The Host talks over the big moments, unless told not to
const hosting = () => save.sound && save.host !== false, host = createHost({ allowed: hosting, memory: () => save.told, remember: (u) => { save.told = u; store(); } });

// A wild turn saved by an older version starts over
if (save.night?.wild && !('to' in save.night.wild)) save.night.wild = { who: null, what: null, to: null };
let s = save.night;       // the night being played
// A night saved by an older version: no more guessing at the start, and the showdown has a new die
if (s?.phase === 'call') s.phase = 'pass';
if (s?.phase === 'showdown' && !s.duel?.tries) s.duel = R.duel(s);
let swipe = null, atHome = true, busy = false, sent = {}, motionSeen = false, asked = false, askable = false, run = 0;
// Nobody hands a phone over here, so the steps that only wait for that go by themselves
const opener = (n) => n.phase === 'pass' && !n.turns && (n.rounds === 1 || !R.last(n));   // the last round has a poster of its own
const skip = (n) => (n.phase === 'pass' && !opener(n) ? (W.due(n, awake) ? W.call(n, awake, rng) : B.due(n, awake) ? B.call(n) : R.take(n, rng)) : n.phase === 'slips' && !n.council.ready ? { ...n, council: { ...n.council, ready: true } } : n);
// Trying the duels out from the lobby never touches the real game
const keep = (n) => { s = n; if (!n.gym) { save.night = n; store(); } };
const set = (next) => {
  const turn = next.phase === 'pass'; keep(skip(next)); if (s.phase === 'shake' && !s.calls) keep(K.open(s)); render(); if (turn) passing();
};
// The full show the first time in a game, and a brisker one after that: 1, then `q`
const brisk = (id, q = 0.6) => { const n = s.did?.[id] || 0; keep({ ...s, did: { ...s.did, [id]: n + 1 } }); return n ? q : 1; };
// Pictures and distances grow with the screen, which may be a laptop or a wall
const big = () => Math.max(1, innerHeight / 700);
const name = (i) => esc(s.players[i].name);
// A player's mask, whoever made it
const pm = (i, ...a) => mask(F.look(s.players[i].face, i), a[0], a[1], a[2], i);
const joke = (pool) => { const q = quip(pool, save.said, rng); save.said = q.used; store(); return q.line; };
const say = (t) => { $('#say').textContent = t; };

// ---- first-time cards ----
const picture = (k) => (k === 'fire' ? tile('fire', '') : k === 'match' ? img(k) : k === 'can' ? img('spray') : k === 'crown' || k === 'candle' ? img(k, 'aid') : k === 'spark' ? img('token') : k === 'dice' ? tile('back', '') : k === 'skull' ? tile('mercy', '') : k === 'haunt' ? img('ghost') : tile(k, ''));
const art = { fire: () => `<div class="fire">${bonfire(14)}</div>`, wild: () => ['back', 'steal', 'back'].map((f) => `<span class="deed">${icon(f)}</span>`).join(''), duel: () => s.duel.who.map((i) => pm(i, 'angry')).join('<b>vs</b>') };
const rows = (list) => (list ? `<ul>${list.map(([k, t]) => `<li><span>${picture(k)}</span><p>${t}</p></li>`).join('')}</ul>` : '');
// Shows a card the first time, and carries on when it's closed. Every time after that it carries straight on.
let onward = null;
function teach(id, about, then = () => {}) {
  if (save.seen[id]) { then(); return; }
  const me = run, c = card(id, about); onward = () => { save.seen[id] = true; store(); if (me === run) then(); };
  tip.innerHTML = `<div class="shown">${c.mask ? pm(about.i, c.mask, '', true) : c.pic ? art[c.pic]?.() ?? img({ spark: 'token', can: 'spray' }[c.pic] || c.pic) : ''}</div><h2>${c.title}</h2><p>${c.text}</p>${rows(c.list)}${c.after ? `<p>${c.after}</p>` : ''}<button class="go" data-do="learned">${c.go}</button>`;
  if (!tip.open) { tip.showModal(); sfx.slap(); } squeeze(); tip.scrollTop = 0; say(tip.querySelector('h2').textContent);
}
const lesson = (id, about) => new Promise((done) => { teach(id, about, done); });
// The back button closes a card too
const learned = () => { const f = onward; onward = null; f?.(); };
tip.addEventListener('close', learned);
const paused = () => menu.open || tip.open || document.hidden;

// ---- motion ----
const flip = /iPhone|iPad/.test(navigator.userAgent) ? -1 : 1;
// Shaking for ages: a huge 3, 2, 1 over everything, and the dice go quiet so it can be heard
let counting = false;
function countdown(n) {
  counting = n > 0; document.querySelector('#time')?.remove(); if (n === null) return;
  sfx.count(n); if (!n) return;
  document.body.insertAdjacentHTML('beforeend', `<div id="time"><b>${n}</b><span>Stop shaking!</span></div>`); say(`${n}`);
}
const motion = createMotion({
  onCount: countdown,
  // Every real jolt makes the dice jump in the tray
  onJolt: (force) => { if (!counting) sfx.rattle(Math.max(0, Math.min(1, (force - 11) / 24))); if (!calm) document.querySelectorAll('.die.hid,.fighter .num').forEach((d) => d.animate([{ transform: `translate(${Math.random() * 16 - 8}px,${-8 - Math.random() * 18}px) rotate(${Math.random() * 40 - 20}deg)` }, { transform: 'none' }], { duration: 150, easing: 'ease-out' })); },
  onShake: () => (s.phase === 'verdict' ? doDare : doRoll)(),
  onTilt: (dir) => { if (!swipe) tilted(dir); },
});
const askMotion = () => {};   // the phones do the shaking
let lock;
async function stayAwake() { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch { /* fine */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && s && !atHome) stayAwake(); });

// ---- pieces ----
const mood = (p) => (p.sparks === 0 ? 'out' : p.sparks === 1 ? 'worried' : 'happy');
const lost = (i, sparks) => R.banished(s, i) && !sparks;   // sprayed away: just a sleeping mask
const seatMask = (i, sparks = s.players[i].sparks) => pm(i, mood({ sparks }), lost(i, sparks) ? 'asleep' : '', !lost(i, sparks)) + (s.players[i].hat ? img('hat', 'dunce', 'bet wrong') : '');
// Where someone sits. Everybody keeps the same chair all game, so you always know where to look for yourself.
const spot = (steps, n = s.players.length) => {
  const a = steps / n * Math.PI * 2;
  return { left: `${50 - (n > 5 ? 37 : 34) * Math.sin(a)}%`, top: `${(n > 5 ? 51 : 50) + (n > 5 ? 36 : 33) * Math.cos(a)}%` };
};
const half = () => `You score ${second()} point${second() === 1 ? '' : 's'}.`, blowing = () => (s.then === 'over' ? `${half()} Blow out your candle.` : 'Blow out your candle, or pinch it.');
const heat = (n) => n + (s.roaring ? 7 : 0);
// What the fire is worth to whoever's last, in points
const prize = () => s.fire * R.worth(s), second = () => R.half(s) * R.worth(s), third = () => R.quarter(s) * R.worth(s);
// Who has said what about this roll: sealed until the dice land
const chip = (i) => (s.calls && i in s.calls && ['shake', 'choose'].includes(s.phase) ? '<i class="guess">?</i>' : '');
function board(at = s.turn) {
  return `<div class="board ${s.players.length > 5 ? 'crowd' : ''}"><div class="fire" id="fire">${bonfire(heat(s.fire))}<b>Jackpot <span id="burnt">${prize()}</span> <span id="pts">${prize() === 1 ? 'pt' : 'pts'}</span></b></div>${s.players.map((p, i) => {
    const pos = spot(i), out = lost(i, p.sparks);
    return `<div class="seat ${i === at ? 'now' : ''}" id="seat${i}" data-seat="${i}" style="left:${pos.left};top:${pos.top}">${seatMask(i)}${out ? '<b class="gone">Out</b>' : `<b>${p.sparks}</b>`}${out ? '' : img(p.pushed ? 'burnt' : 'match', 'match', p.pushed ? 'match used' : 'has a match')}${chip(i)}<div class="tag"><span>${esc(p.name)}</span></div></div>`;
  }).join('')}</div>`;
}
// The light moves to whoever's turn it is, and they hop up
let seatedTurn = null;
function stepUp() {
  const moved = seatedTurn !== s.turn; seatedTurn = s.turn; if (!moved || calm) return;
  $(`#seat${s.turn}`)?.animate([{ scale: 0.74 }, { scale: 1.18, offset: 0.4 }, { scale: 0.95, offset: 0.7 }, { scale: 1 }].map((k) => ({ ...k, easing: 'steps(3)' })), { duration: 620 });
}
// Everyone's points so far, along the bottom of every screen of play: who needs catching, and by how much
const ranked = () => s.players.map((_, i) => i).sort((a, b) => s.players[b].score - s.players[a].score);
function gap() { const [a, b] = ranked().map((i) => s.players[i].score), lead = ranked()[0]; return !a ? 'No points yet' : a === b ? `Tied at ${a}` : `${name(lead)} leads by ${a - b}`; }
const STRIP = ['shake', 'choose', 'council', 'ballot', 'slips', 'verdict', 'wild', 'showdown', 'invaded', 'roar', 'snuff', 'bout', 'brawl'];
const strip = () => { const n = s.players.length; return `<div class="strip ${n > 4 ? 'slim' : ''} ${n > 6 ? 'bare' : ''}" id="strip">${n > 4 ? '' : '<b>Total points</b>'}<ol>${ranked().map((i, k) => `<li class="${!k && s.players[i].score ? 'lead' : ''}">${n > 6 ? '' : pm(i)}<span>${name(i)}</span><b>${s.players[i].score}${n > 4 ? ' <small>pts</small>' : ''}</b></li>`).join('')}</ol>${n > 4 ? '' : `<em>${gap()}</em>`}</div>`; };
// The speaker sits in the same corner of every screen. One tap, no menu.
const speaker = (cls = '') => `<button class="mute ${cls}" data-do="mute" aria-label="Sound" aria-pressed="${save.sound}"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M7 18L16 17L27 8L28 40L16 31L7 30Z"/><path class="on" d="M33 18Q38 24 33 31M38 12Q47 24 38 37"/><path class="off" d="M6 6L42 43"/></svg></button>`;
const top = () => `<div class="top"><span><b>${s.gym ? 'Just for fun' : `Round ${s.round} of ${s.rounds}`}</b></span><div class="chips">${R.worth(s) === 2 && s.phase !== 'final' ? '<em class="x2" aria-label="Double points">&times;2</em>' : ''}${s.roaring && s.phase !== 'over' ? '<em class="hot">Roaring</em>' : ''}</div><div class="tools">${speaker()}<button class="more" data-do="menu" aria-label="Menu"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 13L40 12M8 24L40 25M8 36L40 35"/></svg></button></div></div>`;
// Under an arrow, the face it goes to: quicker than reading a name, and right wherever you happen to sit
const facing = (i) => `<span class="to" role="img" aria-label="${name(i)}">${pm(i)}</span>`;
const label = { keep: () => 'Keep', left: () => facing(R.leftOf(s)), right: () => facing(R.rightOf(s)), fire: () => 'Burns' };
const hidden = () => `<div class="dice">${`<div class="die hid">${tile('back')}</div>`.repeat(R.diceCount(s))}${s.staked ? `<div class="die hid odd">${tile('chaos')}</div>` : ''}</div>`;
// A round is about 4.8n - 7 turns of 15 seconds, plus a duel, a showdown and the scores (timed at human speed, see docs/PLAYTEST.md)
const minutes = (n, r) => Math.max(5, Math.round(((n * 4.8 - 7) / 4 + 3.8) * r / 5) * 5);
const called = () => save.names.map((n, i) => n.trim() || `Player ${i + 1}`);
const rounds = () => save.rounds || (save.names.length > 4 ? 3 : 5);

// The wild cubes make a sentence: Maya / steals 2 from / Sam
const DOES = { steal: 'steals 2 from', give: 'gives 2 to', swap: 'swaps all sparks with', burn: 'burns 2 from', split: 'evens up with', raid: 'raids the fire with' };
const LOTS = ['who', 'what', 'to'], ASKS = { who: 'Who?', what: 'Does what?', to: 'To whom?' };
const words = (k, v) => (k === 'what' ? DOES[v] : name(v));
const print = (k, v) => (k === 'what' ? `<span class="deed">${icon(v === 'burn' ? 'fire' : v)}</span>` : `<span class="who" style="--w:${F.washOf(s.players[v].face, v)}">${pm(v, mood(s.players[v]))}</span>`);
// Both sides of a wild turn with their numbers, and what is about to happen in plain words
function deal() {
  const { who, what, to } = s.wild, side = (i) => `<div class="pal" id="side-${i}">${pm(i, mood(s.players[i]))}<b>${s.players[i].sparks}</b><small>${name(i)}</small></div>`, fire = `<div class="pal" id="side-fire"><span class="deed">${icon('fire')}</span><b>${s.fire}</b><small>Fire</small></div>`, way = (d) => `<i class="way">${d}</i>`;
  return `<div class="deal">${what === 'raid' ? side(who) + way('\u2190') + fire + way('\u2192') + side(to) : what === 'burn' ? side(to) + way('\u2192') + fire : side(who) + way({ steal: '\u2190', give: '\u2192', swap: '\u21C4', split: '=' }[what]) + side(to)}</div>`;
}
const sparks = (n) => `${n} spark${n === 1 ? '' : 's'}`;
function dealt() {
  const { who, what, to } = s.wild, a = name(who), b = name(to), x = s.players[who].sparks, y = s.players[to].sparks, low = Math.floor((x + y) / 2);
  return {
    steal: `${a} takes 2 sparks from ${b}.`, give: `${a} hands 2 sparks to ${b}.`, burn: `${b} loses 2 sparks to the fire.`,
    swap: `${a}'s ${x} for ${b}'s ${y}. They trade everything!`,
    split: `They have ${x + y} between them. ${(x + y) % 2 ? `One gets ${low + 1}, the other ${low}.` : `Now it's ${low} each.`}`,
    raid: `They grab <b>2 sparks each</b>. The rest stays for the winner.`,
  }[what];
}
const nextLot = () => LOTS.find((k) => s.wild[k] === null);
function lot(k) {
  const v = s.wild[k], P = s.players.map((_, i) => i).filter((i) => !R.banished(s, i)), all = k === 'what' ? R.EVENTS : P;
  return `<div class="lot ${v !== null ? 'done' : k === nextLot() ? 'live' : ''}" id="lot-${k}">${cube(v === null ? `<span class="deed ask">${icon('back')}</span>` : print(k, v), all.map((x) => print(k, x)))}<p><b>${v === null ? ASKS[k] : words(k, v)}</b><span>Flick the cube!</span></p></div>`;
}
// Which way the phone travels: from whoever last held it, the short way round the table.
let holder = null;
function wayTo(i) {
  if (holder === null || holder === i || holder >= s.players.length) return '';
  const steps = (i - holder + s.players.length) % s.players.length;
  return steps <= s.players.length / 2 ? 'left' : 'right';
}
const handed = (i, face) => { const way = wayTo(i); return `<div class="hand ${way && `to-${way}`}">${way ? arrow(way) : ''}${face}</div>`; };
// Anyone who sat down just now
const lateIn = () => { const l = s.players.map((p, i) => (p.late === s.round ? name(i) : 0)).filter(Boolean); return l.length ? `<p class="joined"><b>${l.join(' and ')}</b> join${l.length > 1 ? '' : 's'} in, level with last place.</p>` : ''; };
// ---- screens ----
const screens = {
  // The room code, and everyone who has walked up to the fire so far
  home() {
    if (!room) return `<div class="welcome"><h1>${img('title', '', 'Last Spark')}</h1><p>The big-screen version. This screen is the campfire, and everybody's phone is their hand.</p>${failed ? `<p class="note hot">${failed}</p>` : ''}<button class="go local" data-do="open" ${opening ? 'disabled' : ''}>${opening ? 'Lighting the fire...' : save.night && save.night.phase !== 'done' ? 'Back to the campfire' : 'Open the campfire'}</button>${repainted() ? '<p class="note hot">This browser is in dark mode and is repainting the game. Turn dark mode off for this site, or some words will vanish.</p>' : ''}<button class="plain word local" data-do="shrink">Edges cut off? ${fit > 90 ? 'Shrink' : 'Reset'} the picture</button></div>`;
    const who = here(), n = who.length, going = playing(), host = who[0], need = R.MIN_PLAYERS - n;
    return `<div class="lobby"><div class="invite"><h1>${img('title', '', 'Last Spark')}</h1><div class="qr">${qr()}</div><p>Scan it, or go to <b>${esc(address())}</b></p><div class="code" aria-label="Room code ${[...room.code].join(' ')}">${room.code}</div><button class="plain word local" data-do="shut">Close the room</button></div>
    <div class="board camp ${n > 5 ? 'crowd' : ''}"><div class="fire">${bonfire(3 + n * 2)}</div>${who.map((p, i) => { const at = spot(i, Math.max(n, 3)); return `<div class="seat" style="left:${at.left};top:${15 + parseFloat(at.top) * 0.82}%">${mask(F.look(save.faces[i], i), 'happy', '', true, i)}<div class="tag"><span>${esc(p.name)}</span></div>${shaken.has(p.uid) ? '<i class="tick on"></i>' : ''}</div>`; }).join('')}
    <div class="say"><h2>${going ? 'Everyone back?' : need > 0 ? (n ? `${need} more to start` : 'Who dares to join?') : `${n} players in`}</h2><p>${host ? (need > 0 && !going ? 'Three to eight can play.' : `${esc(host.name)} starts the game. ${rounds()} round${rounds() > 1 ? 's' : ''}, about ${minutes(n, rounds())} minutes.`) : 'First one in runs the show.'}</p></div>
    <div class="ctl">${[1, 3, 5].map((r) => `<button data-do="rounds" data-i="${r}" data-r="${r}" aria-pressed="${rounds() === r}">${r} round${r > 1 ? 's' : ''}</button>`).join('')}${n > 1 ? '<button data-do="gymnasium">Try the duels</button>' : ''}${going ? '<button data-do="begin">New game</button><button class="go" data-do="resume">Keep playing</button>' : `<button class="go" data-do="begin" ${need > 0 ? 'disabled' : ''}>Light it</button>`}</div></div></div>`;
  },
  // The rules, a page each: read it aloud, pass it on
  tour() {
    const n = save.names.length, all = TOUR(rounds(), n), c = all[leaf], i = leaf % n, who = esc(called()[i]), end = leaf === all.length - 1;
    return `<div class="wash" style="--c:${F.washOf(save.faces[i], i)}"></div><div class="tour"><div class="reader">${mask(F.look(save.faces[i], i), 'joy', '', true, i)}${hosting() ? `<p><b>${who} has the rules</b>Everyone else: hush</p>` : `<p><b>${who}</b>read this aloud</p>`}<button class="skip" data-do="light">Skip rules</button></div>
    <div class="leaf" id="leaf">${c.pic ? `<div class="shown">${c.pic === 'd20' ? '<canvas id="d20" aria-hidden="true"></canvas>' : art[c.pic]()}</div>` : ''}<h2>${c.title}</h2><p>${c.text}</p>${rows(c.list)}${c.after ? `<p>${c.after}</p>` : ''}</div>
    <div class="dots" aria-label="Page ${leaf + 1} of ${all.length}">${all.map((_, k) => `<i class="${k === leaf ? 'on' : ''}"></i>`).join('')}</div><div class="row">${leaf ? '<button data-do="leaf" data-i="-1">Back</button>' : ''}<button class="go" data-do="leaf" data-i="1">${end ? 'Light it!' : 'Next'}</button></div></div>`;
  },
  // Three cubes to flick, then the table shows what they said
  wild() {
    if (!nextLot()) return `${top()}${board()}<div class="panel wild"><h2 id="head">${name(s.wild.who)} ${DOES[s.wild.what]} ${name(s.wild.to)}!</h2>${deal()}<p class="hint" id="tell">${dealt()}</p></div>`;
    return `<div class="wash" style="--c:#3b2060"></div>${top()}<div class="flick" id="flick"><h2 id="head">Wild turn, ${name(s.turn)}!</h2><p class="why">The fire picked you at random. Three flicks, no dice:<br><b>who</b> does <b>what</b> to <b>whom</b>. Nobody gets knocked out.</p><div class="trio">${LOTS.map(lot).join('')}</div><button data-do="flick">Tap to spin</button></div>`;
  },
  // A duel: the player picks a victim, both practice while the others bet, then they fight
  bout() {
    const b = s.bout, G = B.GAMES[b.game];
    if (b.step === 'menu') return `<div class="wash ring"></div>${top()}<div class="poster gym"><div class="sheet"><h2 id="head">Try the duels</h2><p id="tell">${name(b.who[0])} against ${name(b.who[1])}. ${name(0)} picks a game.</p></div><ul class="games">${B.IDS.map((g) => `<li>${badge(g)}<b>${B.GAMES[g].name}</b><small>${B.GAMES[g].goal}</small></li>`).join('')}</ul>${B.IDS.map((g) => `<button data-do="gym" data-i="${g}">${B.GAMES[g].name}</button>`).join('')}<button data-do="ungym">Back to the campfire</button></div>`;
    if (b.step === 'pick') return `${top()}${board()}<div class="panel wild"><h2 id="head">The fire wants a duel!</h2><p class="hint" id="tell"><b>${name(s.turn)}</b>, pick somebody to fight. No dice this turn.</p><p class="hint">The winner takes <b>${B.STAKE} sparks</b>. Nobody can lose their last one.</p>${B.foes(s, awake).map((i) => `<button data-do="foe" data-i="${i}">${name(i)}</button>`).join('')}</div>`;
    const side = (k) => { const i = b.who[k], p = s.players[i]; return `<div class="duo s${k}" id="seat${i}"><div class="who3">${pm(i, 'happy', '', true)}</div>${s.gym ? '' : `<b>${p.sparks}</b>`}<div class="tag"><span>${name(i)}</span></div><p class="note2" id="note${k}"></p><ul class="bets2" id="back${k}"></ul></div>`; };
    return `<div class="wash ring"></div>${top()}<div class="bout ${b.step}">${side(0)}<div class="mid"><div class="call"><h2 id="head">${G.name}</h2><p id="tell">${G.goal}</p></div><div class="stage2 g-${b.game}" id="stage"></div><div class="foot" id="foot"></div></div>${side(1)}</div>`;
  },
  // The duel for everybody: what it is, then the game itself, with the whole table along the bottom
  brawl() {
    const w = s.brawl, G = W.GAMES[w.game], brief = w.step === 'brief', n = w.who.length;
    return `<div class="wash ring"></div>${top()}<div class="bout riot ${w.step}"><div class="mid"><div class="call"><h2 id="head">${brief ? 'Everybody duels!' : G.name}</h2><p id="tell">${brief ? 'All of you at once. Yes, the ghosts too.' : G.goal}</p></div><div class="stage2 g-${w.game}" id="stage">${brief ? `${badge(w.game)}<div class="does2"><h3>${G.name}</h3><p>${G.goal}</p><p><b>Winner scores ${W.prize(s)} points.</b> First one out wears the silly hat.</p></div>` : ''}</div><div class="foot" id="foot"></div></div>
    <ul class="mob ${n > 6 ? 'tight' : ''}" style="--n:${n}">${w.who.map((i) => `<li id="mob${i}">${pm(i, 'happy')}<span>${name(i)}</span><small></small></li>`).join('')}</ul></div>`;
  },
  // The final two take turns with the 20-sided die
  showdown() {
    const { who, rolls, up, done } = s.duel;
    return `<div class="wash ring"></div>${top()}<div class="flick duelling" id="flick"><div class="prize">Winner <b>+${prize()}</b><i></i>Second <b>+${second()}</b>${s.third === null || s.third === undefined ? '' : `<i></i>Third <b>+${third()}</b>`}</div><div class="arena">${who.map((i, k) => `<div class="fighter ${!done && k === up ? 'up' : ''}" id="seat${i}">${pm(i, mood(s.players[i]), '', true)}<div class="num ${rolls[k] === null ? 'none' : ''}">${rolls[k] ?? '?'}</div><div class="tag"><span>${name(i)}</span></div><small class="sofar"><b>${s.players[i].score}</b> point${s.players[i].score === 1 ? '' : 's'}</small></div>`).join('<div class="versus">vs</div>')}</div>
    <h2 id="head"></h2><div class="stand"><canvas id="d20" aria-hidden="true"></canvas><div id="spook"></div></div><p id="does"></p><div id="acts"></div></div>`;
  },
  // Before the last round: what's different, and who everyone has to catch
  final() {
    const best = Math.max(...s.players.map((p) => p.score)), top1 = s.players.map((p, i) => (p.score === best ? name(i) : 0)).filter(Boolean);
    const x2 = R.worth(s) > 1;
    return `<div class="wash" style="--c:var(--yellow)"></div>${top()}<div class="poster final"><div class="sheet"><h2>Final round!</h2><p>${x2 ? 'Every point counts double.' : 'Your last chance to win this.'} You each get <b>3 sparks, 1 match and 1 Chaos Die</b>, one last time.</p>${lateIn()}</div>${x2 ? '<div class="times">&times;2</div>' : pm(ranked()[0], 'champ', 'hero', true)}<p class="tag">${top1.length > 1 ? `Tied for first: ${best}` : `${top1[0]} leads with ${best}`}</p><button class="go" data-do="opened">Bring it on</button></div>`;
  },
  // What changed, shown side by side: the same die before and after
  roar() {
    const row = (word, f) => `<div class="was"><b>${word}</b><div class="six">${f.map((x) => tile(x, '')).join('')}</div></div>`, order = ['fire', 'left', 'right', 'keep'], sort = (f) => [...f].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    return `<div class="wash hot"></div>${top()}<div class="poster roars"><div class="fire">${bonfire(24)}</div><div class="sheet"><h2>The fire roars!</h2>${row('Before', sort(R.FACES))}${row('Now', sort(R.ROARING))}<p><b>Now 3 sides burn, not 1</b></p><p>This round ends soon!</p></div><button class="go" data-do="roared">Got it</button></div>`;
  },
  invaded() {
    const g = name(s.hauntedBy);
    return `<div class="wash night"></div>${top()}<div class="poster theft"><div class="sheet"><h2>${g} steals ${name(s.turn)}'s roll!</h2><p>${g} throws the dice again. <b>${name(s.turn)} still pays</b> for whatever lands.${beside(s.hauntedBy) ? `<br>An arrow pointing at ${g} brings them back.` : ''}</p></div>${handed(s.hauntedBy, pm(s.hauntedBy, 'out', 'swoop', true))}<button class="go" data-do="take">I'm ${g}</button></div>`;
  },
  // Every round opens the same way: what you get, how long it has to last, and what it's all for
  pass() {
    const p = s.players[s.turn];
    if (opener(s)) return `<div class="wash" style="--c:var(--yellow)"></div>${top()}<div class="poster opener"><div class="sheet"><h2>Round ${s.round}${s.rounds > 1 ? ` of ${s.rounds}` : ''}</h2><p>It lasts until <b>only two are lit</b>. Then those two fight for the jackpot.</p>${lateIn()}</div>
    <ul class="kit"><li>${img('token')}<b>3 sparks</b></li><li>${img('match')}<b>1 match</b><small>reroll your dice</small></li><li>${tile('chaos', '')}<b>1 Chaos Die</b><small>${s.round === 1 ? 'from your second turn' : 'add it to any roll'}</small></li></ul><p class="tag">That's all you each get until ${s.round < s.rounds ? `round ${s.round + 1}` : 'the end'}</p><button class="go" data-do="take">Light the fire</button></div>`;
    return `<div class="wash" style="--c:${F.washOf(s.players[s.turn].face, s.turn)}"></div>${top()}<div class="poster pass"><div class="sheet"><p>Pass to</p><h2>${name(s.turn)}</h2></div>${handed(s.turn, pm(s.turn, mood(p), 'arrive', true))}<p class="holds"><b>${p.sparks}</b><span class="tag">${p.sparks === 1 ? 'spark' : 'sparks'} left</span></p><p class="lit">${R.alive(s) === 3 ? '3 still lit. <b>One more out: showdown!</b>' : `${R.alive(s)} still lit. <b>Showdown at 2.</b>`}</p><button class="go" data-do="take">I'm ${name(s.turn)}</button></div>`;
  },
  maker: () => makerHtml(esc(save.names[editing].trim() || `Player ${editing + 1}`)),
  snuff() {
    const n = name(s.out), ask = save.mic !== 'yes', over = s.then === 'over', third2 = s.then === 'showdown' && s.third === s.out;
    return `<div class="wash night"></div>${top()}<div class="poster snuff"><div class="sheet"><h2>${over ? 'Second place' : third2 ? 'Third place' : 'Out of sparks'}, ${n}!</h2><p id="how">${ask ? (over ? `${half()} Try to look happy.` : third2 && third() ? `A quarter of the fire: <b>${third()} point${third() > 1 ? 's' : ''}</b>. Blow out your candle.` : R.banished(s, s.out) ? 'Blow out your candle.' : "Blow out your candle. You're a ghost now.") : blowing()}</p></div>
    <div class="last" id="last">${pm(s.out, 'worried')}<div class="bigcandle">${img('candle')}<i class="wick" id="wick"></i></div></div>
    <div id="snuffs">${ask ? '<button class="go" data-do="mic">Blow it out</button>' : ''}<button data-do="pinch">Pinch it out${ask ? '' : ' instead'}</button></div></div>`;
  },
  shake() {
    const who = name(R.possessed(s) ? s.hauntedBy : s.turn), few = R.diceCount(s) < Math.min(R.MAX_DICE, s.players[s.turn].sparks);
    const note = R.possessed(s) ? `<p class="note">${name(s.turn)}'s dice. ${name(s.turn)} pays.</p>` : few ? `<p class="note">${s.turns ? 'Second turn: two dice' : 'Going first? Risk just one'}</p>` : s.roaring ? '<p class="note hot">Roaring: 3 sides burn</p>' : '';
    return `${top()}${board()}<div class="panel"><div class="cue">${motionSeen ? phone('shake') : ''}<h2>Your roll, ${who}</h2></div>${note}${hidden()}${s.staked ? `<ul class="four">${Object.entries(CHAOS).map(([k, c]) => `<li>${tile(k, '')}<p><b>${c.name}:</b> ${c.they(who)}</p></li>`).join('')}</ul>` : `<p class="hint">Shake your phone${R.canStake(s) ? '. Feeling brave? Add the Chaos Die' : ''}.</p>`}${s.phase === 'shake' ? `<p class="lit">${R.alive(s) === 3 ? '3 still lit. <b>One more out: showdown!</b>' : `${R.alive(s)} still lit. <b>Showdown at 2.</b>`}</p>` : ''}${R.canStake(s) ? `<button class="odds" data-do="stake" aria-pressed="${s.staked}">${icon('chaos')}${s.staked ? 'Chaos Die is in!' : 'Add the Chaos Die'}<small>${s.staked ? 'Tap to take it out' : 'Once a round'}</small></button>` : ''}<div class="row">${R.possessed(s) ? '' : `<button data-do="untake">Not ${who}?</button>`}<button class="${motionSeen ? '' : 'go'}" data-do="roll">${motionSeen ? 'Tap to roll' : 'Roll'}</button></div></div>`;
  },
  council() {
    return `${top()}${board()}<div class="panel council"><h2>The Council meets!</h2><p class="hint">The fire wants feeding. Argue over who pays, then vote in secret.</p><div class="clock" id="clock" aria-hidden="true">${C.ARGUE}</div><p class="hint">Most votes: burns ${C.PAY}. A tie: nobody does.</p><p class="hint" id="hasty"></p><button class="go" data-do="argued">Vote now</button></div>`;
  },
  // Everyone votes at the same time, each on their own phone
  ballot() {
    return `${top()}${board()}<div class="panel council"><h2 id="head">Who should burn?</h2><div class="clock" id="clock" aria-hidden="true">${SECRET}</div><p class="hint" id="tell">Vote on your phones. No peeking.</p><div class="votebox">${s.players.map((_, i) => `<i class="folded" id="vote${i}"></i>`).join('')}</div></div>`;
  },
  // The last voter puts the phone down, and nothing is read until somebody presses the button
  slips() {
    const n = s.council.votes.length;
    if (!s.council.ready) return `<div class="wash hush"></div>${top()}<div class="poster gather"><h2>Phone down, ${name(s.turn)}!</h2><div class="pit"><div class="fire">${bonfire(12)}</div>${s.council.votes.map((_, i) => `<i class="folded" style="--a:${(360 * i / n).toFixed(0)}deg;--t:${(i * 0.13).toFixed(2)}s"></i>`).join('')}</div><p>All ${n} votes are in. Put the phone in the middle of the table, and everyone lean in.</p><button class="go pulse" data-do="read">Reveal the votes</button></div>`;
    return `${top()}${board()}<div class="panel council reading"><h2 id="head">Silence, please...</h2><div class="dice"><div class="slip" id="slip" style="visibility:hidden"></div></div><p class="hint" id="tell">Who voted for whom? The fire never tells.</p></div>`;
  },
  verdict() {
    const { who } = C.tally(s), n = name(who), have = s.players[who].sparks, short = C.LOSE - (have - 1);
    if (s.council.fight) return `${top()}${board(who)}<div class="panel council"><div class="cue">${motionSeen && !s.council.die ? phone('shake') : ''}<h2 id="head">${motionSeen ? 'Shake it.' : `Your fight, ${n}`}</h2></div><div class="dice"><div class="die hid">${tile('back')}</div></div><p class="hint" id="tell">Spark: every voter burns ${C.BACKFIRE}. Flame: you burn ${C.LOSE}.</p><div id="acts"><button class="${motionSeen ? '' : 'go'}" data-do="dare">${motionSeen ? 'Tap to roll' : 'Roll'}</button></div></div>`;
    return `${top()}${board(who)}<div class="panel council"><h2 id="head">Everyone voted for ${n}. Rude.</h2><p class="hint"><b>Fight:</b> one die, even odds. Win, and every voter burns ${C.BACKFIRE}. Lose, and you burn ${C.LOSE}.${short > 0 ? ' Your last one is safe.' : ''}</p><div class="row"><button data-do="settle">Pay up<small>Burn ${Math.min(C.PAY, have - 1)}</small></button><button class="go" data-do="fight">Fight<small>50/50</small></button></div></div>`;
  },
  choose() {
    return `${top()}${board()}<div class="panel"><div class="cue" id="cue"><h2 id="head">Here they come</h2></div><div class="dice">${s.dice.map(() => `<div class="die hid">${tile('back')}</div>`).join('')}${s.chaos ? `<div class="die hid odd" id="odd">${tile('chaos')}</div>` : ''}</div><div id="acts" style="min-height:92px"></div></div>`;
  },
  over() {
    // Doubled points show their sum, so the score never looks like a mistake
    const { winner, gains } = s.result, m = R.worth(s), won = (n, what) => (m > 1 ? `${what} ${n / m} &times; ${m} = <b>${n}</b>` : `${{ Fire: 'the whole jackpot', 'Half the fire': 'half, for second place', Third: 'a quarter, for third place' }[what] || 'for backing the winner'}`), order = s.players.map((_, i) => i).sort((a, b) => s.players[b].score - s.players[a].score);
    const got = (i) => WINS.reduce((a, k) => a + (gains[i][k] || 0), 0), last = s.round === s.rounds;
    return `${top()}<div class="panel full tallied">${pm(winner, 'champ', 'hero', true)}<h2>${name(winner)} wins round ${s.round}!</h2><p class="gap">${last ? 'That was the last round.' : `${gap()}.<br>${s.rounds - s.round} round${s.rounds - s.round > 1 ? 's' : ''} to go.`}<span class="door" id="door"></span></p>
    <div class="ledger"><div class="heads"><span></span><span></span><b>This round</b><b>Total</b><span></span></div><ul class="score">${order.map((i) => `<li class="${i === winner ? 'win' : ''}">${pm(i)}<span>${name(i)}<small>${[gains[i].fire && won(gains[i].fire, 'Fire'), gains[i].half && won(gains[i].half, 'Half the fire'), gains[i].third && won(gains[i].third, 'Third'), gains[i].ghost && won(gains[i].ghost, 'Haunting'), gains[i].brawl && `<b>${gains[i].brawl}</b> for beating everybody`, (gains[i].bet || gains[i].guess) && `<b>${(gains[i].bet || 0) + (gains[i].guess || 0)}</b> for guessing right`].filter(Boolean).join(', ') || 'Nothing this time'}</small></span><b class="add">+${got(i)}</b><b>${s.players[i].score}</b><i class="tick" id="tick${i}"></i></li>`).join('')}</ul></div>
    <p class="hold" id="tell">Had a good look? Press Ready on your phone.</p><button class="go" data-do="next">Ready</button></div>`;
  },
  done() {
    const ch = R.champions(s), P = s.players, g = R.grudges(s)[0], order = P.map((_, i) => i).sort((x, y) => P[y].score - P[x].score);
    // Written once, when the game ends, and saved with it
    if (!s.heads) { const h = headlines(s, save.told, rng); s = save.night = { ...s, heads: h.heads }; save.told = h.told; store(); }
    const row = (i) => { const [t, c] = award(i); return `<li data-i="${i}" class="${ch.includes(i) ? 'king' : ''}">${pm(i, ch.includes(i) ? 'joy' : mood({ ...P[i], sparks: 3 }))}<span class="who">${place(i)[2]} <b>${name(i)}</b></span><h3 class="label">${esc(t)}</h3><p>${esc(c)}</p><strong>${P[i].score}</strong></li>`; };
    const one = ch.length === 1, rest = one ? order.filter((i) => i !== ch[0]) : order;
    return `<div class="wall ${s.roasted ? '' : 'later'}"><div class="best ${one ? '' : 'tied'}"><div class="champs">${ch.map((i) => pm(i, 'champ', 'hero', one)).join('')}</div><h2>${champs()}</h2>${one ? `<h3 class="label">${esc(award(ch[0])[0])}</h3><p>${esc(award(ch[0])[1])}</p>` : ''}<b class="pts">${P[ch[0]].score} points</b>
    ${g ? `<div class="grudge2">${pm(g.loser, 'angry')}<span><b>Grudge of the night</b>${name(g.loser)} lost ${g.n} to ${name(g.taker)}</span>${pm(g.taker, 'joy')}</div>` : ''}</div>
    <ul class="also ${rest.length < 5 ? 'few' : ''}">${rest.map(row).join('')}</ul>
    <div class="row"><button data-do="home">New players</button><button class="go" data-do="rematch">Again</button></div></div>${s.roasted ? '' : '<div class="cast" id="cast"></div>'}`;
  },
};

// The campfire you hear is the one on the table: bigger and warmer with every spark, small again next round
const tend = (n = atHome ? 1 : s.phase === 'roar' ? 40 : heat(s.fire), loud = true) => fireBed(1 - Math.exp(-n / 10), loud);
const WINS = ['fire', 'half', 'third', 'ghost', 'bet', 'guess', 'brawl'];
let page = 'home', leaf = 0, heart, shown, editing = 0, hush = null;
// Slides name labels sideways so none runs off the screen or hides behind whoever's turn it is
function spread() {
  const at = document.querySelector('.board .seat.now'); if (!at) return;
  const parts = [...at.children].map((e) => e.getBoundingClientRect()).filter((r) => r.width), mid = at.getBoundingClientRect(), cx = mid.left + mid.width / 2;
  for (const e of document.querySelectorAll('.board .seat:not(.now) .tag')) {
    e.style.translate = ''; const r = e.getBoundingClientRect(), hit = parts.filter((q) => q.top < r.bottom && q.bottom > r.top && q.left < r.right + 9 && q.right > r.left - 9); let x = 0;
    if (hit.length) x = r.left + r.width / 2 < cx ? Math.min(...hit.map((q) => q.left)) - 9 - r.right : Math.max(...hit.map((q) => q.right)) + 9 - r.left;
    const edge = $('.board').getBoundingClientRect(); x = Math.max(edge.left + 4 - r.left, Math.min(edge.right - 4 - r.right, x)); if (x) e.style.translate = `${Math.round(x)}px 0`;
  }
}
document.fonts.ready.then(() => spread());
// The panel growing or shrinking moves the seats, so look again
const boardSize = new ResizeObserver(() => spread());
function render() {
  if (!screens[page]) page = 'home'; landed = '';
  run++; stage?.stop(); stage = null; riot?.stop(); riot = null; clearInterval(minding); going2 = false; motion.arm('off'); hush?.(); hush = null; swipe = null; app.classList.remove('swipes'); closeMaker(); clearInterval(heart); clearInterval(ticking); hurl = null; sent = {}; $('#fly').replaceChildren();
  const view = atHome ? page : s.phase, duel = !atHome && view === 'showdown';
  document.body.classList.toggle('duel', duel || (view === 'slips' && !atHome && !!s.council.ready)); document.body.classList.toggle('roaring', !atHome && !!s.roaring && view !== 'done');
  app.innerHTML = screens[view]() + (!atHome && STRIP.includes(view) && !s.gym ? strip() : ''); if (view !== 'over') { ready.clear(); readyAt = 0; } spread(); squeeze(); boardSize.disconnect(); if ($('.board')) boardSize.observe($('.board')); tend();
  // The panel only slides in when the screen really changes.
  app.classList.toggle('still', view === shown || (view === 'choose' && shown === 'shake')); shown = view;
  if (view === 'shake' || (view === 'wild' && !nextLot())) stepUp();
  if (view === 'pass' && !s.turns) { if (s.round === 1) seatedTurn = null; }
  // What a round is comes one card later for anyone who skipped the rules, and right away for anyone who read them before it was there
  if (view === 'pass') { if (!save.seen.start) teach('start'); if (opener(s)) tick(14, () => { if (s.phase === 'pass') acts.take(); }); }
  if (view === 'showdown') {
    die = createD20($('#d20')); again = false; const { duel: d } = s, last = d.rolls[d.up] ?? d.rolls[1 - d.up]; if (last) die.show(last); else die.draw();
    if (d.done) conclude(); else { duelTurn(); if (!d.tries[0]) { sfx.wild(); say('Showdown'); host.say('duel'); } teach('duel', { ghosts: s.players.length > 2 }); }
  }
  if (view === 'wild') {
    if (!nextLot()) playWild(); else { spinning = 0; document.querySelectorAll('.cube3').forEach((c) => pose(c, [1, 0], 0)); }
    if (s.wild.who === null) { sfx.wild(); burst([innerWidth / 2, innerHeight * 0.4], 16, { up: 260, wide: 200, size: 30, ms: 1400 }); say(`Wild turn, ${s.players[s.turn].name}`); host.say('wild'); }
    teach('wild');
  }
  // Once everyone has seen a ghost do this, and the fire roar, neither waits for a button any more
  if (view === 'invaded') { sfx.boo(); host.say('ghost'); say(`${s.players[s.hauntedBy].name}'s ghost takes over the roll`); if (brisk('haunt') < 1) tick(4, () => { if (s.phase === 'invaded') acts.take(); }); }
  if (view === 'roar') { sfx.roar(); host.say('roar'); say('The fire roars'); if (brisk('roar') < 1) tick(8, () => { if (s.phase === 'roar') acts.roared(); }); }
  if (view === 'bout') playBout();
  if (view === 'final') { const x2 = R.worth(s) > 1; sfx.wild(); host.say(x2 ? 'final' : 'final.big'); say(`Final round. ${x2 ? 'Every point counts double' : 'Your last chance'}`); tick(16, () => { if (s.phase === 'final') acts.opened(); }); }
  if (duel) { sfx.heart(); heart = setInterval(() => { if (!document.hidden) sfx.heart(); }, 1200); }
  if (view === 'shake' && !Object.keys(s.calls || {}).length) judged = null;
  if (view === 'council') hasty.clear();
  if (view === 'over') door();
  if (view === 'brawl') playBrawl();
  if (view === 'shake') teach('roll', {}, () => (R.canStake(s) ? teach : (a, b, f) => f())('chaos', {}, () => motion.arm('shake')));
  if (view === 'choose') reveal();
  if (view === 'council') { say('The Council. Argue, then vote in secret'); host.say('council'); sfx.wild(); tick(C.ARGUE, () => set(C.argued(s))); teach('council', { fight: s.players.length > 3 }); }
  if (view === 'ballot') { ballots = {}; sfx.slide(); host.say('ballot'); say('Vote on your phones'); tick(SECRET, count); }
  if (view === 'slips') { readSlips(); }
  if (view === 'verdict') { if (s.council.die) playDare(); else if (s.council.fight) motion.arm('shake'); else { sfx.breath(); say($('#head').textContent); } }
  // The candle is a ceremony once a round each. Anyone who came back just to go out again gets the short one
  if (view === 'snuff') { const quick = (s.doused || []).includes(s.out) && s.then === 'pass'; if (!quick) { if (s.then !== 'over') host.say(s.then === 'showdown' && s.third === s.out ? 'third' : 'out'); if (save.mic === 'yes') hear(); } else { $('#how').textContent = 'Again.'; $('#snuffs').innerHTML = ''; const me = run; wait(1100).then(() => { if (me === run) blowOut(true); }); } }
  if (view === 'tour') { if ($('#d20')) createD20($('#d20')).show(20); say($('#leaf').textContent); host.rule(TOUR(rounds(), save.names.length)[leaf].say); }
  if (view === 'maker') startMaker({ onSave: wear, rustle: sfx.slap });
  if (view === 'over') sfx.win();
  if (view === 'done') { if (!s.roasted) host.say('awards'); roastAll(); } else aired.clear(); dayAndNight();
  if (view === 'home' || view === 'pass') hold();
  if (view === 'pass') sfx.slide();
  if (view === 'pass') say(`Round ${s.round}`);
}

// ---- duels ----
// `stage` runs the mini game that's on (see stage.js). Its progress isn't saved: a TV that restarts goes back to the practice.
const boot = Date.now().toString(36);
let stage = null, minding = 0, going2 = false, bothAt = 0;
const badge = (g) => `<span class="badge2">${{ flap: `${img('wing')}${img('post')}`, snip: img('bomb'), trap: img('tile'), shove: `${img('mallow-pink')}${img('mallow-mint')}`, toast: img('mallow-gold'), draw: '<b>NOW</b>' }[g]}</span>`;
const headline = (a, b) => { const h = $('#head'), t = $('#tell'); if (!h) return; h.innerHTML = a; if (b !== undefined) { t.innerHTML = b; t.hidden = !b; } say(plain(h) + (b ? `. ${plain(t)}` : '')); squeeze(); };
const LATE = 30000, late2 = () => bothAt && Date.now() - bothAt > LATE, unbet = () => (s.gym ? [] : B.missing(s).filter(awake));
function makeStage(practice) {
  const b = s.bout, me = run;
  stage = createStage({ game: b.game, el: $('#stage'), practice, rng, host, tell: mirror, who: b.who.map((i) => ({ name: name(i), plain: s.players[i].name, look: F.look(s.players[i].face, i), mask: (m) => pm(i, m) })),
    head: (a, c) => { if (me === run && !practice) headline(a, c); }, note: (k, t) => { const e = $(`#note${k}`); if (e) { e.innerHTML = `<small>Practice</small>${t}`; e.classList.remove('pop2'); void e.offsetWidth; e.classList.add('pop2'); } }, react: (k, f) => react(b.who[k], f),
    done: (side) => { if (me === run) { sfx.win(); set(B.won(s, side)); } } });
}
// What's at stake, and who everyone is waiting for
function boutFoot() {
  const b = s.bout, foot = $('#foot'); if (b?.step !== 'brief' || !foot) return; const slow = b.who.filter((_, k) => !b.ready[k]).map(name), bets = unbet().map(name), list = (a) => (a.length > 2 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a.join(' and '));
  const pay = [0, 1].map((k) => B.stake(s, k)), dry = pay.filter((p) => p.fire).map((p) => `${name(p.lose)} has ${p.paid || 'none'} to spare, so the fire pays ${p.fire}.`)[0];
  foot.innerHTML = `${s.gym ? '<p>Just for fun. Nothing to lose but your dignity.</p>' : `<p>Winner takes <b>${B.STAKE} sparks</b> from the loser. ${dry || ''}</p>`}<p class="wait2">${slow.length ? `Practice, then press ready: <b>${list(slow)}</b>` : ''}${slow.length && bets.length ? '<br>' : ''}${bets.length ? `Still to bet: <b>${list(bets)}</b>` : ''}</p>`;
  b.who.forEach((i, k) => $(`#seat${i}`)?.classList.toggle('set', b.ready[k])); squeeze();
}
function ripe() { const b = s.bout; if (b?.step === 'brief' && b.ready.every(Boolean) && !unbet().length) { const me = run; setTimeout(() => { if (me === run && s.bout?.step === 'brief' && !unbet().length) set(B.fight(s)); }, 700); } }
const backing = (k) => (s.gym ? [] : B.bettors(s).filter((i) => s.bout.bets[i] === k));
const showBets = (cls = () => '') => [0, 1].forEach((k) => { $(`#back${k}`).innerHTML = backing(k).map((i) => `<li class="${cls(i)}">${pm(i, s.bout.step === 'result' ? (B.right(s, i) ? 'joy' : 'sad') : 'happy')}<span>${name(i)}</span></li>`).join(''); });
async function boutOff(i) { const me = run; clearInterval(minding); stage?.stop(); $('#foot').innerHTML = ''; headline("The duel's off", `${name(i)}${left2(i) ? ' left' : "'s phone fell asleep"}. Nobody loses anything.`); mirror(); await wait(3200); if (me !== run) return; if (s.gym) acts.gymnasium(); else set(B.off(s)); }
async function playBout() {
  const me = run, b = s.bout; if (b.step === 'menu') { host.stop(); return; }
  if (b.step === 'pick') { sfx.wild(); host.say('bout'); say(`Duel! ${s.players[s.turn].name}, pick somebody to fight`); teach('bout', { fire: s.fire }); return; }
  // Whoever is fighting has to have their phone awake. Ten seconds' grace, then it's called off.
  if (b.step !== 'result') minding = setInterval(() => { const i = b.who.find((k) => !awake(k) && Date.now() - (away.get(s.uids?.[k]) || 0) > 10000); if (i !== undefined) boutOff(i); else if (b.step === 'brief') { boutFoot(); mirror(); ripe(); } }, 1000);
  if (b.step === 'brief') { bothAt = b.ready.every(Boolean) ? Date.now() : 0; sfx.slide(); host.say(`bout.${b.game}`); makeStage(true); boutFoot(); say(`${B.GAMES[b.game].name}. ${B.GAMES[b.game].goal}`); return; }
  if (b.step === 'play') {
    going2 = true; if (!s.gym) { showBets(); host.say('bout.go'); } headline(B.GAMES[b.game].goal, ''); mirror();
    for (const n of [3, 2, 1]) { $('#stage').innerHTML = `<b class="three">${n}</b>`; sfx.heart(); await wait(1000); if (me !== run) return; }
    going2 = false; $('#stage').innerHTML = ''; sfx.count(0); makeStage(false); mirror(); return;
  }
  const { win, lose, paid, fire } = B.stake(s, b.winner), W = name(win), L = name(lose), k = b.winner; $(`#seat${win}`).classList.add('won'); $(`#seat${lose}`).classList.add('beat'); $(`#seat${win} .who3`).innerHTML = pm(win, 'champ', '', true); $('#stage').innerHTML = `<div class="hero2 swoop">${pm(win, 'champ', 'hero', true)}</div>`; if (!s.gym) showBets(); react(lose, 'sad'); host.say('bout.won');
  headline(`${W} wins the duel!`, s.gym ? `${L} demands a rematch.` : paid && fire ? `${L} pays ${paid}, and the fire pays ${fire}.` : paid ? `${L} hands over ${paid} spark${paid > 1 ? 's' : ''}.` : fire ? `${L} keeps their last one, so the fire pays ${fire}.` : `${L} is down to their last spark and the fire is empty. ${W} wins nothing but glory.`);
  if (s.gym) { await wait(4200); if (me === run) acts.gymnasium(); return; }
  const from = $(`#seat${lose}`), to = $(`#seat${win}`), count = (e) => e.querySelector(':scope>b');
  for (let j = 0; j < paid + fire; j++) fly(j < paid ? from : $('#foot'), to, 500 + j * 420, j < paid ? count(from) : null, count(to));
  await wait(2700); if (me !== run) return; const good = B.bettors(s).filter((i) => B.right(s, i)), bad = B.bettors(s).filter((i) => b.bets[i] !== null && !B.right(s, i)), m = B.BET * R.worth(s);
  $('#foot').innerHTML = `${good.length ? `<p class="yes">Bet right: <b>+${m} point${m > 1 ? 's' : ''}</b></p>` : ''}${bad.length ? '<p class="no">Bet wrong: <b>the silly hat</b></p>' : ''}`; showBets((i) => (B.right(s, i) ? 'yes' : 'no')); document.querySelectorAll('.bets2 .no').forEach((e) => e.insertAdjacentHTML('beforeend', img('hat', 'dunce'))); document.querySelectorAll('.bets2 .yes').forEach((e) => e.insertAdjacentHTML('beforeend', `<em>+${m}</em>`)); told2 = me; squeeze(); mirror();
  if (bad.length) { sfx.womp(); wait(1500).then(() => { if (me === run) host.say('bout.shame'); }); } else if (good.length) sfx.joy(); await wait(good.length + bad.length ? 5200 : 1500); if (me === run) set(B.collect(s));
}
let told2 = -1;
// What the phones are told about a duel
function boutInfo() {
  if (atHome || s.phase !== 'bout') return null; const b = s.bout, G = B.GAMES[b.game], g = R.grudges(s);
  return { step: going2 ? 'go' : b.step, game: b.game || '', name: G?.name || '', goal: G?.goal || '', how: G?.how || '', who: b.who, gym: !!s.gym, foes: b.step === 'pick' ? B.foes(s, awake).map((i) => ({ i, lost: g.find((x) => x.loser === s.turn && x.taker === i)?.n || 0, took: g.find((x) => x.loser === i && x.taker === s.turn)?.n || 0 })) : [],
    bets: b.step === 'brief' ? b.bets.map((x) => x !== null) : b.bets, ready: b.ready, wait: b.step === 'brief' ? unbet() : [], late: b.step === 'brief' && !!late2(), st: stage?.state() || null, run: `${boot}.${run}`, pts: B.BET * R.worth(s), won: b.winner, paid: b.winner !== null ? (({ paid, fire }) => [paid, fire])(B.stake(s, b.winner)) : null, told: told2 === run };
}
// What the phones say back. Only the two fighting can play, and only the others can bet.
function boutMove(i, m) {
  if (atHome || s.phase !== 'bout') return; const b = s.bout, side = b.who.indexOf(i), change = (n) => { keep(n); boutFoot(); mirror(); ripe(); };
  if (m.k === 'bet') { if (b.step === 'brief' && !s.gym && side < 0 && (+m.i === 0 || +m.i === 1)) { change(B.bet(s, i, +m.i)); sfx.stamp(); } return; }
  if (side < 0 || tip.open) return;
  if (m.k === 'ready') { if (b.step === 'brief' && !b.ready[side]) { sfx.stamp(); const n = B.ready(s, i); if (n.bout.ready.every(Boolean)) bothAt = Date.now(); change(n); } }
  else if (m.k === 'late') { if (b.step === 'brief' && late2() && b.ready.every(Boolean)) set(B.fight(s)); }
  else if (m.k === 'try') { if (b.step === 'brief') stage?.tried(side, m); }
  else if (b.step === 'brief' || b.step === 'play') stage?.hear(side, m);
}

// Between turns The Host opens each round, and counts the candles once when it's down to three
let again2 = false, three = 0;
function passing() {
  if (!s.turns) { three = 0; const old = again2; again2 = false; if (s.phase === 'wild') return; if (s.round === 1) host.say(old ? 'again' : 'begin'); else if (s.round < s.rounds) host.say(s.players.some((p) => p.late === s.round) ? 'late' : s.round === 2 ? 'midnight' : 'fresh'); return; }
  if (!three && s.players.length > 3 && s.players.filter((p) => p.sparks).length === 3) { three = 1; host.say('three'); }
}
// Nobody moves on from the scores until everyone whose phone is awake has said so. If someone's vanished into the
// kitchen, the others may go without them after a while.
const ready = new Set(), PATIENT = 30000; let readyAt = 0;
const waitingFor = () => s.players.map((_, i) => i).filter((i) => awake(i) && !ready.has(i)), late = () => readyAt && Date.now() - readyAt > PATIENT;
function isReady(i) {
  if (s.phase !== 'over' || ready.has(i)) return; ready.add(i); readyAt ||= Date.now(); sfx.stamp(); allReady();
}
// Whoever turned up during the game sits down for the next round
const guests = () => (atHome || s.gym ? [] : (room?.seats || []).filter((p) => p.here && !s.uids.includes(p.uid)).slice(0, R.roomFor(s)));
function door() { const e = $('#door'), l = guests().map((p) => esc(p.name)); if (e) e.innerHTML = l.length ? `Joining next round: <b>${l.join(', ')}</b>` : !R.last(s) && s.players.length < R.MAX_PLAYERS && room ? `Room for more! Code <b>${room.code}</b>` : ''; }
function allReady() {
  if (atHome || s.phase !== 'over' || !ready.size) return; ready.forEach((i) => $(`#tick${i}`)?.classList.add('on')); const left = waitingFor();
  if (!left.length) { acts.next(); return; } const t = `Waiting for ${left.length > 3 ? `${left.length} more` : left.map((i) => s.players[i].name).join(' and ')}`; if ($('#tell') && $('#tell').textContent !== t) $('#tell').textContent = t;
}
// ---- the ending: one award at a time, last place first, then the winner at sunrise ----
const award = (i) => roastOf(s, s.heads[i]);
// [how many are level, the place in words, the place in short]
function place(i) {
  const v = s.players.map((p) => p.score), at = 1 + v.filter((x) => x > v[i]).length, level = v.filter((x) => x === v[i]).length, th = ['', '1st', '2nd', '3rd'][at] || `${at}th`;
  return [level, level > 1 ? `Tied for ${th}` : at === v.length ? 'Last place' : at === 2 ? 'Second place' : at === 3 ? 'Third place' : `${th} place`, th];
}
const champs = () => { const ch = R.champions(s); return ch.length > 2 ? `${ch.length}-way tie!` : ch.length > 1 ? `${ch.map(name).join(' and ')} tie!` : `${name(ch[0])} wins!`; };
// Whose award has been read out. A phone hears about its own no sooner than the room does
const aired = new Set(); let roasting = null;
const castInfo = () => (s.phase !== 'done' || !s.heads ? null : s.players.map((_, i) => (s.roasted || aired.has(i) ? { t: award(i)[0], c: award(i)[1], p: place(i)[1], w: R.champions(s).includes(i) ? R.champions(s).length : 0 } : null)));
async function roastAll() {
  if (s.roasted) return;
  const me = run, P = s.players, ch = R.champions(s), box = $('#cast'), queue = P.map((_, i) => i).filter((i) => !ch.includes(i) && !aired.has(i)).sort((a, b) => P[a].score - P[b].score); let skip = false;
  // "Next" cuts a card short, but never so fast that a phone full of thumbs can hide somebody's award
  const hold2 = async (ms, least = 1500) => { skip = false; const t0 = Date.now(); while (me === run && Date.now() - t0 < ms && !(skip && Date.now() - t0 > least)) await new Promise((r) => setTimeout(r, 60)); return me === run; };
  roasting = () => { skip = true; }; const gone = () => { if (me === run || s.phase !== 'done') roasting = null; };
  box.innerHTML = '<div class="bill open"><h2>The awards</h2><p>Nobody asked. You\'re getting them anyway.</p></div>'; mirror();
  if (!await hold2(4200)) return gone();
  for (const i of queue) {
    const [t, c] = award(i); aired.add(i);
    box.innerHTML = `<div class="bill"><em class="rank">${place(i)[1]}</em>${pm(i, place(i)[1] === 'Last place' ? 'sad' : place(i)[1] === 'Second place' ? 'angry' : 'joy', 'hero')}<div class="said"><h2>${name(i)}</h2><h3 class="label">${esc(t)}</h3><p>${esc(c)}</p><b class="pts">${P[i].score} point${P[i].score === 1 ? '' : 's'}</b></div></div>`;
    sfx.stamp(); say(`${P[i].name}, ${place(i)[1]}: ${t}. ${c}`); mirror(); if (!await hold2(4200)) return gone();
  }
  box.innerHTML = '<div class="bill open"><h2>And the winner...</h2></div>'; sfx.heart(); mirror(); if (!await hold2(2000, 1200)) return gone();
  ch.forEach((i) => aired.add(i)); const one = ch.length === 1, [t, c] = award(ch[0]);
  box.innerHTML = `<div class="bill win ${one ? '' : 'tied'}"><div class="champs">${ch.map((i) => pm(i, 'champ', 'hero', one)).join('')}</div><h2>${champs()}</h2>${one ? `<h3 class="label">${esc(t)}</h3><p>${esc(c)}</p>` : ''}<b class="pts">${P[ch[0]].score} points${one ? '' : ' each'}</b></div><div class="scraps" aria-hidden="true">${Array.from({ length: 26 }, (_, k) => `<i style="--x:${(k * 37 + 5) % 100};--d:${(k * 13 % 26) / 8}s;--s:${3.4 + k % 5 * 0.5}s;--c:var(--${['red', 'yellow', 'blue', 'green', 'orange'][k % 5]})"></i>`).join('')}</div>`;
  sfx.win(true); host.say(one ? 'over' : 'over.tie'); say(plain($('.win h2'))); mirror(); if (!await hold2(9000, 3000)) return gone();
  s = save.night = { ...s, roasted: true }; store(); box.remove(); $('.wall').classList.remove('later'); setTimeout(() => { roasting = null; mirror(); }, 50);
}
// ---- the night passes: dusk in the first round, midnight in between, sunrise in the last ----
const hour = () => (atHome ? 'dusk' : s.phase === 'done' ? 'dawn' : s.rounds < 2 ? 'night' : s.round === 1 ? 'dusk' : s.round >= s.rounds ? 'dawn' : 'night');
const SKY = { dusk: 'art/scene-dusk.webp', night: 'art/scene.webp', dawn: 'art/scene-dawn.webp' }; let clockwork = '';
function dayAndNight() {
  const h = hour(); if (h === clockwork) return; const img = $('#scene'), first = !clockwork; clockwork = h; document.body.dataset.hour = h; const next = new Image(); next.src = SKY[h];
  const show2 = () => { if (clockwork !== h) return; if (!first && !calm) { const old = img.cloneNode(); old.id = ''; old.className = 'sky2'; img.after(old); old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 2400, easing: 'steps(12)' }).finished.finally(() => old.remove()); } img.src = SKY[h]; if (first) setTimeout(() => Object.values(SKY).forEach((x) => { new Image().src = x; }), 4000); };
  next.decode().then(show2, show2);
}

// Keep the pictures in play decoded, so nobody's mask blinks in late
let kept = [], keptFor = '';
function hold() { const f = atHome ? save.faces : s.players.map((p) => p.face), k = String(f); if (k !== keptFor) { keptFor = k; kept = preload(f); } return kept; }
// The whole table jumps a little when something lands
const thud = (sound = 'pat') => { sfx[sound]?.(); if (!calm) app.animate([{ transform: 'translateY(4px)' }, { transform: 'translateY(-2px)' }, { transform: 'none' }], { duration: 130, easing: 'ease-out' }); };

// ---- a turn ----
async function doRoll(again) {
  if (busy) return;
  unpreview(); clearCue();
  if (!again && s.phase !== 'shake') return;
  busy = true; motion.arm('off');
  document.querySelectorAll('.die.hid').forEach((d) => d.classList.add('shake'));
  if (again) { sfx.match(); host.say('match'); } else sfx.shake(320); await wait(350);
  busy = false;
  if (atHome) return;   // left through the menu mid-roll: the dice were never thrown
  set(again ? R.push(s, rng) : R.roll(s, rng));
}

// ---- call the roll: everybody else guesses whether any die lands on a flame ----
let judged = null;   // how the last guesses went, for the phones
function tally() {
  const r = K.judge(s); keep(r.s); judged = Object.keys(r.res).length ? { burned: r.burned, res: r.res } : null; if (!judged) return;
  for (const [i, [ok, , pts]] of Object.entries(r.res)) { const e = $(`#seat${i} .guess`); if (!e) continue; e.className = `guess ${ok ? 'yes' : 'no'}`; e.innerHTML = tile('fire', ''); e.classList.toggle('nope', r.burned !== ok); if (pts) $(`#seat${i}`).insertAdjacentHTML('beforeend', `<em class="delta up called">+${pts} pt${pts > 1 ? 's' : ''}</em>`); }
  if (Object.values(r.res).some((x) => x[2])) { sfx.joy(); const e = $('#strip'); if (e) e.outerHTML = strip(); } const me = run; setTimeout(() => { if (me === run) document.querySelectorAll('.guess,.called').forEach((e) => e.remove()); }, 2600); mirror();
}
function guessed(i, burn) {
  if (atHome || !K.canCall(s, i) || (s.phase === 'choose' && !$('.die.hid'))) return; const first = !(i in s.calls); keep(K.call(s, i, burn)); if (first) { sfx.pat(); $(`#seat${i}`)?.insertAdjacentHTML('beforeend', chip(i)); } mirror();
}

// ---- throwing things at masks: slips you vote with ----
// While `hurl` is set, anything with class "throw" can be dragged at the seats in `ids`. Whoever is lit gets it, every time.
let hurl = null, sealed = -1, ticking = 0;
function throwing(ids, { done, tell, word, blank }) {
  hurl = { ids, done, tell, word, blank, on: null, held: null };
  $('.board').classList.add('picking'); document.querySelectorAll('.seat').forEach((e) => e.classList.toggle('open', ids.includes(+e.dataset.seat)));
  light(null);
}
function light(i) {
  if (!hurl) return; if (i !== hurl.on && i !== null) { sfx.tap(); }
  hurl.on = i; document.querySelectorAll('.seat').forEach((e) => e.classList.toggle('lit', +e.dataset.seat === i));
  $('#tell').innerHTML = i === null ? hurl.blank() : hurl.tell(i); const b = $('[data-do=hurl]'); if (b) { b.disabled = i === null; b.textContent = i === null ? 'Pick a mask' : hurl.word; }
}
function grab(e) {
  const t = e.target.closest('.throw'), seat = e.target.closest('.seat.open'); if (e.target.closest('button') || hurl.held) return;
  if (seat) { light(+seat.dataset.seat); return; } if (!t) return;
  e.preventDefault(); app.setPointerCapture(e.pointerId); const r = t.getBoundingClientRect(); hurl.held = { el: t, at: [r.left + r.width / 2, r.top + r.height / 2], down: [e.clientX, e.clientY] }; t.classList.add('held');
  hurl.spots = hurl.ids.map((i) => { const m = $(`#seat${i} .mask`).getBoundingClientRect(); return [i, m.left + m.width / 2, m.top + m.height / 2, m.width / 2]; });
}
function drag(e) {
  const h = hurl?.held; if (!h) return; const [dx, dy] = [e.clientX - h.down[0], e.clientY - h.down[1]], now = [h.at[0] + dx, h.at[1] + dy];
  h.el.style.transform = `translate(${dx}px,${dy}px) scale(1.12)`; const i = lit(h.at, now, hurl.spots); if (i !== hurl.on) light(i); dots(i === null ? null : now, i);
}
// A dotted trail from the finger to whoever is lit
function dots(from, i) {
  let d = [...document.querySelectorAll('.dot')]; if (!from) { d.forEach((e) => e.remove()); return; }
  while (d.length < 6) { const e = document.createElement('i'); e.className = 'dot'; $('#fly').append(e); d.push(e); }
  const [, x, y] = hurl.spots.find(([k]) => k === i); d.forEach((e, k) => { const t = (k + 1) / 7; e.style.transform = `translate(${from[0] + (x - from[0]) * t - 5}px,${from[1] + (y - from[1]) * t - 5}px)`; });
}
function release(cancel) {
  const h = hurl?.held; if (!h) return; hurl.held = null; dots(null); h.el.classList.remove('held');
  if (cancel || hurl.on === null) { h.el.style.transform = ''; light(null); sfx.pat(); return; }
  hurlIt(h.el);
}
function hurlIt(el = $('.throw')) { if (!hurl || hurl.on === null || !el) return; const { on, done } = hurl; el.classList.remove('throw'); done(on, el); }
// Counts down in whole seconds, and waits while the menu is open or the phone is away
function tick(secs, end) {
  let left = secs; const me = run; clearInterval(ticking);
  ticking = setInterval(() => { if (me !== run) return; if (paused()) return; left--; const c = $('#clock'); if (c) { c.textContent = Math.max(0, left); c.classList.toggle('late', left <= 3); } if (left > 0 && left <= 3) sfx.clack(0.8); if (left <= 0) { clearInterval(ticking); end(); } }, 1000);
}

// ---- the Chaos Die ----
const TWIST = Object.fromEntries(Object.entries(CHAOS).map(([k, c]) => [k, c.shout]));
let landed = '';   // the Chaos Die's side, once everyone can see it
// Every number this roll would change, as badges on the masks
function forecast(moves) {
  unpreview(); $('.board').classList.add('tally'); const by = new Map(); for (const [a, b] of moves) { by.set(a, (by.get(a) || 0) - 1); by.set(b, (by.get(b) || 0) + 1); }
  for (const [k, n] of by) if (n) (k === 'fire' ? $('#fire>b') : $(`#seat${k}`)).insertAdjacentHTML('beforeend', `<em class="delta ${k === 'fire' ? (n > 0 ? 'pot' : 'down') : n > 0 ? 'up' : 'down'}">${n > 0 ? '+' : '\u2212'}${Math.abs(n) * (k === 'fire' ? R.worth(s) : 1)}</em>`);
}
// What this roll does, in plain words
function meaning() {
  const me = s.turn, moves = R.chaosMoves(s), mine = moves.filter(([a]) => a === me).length, got = moves.filter(([a, b]) => b === me && a !== 'fire').length, loot = moves.filter(([a]) => a === 'fire').length, arrows = s.dice.filter((d) => d === 'left' || d === 'right').length, out = s.dice.some((d) => d !== 'keep');
  const burns = s.dice.filter((d) => d === 'fire').length, prize = loot ? ` You rob the fire of <b>${loot}</b>.` : '';
  // Whatever it can't do, it says so, and says what happens instead
  const rob = loot ? `So you rob the jackpot of <b>${loot}</b> instead.` : 'The jackpot is empty too, so nothing happens.', still = burns ? ` Your ${burns > 1 ? `${burns} flames` : 'flame'} still burn${burns > 1 ? '' : 's'}.` : '';
  if (s.chaos === 'double') return out ? `You lose <b>${mine === s.players[me].sparks ? `all ${mine}` : mine}</b> instead of ${s.dice.filter((d) => d !== 'keep').length}.` : loot ? `All sparks, twice! You rob the jackpot of <b>${loot}</b>.` : 'Twice nothing is still nothing.';
  if (s.chaos === 'reverse') return !out ? `You rolled no arrows to turn around. ${rob}` : !arrows ? `You rolled no arrows to turn around.${still}` : got ? `You take <b>${got}</b>${got < arrows ? '. The rest had nothing to spare' : ''}.${still}` : `But your neighbors are on their last spark, and nobody can take that.${still}`;
  if (s.chaos === 'potato') return !out ? `You rolled all sparks, so there's nothing to pay. ${rob}` : "Everyone else is on their last spark, and nobody can take that. So you pay.";
  const hit = moves.filter(([a]) => a !== me && a !== 'fire').length; return `${hit ? `${hit} other${hit > 1 ? 's' : ''} burn${hit > 1 ? '' : 's'} 1.${hit < s.players.length - 1 ? ' Last sparks are safe.' : ''}` : 'But everyone else is on their last spark, and nobody can take that.'}${mine ? ` You still lose <b>${mine}</b> from your own roll.` : loot ? ` And you rob the jackpot of <b>${loot}</b>.` : ''}`;
}
// The Chaos Die lands last, after flickering through what it could be
async function twist() {
  const quick = !s.pushedNow && s.potato === null && brisk('twist') < 1, me = run, d = $('#odd'); if (s.potato !== null) { d.outerHTML = `<div class="die odd" id="odd">${tile(s.chaos, '')}</div>`; twisted(); return; }
  if (!s.pushedNow) {
    $('#head').textContent = 'And the Chaos Die...'; say($('#head').textContent); d.classList.add('shake');
    for (let k = quick ? 5 : 0; k < 9; k++) { d.innerHTML = tile(R.CHAOS[k % 4], '???'); sfx.clack(0.5); if (!await pause(90 + k * 28, me)) return; }
  }
  landed = s.chaos; d.className = 'die odd pop'; d.innerHTML = tile(s.chaos, 'Chaos'); thud('die'); sfx.wild(); burst(middle(d), 12, { up: 120, wide: 110, size: 22 }); host.say(`odd.${s.chaos}`); $('#head').textContent = TWIST[s.chaos]; say(TWIST[s.chaos]);
  if (await pause(700, me)) twisted();
}
const relabel = (f) => document.querySelectorAll('.die:not(.odd)').forEach((e, i) => { if (s.dice[i] === 'left' || s.dice[i] === 'right') e.querySelector('small').innerHTML = f(s.dice[i]); });
function twisted() {
  landed = s.chaos;
  if (s.potato !== null) { unleash(); return; }   // closed halfway through: carry on
  const who = R.catchers(s), me = run, push = R.canPush(s) ? '<button data-do="push">Strike a match<small>Reroll your dice</small></button>' : '';
  if (s.chaos === 'reverse') relabel((d) => facing(d === 'left' ? R.leftOf(s) : R.rightOf(s)));
  $('#head').textContent = TWIST[s.chaos]; $('#acts').style.minHeight = 0;
  $('#acts').innerHTML = `${who.length ? '' : `<p class="rule">${CHAOS[s.chaos].they(name(s.turn))}</p>`}<p class="hint" id="tell">${who.length ? '' : meaning()}</p><div class="row">${push}${who.length ? '<button class="go" data-do="hurl" disabled>Pick a mask</button>' : `<button class="go" data-do="unleash">${s.chaos === 'mercy' ? 'Show no mercy' : 'Make it happen'}</button>`}</div>`;
  if (!who.length) { forecast(R.chaosMoves(s)); say($('#tell').textContent); return; }
  $('#odd').classList.add('throw'); unpreview(); say('Throw this roll at someone');
  throwing(who, { word: 'Throw it', blank: () => { unpreview(); return 'Someone else pays for this roll. <b>Throw it at a mask!</b>'; },
    tell: (i) => { const t = R.handOver(s, i), pays = R.chaosMoves(t).length; forecast(R.chaosMoves(t)); return `${name(i)} pays <b>${pays}</b>${pays < s.dice.filter((d) => d !== 'keep').length ? ', all but their last' : ''}.`; },
    done: async (i, el) => { calmDown(); const [x, y] = middle($(`#seat${i}`)), r = el.getBoundingClientRect(), a = new DOMMatrix(getComputedStyle(el).transform); s = save.night = R.handOver(s, i); store(); $('#acts').innerHTML = ''; sfx.whoosh(0.6);
      if (!calm) await el.animate([{ transform: getComputedStyle(el).transform }, { transform: `translate(${x - r.left - r.width / 2 + a.e}px,${y - r.top - r.height / 2 + a.f}px) rotate(260deg) scale(.6)` }], { duration: 420, easing: 'steps(9)' }).finished.catch(() => {});
      el.style.transform = ''; if (me === run) unleash(); } });
}
// Puts the throwing away again
function calmDown() { hurl = null; $('#odd')?.classList.remove('throw', 'held'); $('.board').classList.remove('picking'); document.querySelectorAll('.seat').forEach((e) => e.classList.remove('open', 'lit')); }
// It all happens, one spark at a time, and then says who ended up with what
async function unleash() {
  if (s.phase !== 'choose' || !s.chaos || (s.potato === null && R.catchers(s).length)) return;
  const me = run, after = R.settle(s), moves = R.chaosMoves(s), to = s.potato, place = (x) => (x === 'fire' ? $('#fire') : $(`#seat${x}`)), count = (x) => (x === 'fire' ? $('#burnt') : $(`#seat${x}>b`));
  const tell = (t) => { $('#acts').innerHTML = `<p class="hint" id="tell">${t}</p>`; say($('#tell').textContent); };
  $('.board').classList.add('chaotic'); if (to !== null) { relabel((d) => facing(d === 'left' ? R.leftOf(s, to) : R.rightOf(s, to))); $('#head').textContent = `${s.players[to].name} pays!`; $(`#seat${to}`).classList.add('chosen'); tell(`They got your whole roll.`); } else tell(meaning());
  forecast(moves); if (!await pause(to === null ? 500 : 1500, me)) return; unpreview();
  document.querySelectorAll('.die:not(.odd)').forEach((e, i) => { if (s.dice[i] !== 'keep') e.classList.add('gone'); });
  s.players.forEach((p, k) => {
    const n = after.players[k].sparks - p.sparks, V = s.players[s.turn].name; if (!n || k === s.turn) return;
    news(k, n > 0 ? `+${n} from ${to === null ? V : s.players[to].name}${p.sparks ? '' : ". You're back!"}` : to === k ? `Hot potato! ${V}'s roll cost you ${-n}` : s.chaos === 'mercy' ? `No mercy: you burned ${-n}` : `${V} took ${-n} from you`, n > 0);
  });
  // The rest of the table burning at once is quicker, so it feels like one big whoosh
  for (const [a, b] of moves) { fly(place(a), place(b), 0, count(a), count(b), () => { if (b === 'fire') flare(); }, { size: 70, ms: 750 }); if (!await pause(s.chaos === 'mercy' && a !== s.turn ? 260 : 620, me)) return; }
  if (!await pause(moves.length ? 900 : 300, me)) return;
  const had = (i) => s.players[i].sparks, now = (i) => after.players[i].sparks, d = (i) => now(i) - had(i), i = s.turn;
  if (to !== null) { react(to, 'angry', $(`#seat${i}`)); react(i, 'joy'); tell(`${name(to)} had ${had(to)}. Now <b>${now(to)}</b>. Thanks, ${name(i)}.`); }
  else {
    if (d(i)) react(i, d(i) > 0 ? 'joy' : 'sad'); else if (s.chaos === 'mercy') react(i, 'joy');
    const hurt = s.players.map((_, k) => k).filter((k) => k !== i && d(k) < 0); if (hurt.length) react(hurt.reduce((x, y) => (had(y) > had(x) ? y : x)), 'angry', $(`#seat${i}`));
    tell(`${name(i)} had ${had(i)}. ${d(i) ? `Now <b>${now(i)}</b>.` : `Still <b>${now(i)}</b>.`}${s.chaos === 'mercy' && hurt.length ? ` ${hurt.length} other${hurt.length > 1 ? 's' : ''} got burned.` : ''}`);
  }
  if (await pause(2600, me)) finishTurn(0);
}

// ---- the duel for everybody ----
let riot = null;
const mob = (i, t, cls) => { const e = $(`#mob${i}`); if (!e) return; if (t !== null) e.querySelector('small').textContent = t; if (cls) e.classList.add(cls); };
function brawlFoot() {
  const e = $('#foot'); if (s.phase !== 'brawl' || s.brawl.step !== 'brief' || !e) return; const l = W.missing(s, awake), left = $('#clock')?.textContent || W.SECS; s.brawl.ready.forEach((i) => mob(i, 'Ready', 'set'));
  e.innerHTML = `<p class="wait2">${l.length ? `Press ready: <b>${l.length > 3 ? `${l.length} of you` : l.map(name).join(', ')}</b>` : 'Here we go...'} <span class="soon">Starts in <span id="clock">${left}</span></span></p>`; squeeze();
}
const brawlGo = () => { if (s.phase === 'brawl' && s.brawl.step === 'brief') set(W.go(s)); };
async function playBrawl() {
  const me = run, w = s.brawl;
  if (w.step === 'brief') { sfx.wild(); host.say('brawl'); say(`Everybody duels! ${W.GAMES[w.game].goal}`); brawlFoot(); tick(W.SECS, brawlGo); return; }
  if (w.step === 'play') {
    going2 = true; host.say(`bout.${w.game}`); headline(W.GAMES[w.game].goal, 'Everybody at once!'); mirror();
    for (const n of [3, 2, 1]) { $('#stage').innerHTML = `<b class="three">${n}</b>`; sfx.heart(); await wait(1000); if (me !== run) return; }
    going2 = false; $('#stage').innerHTML = ''; sfx.count(0);
    riot = createRiot({ game: w.game, el: $('#stage'), who: w.who, rng, host, tell: mirror, name, mask: (i, m) => pm(i, m), head: (a, b) => { if (me === run) headline(a, b); }, note: (i, t) => mob(i, t), out: (i) => mob(i, null, 'out'), react: (i, f) => { const m = $(`#mob${i} .mask`); if (m) m.outerHTML = pm(i, f); }, done: (win, first) => { if (me === run) { sfx.win(); set(W.won(s, win, first)); } } }); mirror(); return;
  }
  const { winner, first } = w, n = W.prize(s); host.say('brawl.won'); $('#stage').innerHTML = `<div class="hero2 swoop">${pm(winner, 'champ', 'hero', true)}</div>`; headline(`${name(winner)} beats everybody!`, `<b>+${n} points.</b> Try not to resent it.`); mob(winner, `+${n}`, 'king');
  if (first !== null) { mob(first, 'First out'); $(`#mob${first}`).insertAdjacentHTML('beforeend', img('hat', 'dunce')); $('#foot').innerHTML = `<p class="no">First out: <b>${name(first)}</b> gets the silly hat</p>`; } squeeze(); mirror();
  await wait(6000); if (me === run) set(W.collect(s));
}
function brawlInfo() {
  if (atHome || s.phase !== 'brawl') return null; const w = s.brawl, G = W.GAMES[w.game];
  return { step: going2 ? 'go' : w.step, game: w.game, name: G.name, goal: G.goal, how: G.how, who: w.who, up: riot?.up || w.who, ready: w.ready, wait: w.step === 'brief' ? W.missing(s, awake) : [], pts: W.prize(s), winner: w.winner, first: w.first, st: riot?.state() || null, run: `${boot}.${run}` };
}
function brawlMove(i, m) {
  if (m.k !== 'ready') { riot?.hear(i, m); return; } if (s.brawl.step !== 'brief' || s.brawl.ready.includes(i)) return;
  keep(W.ready(s, i)); sfx.stamp(); brawlFoot(); mirror(); if (!W.missing(s, awake).length) { const me = run; setTimeout(() => { if (me === run) brawlGo(); }, 700); }
}
// What the phones know about guessing: whether it's still open, and how the last ones went
function callInfo() {
  if (atHome || !['shake', 'choose'].includes(s.phase)) return null;
  return { open: !!s.calls && (s.phase === 'shake' || !!$('.die.hid')), by: K.roller(s), said: s.calls || {}, right: s.players.map((p) => p.right || 0), pts: R.worth(s), need: K.RIGHT, ...(judged || {}) };
}

// ---- the Council ----
// Arguing is half the fun, so it takes half the table to cut it short
const hasty = new Set(), need2 = () => Math.ceil(s.players.filter((_, i) => awake(i)).length / 2);
function rush(i) {
  if (atHome || s.phase !== 'council' || hasty.has(i) || tip.open) return; hasty.add(i); sfx.stamp(); $('#hasty').innerHTML = `<b>${hasty.size} of ${need2()}</b> want to vote now`; squeeze(); mirror(); if (hasty.size >= need2()) acts.argued();
}

const SECRET = 20; let ballots = {};
// A vote drops in, folded. Nobody sees whose, only that it's in. Once every phone in the room has voted, it's over.
function voted(i, to) {
  if (s.phase !== 'ballot' || i in ballots || !C.targets(s, i).includes(to)) return;
  ballots[i] = to; $(`#vote${i}`)?.classList.add('in'); sfx.pat(); const left = s.players.map((_, k) => k).filter((k) => !(k in ballots) && awake(k)); mirror();
  if (!left.length) { const me = run; clearInterval(ticking); wait(700).then(() => { if (me === run) count(); }); }
}
function count() { if (s.phase !== 'ballot') return; let n = s; while (n.phase === 'ballot') n = C.vote(n, ballots[C.voter(n)] ?? -1); set(n); }
// A slow heartbeat while the table settles
async function drums() { const me = run; for (let k = 0; k < 12; k++) { if (!paused()) sfx.heart(); if (!await pause(k < 3 ? 1500 : 2600, me)) return; } }
async function readSlips() {
  const me = run, list = C.slips(s), { who, all } = C.tally(s), got = s.players.map(() => 0), box = $('#slip'), n = who === null ? '' : s.players[who].name, slow = (list.length > 5 ? 0.8 : 1) * brisk('slips', 0.75);
  const land = (html) => { box.style.visibility = ''; box.innerHTML = html; box.classList.remove('land'); void box.offsetWidth; box.classList.add('land'); };
  sfx.roar(); say('Silence, please'); if (!await pause(2200, me)) return;
  // Each slip lands folded, waits a moment, then opens. The last one takes its time.
  for (const [k, i] of list.entries()) {
    const end = k === list.length - 1; $('#head').textContent = end ? 'The last slip...' : `Slip ${k + 1} of ${list.length}`;
    land('<span class="q">?</span>'); sfx.slide(); if (!await pause(end ? 700 : 750 * slow, me)) return;
    if (end) for (let j = 0; j < 2; j++) { sfx.heart(); if (!await pause(950, me)) return; }
    land(i < 0 ? '<span>Blank!</span>' : `${pm(i, mood(s.players[i]))}<span>${name(i)}</span>`); sfx.stamp(); say(i < 0 ? 'Blank' : s.players[i].name);
    if (i >= 0) { got[i]++; const seat = $(`#seat${i}`); seat.querySelector('.votes')?.remove(); seat.insertAdjacentHTML('beforeend', `<em class="votes">${got[i]}</em>`); }
    if (!await pause(end ? 1500 : 1250 * slow, me)) return;
  }
  $('#head').textContent = 'The fire has decided...'; $('#tell').textContent = ''; box.style.visibility = 'hidden'; sfx.breath(); if (!await pause(1700, me)) return;
  $('#head').textContent = who === null ? (list.every((i) => i < 0) ? 'Nobody voted? Cowards.' : 'A tie! Nobody burns.') : all ? `Everyone picked ${n}!` : `${n} feeds the fire!`; say($('#head').textContent);
  if (who !== null || list.some((i) => i >= 0)) host.say(who === null ? 'verdict.tie' : all ? 'verdict.all' : C.costs(s)[0][1] === 2 && rng() < 0.5 ? 'verdict.two' : 'verdict.some');
  if (who !== null) { land(`${pm(who, all ? 'sad' : 'worried')}<span>${got[who]} vote${got[who] === 1 ? '' : 's'}</span>`); $(`#seat${who}`).classList.add('chosen'); }
  if (who === null) { $('#tell').textContent = 'The fire shrugs.'; sfx.pfft(); }
  else if (all) { $('#tell').textContent = 'Now they get a say.'; sfx.boo(); react(who, 'sad'); }
  else {
    const [[, cost]] = C.costs(s), had = s.players[who].sparks; news(who, `The Council burned ${cost} of yours`, false); $('#tell').innerHTML = `${name(who)} burns <b>${sparks(cost)}</b>.`; if (!await pause(1500, me)) return;
    for (let j = 0; j < cost; j++) { fly($(`#seat${who}`), $('#fire'), 0, $(`#seat${who}>b`), $('#burnt'), () => flare(Math.min(3, j + 2)), { size: 76, ms: 800 }); if (!await pause(1000, me)) return; }
    react(who, 'angry'); $('#tell').innerHTML = `${name(who)} had ${had}. Now <b>${had - cost}</b>. The fire never tells who voted.`;
  }
  if (await pause(3000, me)) set(C.opened(s));
}
// Sends everything this step costs into the fire
function burnThem() { let k = 0, hits = 0; for (const [i, n] of C.costs(s)) for (let j = 0; j < n; j++) fly($(`#seat${i}`), $('#fire'), k++ * 150, $(`#seat${i}>b`), $('#burnt'), () => flare(Math.min(3, ++hits))); return k; }
function doDare() { if (s.phase !== 'verdict' || !s.council.fight || s.council.die) return; motion.arm('off'); set(C.dare(s, rng)); }
async function playDare() {
  const me = run, { who } = C.tally(s), won = s.council.die === 'keep', d = $('.die'), n = s.players[who].name, cost = C.costs(s)[0]?.[1] || 0;
  $('#acts').innerHTML = ''; d.classList.add('shake'); sfx.shake(900); await wait(1300); if (me !== run) return;
  d.className = 'die pop'; d.innerHTML = tile(s.council.die, won ? 'Spark!' : 'Flame'); thud('die'); if (won) sfx.keep(0.12); else sfx.singe(0.1); await wait(700); if (me !== run) return;
  host.say(won ? 'verdict.win' : 'verdict.lose'); $('#head').textContent = won ? 'The Council burns!' : `${n} burns ${cost || 'nothing'}!`; $('#tell').textContent = won ? `${n} would like a word with all of you.` : cost < C.LOSE ? 'Down to the last one. Worth a try.' : 'Worth a try.'; say(`${$('#head').textContent} ${$('#tell').textContent}`);
  if (won) C.costs(s).forEach(([i, c]) => { if (c) news(i, `${n} won. You burned ${c}`, false); }); else news(who, `You lost, and burned ${cost}`, false);
  const k = burnThem(); react(who, won ? 'joy' : 'sad'); if (won) C.costs(s).forEach(([i]) => react(i, 'angry', $(`#seat${who}`)));
  await wait(1100 + k * 150 + ACT); if (me === run) set(C.dared(s));
}

// ---- wild turns ----
let spinning = 0;
const live = () => $('.lot.live .cube3');
// Nobody flicks for 8 seconds: it goes by itself, softly
const finger = flicker({
  drag(d, far) { if (ready20()) { die.drag(d, Math.min(80, far * 0.5)); return; } const c = live(); if (c && spinning !== run) pose(c, d, Math.min(80, far * 0.5)); },
  drop() { if (ready20()) { die.drag([1, 0], 0); return; } const c = live(); if (c && spinning !== run) { pose(c, [1, 0], 0); } },
  flick(d, far, speed) { if (s.phase === 'showdown') { doToss(d, Math.min(80, far * 0.5), speed); return; } doFlick(d, Math.min(80, far * 0.5), speed); },
});
app.addEventListener('pointerdown', (e) => { if (hurl) grab(e); if (!$('#flick') || e.target.closest('button')) return; app.setPointerCapture(e.pointerId); finger.down(e.clientX, e.clientY, e.timeStamp); });
app.addEventListener('pointerdown', swipeOn); app.addEventListener('pointermove', swipeTo); app.addEventListener('pointerup', (e) => swipeOff(e)); app.addEventListener('pointercancel', (e) => swipeOff(e, true));
app.addEventListener('pointermove', (e) => drag(e)); app.addEventListener('pointerup', () => release()); app.addEventListener('pointercancel', () => release(true));
app.addEventListener('pointermove', (e) => finger.move(e.clientX, e.clientY, e.timeStamp));
app.addEventListener('pointerup', (e) => finger.up(e.clientX, e.clientY, e.timeStamp));
app.addEventListener('pointercancel', () => finger.cancel());
async function doFlick(dir, deg, speed) {
  const me = run, k = s.phase === 'wild' && nextLot(), el = live(); if (!k || !el || spinning === run) return;
  spinning = run;
  // Decided and saved first, then shown, so neither the swipe nor a reload can change it
  s = save.night = R.spin(s, rng); store();
  const box = $(`#lot-${k}`), v = s.wild[k], last = k === 'to', front = print(k, v); box.classList.add('going'); sfx.whoosh(plan(speed).power);
  if (calm) { el.querySelector('.print').innerHTML = front; await wait(120); } else if (!await spinCube(el, { dir, deg, speed, last, front, clack: sfx.clack })) return;
  if (me !== run) return;
  thud('drop'); box.className = 'lot done'; $(`#lot-${k} b`).innerHTML = words(k, v); say(k === 'what' ? DOES[v] : s.players[v].name); burst(middle(el), 7, { up: 90, wide: 110, size: 22 });
  if (last) { $('[data-do=flick]').style.visibility = 'hidden'; await wait(1400); if (me === run) render(); return; }
  spinning = 0; $(`#lot-${nextLot()}`).classList.add('live');
}
// One thing at a time: read what's coming, watch it happen spark by spark, then see where everyone ended up.
// Like the heist, these beats keep their length when motion is turned down.
const pause = async (ms, me) => { await new Promise((r) => setTimeout(r, ms)); return me === run; };
async function playWild() {
  const q = brisk('wild', 0.7), me = run, { who, what, to: whom } = s.wild, after = R.wilded(s), two = [who, whom], tell = (t) => { $('#tell').innerHTML = t; say($('#tell').textContent); };
  for (const i of two) $(`#seat${i}`).classList.add('chosen');
  host.say(`deed.${what}`); $('.board').classList.add('heist', 'two'); say(`${$('#head').textContent} ${$('#tell').textContent}`); if (!await pause(2800 * q, me)) return;
  const moves = R.wildMoves(s), place = (x) => (x === 'fire' ? $('#fire') : $(`#seat${x}`)), count = (x) => (x === 'fire' ? $('#burnt') : $(`#seat${x}>b`)), has = (x) => (x === 'fire' ? s.fire : s.players[x].sparks), ends = (x) => (x === 'fire' ? after.fire : after.players[x].sparks);
  const show = (x, n) => { const e = $(`#side-${x}>b`); if (!e) return; e.textContent = n; e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }, now = {}; for (const x of [who, whom, 'fire']) now[x] = has(x);
  if (what === 'swap') {
    // Both piles change places whole, so it can't be mistaken for a steal
    const cross = (x, y) => two.map((i, k) => { const from = middle(x(i)), to = middle(x(two[1 - k])), e = document.createElement('b'); e.className = 'pile'; e.textContent = has(i); $('#fly').append(e); const w = e.offsetWidth / 2, bow = 34 * innerHeight / 700, dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy) || 1;
      return e.animate(calm ? [{ transform: `translate(${to[0] - w}px,${to[1] - w}px)` }, { transform: `translate(${to[0] - w}px,${to[1] - w}px)` }] : Array.from({ length: 13 }, (_, j) => { const t = j / 12, up = Math.sin(t * Math.PI); return { transform: `translate(${from[0] + dx * t - dy / len * bow * up - w}px,${from[1] + dy * t + dx / len * bow * up - w}px) scale(${1 + 0.45 * up})` }; }), { duration: 1900, easing: 'ease-in-out', fill: 'both' }).finished.catch(() => {}).then(() => e.remove()); });
    for (const i of two) { show(i, '?'); $(`#seat${i}>b`).textContent = '?'; }
    sfx.whoosh(0.6); await Promise.all(cross((i) => $(`#side-${i}>b`))); if (me !== run) return;
    thud('drop'); two.forEach((i, k) => { const n = has(two[1 - k]); $(`#seat${i}>b`).textContent = n; bump($(`#seat${i}>b`), 0); show(i, n); });
  } else {
    if (what === 'raid') { flare(3); if (!await pause(900, me)) return; }
    const order = []; for (let j = 0; j < Math.max(...moves.map((x) => x[2])); j++) for (const [from, to, n] of moves) if (j < n) order.push([from, to]);
    const gap = Math.max(420, Math.min(900, 5200 / order.length));
    for (const [from, to] of order) { now[from]--; show(from, now[from]); fly(place(from), place(to), 0, count(from), count(to), () => { if (to === 'fire') flare(); show(to, ++now[to]); }, { size: 76, ms: 800 }); if (!await pause(gap, me)) return; }
    if (!await pause(700, me)) return;
  }
  for (const i of two) { const o = two.find((k) => k !== i), n = ends(i) - has(i), O = s.players[o].name, up = n > 0; news(i, { steal: up ? `You stole ${n} from ${O}` : `${O} stole ${-n} from you`, give: up ? `+${n} from ${O}` : `You gave ${O} ${-n}`, burn: n ? `You burned ${-n}` : '', swap: `Swapped with ${O}: ${has(i)} became ${ends(i)}`, split: `Evened up with ${O}: ${has(i)} became ${ends(i)}`, raid: `You took ${n} from the fire` }[what], n >= 0); }
  // Before and after, side by side
  for (const x of [who, whom, 'fire']) { const e = $(`#side-${x}>b`); if (e && has(x) !== ends(x)) { e.innerHTML = `<s>${has(x)}</s><i>\u2192</i>${ends(x)}`; e.closest('.pal').classList.add('done'); } }
  for (const i of two) { const d = ends(i) - has(i); if (d > 0) react(i, 'joy'); else if (d < 0) react(i, what === 'burn' ? 'sad' : 'angry', what === 'burn' ? null : $(`#seat${two.find((k) => k !== i)}`)); }
  const left = after.fire;
  tell({ raid: left ? `2 each! The other <b>${left}</b> stay${left === 1 ? 's' : ''} in the fire for the round's winner.` : '2 each! The fire is empty now.', swap: `All swapped! ${name(who)} has ${ends(who)}, ${name(whom)} has ${ends(whom)}.`, split: `Evened up: ${ends(who)} and ${ends(whom)}.`, steal: `${name(who)} is 2 richer. Sorry, ${name(whom)}.`, give: `${name(whom)} is 2 richer. How generous.`, burn: `The fire is 2 bigger. Lucky winner.` }[what]);
  if (await pause(3600 * q, me)) set({ ...after, did: s.did });
}

// ---- the showdown ----
// `again` is set once the first player has asked for their second roll, so a stray swipe can't throw a good number away
let die = null, again = false, rolling = 0;
const ready20 = () => s.phase === 'showdown' && !s.duel.done && die && rolling !== run && (!R.canHold(s) || again);
// Whose go it is, and exactly what they need
function duelTurn() {
  const { who, up, rolls, tries } = s.duel, n = name(who[up]), goal = rolls[0] >= R.SIDES - 1 ? 'a 20' : `${rolls[0] + 1} or more`, flick = '<button data-do="toss">Tap to roll</button>';
  who.forEach((i, k) => $(`#seat${i}`).classList.toggle('up', k === up)); let head, does, acts = flick;
  if (R.canHold(s) && !again) { head = rolls[0] > 11 ? `${n}, keep that ${rolls[0]}?` : `Only ${[8, 11].includes(rolls[0]) ? 'an' : 'a'} ${rolls[0]}, ${n}?`; does = `One more roll allowed, but you must keep it.`; acts = `<div class="row"><button data-do="hold">Keep the ${rolls[0]}</button><button class="go" data-do="again">Roll again</button></div>`; }
  else if (!up) { head = tries[0] ? 'Last one. It counts!' : `${n}, flick the die!`; does = tries[0] ? 'Whatever you roll now, you keep.' : `Sparks don't count here. Highest number wins the fire.${s.round === s.rounds ? ' <b>Then most points wins the game!</b>' : ''}`; }
  else { head = tries[1] ? `Last chance, ${n}!` : `${n}, beat that ${rolls[0]}!`; does = tries[1] ? `You need ${goal}.` : `Two tries to roll ${goal}.`; }
  if (up && tries[1]) host.say('toss.last');
  holder = who[up]; $('#head').innerHTML = head; $('#does').innerHTML = does; $('#acts').innerHTML = acts; say(`${$('#head').textContent} ${$('#does').textContent}`);
}
// Rolls the die for finalist k and shows `to`. Resolves false if the screen has moved on.
async function roll20(k, to, dir, deg, speed) {
  const me = run, box = $(`#seat${s.duel.who[k]} .num`); $('#acts').innerHTML = ''; $('#does').textContent = ''; box.textContent = '?'; box.classList.add('none'); sfx.whoosh(plan(speed).power);
  if (!await die.spin({ dir, deg, speed, to, quick: calm, clack: sfx.clack }) || me !== run) return false;
  thud('drop'); box.textContent = to; box.className = 'num pop'; burst(middle($('#d20')), to === R.SIDES ? 26 : 8, { up: to === R.SIDES ? 240 : 100, wide: 170, size: 26 });
  return true;
}
async function doToss(dir = [1, -0.3], deg = 0, speed = 1.4) {
  if (!ready20()) return;
  const me = rolling = run, k = s.duel.up; s = save.night = R.toss(s, rng); store(); again = false; const got = s.duel.rolls[k];
  $('#head').textContent = 'Come on...'; if (!await roll20(k, got, dir, deg, speed)) return;
  if (got === R.SIDES || got === 1) host.say(got === 1 ? 'toss.one' : 'toss.top');
  $('#head').textContent = got === R.SIDES ? 'TWENTY!' : got === 1 ? 'A one. Ouch.' : `${got}!`; say(`${got}`); if (got === R.SIDES) react(s.duel.who[k], 'joy'); else if (got < 6) react(s.duel.who[k], 'sad');
  await wait(got === R.SIDES || got === 1 ? 1500 : 1100); if (me !== run) return; rolling = 0;
  if (s.duel.done) conclude(); else duelTurn();
}
async function conclude() {
  const me = run, { who, rolls } = s.duel, k = R.ahead(s), n = name(who[k]), tie = rolls[0] === rolls[1]; document.querySelectorAll('.fighter').forEach((f) => f.classList.remove('up'));
  if (R.barged(s)) {
    const g = s.duel.ghost, G = name(g), pts = R.BACKING * R.worth(s); $('#head').innerHTML = `${n} has it...`; $('#does').textContent = tie && !k ? 'A tie goes to the first roll.' : ''; await wait(1100); if (me !== run) return;
    sfx.boo(); host.say('toss.barge'); $('#spook').innerHTML = pm(g, 'out', 'swoop', true); $('#head').innerHTML = `${G}'s ghost barges in!`; say($('#head').textContent); holder = g;
    $('#does').innerHTML = `${tie && !k ? `It's a tie, so ${n} is winning. ` : ''}${G}, pick who should win. The other one rolls again. <b>If your pick wins, you score ${pts}.</b>`;
    $('#acts').innerHTML = `<div class="row">${who.map((i, j) => `<button class="haunting" data-do="meddle" data-i="${j}"><span>Help ${name(i)}</span><small>${name(who[1 - j])} rolls again</small></button>`).join('')}</div><button data-do="meddle" data-i="">Stay out of it<small>No points for you</small></button>`; die.draw();
    return;
  }
  const win = who[k], lose = who[1 - k], pot = prize(), b = s.duel.backed, right = b && who[b.side] === win; $(`#seat${win} .num`).classList.add('best'); $(`#seat${lose}`).classList.add('beaten');
  host.say('won'); $('#head').innerHTML = `${n} wins the round!`; $('#acts').innerHTML = `<div class="totals">${[[win, pot], [lose, second()]].map(([i, n], j) => `<p class="total ${j ? 'half' : ''}">${name(i)}: ${s.players[i].score} + ${n} = <b>${s.players[i].score + n}</b></p>`).join('')}</div>`; $('#does').innerHTML = b ? `${name(b.ghost)} backed ${right ? `the winner: +${R.BACKING * R.worth(s)}` : 'the wrong one. No points.'}` : tie && !k ? 'A tie goes to the first roll.' : ''; say(`${$('#head').textContent} ${$('#acts').textContent}`);
  for (let j = 0; j < Math.min(6, s.fire); j++) fly($('.prize'), $(`#seat${win}`), j * 110, null, null, () => { if (!j) { react(win, 'joy'); react(lose, 'angry', $(`#seat${win}`)); } });
  await wait(2600 + ACT); if (me === run) set(R.crown(s));
}
let stayed = null;
async function doMeddle(side) {
  if (!R.barged(s)) return;
  const me = run, g = s.duel.ghost, G = name(g), other = 1 - side; stayed = side === null ? { me, g } : null; s = save.night = R.meddle(s, side, rng); store();
  if (side === null) { $('#acts').innerHTML = ''; $('#does').textContent = ''; $('#head').innerHTML = `${G} lets it be`; say($('#head').textContent); $('#spook').innerHTML = ''; await wait(1100); if (me === run) conclude(); return; }
  $('#acts').innerHTML = ''; $('#head').innerHTML = `${G} backs ${name(s.duel.who[side])}!`; $('#does').innerHTML = `So ${name(s.duel.who[other])} has to roll again.`; say(`${$('#head').textContent} ${$('#does').textContent}`); await wait(2200); if (me !== run) return;
  $('#head').innerHTML = `Again, ${name(s.duel.who[other])}!`; $(`#seat${s.duel.who[other]}`).classList.add('up');
  if (!await roll20(other, s.duel.rolls[other], [1, -0.4], 0, 2)) return;
  $('#head').textContent = `${s.duel.rolls[other]}!`; await wait(1200); if (me === run) conclude();
}

async function reveal() {
  const me = run, dice = [...document.querySelectorAll('.die:not(.odd)')];
  for (let i = 0; i < dice.length; i++) {
    dice[i].classList.add('shake');
    await wait(i === dice.length - 1 ? 850 : 450);
    if (me !== run) return;
    const f = s.dice[i];
    dice[i].className = 'die pop'; thud('die');
    dice[i].innerHTML = tile(f, label[f]());
    if (f === 'keep') sfx.keep(0.12); else if (f === 'fire') sfx.singe(0.1); else sfx.flick(f, 0.45, 0.1);
  }
  await wait(350);
  if (me !== run) return;
  if (s.calls) tally();
  if (s.chaos) { twist(); return; }
  const o = R.outcome(s), out = o.left + o.right + o.fire;
  const victim = s.players[s.turn].name, ghost = R.possessed(s);
  const head = R.canSpray(s) ? 'Ghost spray!' : o.steal ? (dice.length > 1 ? 'All sparks!' : 'A spark!') : `${ghost ? `${victim} loses` : 'You lose'} ${out === 0 ? 'nothing!' : sparks(out)}`;
  $('#head').textContent = head; say(head); if (!o.steal) preview(o); if (R.canSpray(s) && dice.length > 1) host.say('safe');
  // A ghost was waiting for this roll. Let everyone see it, then snatch it away.
  // Unless the roll is about to bring that very ghost back: then haunting is their choice
  const saved = R.tempted(s);
  if (saved) {
    const g = name(s.invader); sfx.boo(); $('#head').innerHTML = `${name(s.turn)}'s roll saves ${g}!`; say($('#head').textContent);
    $('#acts').innerHTML = `<p class="hint">${g}, take the spark${saved > 1 ? 's' : ''} and <b>you're back in</b>. Or haunt it: throw ${name(s.turn)}'s dice again, and risk staying a ghost.</p><div class="row"><button data-do="haunt">Haunt it<small>Throw the dice again</small></button><button class="go" data-do="accept">Take the spark${saved > 1 ? 's' : ''}<small>You're back in</small></button></div>`;
    return;
  }
  if (R.invaded(s)) { await wait(1300); if (me === run) set(R.invade(s)); return; }
  if (R.canSpray(s)) {
    // The dice make way for the choice: which ghost goes, or none
    const g = R.ghosts(s), one = g.length === 1; $('.dice').hidden = true; teach('spray', { fire: s.fire });
    $('#acts').innerHTML = `<p class="hint">All sparks! ${name(s.turn)} can spray ${one ? name(g[0]) : 'one ghost'}. A sprayed ghost <b>can't haunt or come back</b> until next round.</p>
    <div class="picks haunters" style="--n:${Math.min(g.length, g.length > 4 ? 3 : 4)}">${g.map((i) => `<button data-do="spray" data-i="${i}" aria-label="Spray ${name(i)}">${pm(i, 'out', '', true)}<em>${g.length > 2 ? '' : 'Spray '}${name(i)}</em></button>`).join('')}</div>
    <button data-do="keep">${o.steal ? 'Rob the jackpot<small>Take 1 spark</small>' : 'Spare them'}</button>`;
    return;
  }
  if (o.steal) { heist(); return; }
  if (!out) { $('#acts').innerHTML = `<p class="hint">${joke('safe')}</p>`; react(s.turn, 'joy'); finishTurn(2000); return; }
  // What it costs, on its own, before what to do about it. (The first time, the match card makes its own pause.)
  if (save.seen.match || !R.canPush(s)) { await wait(s.turns < s.players.length * 2 && s.round === 1 ? 1400 : 800); if (me !== run) return; }
  options();
}
const sending = () => { const o = R.outcome(s); return WAYS.filter((k) => o[k] && !sent[k]).length > 1 ? 'Send them all' : `Send the spark${WAYS.reduce((a, k) => a + (sent[k] ? 0 : o[k]), 0) === 1 ? '' : 's'}`; };
// Everyone has swiped once by now, so the one-tap way is there from the start
const knows = () => s.round > 1 || s.turns >= s.players.length;
// Reroll or let go. Swiping or tilting is the yes; without motion there's a button from the start. Buttons turn up if someone gets stuck.
function options() {
  const me = run, push = R.canPush(s) ? `<button data-do="push">Strike a match<small>Reroll all dice</small></button>` : '';
  $('#acts').innerHTML = motionSeen ? `<div class="row" id="help">${push}</div>` : `<div class="row">${push}<button class="go" data-do="send">${sending()}</button></div>`;
  const ready = () => { motion.arm('tilt'); app.classList.add('swipes'); $('#acts').style.minHeight = 0; if (motionSeen) { if (knows()) help(); else setTimeout(() => { if (me === run) help(); }, 8000); } aim(); };
  // A moment to take the roll in before the card covers it
  if (push && !save.seen.match) setTimeout(() => { if (me === run) teach('match', { tilt: motionSeen }, ready); }, 1200); else ready();
}
// One match, two uses. Nobody should burn it by mistake, so it asks first.
function askPush() {
  if (!R.canPush(s)) return;
  calmDown(); motion.arm('off'); app.classList.remove('swipes'); clearCue(); $('#head').innerHTML = 'Strike your <em class="only">ONLY</em> match?'; say('One match a round. Reroll everything, and the new roll stands'); sfx.breath();
  $('#acts').innerHTML = `<p class="hint">You must keep the new roll.</p><div class="row strike"><button data-do="unpush">Keep this roll</button><button class="go" data-do="repush">Reroll<small>${s.chaos ? 'Chaos Die stays' : 'All dice'}</small></button></div>`;
}
function help() {
  if (!$('#acts') || $('#acts [data-do=send],#acts [data-do=repush]') || s.phase !== 'choose' || !WAYS.some((k) => R.outcome(s)[k] && !sent[k])) return;
  if (!$('#help')) $('#acts').innerHTML = '<div class="row" id="help"></div>';
  $('#help').insertAdjacentHTML('beforeend', `<button class="go" data-do="send">${sending()}</button>`);
}
// Swiped or tilted: send that way if a die says so. A wrong way gets a nudge and a button.
let wrongAt = 0, jest = {};
function tilted(dir, swiped) {
  const o = R.outcome(s);
  if (s.phase !== 'choose' || (sent[dir] && !swiped)) return;   // a phone still leaning isn't a second try
  if (o[dir] && !sent[dir]) { launch(dir); return; }
  if (performance.now() - wrongAt < 1500) return;
  wrongAt = performance.now(); sfx.slap(); aim(); $('#head').textContent = `Other way! ${$('#head').textContent}`; $('#cue').classList.remove('nope'); void $('#cue').offsetWidth; $('#cue').classList.add('nope');
  help();
}
const WAYS = ['left', 'fire', 'right'];
// Where this roll's sparks went, once they've all gone
function gave() {
  const o = R.outcome(s); if (s.chaos || !WAYS.some((k) => o[k]) || !WAYS.every((k) => !o[k] || sent[k])) return '';
  return [o.left && `${s.players[R.leftOf(s)].name} got ${o.left}.`, o.right && `${s.players[R.rightOf(s)].name} got ${o.right}.`, o.fire && `${o.fire} burned.`].filter(Boolean).join(' ');
}
const target = (dir) => (dir === 'fire' ? $('#fire') : $(`#seat${dir === 'left' ? R.leftOf(s) : R.rightOf(s)}`));
const middle = (el) => { const r = (el.querySelector?.('.mask, .flames') || el).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
// Show the next tilt: a phone and a fingertip acting it out, and whoever gets the sparks bobbing along.
const beside = (i) => [R.leftOf(s), R.rightOf(s)].includes(i);
function aim() {
  const o = R.outcome(s), dir = WAYS.find((k) => o[k] && !sent[k]);
  clearCue();
  if (!dir) return;
  // While the player can act: a phone tipping, a fingertip pulling the dice that way, and the same in words
  if (motion.mode === 'tilt') {
    if (motionSeen) $('#cue').insertAdjacentHTML('afterbegin', phone(dir));
    $('#cue').insertAdjacentHTML('beforeend', `<p id="how"></p>`);
    let tip = false; document.querySelectorAll('.die').forEach((d, i) => { if (s.dice[i] !== dir) return; d.classList.add('beg', `to-${dir}`); if (!tip) { tip = true; d.insertAdjacentHTML('beforeend', '<b class="tip"></b>'); } });
  }
  // The big words say what to do, the small ones say what it does and then have their fun
  const n = o[dir], does = dir === 'fire' ? `${sparks(n)} burn${n === 1 ? 's' : ''}` : `${s.players[dir === 'left' ? R.leftOf(s) : R.rightOf(s)].name} gets ${n}`, how = $('#how');
  if (jest.run !== run || jest.dir !== dir) jest = { run, dir, line: R.possessed(s) ? (spook()?.saves ? 'Back to life!' : `${s.players[s.turn].name} pays.`) : joke(dir === 'fire' ? 'burn' : 'give') };
  // What happens is the headline. How to do it is on the phone, and the joke stays small
  $('#head').textContent = does; if (how) how.innerHTML = `<span>${jest.line}</span>`;
  say(`${$('#head').textContent}. ${$('#how')?.textContent || ''}`);
  target(dir).classList.add('next');
}
const clearCue = () => { document.querySelectorAll('.next').forEach((e) => e.classList.remove('next')); document.querySelectorAll('.cue .phone,#how,.die .tip').forEach((e) => e.remove()); document.querySelectorAll('.die.beg').forEach((e) => e.classList.remove('beg', 'to-left', 'to-right', 'to-fire')); };

// ---- swiping sparks away ----
// The dice going that way follow the finger, and whoever would get them lights up. Letting go sends them.

const unsent = () => { const o = R.outcome(s); return WAYS.filter((k) => o[k] && !sent[k]); };
function swipeOn(e) {
  if (swipe || motion.mode !== 'tilt' || s.phase !== 'choose' || paused() || e.target.closest('button')) return;
  app.setPointerCapture(e.pointerId); swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, dir: null };
}
function swipeTo(e) {
  if (swipe?.id !== e.pointerId) return; const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y, dir = swipeWay(dx, dy, unsent(), 14), going = unsent().includes(dir);
  if (dir !== swipe.dir) { swipe.dir = dir; unlead(); if (going) { sfx.tap(); target(dir).classList.add('wanted'); } }
  if (going) document.querySelectorAll('.die').forEach((d, i) => { if (s.dice[i] === dir) { d.classList.add('led'); d.style.transform = `translate(${dx}px,${dy}px) scale(1.08)`; } });
}
const unlead = () => { document.querySelectorAll('.die.led').forEach((d) => { d.classList.remove('led'); d.style.transform = ''; }); document.querySelectorAll('.wanted').forEach((e) => e.classList.remove('wanted')); };
function swipeOff(e, cancel) {
  if (swipe?.id !== e.pointerId) return; const dir = cancel || motion.mode !== 'tilt' ? null : swipeWay(e.clientX - swipe.x, e.clientY - swipe.y, unsent()); swipe = null;
  if (dir) tilted(dir, true); unlead();
  // The hand moved the phone a little, so tilts are measured from here
  if (motion.mode === 'tilt') motion.arm('tilt');
}
function sparkAt(cls, size, pic = 'spark') {
  const d = document.createElement('div'); d.innerHTML = img(pic, cls);
  const e = d.firstChild; e.style.width = e.style.height = `${size}px`; $('#fly').append(e); return e;
}
// Throws small pictures out from a point: embers from the fire, sparkles for joy, smoke for a temper.
function burst([x, y], n, { pic = 'spark', size = 22, up = 120, wide = 110, ms = 1000 } = {}) {
  if (calm) return; size *= big(); up *= big(); wide *= big();
  for (let i = 0; i < n; i++) {
    const w = size * (0.6 + Math.random() * 0.8), e = sparkAt('', w, pic), dx = (((i + 0.5) / n) * 2 - 1) * wide, h = up * (0.55 + Math.random() * 0.6), t = (a, b, r, k) => `translate(${x + a - w / 2}px,${y - b - w / 2}px) rotate(${r}deg) scale(${k})`;
    e.animate([{ transform: t(0, 0, 0, 0.4) }, { transform: t(dx * 0.7, h, 160, 1.1), offset: 0.5 }, { transform: t(dx, h * 0.75, 300, 0), offset: 1 }], { duration: ms * (0.7 + Math.random() * 0.5), easing: 'steps(9)', fill: 'both' }).onfinish = () => e.remove();
  }
}
// The fire takes a spark: it leaps up, throws embers, lights the table, then settles a size bigger.
function flare(n = 1) {
  const f = $('#fire'); f.classList.remove('surge'); void f.offsetWidth; f.classList.add('surge');
  burst(middle(f), 11, { up: 190, wide: 130, size: 26, ms: 1300 }); sfx.fwoosh(n);
}

// ---- feelings ----
// Big, stop-motion acting. Each is a list of poses: [x, y, turn, stretch across, stretch up]
const POSES = {
  joy: [[0, 0, 0, 1, 1], [0, 8, 0, 1.18, 0.8], [0, -30, -10, 0.9, 1.14], [0, -34, 8, 0.95, 1.08], [0, 6, 0, 1.2, 0.8], [0, -24, 12, 0.9, 1.12], [0, 5, 0, 1.15, 0.85], [0, -12, -8, 0.96, 1.06], [0, 0, 0, 1, 1]],
  sad: [[0, 0, 0, 1, 1], [0, -8, 0, 0.94, 1.08], [0, 8, -8, 1.06, 0.92], [-3, 11, -13, 1.08, 0.88], [3, 11, -11, 1.08, 0.88], [-3, 12, -14, 1.09, 0.87], [3, 11, -11, 1.08, 0.88], [0, 9, -9, 1.05, 0.93], [0, 0, 0, 1, 1]],
  angry: [[0, 0, 0, 1, 1], [-5, 4, 0, 1.1, 0.9], [12, -4, 9, 1.12, 1.08], [5, -3, 5, 1.12, 1.08], [13, -5, 10, 1.14, 1.1], [4, -3, 4, 1.12, 1.08], [13, -5, 10, 1.14, 1.1], [6, -2, 5, 1.08, 1.05], [0, 0, 0, 1, 1]],
};
const ACT = 1500;
const acting = [];
// Player i shows a feeling: their seat swells up big, the face changes and the mask acts it out.
// `at` is whoever they're cross with, so they lunge that way.
function react(i, feeling, at) {
  const seat = $(`#seat${i}`), me = run; if (!seat) return;
  const turn = acting[i] = (acting[i] || 0) + 1;
  seat.querySelector('.mask').outerHTML = pm(i, feeling, '', true); seat.classList.add('acting'); sfx[feeling]();
  const m = seat.querySelector('.mask'), here = middle(seat);
  if (!calm) {
    const way = at && middle(at)[0] < here[0] ? -1 : 1;
    // Someone sitting just under the jackpot hops less, or they'd jump right over it
    const pot = $('#fire>b')?.getBoundingClientRect(), mr = m.getBoundingClientRect(), under = pot && mr.top > pot.top && mr.right > pot.left && mr.left < pot.right, hop = under ? 0.15 : 1;
    m.animate(POSES[feeling].map(([x, y, r, w, h]) => ({ transform: `translate(${x * way}%,${y < 0 ? y * hop : y}%) rotate(${r * way}deg) scale(${w},${h})`, easing: 'steps(2)' })), { duration: ACT });
    // Swell (gx and gy undo how scaling moves the seat's own centring), nudged inwards so nobody leaves the table or the
    // screen, and only as far as it can without covering the jackpot
    const r = seat.getBoundingClientRect(), b = $('.board,.duelling,.bout').getBoundingClientRect(), nudge = (lo, hi) => Math.max(0, lo) - Math.max(0, hi);
    let big = s.phase === 'showdown' || s.phase === 'bout' ? 1 : s.phase === 'wild' || s.chaos ? 1.2 : (i === s.turn ? 1.32 : 1.6) - (s.players.length > 5 ? 0.12 : 0), gx, gy, dx, dy;
    for (; ; big -= 0.08) {
      gx = r.width * (big - 1) / 2; gy = r.height * (big - 1) / 2; dx = nudge(b.left + 6 - r.left + gx, r.right + gx - b.right + 6); dy = nudge(b.top - r.top + gy + 20, r.bottom + gy - b.bottom);
if (!pot) break;
      const cx = r.left + r.width / 2 + dx, cy = r.top + r.height / 2, up = (mr.top - 14 - cy) * big + cy; if (under) dy = Math.max(dy, Math.min(b.bottom + 6 - r.bottom - gy, pot.bottom - up));
      const hit = cx - r.width * big / 2 < pot.right && cx + r.width * big / 2 > pot.left && up + dy < pot.bottom && r.bottom + gy + dy > pot.top; if (!hit || big <= 1) break;
    }
    const on = { scale: big, translate: `${dx + gx}px ${dy + gy}px` }, off = { scale: 1, translate: '0px 0px' };
    seat.animate([{ ...off }, { ...on, offset: 0.12 }, { ...on, offset: 0.86 }, { ...off }].map((k) => ({ ...k, easing: 'steps(3)' })), { duration: ACT });
    const c = [here[0] + dx, here[1] + dy - r.height * 0.3];
    if (feeling === 'joy') burst(c, 7, { up: 70, wide: 80, size: 18 });
    if (feeling === 'angry') [-1, 1].forEach((k) => setTimeout(() => me === run && burst([c[0] + k * r.width * 0.55, c[1]], 1, { pic: 'smoke', size: 40, up: 50, wide: 1, ms: 900 }), 250));
  }
  setTimeout(() => {
    if (me !== run || acting[i] !== turn) return;
    const left = +(seat.querySelector(':scope>b')?.textContent ?? s.players[i].sparks); seat.classList.remove('acting'); seat.querySelector('.dunce')?.remove();
    seat.querySelector('.mask').outerHTML = !left && s.players[i].sparks ? pm(i, 'sad', '', true) : seatMask(i, left);
  }, ACT);
}

// Counts change as each spark leaves or lands.
function bump(el, by) {
  if (!el) return;
  const m = el.id === 'burnt' ? R.worth(s) : 1;   // the fire's number is points
  el.textContent = +el.textContent + by * m; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  if (el.id === 'burnt') $('.flames').style.setProperty('--k', fireSize(heat(el.textContent / m)));
  if (el.id === 'burnt') { tend(heat(el.textContent / m)); $('#pts').textContent = +el.textContent === 1 ? 'pt' : 'pts'; }
}
// Shows on the table what this roll will do, before anyone accepts it.
function preview(o) {
  const out = o.left + o.right + o.fire, put = (el, n, dir) => { if (n) el.insertAdjacentHTML('beforeend', `<em class="delta ${n < 0 ? 'down' : dir === 'fire' ? 'pot' : 'up'}" data-dir="${dir}">${n > 0 ? '+' : '\u2212'}${Math.abs(n)}</em>`); };
  put($(`#seat${s.turn}`), o.steal || -out, 'me'); put($(`#seat${R.leftOf(s)}`), o.left, 'left'); put($(`#seat${R.rightOf(s)}`), o.right, 'right'); put($('#fire>b'), (o.steal ? -1 : o.fire) * R.worth(s), 'fire');
}
const unpreview = (q = '') => document.querySelectorAll(`.delta${q}:not(.called)`).forEach((e) => e.remove());
function land(to, lands, then) {
  bump(lands, 1); thud(to.id === 'fire' ? '' : 'pat');
  then?.();
}
function fly(from, to, delay, leaves, lands, then, { size = 54, ms = 550 } = {}) {
  size *= big();
  const me = run; bump(leaves, -1); if (to.id !== 'fire') sfx.flick(middle(to)[0] < middle(from)[0] ? 'left' : 'right', 0.9, delay / 1000);
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), el = sparkAt('', size, 'token'), half = size / 2;
  // Thrown in an arc, so the whole table sees who it's going to
  const c = (r) => [r.left + r.width / 2 - half, r.top + r.height / 2 - half], [x0, y0] = c(a), [x1, y1] = c(b), up = 50 + Math.hypot(x1 - x0, y1 - y0) * 0.22, N = 10;
  const an = el.animate(Array.from({ length: N + 1 }, (_, k) => { const t = k / N; return { transform: `translate(${x0 + (x1 - x0) * t}px,${y0 + (y1 - y0) * t - up * 4 * t * (1 - t)}px) rotate(${300 * t}deg) scale(${1 + Math.sin(t * Math.PI) * 0.35 - t * 0.3})` }; }), { duration: calm ? 150 : ms, delay, easing: 'cubic-bezier(.3,0,.6,1)', fill: 'both' });
  an.onfinish = () => {
    el.remove(); if (me === run) land(to, lands, then);
  };
}

// What just happened to somebody, in their own words. It pops up on their phone, whatever else it's showing.
let gossip = {}, toldNews = 0;
function news(i, t, up) { gossip[i] = { id: `${boot}.${++toldNews}`, t, up }; mirror(); }
function launch(dir) {
  const o = R.outcome(s);
  if (s.phase !== 'choose' || !o[dir] || sent[dir]) return;
  sent[dir] = true; unpreview('[data-dir=me]'); unpreview(`[data-dir=${dir}]`);
  const to = target(dir), them = dir === 'left' ? R.leftOf(s) : R.rightOf(s); let first = true, hits = 0;
  // Once the first one lands: the fire leaps and the loser is upset, or the neighbor's delighted and the giver's cross.
  const landed = () => {
    if (dir === 'fire') flare(++hits);
    if (!first) return; first = false;
    const n = o[dir], V = s.players[s.turn].name; if (dir !== 'fire') news(them, `+${n} from ${V}${s.players[them].sparks ? '' : ". You're back!"}`, true);
    if (R.possessed(s)) news(s.turn, `${s.players[s.hauntedBy].name}'s ghost cost you ${n}`, false);
    if (dir === 'fire') react(s.turn, 'sad'); else { react(them, 'joy'); react(s.turn, 'angry', to); }
  };
  document.querySelectorAll('.die').forEach((d, i) => { if (s.dice[i] === dir) { fly(d, to, i * 130, $(`#seat${s.turn}>b`), dir === 'fire' ? $('#burnt') : to.querySelector(':scope>b'), landed); d.classList.add('gone'); } });
  if (dir === 'fire' && o.fire > 1) host.say('burn');
  document.querySelector('[data-do=push]')?.remove();
  if (motionSeen || motion.mode === 'tilt') aim();
  if (WAYS.every((k) => !o[k] || sent[k])) { motion.arm('off'); app.classList.remove('swipes'); $('#head').textContent = gave(); $('#acts').innerHTML = `<p class="hint">${joke('off')}</p>`; finishTurn(700 + ACT + o[dir] * 130); }
}
async function finishTurn(ms) { const me = run; await wait(ms); if (me !== run) return;
  // Somebody came back from the dead
  const next = R.settle(s), i = next.players.findIndex((p, k) => p.sparks && !s.players[k].sparks); if (i >= 0) host.say('back'); if (i >= 0) await lesson('back', { i, who: name(i) });
  if (me === run) set(next); }
// Robbing the fire, one beat at a time so nobody misses it: the dice take a bow, the fire puffs up, a spark pops out, it
// swoops over to the player, and their number goes up. These beats keep their length even when motion is turned down.
async function heist(chosen = false) {
  const q = brisk('heist', 0.62), me = run, beat = async (ms) => { await new Promise((r) => setTimeout(r, ms * q)); return me === run; }, tell = (head, hint) => { $('#head').textContent = head; $('#acts').innerHTML = `<p class="hint">${hint}</p>`; say(`${head} ${$('#acts').textContent}`); };
  const i = s.turn, n = name(i), seat = $(`#seat${i}`), count = $(`#seat${i}>b`), fire = $('#fire'), had = s.players[i].sparks, dice = document.querySelectorAll('.die');
  const badge = (el, text, cls) => el.insertAdjacentHTML('beforeend', `<em class="delta loud ${cls}">${text}</em>`);
  unpreview(); $('.dice').hidden = false; $('.board').classList.add('heist');
  host.say(!chosen && dice.length > 1 && rng() < 0.5 ? 'safe' : 'rob');
  // 1. These dice did it
  if (!chosen) {
    tell(dice.length > 1 ? 'All sparks!' : 'A spark!', `You lose nothing. ${joke('rob')}`);
    for (const d of dice) { d.classList.add('bow'); sfx.keep(); if (!await beat(260)) return; }
    if (!await beat(1100)) return;
  }
  // 2. The fire puffs up, and a spark peeks out, ducks, then pops right out
  tell('Now rob the fire!', `${n} takes <b>1 spark</b> from the fire.`); flare(2); if (!await beat(900)) return;
  const big = 92 * innerHeight / 700, loot = sparkAt('loot', big, 'token'), [fx, fy] = middle(fire), at = (x, y, r, k) => ({ transform: `translate(${x - big / 2}px,${y - big / 2}px) rotate(${r}deg) scale(${k})` }), top = [fx, fy - innerHeight * 0.13];
  const move = async (frames, ms, easing = 'ease-in-out') => { await loot.animate(calm ? [frames.at(-1), frames.at(-1)] : frames, { duration: ms * q, easing, fill: 'both' }).finished.catch(() => {}); if (me === run) return true; loot.remove(); return false; };
  if (!await move([at(fx, fy, 0, 0.1), { ...at(fx, fy - 42, -14, 0.6), offset: 0.3 }, { ...at(fx, fy - 38, 14, 0.6), offset: 0.55 }, at(fx, fy, 0, 0.2)], 850)) return;
  sfx.steal(); bump($('#burnt'), -1); badge($('#fire>b'), R.worth(s) > 1 ? `\u2212${R.worth(s)} points` : '\u22121', 'down'); burst([fx, fy], 12, { up: 170, wide: 120, size: 24, ms: 1200 });
  if (!await move([at(fx, fy, 0, 0.2), { ...at(top[0], top[1] - 14, 200, 1.35), offset: 0.45 }, { ...at(...top, 345, 1.1), offset: 0.7 }, at(...top, 360, 1.2)], 950)) return;
  // 3. Off it swoops, leaving a trail of embers
  const [tx, ty] = middle(count), side = tx > fx ? -1 : 1, swing = innerWidth * 0.08, N = 16; sfx.whoosh(0.5);
  const trail = setInterval(() => { if (loot.isConnected && me === run) { const r = loot.getBoundingClientRect(); burst([r.left + r.width / 2, r.top + r.height / 2], 2, { up: 16, wide: 20, size: 16, ms: 650 }); } }, 110);
  const flew = await move(Array.from({ length: N + 1 }, (_, k) => { const t = k / N; return at(top[0] + (tx - top[0]) * t + side * swing * Math.sin(t * Math.PI), top[1] + (ty - top[1]) * t, 360 + 360 * t * side, 1.2 - 0.6 * t); }), 1400, 'cubic-bezier(.45,0,.55,1)');
  clearInterval(trail); if (!flew) return; loot.remove();
  // 4. It lands, and the number goes up
  land(seat, count, () => { react(i, 'joy'); }); burst([tx, ty], 14, { up: 110, wide: 100, size: 22 });
  badge(seat, '+1', 'up'); tell('Got one!', `${n} had ${had}. Now <b>${had + 1}</b>!`);
  if (!await beat(1300)) return;
  s.players.forEach((p, k) => { if (k !== i && p.sparks) react(k, 'angry', seat); });
  if (await beat(1500)) finishTurn(0);
}

// ---- ghosts and candles ----
async function doSpray(ghost) {
  if (!R.canSpray(s)) return;
  const me = run, gone = [ghost]; news(ghost, `${s.players[s.turn].name} sprayed you. See you next round`, false); s = save.night = R.spray(s, ghost); store();
  unpreview(); $('#acts').innerHTML = ''; $('#head').textContent = `${s.players[ghost].name} is out for the round!`; say($('#head').textContent); $('.dice').hidden = false; $('#acts').innerHTML = `<p class="hint" id="tell">No haunting. No coming back. See you ${s.round < s.rounds ? 'next round' : 'at the scores'}.</p>`; sfx.spray(); host.say('spray');
  for (const [k, i] of gone.entries()) {
    const seat = $(`#seat${i}`), [x, y] = middle(seat), m = seat.querySelector('.mask'), can = sparkAt('can', 60, 'spray'), side = x < innerWidth / 2 ? 1 : -1;
    can.style.height = '100px'; can.style.transform = `translate(${x + side * 62 - 30}px,${y - 34}px) scaleX(${-side})`;
    if (!calm) {
      can.animate([{ rotate: '0deg' }, { rotate: `${side * -14}deg` }, { rotate: '0deg' }], { duration: 400, iterations: 5, easing: 'steps(3)' });
      for (let j = 0; j < 5; j++) setTimeout(() => { if (me === run) burst([x, y + 14], 2, { pic: 'puff', size: 64, up: 30, wide: 44, ms: 900 }); }, k * 120 + j * 230);
      m.animate([{ transform: 'none' }, { transform: 'translate(12%,-10%) rotate(20deg) scale(1.2)', offset: 0.35 }, { transform: 'translate(-14%,-30%) rotate(-40deg) scale(1.1)', offset: 0.6 }, { transform: 'translate(20%,-260%) rotate(300deg) scale(.1)' }], { duration: 1500, delay: 250, easing: 'steps(12)', fill: 'forwards' });
    }
  }
  await wait(2600); if (me !== run) return;
  $('#fly').replaceChildren(); gone.forEach((i) => { $(`#seat${i} .mask`).outerHTML = seatMask(i); });
  react(s.turn, 'joy'); finishTurn(2200);
}
async function hear() {
  const me = run; tend(0, false);   // the phone mustn't mistake its own fire for a breath
  try {
    const stop = await listen(createBlow({
      onLevel: (p) => { if (me === run) $('#wick')?.style.setProperty('transform', `rotate(${p * 55}deg) scale(${1 - p * 0.55})`); },
      onOut: () => { if (me === run) blowOut(); },
    }));
    if (me !== run) { stop(); return; }
    hush = stop; if (save.mic !== 'yes') { save.mic = 'yes'; store(); }
    $('#how').textContent = blowing(); $('#snuffs').innerHTML = '<button data-do="pinch">Pinch it out instead</button>';
  } catch { if (me === run) { tend(); save.mic = null; store(); $('#how').textContent = "The microphone isn't available"; $('#snuffs').innerHTML = '<button class="go" data-do="pinch">Pinch it out</button>'; } }
}
let snuffing = -1;
async function blowOut(quick) {
  if (s.phase !== 'snuff' || snuffing === run) return;
  const me = snuffing = run; hush?.(); hush = null; sfx.pfft(); tend();
  $('#snuffs').innerHTML = ''; $('#wick').outerHTML = img('smoke', 'smoke');
  const q = quick === true ? 0.5 : 1; await wait(900 * q); if (me !== run) return;
  $('#last .mask').outerHTML = pm(s.out, 'out', R.banished(s, s.out) ? '' : 'rise', !R.banished(s, s.out));
  $('.snuff h2').textContent = s.then === 'over' ? 'So close!' : R.banished(s, s.out) ? 'Good night!' : 'Boo!';
  $('#how').textContent = s.then === 'over' ? `${s.players[s.out].name} went out last` : R.banished(s, s.out) ? 'The ghost spray still hangs in the air' : joke('ghost');
  if (s.then !== 'over' && !R.banished(s, s.out)) sfx.boo();
  await wait(2300 * q); if (me !== run) return; keep({ ...s, doused: [...(s.doused || []), s.out] });
  // Straight into the showdown there's nothing left to haunt but the duel, and its own card says so
  if (s.then !== 'over' && s.then !== 'showdown' && !R.banished(s, s.out)) await lesson('ghost', { i: s.out, who: name(s.out) });
  if (me === run) set(R.snuffed(s));
}

// ---- choosing masks ----
function wear(m) { F.add(m); save.faces[editing] = m.id; store(); go('home'); }
function picker(doomed) {
  const mine = save.faces[editing], b = (f, i) => `<div class="pickwrap"><button data-do="face" data-f="${f}" aria-pressed="${f === mine}">${mask(F.look(f, i), 'happy', '', false, i)}</button>${F.isAnimal(f) ? '' : `<button class="plain word" data-do="bin" data-f="${f}">${doomed === f ? 'Really?' : 'Remove'}</button>`}</div>`;
  menu.innerHTML = `<h2>Pick a mask</h2><div class="picks" style="--n:4;margin-top:10px">${[...F.all().map((m) => m.id), ...ANIMALS.map(([a]) => a)].map(b).join('')}</div><button class="go" data-do="make">Make my own</button>${save.names.length > R.MIN_PLAYERS ? `<button data-do="drop" data-i="${editing}">Take out ${esc(save.names[editing].trim() || `Player ${editing + 1}`)}</button>` : ''}<button data-do="close">Close</button>`;
  if (!menu.open) menu.showModal();
}

// ---- buttons ----
const go = (p) => { host.stop(); if (s?.gym) s = save.night; atHome = true; page = p; render(); };
const acts = {
  home: () => go('home'), async enable() { await askMotion(); render(); },
  haunt() { if (R.invaded(s)) set(R.invade(s)); },
  async accept() {
    if (!R.tempted(s)) return;
    const me = run, g = s.players[s.invader].name; s = save.night = R.decline(s); store();
    $('#acts').innerHTML = ''; $('#head').textContent = `${g} lets it stand`; say(`${g} lets the roll stand`); await wait(1100); if (me === run) { $('#head').textContent = `You lose ${sparks(s.dice.filter((d) => d !== 'keep').length)}`; await wait(1400); if (me === run) options(); }
  },
  results() { atHome = false; render(); },
  resume() { s = save.night; atHome = false; stayAwake(); set(s.phase === 'bout' && s.bout.step === 'play' ? { ...s, bout: { ...s.bout, step: 'brief', ready: [false, false] } } : s.phase === 'brawl' && s.brawl.step === 'play' ? { ...s, brawl: { ...s.brawl, step: 'brief', ready: [] } } : s); },
  foe(b) { if (s.phase === 'bout' && s.bout.step === 'pick') { holder = s.turn; set(B.challenge(s, +b.dataset.i, rng)); } },
  // The lobby's practice hall: any duel, two players at a time, taking turns down the list
  gymnasium() {
    if (here().length < 2) { go('home'); return; } sit(); const n = here().length, k = s?.gym && s.bout.game ? s.pair + 1 : s?.gym ? s.pair : 0, a = k % n;
    atHome = false; stayAwake(); set({ gym: true, pair: k, round: 1, rounds: 1, turn: 0, turns: 0, fire: 0, banished: [], phase: 'bout', uids: here().map((p) => p.uid), players: here().map((p, i) => ({ name: p.name, face: save.faces[i], score: 0, sparks: 3 })), bout: { step: 'menu', who: [a, (a + 1) % n], game: null, bets: Array(n).fill(null), ready: [false, false], winner: null } });
  },
  gym(b) { if (s.gym && B.GAMES[b.dataset.i]) set({ ...s, bout: { ...s.bout, step: 'brief', game: b.dataset.i } }); },
  ungym() { go('home'); },
  less() { save.names.pop(); store(); render(); }, add() { save.names.push(''); store(); render(); },
  drop(b) { save.names.splice(+b.dataset.i, 1); save.faces.splice(+b.dataset.i, 1); menu.close(); store(); render(); },
  rounds(b) { save.rounds = +b.dataset.r; store(); render(); },
  // Anyone new at the table means the rules get read out before the game starts
  begin() { sit(); if (here().length < R.MIN_PLAYERS) return; if (called().some((n) => !save.knows.includes(n.toLowerCase()))) { leaf = 0; askMotion(); go('tour'); } else acts.light(); },
  leaf(b) { leaf = Math.max(0, leaf + +b.dataset.i); if (leaf < TOUR(rounds(), save.names.length).length) { sfx.slide(); render(); return; } Object.assign(save.seen, { start: true, round: true, roll: true }); acts.light(); },
  light() {
    host.stop();
    const names = called(); save.knows = [...new Set([...save.knows, ...names.map((n) => n.toLowerCase())])].slice(-60); page = 'home';
    atHome = false; holder = null; stayAwake(); const n = R.newNight(names, rounds()); n.players.forEach((p, i) => { p.face = save.faces[i]; }); n.uids = here().map((p) => p.uid); save.mic = null; set(n);
  },
  // Whoever is in the room by now plays the next one
  rematch() { sit(); if (here().length < R.MIN_PLAYERS) go('home'); else { again2 = true; acts.light(); } },
  open() { enter(); },
  pick(b) { editing = +b.dataset.i; picker(); }, make() { menu.close(); go('maker'); },
  face(b) {
    // Taking someone else's mask swaps with them.
    const f = b.dataset.f, other = save.faces.indexOf(f); if (other >= 0) save.faces[other] = save.faces[editing];
    save.faces[editing] = f; store(); menu.close(); render(); sfx.slap();
  },
  bin(b) { const f = b.dataset.f; if (b.textContent !== 'Really?') { picker(f); return; } F.remove(f); save.faces = F.fill(save.faces, save.names.length); store(); render(); picker(); },
  spray(b) { doSpray(+b.dataset.i); }, mic() { $('#how').textContent = 'Say yes to the microphone'; hear(); }, pinch() { if ($('#snuffs')?.children.length) blowOut(); },
  take() { holder = s.phase === 'invaded' ? s.hauntedBy : s.turn; set(R.take(s, rng)); }, untake() { if (s.phase === 'shake') set(R.untake(s)); }, flick() { doFlick([1, -0.25], 0, 0.9 + Math.random() * 1.3); }, toss() { doToss([1, -0.25], 0, 0.9 + Math.random() * 1.3); }, again() { again = true; duelTurn(); }, hold() { if (R.canHold(s)) { s = save.night = R.hold(s); store(); duelTurn(); } }, meddle(b) { doMeddle(b.dataset.i === '' ? null : +b.dataset.i); }, roll() { doRoll(); }, push() { askPush(); }, stake() { const go = () => { set(R.stake(s)); if (s.staked) { sfx.clack(1); say('The Chaos Die is in'); host.say('chaos'); } else sfx.pat(); }; if (R.canStake(s)) { if (save.seen.chaos) go(); else teach('chaos', {}, go); } }, unleash() { unleash(); }, unpush() { if (s.chaos) { twisted(); return; } $('#head').textContent = `You lose ${sparks(s.dice.filter((d) => d !== 'keep').length)}`; options(); }, repush() { doRoll(true); },
  keep() { $('#acts').innerHTML = ''; if (R.outcome(s).steal) heist(true); else { unpreview(); react(s.turn, 'joy'); finishTurn(1500); } }, async send() {
    // One at a time, so everyone gets their moment
    const me = run, o = R.outcome(s); motion.arm('off'); $('#acts').innerHTML = '';
    for (const d of WAYS) if (o[d] && !sent[d]) { launch(d); await wait(knows() ? 750 : 1300); if (me !== run) return; }
  },
  next() { const g = guests(); if (g.length) { const n = R.sitDown(s, g.map((p) => p.name)); n.uids = [...s.uids, ...g.map((p) => p.uid)]; const f = F.fill([...s.players.map((p) => p.face), ...g.map((p) => p.face)], n.players.length); n.players.forEach((p, i) => { p.face ||= f[i]; }); s = n; } set(R.advance(s, rng)); }, opened() { set(R.opened(s)); }, roared() { set(C.summon(R.roared(s))); }, argued() { set(C.argued(s)); }, read() { set({ ...s, council: { ...s.council, ready: true } }); }, unseal() { holder = sealed = C.voter(s); render(); }, hurl() { hurlIt(); },
  settle() { const { who } = C.tally(s); holder = who; $('.row').remove(); const me = run, k = burnThem(); react(who, 'sad'); $('#head').textContent = 'Very noble.'; wait(700 + k * 150 + ACT).then(() => { if (me === run) set(C.pay(s)); }); },
  fight() { holder = C.tally(s).who; set(C.fight(s)); }, dare() { doDare(); },
  how() {
    const big5 = (atHome ? save.names : s.players).length >= R.BIG;
    menu.innerHTML = `<h2>How to play</h2><ul class="how"><li><b>The fire is the jackpot.</b> Every spark that burns goes in. Win the round, win the lot.</li><li><b>A round</b> isn't one lap. It lasts until only two are lit.</li><li><b>Your roll:</b> a die per spark, up to 3. Spark: keep. Arrow: pass. Flame: burn.</li><li><b>All sparks:</b> rob the jackpot of 1, or spray a ghost.</li><li><b>Your match:</b> one a round. Reroll all your dice.</li><li><b>Chaos Die:</b> one a round, from your second turn. Luck picks: double, reverse, hot potato or no mercy.</li><li><b>No sparks?</b> You're a ghost. Haunt rolls until a spark revives you.</li><li><b>Sprayed ghosts</b> can't haunt or come back until the next round.</li><li><b>The fire roars</b> after a while. Now 3 sides burn, not 1.</li><li><b>The Council:</b> a secret vote. Most votes burns 2.</li><li><b>Duel:</b> once a round, two players fight in a mini game for 2 sparks. Everyone else bets.</li><li><b>Wild turn:</b> no dice. Three cubes pick who does what to whom.</li><li><b>Showdown:</b> the last two flick a 20-sided die. Highest wins the jackpot, second gets half.${big5 ? ' Third gets a quarter.' : ''}</li><li><b>Not your roll?</b> Guess if any die lands on a flame. Passing doesn't count. Three right in a round: 1 point.</li><li><b>Everybody duels</b> once, in the last round.</li><li><b>Then</b> everyone relights. ${big5 ? '' : 'The last round counts double. '}Most points wins.</li></ul><div class="row"><button data-do="replay">Replay tips</button><button class="go" data-do="close">Got it</button></div>`;
    if (!menu.open) menu.showModal();
  },
  menu() {
    menu.innerHTML = `<h2>Menu</h2><div class="row"><button data-do="sound">Sound: ${save.sound ? 'on' : 'off'}</button><button data-do="host">The Host: ${hosting() ? 'on' : 'off'}</button></div><button data-do="how">How to play</button><button data-do="shrink">Edges cut off? ${fit > 90 ? 'Shrink' : 'Reset'} the picture</button><button data-do="leave">Back to the campfire</button><button data-do="shut">End it, close the room</button><p class="hint" style="margin-top:12px">Room ${room?.code || ''}. Version ${VERSION}</p><button class="go" data-do="close">Back to the game</button>`;
    if (!menu.open) menu.showModal();
  },
  mute() { save.sound = !save.sound; setSound(save.sound); store(); document.querySelectorAll('.mute').forEach((b) => b.setAttribute('aria-pressed', save.sound)); say(`Sound ${save.sound ? 'on' : 'off'}`); if (save.sound) { wake(); sfx.keep(); } else host.stop();  if (atHome && page === 'tour') render(); },
  sound() { acts.mute(); acts.menu(); },
  host() { const on = !hosting(); save.host = on; if (on && !save.sound) acts.mute(); if (!on) host.stop(); store(); acts.menu(); }, buzz() { save.buzz = !save.buzz; setBuzz(save.buzz); store(); acts.menu(); if (save.buzz) sfx.tap(); },
  shrink, leave() { menu.close(); go('home'); },
  // Puts the fire out for good: the room and everyone's names and masks are wiped
  async shut() { host.stop(); menu.close(); const r = room; room = null; await r?.close(); location.reload(); }, close() { menu.close(); }, learned() { tip.close(); learned(); },
  // New faces at the table: every card shows once more
  replay(b) { save.seen = {}; save.knows = []; store(); b.textContent = 'Tips are back!'; b.disabled = true; },
};
// Buttons that make their own noise; the rest get a cardboard press
const OWN = new Set(['mute', 'sound', 'flick', 'roll', 'toss', 'push', 'repush', 'face', 'hurl', 'unseal', 'fight', 'dare', 'gym']);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  // During the awards a tap only skips ahead, so nobody starts a new game by mistake
  if (roasting) { roasting(); if (!b || ['rematch', 'home'].includes(b.dataset.do)) return; }
  if (!b || busy && !['menu', 'close', 'mute', 'sound', 'buzz', 'leave', 'how', 'learned', 'replay', 'shut'].includes(b.dataset.do)) return;
  if (!OWN.has(b.dataset.do)) sfx.press(); acts[b.dataset.do](b);
});
document.addEventListener('input', (e) => { if (e.target.dataset.name) { save.names[+e.target.dataset.name] = e.target.value; store(); } });

// ---- the room: phones are the hands, this screen is the table ----
let room = null, opening = false, failed = '', line = true, away = new Map(), told = 0;
const playing = () => !!(save.night?.uids && save.night.phase !== 'done');
// In the lobby only people with the game open count. Eight chairs, first come first served.
const here = () => (room?.seats || []).filter((p) => p.here).slice(0, R.MAX_PLAYERS);
const sit = () => { const who = here(); save.names = who.map((p) => p.name); save.faces = F.fill(who.map((p) => p.face), who.length); store(); };
const seatOf = (uid) => (atHome ? here().findIndex((p) => p.uid === uid) : (s.uids || []).indexOf(uid));
// A phone that locks or wanders off gets a few seconds' grace before the others may help out
const GRACE = 6000, LEFT = 60000, left2 = (i) => !(room?.seats || []).some((p) => p.uid === s.uids?.[i]), awake = (i) => { const uid = atHome ? here()[i]?.uid : s.uids?.[i], gone = away.get(uid); return !!uid && !(gone && Date.now() - gone > GRACE); };
const address = () => `${location.host}${location.pathname.replace(/[^/]*$/, '')}`.replace(/\/$/, '');
const qr = () => { const q = qrcode(0, 'M'); q.addData(`${location.origin}${location.pathname.replace(/[^/]*$/, '')}?${room.code}`); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; return `<svg viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="QR code to join" shape-rendering="crispEdges"><path d="M-3-3h${n + 6}v${n + 6}h-${n + 6}z" fill="#fff"/><path d="${d}"/></svg>`; };

async function enter() {
  if (opening || room) return; opening = true; failed = ''; render(); stayAwake();
  try {
    let first = true; const early = [];
    const r = await openRoom({ rng, onSeats: (list) => { if (room) seatsMoved(list); else early.push(list); }, onMove: hear2, onLine: (up) => { line = up; document.body.classList.toggle('offline', !up); } });
    room = r; opening = false; if (first && early.length) seatsMoved(early.at(-1)); first = false; render(); host.say('open'); host.load();
  } catch (e) { console.warn(e); opening = false; failed = /permission/i.test(e?.message) ? 'Firebase said no. The room rules still need pasting in.' : navigator.onLine ? "The campfire wouldn't light. Give it another go." : 'No internet, no campfire. Check the Wi-Fi.'; render(); }
}
function seatsMoved(list) {
  for (const p of list) {
    if (p.mask) F.guest(p.mask);
    if (p.here) { away.delete(p.uid); } else if (!away.has(p.uid)) away.set(p.uid, Date.now());
  }
  // Pressing "Leave the game" takes the chair away: the others may play for them straight off
  if (playing()) for (const uid of s?.uids || save.night.uids) if (!list.some((p) => p.uid === uid) && !away.has(uid)) away.set(uid, Date.now() - LEFT);
  // Someone who came back on another phone, or cleared this one, gets their old chair by name
  if (playing()) for (const p of list) if (p.here && !s.uids.includes(p.uid)) { const i = s.players.findIndex((q, k) => q.name.toLowerCase() === p.name.toLowerCase() && !list.find((x) => x.uid === s.uids[k])?.here); if (i >= 0) { s.uids[i] = p.uid; s.players[i].face = p.face || s.players[i].face; store(); } }
  if (atHome && page === 'home') { const n = save.names.length; sit(); render(); if (save.names.length > n) { sfx.slap(); if (n < R.MIN_PLAYERS && save.names.length >= R.MIN_PLAYERS) host.say('enough'); } }
  if (!atHome && s?.phase === 'over') door(); mirror();
}

// Who may press things right now, as chairs. Everyone, when it's nobody's in particular.
function actors() {
  const all = (atHome ? here() : s.players).map((_, i) => i);
  if (atHome) return page === 'tour' ? [leaf % Math.max(1, all.length)] : all.slice(0, 1);
  if (s.phase === 'shake' || s.phase === 'choose') return [R.tempted(s) ? s.invader : R.possessed(s) ? s.hauntedBy : s.turn];
  if (s.phase === 'invaded') return [s.hauntedBy];
  if (s.phase === 'wild') return [s.turn];
  if (s.phase === 'brawl') return s.brawl.who;
  if (s.phase === 'bout') return s.bout.step === 'menu' ? [0] : s.bout.step === 'pick' ? [s.turn] : s.bout.step === 'result' ? [] : s.bout.who;
  if (s.phase === 'showdown') return s.duel.done ? (R.barged(s) ? [s.duel.ghost] : []) : [s.duel.who[s.duel.up]];
  if (s.phase === 'snuff') return [s.out];
  if (s.phase === 'verdict') return [C.tally(s).who];
  if (s.phase === 'ballot' || s.phase === 'slips') return [];
  return all;
}
const NOT = new Set(['untake', 'mic', 'open', 'hurl']);
const pressable = () => [...(tip.open ? tip : app).querySelectorAll('[data-do]')].filter((b) => !b.closest('.tools,.local') && !NOT.has(b.dataset.do) && b.style.visibility !== 'hidden');
const plain = (e) => (e?.textContent || '').replace(/\s+/g, ' ').trim();
const upNext = () => { const n = s.players.length; for (let k = 1; k < n; k++) { const i = (s.turn + k) % n; if (s.players[i].sparks) return i; } return -1; };
// What a ghost is up to, so every phone can say it plainly: who's the ghost, whose dice, and what it means
function spook() {
  if (atHome) return null; const v = s.turn, g = s.hauntedBy, d = s.duel;
  if (s.phase === 'invaded') return { t: 'steal', g, v, near: beside(g) };
  if (R.possessed(s) && s.phase === 'shake') return { t: 'roll', g, v };
  if (R.possessed(s) && s.phase === 'choose') { const o = R.outcome(s), dir = WAYS.find((k) => o[k] && !sent[k]), to = dir === 'left' ? R.leftOf(s) : dir === 'right' ? R.rightOf(s) : -1; return { t: 'send', g, v, n: o[dir] || 0, saves: to === g && !s.players[g].sparks }; }
  if (R.tempted(s) && $('[data-do=accept]')) return { t: 'save', g: s.invader, v, n: R.tempted(s) };
  if (s.phase !== 'showdown') return null; const pts = R.BACKING * R.worth(s);
  if (R.barged(s)) return $('[data-do=meddle]') ? { t: 'side', g: d.ghost, who: d.who, rolls: d.rolls, k: R.ahead(s), pts } : null;
  if (d.backed) { const over = !!$('.num.best'); return { t: !over ? 'back' : R.ahead(s) === d.backed.side ? 'won' : 'lost', g: d.backed.ghost, who: d.who, k: d.backed.side, pts }; }
  return stayed?.me === run ? { t: 'none', g: stayed.g } : null;
}
// The dice on the table, one by one as they land, who sits either side, and what still has to go where
function table2() {
  if (atHome || !['choose', 'shake'].includes(s.phase)) return {}; const o = s.phase === 'choose' ? R.outcome(s) : {}, twisted = s.phase === 'choose' && !!s.chaos;
  return { turn: s.turn, sides: { left: R.leftOf(s), right: R.rightOf(s) }, twisted, out: Object.fromEntries(WAYS.map((k) => [k, sent[k] ? 0 : o[k] || 0])),
    dice: s.phase === 'choose' ? [...document.querySelectorAll('.die:not(.odd)')].map((e, i) => (e.classList.contains('hid') ? { f: '' } : { f: s.dice[i], gone: e.classList.contains('gone') })) : [] };
}
// Everything a phone needs to know, read straight off the screen so the two can't disagree
function mirror() {
  if (!room) return;
  let who = actors(); const lone = who.length === 1 ? who[0] : null, stuck = lone !== null && !awake(lone), P = atHome ? null : s.players, gone = stuck && !!P && left2(lone);
  if (stuck) who = (atHome ? here() : P).map((_, i) => i).filter(awake);
  const view = atHome ? page : s.phase, btns = roasting ? [{ k: 'hurry', i: '', t: 'Next', s: '', go: true, on: false, off: false }] : (busy && !tip.open ? [] : pressable()).map((b) => ({ k: b.dataset.do, i: b.dataset.i ?? '', t: plain({ textContent: [...b.childNodes].filter((n) => n.nodeName !== 'SMALL').map((n) => n.textContent).join(' ') }).slice(0, 60), s: plain(b.querySelector('small')).slice(0, 60), go: b.classList.contains('go') || view === 'shake' && b.dataset.do === 'roll', on: b.getAttribute('aria-pressed') === 'true', off: b.disabled }));
  const has = (k) => btns.some((b) => b.k === k), q = !tip.open && !atHome, head = plain(tip.open ? tip.querySelector('h2') : $('#head,.poster h2,.leaf h2,.panel h2')), hint = tip.open ? '' : plain($('#how,#tell,#does,#acts .hint'));
  const now = {
    id: `${run}.${++told}`, view, room: atHome ? 'lobby' : 'game', who, lone: lone ?? -1, stuck, gone, head, hint, btns, tip: tip.open,
    mode: q && (has('roll') || has('dare')) ? 'shake' : q && app.classList.contains('swipes') ? 'swipe' : q && (has('flick') || has('toss')) ? 'flick' : q && has('pinch') ? 'blow' : '',
    ways: q && app.classList.contains('swipes') ? WAYS.filter((k) => R.outcome(s)[k] && !sent[k]) : [],
    aim: q && hurl && !hurl.held ? hurl.ids : [], on: hurl?.on ?? -1, throwing: !!$('[data-do=hurl]') && !$('[data-do=hurl]')?.disabled,
    cast: P ? castInfo() : null, bout: boutInfo(), brawl: brawlInfo(), call: callInfo(), hasty: view === 'council' ? [hasty.size, need2()] : null, rushed: view === 'council' ? [...hasty] : [], inNext: P ? guests().map((p) => p.uid) : [], spook: spook(), twist: atHome ? '' : landed, lot: view === 'wild' ? LOTS.indexOf(nextLot()) : -1, spray: !!$('[data-do=spray]'), next: P ? upNext() : -1, ready: view === 'over' ? [...ready] : [], late: view === 'over' && !!late(), chaosOpen: !!P && R.chaosOpen(s), deed: view === 'wild' && (!nextLot() || $('#lot-what')?.classList.contains('done')) ? s.wild.what : '', pair: view === 'wild' ? ['who', 'to'].map((k) => (!nextLot() || $(`#lot-${k}`)?.classList.contains('done') ? s.wild[k] : -1)) : null,
    ...table2(), news: P ? gossip : {},
    vote: view === 'ballot' ? { to: C.targets(s), done: Object.keys(ballots).map(Number) } : null,
    round: P ? s.round : 0, rounds: P ? s.rounds : rounds(), fire: P ? prize() : 0,
    folk: (atHome ? here().map((p, i) => ({ uid: p.uid, name: p.name, face: save.faces[i] || '', shook: shaken.has(p.uid), sparks: 3, score: 0 })) : P.map((p, i) => ({ uid: s.uids?.[i] || '', name: p.name, face: p.face, pushed: !!p.pushed, wild: !!p.wildcard, shook: false, sparks: +($(`#seat${i}>b:not(.gone)`)?.textContent || p.sparks) || 0, score: p.score, match: !p.pushed, chaos: !p.wildcard, hat: !!p.hat, out: R.banished(s, i) }))),
  };
  const { id, ...same } = now, key = JSON.stringify(same); if (key === mirror.key) return; mirror.key = key; room.tell(now);
  if (stuck && P && !gone && !document.body.classList.contains('stuck')) host.say('asleep');
  document.body.classList.toggle('stuck', stuck); $('#wait').textContent = stuck && P ? `${P[lone].name}${gone ? ' left' : "'s phone fell asleep"}. Anyone can play for them.` : '';
}
new MutationObserver(() => mirror()).observe(app, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'aria-pressed', 'class'] });
new MutationObserver(() => mirror()).observe(tip, { attributes: true, childList: true });
// Nothing is ever cut off: a panel whose words don't fit is drawn smaller until they do, whatever shape the TV is
function squeeze() {
  for (const e of document.querySelectorAll('.tv .panel,.tv .flick,.tv .poster,.tv .leaf,.tv .bout,.tv dialog[open]')) {
    let k = 1; if (e.dataset.fit) { delete e.dataset.fit; e.style.removeProperty('--u'); } const words = [...e.querySelectorAll('*')].filter((c) => !c.closest('.die,button:not(.local),#d20,.lot .cube3') && [...c.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && c.checkVisibility({ visibilityProperty: true }));
    // A panel still sliding in is measured from where it will end up, and words still popping in are left out
    let home = 0; for (let q = e; q; q = q.offsetParent) home += q.offsetTop; const busy = e.getAnimations({ subtree: true }).map((a) => a.effect?.target).filter((x) => x && x !== e), still = words.filter((c) => !busy.some((x) => x.contains(c)));
    const tools = $(e.matches('.panel') && $('.top .chips')?.childElementCount ? '.top .chips' : '.top .tools')?.getBoundingClientRect(), wall = $('.top .tools')?.getBoundingClientRect().right, hits = (r) => tools && !e.closest('dialog') && r.right > tools.left - 8 && r.top < tools.bottom + 4 && r.left < wall;   // nor tucked under the sound button
    const edge = (c) => { const g = document.createRange(); g.selectNodeContents(c); return g.getBoundingClientRect(); };
    const over = () => { const b = e.getBoundingClientRect(), slid = e.closest('dialog') ? 0 : b.top - home, low = Math.min(b.bottom, innerHeight + slid - (e.closest('dialog') ? 0 : $('#strip')?.offsetHeight || 0)); return still.some((c) => { const r = c.getBoundingClientRect(); return r.height && (r.bottom > low + 1 || r.top < b.top - 1 || hits(edge(c))); }); };
    while (k > 0.62 && over()) { k -= 0.04; e.dataset.fit = k; e.style.setProperty('--u', `calc(100vh / 720 * ${k})`); }
  }
}
addEventListener('resize', squeeze);
setInterval(() => { mirror(); allReady(); squeeze(); }, 400);

// A move from somebody's phone. Only the one whose go it is gets to do anything but cheer.
const cheered = new Map(); let joltAt = 0;
function hear2(uid, m) {
  const i = seatOf(uid), guest = i < 0 && room?.seats.find((p) => p.uid === uid); if (i < 0 && !guest) return;
  if (m.g === 'cheer') { if (Date.now() - (cheered.get(uid) || 0) > 1200) { cheered.set(uid, Date.now()); cheer(i, m.k, guest); } return; }
  if (guest) return;   // waiting for a chair: heckling only
  if (m.g === 'vote') { voted(i, +m.i); return; }
  if (m.g === 'shook') { if (atHome) shook(uid); return; }
  if (m.g === 'bout') { if (!atHome && s.phase === 'brawl') brawlMove(i, m); else boutMove(i, m); return; }
  if (m.g === 'call') { guessed(i, !!m.burn); return; }
  if (m.g === 'do' && m.k === 'argued') { rush(i); return; }
  if (m.g === 'do' && m.k === 'next' && !atHome && s.phase === 'over') { if (ready.has(i) && late()) acts.next(); else isReady(i); return; }
  const lone = actors(), ok = lone.includes(i) || (lone.length === 1 && !awake(lone[0])); if (!ok) return;
  if (m.g === 'do' && m.k === 'hurry') { roasting?.(); return; }   // only ever skips an award, however late it lands
  if (m.g === 'do') { const b = pressable().find((e) => e.dataset.do === m.k && (e.dataset.i ?? '') === String(m.i ?? '')); if (b && !b.disabled) b.click(); return; }
  if (tip.open || atHome) return;
  if (m.g === 'shake') { if (s.phase === 'verdict') doDare(); else if (s.phase === 'shake') doRoll(); return; }
  if (m.g === 'jolt') { if (performance.now() - joltAt > 120 && s.phase === 'shake') { joltAt = performance.now(); sfx.rattle(0.6); if (!calm) document.querySelectorAll('.die.hid').forEach((d) => d.animate([{ transform: `translate(${Math.random() * 30 - 15}px,${-12 - Math.random() * 26}px) rotate(${Math.random() * 50 - 25}deg)` }, { transform: 'none' }], { duration: 200, easing: 'ease-out' })); } return; }
  if (m.g === 'swipe') { if (app.classList.contains('swipes') && WAYS.includes(m.k)) tilted(m.k, true); return; }
  if (m.g === 'flick') { const { dir, deg, speed } = cleanFlick(m); if (s.phase === 'showdown') doToss(dir, deg, speed); else if (s.phase === 'wild') doFlick(dir, deg, speed); return; }
  if (m.g === 'aim') { if (hurl?.ids.includes(+m.i)) { light(+m.i); mirror(); } return; }
  if (m.g === 'throw') hurlIt();
}
// Trying out a shake while waiting for the others: that player's mask hops, and gets a tick
const shaken = new Set();
function shook(uid) { shaken.add(uid); const i = seatOf(uid); if (page !== 'home') return; render(); sfx.shake(320); document.querySelectorAll('.camp .seat .mask')[i]?.animate([{ transform: 'none' }, { transform: 'translate(-9%,-16%) rotate(-12deg)' }, { transform: 'translate(9%,-4%) rotate(12deg)' }, { transform: 'translate(-6%,-12%) rotate(-9deg)' }, { transform: 'none' }], { duration: 700, easing: 'steps(9)' }); mirror(); }
// A mask pops up along the bottom to have its say. It never touches the game itself.
function cheer(i, kind, guest) {
  const face = { joy: 'joy', angry: 'angry', sad: 'sad', mallow: 'joy' }[kind]; if (!face) return; const who = guest || (atHome ? here()[i] : s.players[i]); if (!who) return;
  if (kind === 'mallow') { mallow(i); return; }
  const e = document.createElement('div'); e.className = 'heckle'; e.style.left = `${6 + Math.random() * 46}%`; e.innerHTML = `${mask(F.look(atHome && !guest ? save.faces[i] : who.face, Math.max(0, i)), face, '', false, Math.max(0, i))}<b>${esc(who.name)}</b>`;
  document.querySelectorAll('.heckle').length > 7 || document.body.append(e); sfx[face](); setTimeout(() => e.remove(), 2600);
}
// A marshmallow, thrown from the thrower's seat at whoever's turn it is (or into the fire). Splat.
function mallow(i) {
  const [lone] = actors(), at = !atHome && actors().length === 1 && lone !== i && Math.random() < 0.5 && $(`#seat${lone} .mask`) || $('#fire,.fire,.hero,.poster .mask,.leaf,.stage2'); if (!at || document.querySelectorAll('.mallow').length > 11) return;
  const from = $(`#seat${i} .mask`), [x0, y0] = from ? middle(from) : [innerWidth * (0.2 + Math.random() * 0.6), innerHeight + 40], [x, y] = middle(at), e = document.createElement('i'); e.className = 'mallow'; document.body.append(e); sfx.whoosh(0.4);
  const w = e.offsetWidth / 2, tx = x + (Math.random() - 0.5) * w * 2.4, ty = y + (Math.random() - 0.5) * w * 1.6, t = (a, b, r, sx = 1, sy = 1) => `translate(${a - w}px,${b - w}px) rotate(${r}deg) scale(${sx},${sy})`;
  e.animate([{ transform: t(x0, y0, 0) }, { transform: t((x0 + tx) / 2, Math.min(y0, ty) - innerHeight * 0.16, 260), offset: 0.24 }, { transform: t(tx, ty, 520), offset: 0.42 }, { transform: t(tx, ty, 520, 1.45, 0.6), offset: 0.47 }, { transform: t(tx, ty, 520, 1.25, 0.8), offset: 0.8 }, { transform: t(tx, ty + innerHeight * 0.12, 540, 1, 1), opacity: 0 }], { duration: calm ? 1200 : 1900, easing: 'steps(26)' }).onfinish = () => e.remove(); setTimeout(() => sfx.pat(), 780);
}
addEventListener('resize', () => { if (atHome && page === 'home') render(); });

render();
inkOld(F.all()).then((done) => { if (done) { F.saveAll(); if (atHome && page === 'home' && !document.querySelector('input:focus')) render(); } });

