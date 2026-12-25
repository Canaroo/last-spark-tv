import { cube, pose, plan, spinCube, flicker } from './cube.js';
import * as R from './rules.js';
import { createMotion } from './motion.js';
import { ANIMALS, mask, tile, img, bonfire, fireSize, phone, arrow, icon, preload } from './art.js';
import * as F from './faces.js';
import { makerHtml, startMaker, closeMaker, inkOld } from './maker.js';
import { createBlow, listen } from './blow.js';
import { sfx, wake, setSound, setBuzz, fireBed } from './feel.js';
import { headlines, words as roastOf } from './headlines.js';
import { VERSION } from './version.js';

const $ = (q) => document.querySelector(q), app = $('#app'), menu = $('#menu');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, calm ? ms / 3 : ms));
const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

// ---- saved data ----
const KEY = 'last-spark-1';
let save = { names: ['', '', '', ''], faces: [], mic: null, rounds: 0, sound: true, night: null };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* start fresh */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
save.buzz ??= save.sound;   // one switch used to do both
setSound(save.sound); setBuzz(save.buzz);

// A wild turn saved by an older version starts over
if (save.night?.wild && !('to' in save.night.wild)) save.night.wild = { who: null, what: null, to: null };
let s = save.night;       // the night being played
if (s?.phase === 'call') s.calls = s.calls.map((c, i) => c ?? i);   // a night saved by an older version
let atHome = true, busy = false, sent = {}, motionSeen = false, asked = false, askable = false, run = 0;
const set = (next) => { s = save.night = next; store(); render(); };
const name = (i) => esc(s.players[i].name);
// A player's mask, whoever made it
const pm = (i, ...a) => mask(F.look(s.players[i].face, i), a[0], a[1], a[2], i);
const say = (t) => { $('#say').textContent = t; };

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
  onShake: () => (s.phase === 'showdown' ? doClash : doRoll)(),
  onTilt: (dir) => tilted(dir),
});
addEventListener('devicemotion', (e) => {
  const a = e.accelerationIncludingGravity;
  if (!a || a.x === null) return;
  if (!motionSeen) { motionSeen = true; if (s && !atHome && (s.phase === 'shake' || (s.phase === 'showdown' && !s.duel.roll)) && !busy) render(); }
  motion.feed(a.x * flip, a.y * flip, a.z * flip, e.timeStamp);
});
// Only iPhones hold the sensors back until asked. Others are already sending by the time this runs.
setTimeout(() => { if (motionSeen || !navigator.maxTouchPoints || !window.DeviceMotionEvent?.requestPermission) return; askable = true; if (atHome && page === 'home' && !document.querySelector('input:focus')) render(); }, 900);
async function askMotion() {
  if (asked || motionSeen) return;
  asked = true;
  try { if (window.DeviceMotionEvent?.requestPermission) await DeviceMotionEvent.requestPermission(); } catch { /* buttons still work */ }
  try {
    // Only exists when the game is opened as a claude.ai page; allowing it reloads the page.
    const p = await window.claude?.use?.('permissions');
    if (p && !motionSeen) await p.request(['motion']);
  } catch { /* buttons still work */ }
}
let lock;
async function stayAwake() { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch { /* fine */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && s && !atHome) stayAwake(); });

// ---- pieces ----
const mood = (p) => (p.sparks === 0 ? 'out' : p.sparks === 1 ? 'worried' : 'happy');
const lost = (i, sparks) => R.banished(s, i) && !sparks;   // sprayed away: just a sleeping mask
const seatMask = (i, sparks = s.players[i].sparks) => pm(i, mood({ sparks }), lost(i, sparks) ? 'asleep' : '', !lost(i, sparks));
// Where someone sits, `steps` seats round to the left from the current player at the bottom of the ring.
// The current player's left is the left of the screen.
const spot = (steps, n = s.players.length) => {
  const a = steps / n * Math.PI * 2;
  return { left: `${50 - (n > 5 ? 37 : 34) * Math.sin(a)}%`, top: `${48 + (n > 5 ? 38 : 34) * Math.cos(a)}%` };
};
const seatsRound = (i, turn) => (i - turn + s.players.length) % s.players.length;
const heat = (n) => n + (s.roaring ? 7 : 0);
// What the fire is worth to whoever's last, in points
const prize = () => s.fire * R.worth(s);
function board() {
  return `<div class="board ${s.players.length > 5 ? 'crowd' : ''}"><div class="fire" id="fire">${bonfire(heat(s.fire))}<b>Winner gets <span id="burnt">${prize()}</span></b></div>${s.players.map((p, i) => {
    const at = spot(seatsRound(i, s.turn));
    return `<div class="seat ${i === s.turn ? 'now' : ''}" id="seat${i}" style="left:${at.left};top:${at.top}">${seatMask(i)}${lost(i, p.sparks) ? '<b class="gone">Out</b>' : `<b>${p.sparks}</b>`}<div class="tag"><span>${esc(p.name)}</span></div></div>`;
  }).join('')}</div>`;
}
// Walk the ring round to the new player in stop-motion steps, so nobody seems to teleport.
let seatedTurn = null;
function walkRing() {
  const n = s.players.length, from = seatedTurn; seatedTurn = s.turn;
  if (from === null || from === s.turn || calm) return;
  const shift = (s.turn - from + n) % n;
  s.players.forEach((_, i) => {
    const frames = Array.from({ length: 9 }, (_, k) => {
      return { ...spot(seatsRound(i, from) - shift * k / 8), easing: 'steps(1)' };
    });
    $(`#seat${i}`).animate(frames, { duration: 640 });
  });
}
// The speaker sits in the same corner of every screen. One tap, no menu.
const speaker = (cls = '') => `<button class="mute ${cls}" data-do="mute" aria-label="Sound" aria-pressed="${save.sound}"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M7 18L16 17L27 8L28 40L16 31L7 30Z"/><path class="on" d="M33 18Q38 24 33 31M38 12Q47 24 38 37"/><path class="off" d="M6 6L42 43"/></svg></button>`;
const top = () => `<div class="top"><span><b>Round ${s.round}${s.roaring && R.worth(s) === 2 ? '/' : ' of '}${s.rounds}</b></span><div class="chips">${R.worth(s) === 2 && s.phase !== 'final' ? '<em class="x2" aria-label="Double points">&times;2</em>' : ''}${s.roaring && s.phase !== 'over' ? '<em class="hot">Roaring</em>' : ''}</div><div class="tools">${speaker()}<button class="more" data-do="menu" aria-label="Menu"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 13L40 12M8 24L40 25M8 36L40 35"/></svg></button></div></div>`;
const label = { keep: () => 'Keep', left: () => `To ${name(R.leftOf(s))}`, right: () => `To ${name(R.rightOf(s))}`, fire: () => 'Burns' };
// In the showdown, remind everyone who they called.
const riding = () => ( `<p class="hint">${s.players.map((p, i) => {
  const fans = s.calls.map((c, k) => (c === i && k !== i ? name(k) : 0)).filter(Boolean);
  return p.sparks && fans.length ? `Backing ${esc(p.name)}: ${fans.join(', ')}.` : '';
}).filter(Boolean).join(' ')}</p>`);
const hidden = () => `<div class="dice">${`<div class="die hid">${tile('back')}</div>`.repeat(R.diceCount(s))}</div>`;
const minutes = (n, r) => Math.max(5, Math.round((n * 5.3 - 7) * 15 * r / 60 / 5) * 5);
const rounds = () => save.rounds || (save.names.length > 4 ? 3 : 5);

// The wild cubes make a sentence: Maya / steals 2 from / Sam
const DOES = { steal: 'steals 2 from', give: 'gives 2 to', swap: 'swaps with', burn: 'burns 2 from', split: 'splits with', raid: 'raids the fire with' };
const LOTS = ['who', 'what', 'to'], ASKS = { who: 'Who?', what: 'Does what?', to: 'To whom?' };
const words = (k, v) => (k === 'what' ? DOES[v] : name(v));
const print = (k, v) => (k === 'what' ? `<span class="deed">${icon(v === 'burn' ? 'fire' : v)}</span>` : `<span class="who" style="--w:${F.washOf(s.players[v].face, v)}">${pm(v, mood(s.players[v]))}</span>`);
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
// ---- screens ----
const screens = {
  // Everyone round the fire in the order they sit: names, masks and go
  home() {
    const n = save.names.length, going = save.night && save.night.phase !== 'done', ask = askable && !motionSeen && !asked, low = Math.floor(n / 2), cell = (i) => (i < low ? [1 - (i + 0.5) / low, 74] : [(i - low + 0.5) / (n - low), 24]);
    save.faces = F.fill(save.faces, n);
    return `<div class="home"><h1>${img('title', '', 'Last Spark')}</h1>${speaker('home-mute')}<span class="version">v${VERSION}</span><button class="rules" data-do="how">Rules</button><div class="board camp ${n > 5 ? 'crowd' : ''}"><div class="fire">${bonfire(5)}</div>${save.names.map((v, i) => { const at = spot(i, n), [x, y] = cell(i); return `<div class="seat" style="--x:${at.left};--y:${at.top};--gx:${(x * 100).toFixed(1)}%;--gy:${y}%;--per:${n - low}"><button class="plain" data-do="pick" data-i="${i}" aria-label="Change player ${i + 1}'s mask">${mask(F.look(save.faces[i], i), 'happy', '', false, i)}</button><input id="name${i}" data-name="${i}" maxlength="12" autocomplete="off" aria-label="Player ${i + 1} name" placeholder="Player ${i + 1}" value="${esc(v)}"></div>`; }).join('')}</div></div>
    <div class="panel"><div class="count"><button data-do="less" aria-label="One player fewer" ${n <= R.MIN_PLAYERS ? 'disabled' : ''}>&minus;</button><h2>${n} players</h2><button data-do="add" aria-label="One more player" ${n >= R.MAX_PLAYERS ? 'disabled' : ''}>+</button></div>
    <div class="row seg">${[1, 3, 5].map((r) => `<button data-do="rounds" data-r="${r}" aria-pressed="${rounds() === r}">${r} round${r > 1 ? 's' : ''}</button>`).join('')}</div>
    <p class="hint two"><span>Sit in this order</span><span>About ${minutes(n, rounds())} minutes</span></p>${ask ? '<button data-do="enable">Enable Shake</button>' : ''}
    <div class="row">${going ? '<button data-do="begin">New game</button><button class="go" data-do="resume">Keep playing</button>' : `${save.night?.phase === 'done' ? '<button data-do="results">Last game</button>' : ''}<button class="go" data-do="begin">Light it</button>`}</div></div>`;
  },
  call() {
    return `${top()}<div class="panel full bets"><h2>Who's last standing?</h2><p class="hint two"><span>Everyone picks one</span><span>Right guess: ${R.CALL_POINTS * R.worth(s)} points</span></p>
    <div class="rows" style="--n:${s.players.length}">${s.players.map((p, w) => `<div class="bet"><b>${esc(p.name)}</b>${s.players.map((q, i) => `<button data-do="call" data-w="${w}" data-i="${i}" aria-pressed="${s.calls[w] === i}" aria-label="${esc(p.name)} picks ${esc(q.name)}">${pm(i)}</button>`).join('')}</div>`).join('')}</div>
    <button class="go" data-do="light">Lock it in</button></div>`;
  },
  // Three cubes to flick, then the table shows what they said
  wild() {
    if (!nextLot()) return `${top()}${board()}<div class="panel wild"><h2 id="head">${name(s.wild.who)} ${DOES[s.wild.what]} ${name(s.wild.to)}!</h2></div>`;
    return `<div class="wash" style="--c:#3b2060"></div>${top()}<div class="flick" id="flick"><h2 id="head">Wild turn!</h2><div class="trio">${LOTS.map(lot).join('')}</div><button data-do="flick">Tap to spin</button></div>`;
  },
  // The final two hold the phone together and shake
  showdown() {
    const { who, stake, roll } = s.duel;
    return `<div class="wash ring"></div>${top()}<div class="board arena">${who.map((i) => `<div class="fighter" id="seat${i}">${pm(i, mood(s.players[i]), '', true)}<b>${s.players[i].sparks}</b><div class="tag"><span>${name(i)}</span></div><div class="num ${roll ? 'shake' : ''}">?</div></div>`).join('<div class="versus">vs</div>')}<div class="prize">Winner gets <b>${prize()}</b> points</div></div>
    <div class="panel"><div class="cue">${motionSeen && !roll ? phone('shake') : ''}<h2 id="head">${roll ? 'Here they come' : stake === 1 ? 'Showdown!' : `Now for ${stake}!`}</h2></div><p id="does"><span>Both hold on and shake.</span> <span>High number takes&nbsp;${stake}.</span></p>${riding()}
    <div id="acts">${roll ? '' : `<button class="go" data-do="clash">${motionSeen ? 'Tap to roll' : 'Roll'}</button>`}</div></div>`;
  },
  // Before the last round: what's different, and who everyone has to catch
  final() {
    const best = Math.max(...s.players.map((p) => p.score)), top1 = s.players.map((p, i) => (p.score === best ? name(i) : 0)).filter(Boolean);
    return `<div class="wash" style="--c:var(--yellow)"></div>${top()}<div class="poster final"><div class="sheet"><h2>Final round!</h2><p>Every point counts double.</p></div><div class="times">&times;2</div><p class="tag">${top1.length > 1 ? `Tied for first: ${best}` : `${top1[0]} leads with ${best}`}</p><button class="go" data-do="opened">Bring it on</button></div>`;
  },
  // What changed, shown side by side: the same die before and after
  roar() {
    const row = (word, f) => `<div class="was"><b>${word}</b><div class="six">${f.map((x) => tile(x, '')).join('')}</div></div>`, order = ['fire', 'left', 'right', 'keep'], sort = (f) => [...f].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    return `<div class="wash hot"></div>${top()}<div class="poster roars"><div class="fire">${bonfire(24)}</div><div class="sheet"><h2>The fire roars!</h2>${row('Before', sort(R.FACES))}${row('Now', sort(R.ROARING))}<p><b>Now 3 sides burn, not 1</b></p><p>This round ends soon!</p></div><button class="go" data-do="roared">Got it</button></div>`;
  },
  invaded() {
    const g = name(s.hauntedBy);
    return `<div class="wash night"></div>${top()}<div class="poster"><div class="sheet"><p>${name(s.turn)}, that roll's gone.</p><h2>${g}'s ghost!</h2><p>Hand ${g} the phone</p></div>${handed(s.hauntedBy, pm(s.hauntedBy, 'out', 'swoop', true))}<button class="go" data-do="take">I'm ${g}</button></div>`;
  },
  pass() {
    const p = s.players[s.turn];
    return `<div class="wash" style="--c:${F.washOf(s.players[s.turn].face, s.turn)}"></div>${top()}<div class="poster pass"><div class="sheet"><p>Pass to</p><h2>${name(s.turn)}</h2></div>${handed(s.turn, pm(s.turn, mood(p), 'arrive', true))}<p class="holds"><b>${p.sparks}</b><span class="tag">${p.sparks === 1 ? 'spark' : 'sparks'} left</span></p><button class="go" data-do="take">I'm ${name(s.turn)}</button></div>`;
  },
  maker: () => makerHtml(esc(save.names[editing].trim() || `Player ${editing + 1}`)),
  snuff() {
    const n = name(s.out), ask = save.mic !== 'yes';
    return `<div class="wash night"></div>${top()}<div class="poster snuff"><div class="sheet"><h2>${s.then === 'over' ? 'Crispy' : 'Ghosted'}, ${n}!</h2><p id="how">${s.ghosted ? `Hold the phone out to ${n}` : ask ? (s.then === 'over' ? "That was your last spark" : 'A neighbor can revive you') : 'Blow on the phone'}</p></div>
    <div class="last" id="last">${pm(s.out, 'worried')}<div class="bigcandle">${img('candle')}<i class="wick" id="wick"></i></div></div>
    <div id="snuffs">${ask ? '<button class="go" data-do="mic">Blow it out</button>' : ''}<button data-do="pinch">Pinch it out${ask ? '' : ' instead'}</button></div></div>`;
  },
  shake() {
    const who = name(R.possessed(s) ? s.hauntedBy : s.turn), few = R.diceCount(s) < Math.min(R.MAX_DICE, s.players[s.turn].sparks);
    const note = R.possessed(s) ? `<p class="note">Rolling for ${name(s.turn)}</p>` : few ? `<p class="note">${s.turns ? 'Second turn: two dice' : 'First turn: one die'}</p>` : s.roaring ? '<p class="note hot">Roaring: 3 sides burn</p>' : '';
    return `${top()}${board()}<div class="panel"><div class="cue">${motionSeen ? phone('shake') : ''}<h2>${motionSeen ? 'Shake it.' : `Your roll, ${who}`}</h2></div>${note}${hidden()}<div class="row">${R.possessed(s) ? '' : `<button data-do="untake">Not ${who}?</button>`}<button class="${motionSeen ? '' : 'go'}" data-do="roll">${motionSeen ? 'Tap to roll' : 'Roll'}</button></div></div>`;
  },
  choose() {
    return `${top()}${board()}<div class="panel"><div class="cue" id="cue"><h2 id="head">Here they come</h2></div><div class="dice">${s.dice.map(() => `<div class="die hid">${tile('back')}</div>`).join('')}</div><div id="acts" style="min-height:92px"></div></div>`;
  },
  over() {
    // Doubled points show their sum, so the score never looks like a mistake
    const { winner, gains } = s.result, m = R.worth(s), won = (n, what) => (m > 1 ? `${what} ${n / m} &times; ${m} = <b>${n}</b>` : `+${n} ${what === 'Fire' ? 'from the fire' : 'for the guess'}`), order = s.players.map((_, i) => i).sort((a, b) => s.players[b].score - s.players[a].score);
    return `${top()}<div class="panel full">${pm(winner, 'champ', 'hero', true)}<h2>Fire starter: ${name(winner)}!</h2>
    <ul class="score">${order.map((i) => `<li class="${i === winner ? 'win' : ''}">${pm(i)}<span>${name(i)}<small>${[gains[i].fire && won(gains[i].fire, 'Fire'), gains[i].call && won(gains[i].call, 'Guess')].filter(Boolean).join(m > 1 ? '<br>' : ', ') || `Picked ${s.calls[i] === i ? 'themselves' : name(s.calls[i])}`}</small></span><b>${s.players[i].score}</b></li>`).join('')}</ul>
    <button class="go" data-do="next">${s.round === s.rounds ? 'Crown the champion' : s.round + 1 === s.rounds ? 'Final round: double points' : 'Next round'}</button></div>`;
  },
  done() {
    const ch = R.champions(s), P = s.players, g = R.grudges(s)[0], order = P.map((_, i) => i).sort((x, y) => P[y].score - P[x].score);
    // Written once, when the game ends, and saved with it
    if (!s.heads) { const h = headlines(s, save.told, rng); s = save.night = { ...s, heads: h.heads }; save.told = h.told; store(); }
    const roast = (i) => { const h = s.heads[i], [t, c] = roastOf(s, h).map(esc); return `<li data-i="${i}" class="${h.type === 'champion' ? 'king' : ''}">${pm(i, ch.includes(i) ? 'joy' : mood({ ...P[i], sparks: 3 }))}<div class="who"><span>${name(i)}${P[i].wins ? ` <i>won ${P[i].wins}</i>` : ''}</span></div><b>${P[i].score}</b><h3 class="label">${t}</h3><p>${c}</p></li>`; };
    return `<div class="panel full burn ${P.length > 5 ? 'many' : ''}"><div class="crowned ${ch.length > 1 ? 'tied' : ''}"><div class="champs">${ch.map((i) => pm(i, 'champ', 'hero', true)).join('')}</div><h2>${ch.length > 2 ? `${ch.length}-way tie!` : ch.length > 1 ? `${ch.map(name).join(' and ')} tie!` : `${name(ch[0])} wins!`}</h2></div>
    <ul class="roasts">${order.map(roast).join('')}</ul>
    ${g ? `<div class="grudges"><h2>Grudge of the night</h2><div>${pm(g.loser, 'angry')}<span>${name(g.loser)} lost <b>${g.n}</b> to ${name(g.taker)}<small>${name(g.loser)}, never forgive them.</small></span>${pm(g.taker, 'joy')}</div></div>` : ''}
    <div class="row"><button data-do="home">Done</button><button class="go" data-do="rematch">Again</button></div></div>`;
  },
};

// The campfire you hear is the one on the table: bigger and warmer with every spark, small again next round
const tend = (n = atHome ? 1 : s.phase === 'roar' ? 40 : heat(s.fire), loud = true) => fireBed(1 - Math.exp(-n / 10), loud);
let page = 'home', heart, shown, editing = 0, hush = null;
function render() {
  if (!screens[page]) page = 'home';
  run++; motion.arm('off'); hush?.(); hush = null; closeMaker(); clearInterval(heart); clearTimeout(lazy); sent = {}; $('#fly').replaceChildren();
  const view = atHome ? page : s.phase, duel = !atHome && view === 'showdown';
  document.body.classList.toggle('duel', duel); document.body.classList.toggle('roaring', !atHome && !!s.roaring && view !== 'done');
  app.innerHTML = screens[view](); tend();
  // The panel only slides in when the screen really changes.
  app.classList.toggle('still', view === shown || (view === 'choose' && shown === 'shake')); shown = view;
  if (view === 'shake' || (view === 'wild' && !nextLot())) walkRing();
  if (view === 'call') seatedTurn = null;
  if (view === 'showdown') {
    if (s.duel.roll) playClash(); else { motion.arm('shake'); if (s.duel.stake === 1) { sfx.wild(); say('Showdown'); } }
  }
  if (view === 'wild') {
    if (!nextLot()) playWild(); else { spinning = 0; document.querySelectorAll('.cube3').forEach((c) => pose(c, [1, 0], 0)); nudge(); }
    if (s.wild.who === null) { sfx.wild(); burst([innerWidth / 2, innerHeight * 0.4], 16, { up: 260, wide: 200, size: 30, ms: 1400 }); say(`Wild turn, ${s.players[s.turn].name}`); }
  }
  if (view === 'invaded') { sfx.boo(); say(`${s.players[s.hauntedBy].name}'s ghost takes over the roll`); }
  if (view === 'roar') { sfx.roar(); say('The fire roars'); }
  if (view === 'final') { sfx.wild(); say('Final round. Every point counts double'); }
  if (duel) { sfx.heart(); heart = setInterval(() => { if (!document.hidden) sfx.heart(); }, 1200); }
  if (view === 'shake') motion.arm('shake');
  if (view === 'choose') reveal();
  if (view === 'snuff' && save.mic === 'yes') hear();
  if (view === 'maker') startMaker({ onSave: wear, rustle: sfx.slap });
  if (view === 'over') sfx.win();
  if (view === 'done') roastAll();
  if (view === 'home' || view === 'call' || view === 'pass') hold();
  if (view === 'pass') sfx.slide();
  if (view === 'pass') say(`Pass the phone to ${s.players[s.turn].name}`);
}

// The credits: labels are slapped on one by one, last place first, and the winner's gets the flames. A tap skips ahead.
let roasting = null;
async function roastAll() {
  const me = run, rows = [...document.querySelectorAll('.roasts li')].reverse(), box = $('.burn'), pace = Math.max(600, Math.min(900, 5200 / rows.length)); let hurry = calm || s.roasted;
  const quote = (li, on) => li.classList.toggle('quote', on);
  // Where captions don't fit, tapping a player shows theirs again
  $('.roasts').onclick = (e) => { const li = e.target.closest('li'); if (!li || roasting) return; const on = !li.classList.contains('quote'); rows.forEach((r) => quote(r, false)); quote(li, on); };
  if (!hurry) {
    roasting = () => { hurry = true; }; rows.forEach((li) => li.classList.add('wait')); await wait(700);
    for (const li of rows) {
      if (me !== run) { roasting = null; return; } if (hurry) break;
      const top = li === rows.at(-1); li.classList.remove('wait'); li.classList.add('stamp'); quote(li, true); li.scrollIntoView({ block: 'nearest' });
      if (top) sfx.win(true); else { sfx.stamp(); box.animate([{ transform: 'translateY(3px)' }, { transform: 'translateY(-1px)' }, { transform: 'none' }], { duration: 120 }); }
      say(`${li.querySelector('span').textContent}: ${li.querySelector('h3').textContent}. ${li.querySelector('p').textContent}`);
      for (let t = 0; t < (top ? 1400 : pace) && !hurry; t += 60) await wait(60);
      quote(li, false);
    }
  }
  if (me !== run) { roasting = null; return; }
  if (hurry && !s.roasted) sfx.win(true);
  rows.forEach((li) => li.classList.remove('wait')); s = save.night = { ...s, roasted: true }; store(); setTimeout(() => { roasting = null; }, 50);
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
  if (again) sfx.match(); else sfx.shake(320); await wait(350);
  busy = false;
  if (atHome) return;   // left through the menu mid-roll: the dice were never thrown
  set(again ? R.push(s, rng) : R.roll(s, rng));
}

// ---- wild turns ----
let spinning = 0, lazy = 0;
const live = () => $('.lot.live .cube3');
// Nobody flicks for 8 seconds: it goes by itself, softly
function nudge() {
  clearTimeout(lazy); const me = run;
  lazy = setTimeout(() => { if (me !== run || !live()) return; if (menu.open || document.hidden || finger.held) nudge(); else doFlick([1, -0.3], 0, 0.5); }, 8000);
}
const finger = flicker({
  drag(d, far) { const c = live(); if (c && spinning !== run) pose(c, d, Math.min(80, far * 0.5)); },
  drop() { const c = live(); if (c && spinning !== run) { pose(c, [1, 0], 0); nudge(); } },
  flick(d, far, speed) { doFlick(d, Math.min(80, far * 0.5), speed); },
});
app.addEventListener('pointerdown', (e) => { if (!$('#flick') || e.target.closest('button')) return; app.setPointerCapture(e.pointerId); finger.down(e.clientX, e.clientY, e.timeStamp); });
app.addEventListener('pointermove', (e) => finger.move(e.clientX, e.clientY, e.timeStamp));
app.addEventListener('pointerup', (e) => finger.up(e.clientX, e.clientY, e.timeStamp));
app.addEventListener('pointercancel', () => finger.cancel());
async function doFlick(dir, deg, speed) {
  const me = run, k = s.phase === 'wild' && nextLot(), el = live(); if (!k || !el || spinning === run) return;
  spinning = run; clearTimeout(lazy);
  // Decided and saved first, then shown, so neither the swipe nor a reload can change it
  s = save.night = R.spin(s, rng); store();
  const box = $(`#lot-${k}`), v = s.wild[k], last = k === 'to', front = print(k, v); box.classList.add('going'); sfx.whoosh(plan(speed).power);
  if (calm) { el.querySelector('.print').innerHTML = front; await wait(120); } else if (!await spinCube(el, { dir, deg, speed, last, front, clack: sfx.clack })) return;
  if (me !== run) return;
  thud('drop'); box.className = 'lot done'; $(`#lot-${k} b`).innerHTML = words(k, v); say(k === 'what' ? DOES[v] : s.players[v].name); burst(middle(el), 7, { up: 90, wide: 110, size: 22 });
  if (last) { $('[data-do=flick]').style.visibility = 'hidden'; await wait(1400); if (me === run) render(); return; }
  spinning = 0; $(`#lot-${nextLot()}`).classList.add('live'); nudge();
}
async function playWild() {
  const me = run, { who, what, to: whom } = s.wild; for (const i of [who, whom]) $(`#seat${i}`).classList.add('chosen');
  say($('#head').textContent); await wait(700); if (me !== run) return;
  const moves = R.wildMoves(s), place = (x) => (x === 'fire' ? $('#fire') : $(`#seat${x}`)), count = (x) => (x === 'fire' ? $('#burnt') : $(`#seat${x}>b`)); let k = 0;
  const felt = new Set(), feel = (i, f, at) => { if (i !== 'fire' && !felt.has(i)) { felt.add(i); react(i, f, at); } };
  const gap = Math.min(140, 900 / moves.reduce((a, m) => a + m[2], 0));
  for (const [from, to, n] of moves) for (let j = 0; j < n; j++) fly(place(from), place(to), k++ * gap, count(from), count(to), () => {
    if (to === 'fire') { if (j === n - 1) flare(n); feel(from, 'sad'); feel(who, 'joy'); } else { feel(to, 'joy'); feel(from, 'angry', place(to)); }
  });
  await wait(700 + k * gap + ACT); if (me === run) set(R.wilded(s));
}

async function doClash() {
  if (busy || s.phase !== 'showdown' || s.duel.roll) return;
  busy = true; motion.arm('off'); document.querySelectorAll('.num').forEach((d) => d.classList.add('shake')); sfx.shake(280); await wait(300);
  busy = false; if (!atHome) set(R.clash(s, rng));
}
async function playClash() {
  const me = run, { who, roll } = s.duel;
  for (const k of [0, 1]) {
    await wait(k ? 900 : 600); if (me !== run) return;
    const d = $(`#seat${who[k]} .num`); d.className = 'num pop'; d.textContent = roll[k]; thud('die');
  }
  await wait(450); if (me !== run) return;
  if (!R.barged(s)) { finishClash(); return; }
  // Let the numbers sink in, then the ghost bursts through the middle and picks one
  const g = s.duel.ghost; $('#head').textContent = `${s.players[R.clashResult(s).winner].name} wins it...`; $('#does').textContent = '';
  await wait(900); if (me !== run) return;
  sfx.boo(); $('.versus').innerHTML = pm(g, 'out', 'swoop', true); $('#head').textContent = `${s.players[g].name}'s ghost barges in!`; say($('#head').textContent); $('.panel .hint')?.remove();
  $('#does').textContent = `${s.players[g].name}, whose number do you roll again?`;
  $('#acts').innerHTML = `<div class="row">${who.map((i, k) => `<button data-do="meddle" data-i="${k}">${name(i)}'s ${roll[k]}</button>`).join('')}</div>`;
}
async function doMeddle(k) {
  if (!R.barged(s)) return;
  const me = run, g = s.duel.ghost, d = $(`#seat${s.duel.who[k]} .num`); s = save.night = R.meddle(s, k, rng); store();
  $('#acts').innerHTML = ''; $('#does').textContent = ''; $('#head').textContent = `${s.players[g].name} rolls it again`;
  d.className = 'num shake'; d.textContent = '?'; sfx.shake(850); await wait(1000); if (me !== run) return;
  d.className = 'num pop'; d.textContent = s.duel.roll[k]; thud('die'); await wait(700); if (me === run) finishClash();
}
async function finishClash() {
  const me = run, { stake } = s.duel, c = R.clashResult(s);
  if (!c) { $('#head').textContent = 'A tie!'; $('#does').textContent = `The stakes go up to ${stake + 1}.`; say(`A tie. Now for ${stake + 1}`); sfx.slap(); await wait(1500); if (me === run) set(R.clashed(s)); return; }
  const from = $(`#seat${c.loser}`), to = $(`#seat${c.winner}`), all = c.n === s.players[c.loser].sparks;
  to.querySelector('.num').classList.add('best'); $('#head').textContent = `${s.players[c.winner].name} takes ${all ? 'the lot' : c.n}!`; $('#does').textContent = ''; say($('#head').textContent);
  for (let j = 0; j < c.n; j++) fly(from, to, j * 110, from.querySelector(':scope>b'), to.querySelector(':scope>b'), () => { if (!j) { react(c.winner, 'joy'); react(c.loser, all ? 'sad' : 'angry', to); } });
  await wait(700 + c.n * 110 + ACT); if (me === run) set(R.clashed(s));
}

async function reveal() {
  const me = run, dice = [...document.querySelectorAll('.die')];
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
  const o = R.outcome(s), out = o.left + o.right + o.fire;
  const victim = s.players[s.turn].name, ghost = R.possessed(s);
  const head = R.canSpray(s) ? 'Ghost spray!' : o.steal ? 'All sparks! Steal one.' : out === 0 ? (ghost ? `${victim}'s untouchable.` : 'Untouchable.') : ghost ? `${victim} loses ${out}` : `You lose ${out}`;
  $('#head').textContent = head; say(head); preview(o);
  // A ghost was waiting for this roll. Let everyone see it, then snatch it away.
  // Unless the roll is about to bring that very ghost back: then haunting is their choice
  const saved = R.tempted(s);
  if (saved) {
    const g = name(s.invader); sfx.boo(); $('#head').innerHTML = `Haunt or be saved, ${g}?`; say($('#head').textContent);
    $('#acts').innerHTML = `<p class="hint">This roll gives ${g} ${saved} spark${saved > 1 ? 's' : ''}. Haunting rolls it again.</p><div class="row"><button data-do="haunt">Haunt it</button><button class="go" data-do="accept">Take the spark${saved > 1 ? 's' : ''}</button></div>`;
    return;
  }
  if (R.invaded(s)) { await wait(1300); if (me === run) set(R.invade(s)); return; }
  if (R.canSpray(s)) {
    // The dice make way for the choice: which ghost goes, or none
    const g = R.ghosts(s), one = g.length === 1; $('.dice').hidden = true;
    $('#acts').innerHTML = `<p class="hint">${one ? `Spray ${name(g[0])} out this round?` : "Who's out this round?"} <b>Everyone shout!</b></p>
    <div class="picks haunters" style="--n:${Math.min(g.length, g.length > 4 ? 3 : 4)}">${g.map((i) => `<button data-do="spray" data-i="${i}" aria-label="Spray ${name(i)}">${pm(i, 'out', '', true)}<em>${g.length > 2 ? '' : 'Spray '}${name(i)}</em></button>`).join('')}</div>
    <button data-do="keep">${o.steal ? 'Steal a spark instead' : 'Spare them'}</button>`;
    return;
  }
  if (o.steal) { flySteal(); return; }
  if (!out) { react(s.turn, 'joy'); finishTurn(1500); return; }
  options();
}
// Reroll or let go. With motion there's nothing to tap: tilting is the yes. Buttons turn up if someone gets stuck.
function options() {
  const me = run, push = R.canPush(s) ? '<button data-do="push">Feeling lucky?<small>1 reroll per round</small></button>' : '';
  $('#acts').innerHTML = motionSeen ? `<div class="row" id="help">${push}</div>` : `<div class="row">${push}<button class="go" data-do="send">Let go</button></div>`;
  if (motionSeen) { $('#acts').style.minHeight = 0; motion.arm('tilt'); aim(); setTimeout(() => { if (me === run) help(); }, 8000); }
}
// Nobody should burn their one reroll by mistake
function askPush() {
  if (!R.canPush(s)) return;
  motion.arm('off'); clearCue(); $('#head').textContent = 'Reroll everything?'; say('This is your only reroll this round'); sfx.breath();
  $('#acts').innerHTML = `<p class="note hot">Your only reroll this round!</p><div class="row"><button data-do="unpush">Save it</button><button class="go" data-do="repush">Use it</button></div>`;
}
function help() {
  if (!$('#acts') || $('#acts [data-do=send],#acts [data-do=repush]') || s.phase !== 'choose' || !WAYS.some((k) => R.outcome(s)[k] && !sent[k])) return;
  if (!$('#help')) $('#acts').innerHTML = '<div class="row" id="help"></div>';
  $('#help').insertAdjacentHTML('beforeend', '<button class="go" data-do="send">Let go</button>');
}
// Tilted: send that way if a die says so. A wrong way gets a nudge and a button.
let wrongAt = 0;
function tilted(dir) {
  const o = R.outcome(s);
  if (s.phase !== 'choose' || sent[dir]) return;
  if (o[dir]) { launch(dir); return; }
  if (performance.now() - wrongAt < 1500) return;
  wrongAt = performance.now(); sfx.slap(); aim(); $('#head').textContent = `Other way! ${$('#head').textContent}`; $('#cue').classList.remove('nope'); void $('#cue').offsetWidth; $('#cue').classList.add('nope');
  help();
}
const WAYS = ['left', 'fire', 'right'];
const target = (dir) => (dir === 'fire' ? $('#fire') : $(`#seat${dir === 'left' ? R.leftOf(s) : R.rightOf(s)}`));
const middle = (el) => { const r = (el.querySelector?.('.mask, .flames') || el).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
// Show the next tilt: a phone acting it out, and sparks marching from the player to where they'll go.
function aim() {
  const o = R.outcome(s), dir = WAYS.find((k) => o[k] && !sent[k]);
  clearCue();
  if (!dir) return;
  $('#cue').insertAdjacentHTML('afterbegin', phone(dir));
  $('#head').textContent = { left: `Gift ${s.players[R.leftOf(s)].name}`, right: `Dump on ${s.players[R.rightOf(s)].name}`, fire: 'To the flames.' }[dir];
  say($('#head').textContent);
  const [ax, ay] = middle($(`#seat${s.turn}`)), [bx, by] = middle(target(dir));
  for (let i = 0; i < 4; i++) {
    const e = sparkAt('trail', 24, 'token'), at = (k) => `translate(${ax + (bx - ax) * k - 12}px,${ay + (by - ay) * k - 12}px)`;
    if (calm) e.style.transform = at(0.35 + i * 0.13);
    else e.animate([{ transform: `${at(0.25)} scale(.3)` }, { transform: `${at(0.6)} rotate(90deg) scale(1.15)` }, { transform: `${at(0.95)} rotate(180deg) scale(.4)` }], { duration: 1200, delay: i * 300 - 1200, iterations: Infinity, easing: 'steps(6)' });
  }
}
const clearCue = () => document.querySelectorAll('.trail,.cue .phone').forEach((e) => e.remove());
function sparkAt(cls, size, pic = 'spark') {
  const d = document.createElement('div'); d.innerHTML = img(pic, cls);
  const e = d.firstChild; e.style.width = e.style.height = `${size}px`; $('#fly').append(e); return e;
}
// Throws small pictures out from a point: embers from the fire, sparkles for joy, smoke for a temper.
function burst([x, y], n, { pic = 'spark', size = 22, up = 120, wide = 110, ms = 1000 } = {}) {
  if (calm) return;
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
    m.animate(POSES[feeling].map(([x, y, r, w, h]) => ({ transform: `translate(${x * way}%,${y}%) rotate(${r * way}deg) scale(${w},${h})`, easing: 'steps(2)' })), { duration: ACT });
    // Swell (gx and gy undo how scaling moves the seat's own centring), nudged inwards so nobody leaves the table or the screen
    const r = seat.getBoundingClientRect(), b = $('.board').getBoundingClientRect(), big = s.phase === 'showdown' ? 1.12 : (i === s.turn ? 1.32 : 1.7) - (s.players.length > 5 ? 0.12 : 0), gx = r.width * (big - 1) / 2, gy = r.height * (big - 1) / 2;
    const nudge = (lo, hi) => Math.max(0, lo) - Math.max(0, hi), dx = nudge(b.left + 6 - r.left + gx, r.right + gx - b.right + 6), dy = nudge(b.top - r.top + gy + 20, r.bottom + gy - b.bottom);
    const on = { scale: big, translate: `${dx + gx}px ${dy + gy}px` }, off = { scale: 1, translate: '0px 0px' };
    seat.animate([{ ...off }, { ...on, offset: 0.12 }, { ...on, offset: 0.86 }, { ...off }].map((k) => ({ ...k, easing: 'steps(3)' })), { duration: ACT });
    const c = [here[0] + dx, here[1] + dy - r.height * 0.3];
    if (feeling === 'joy') burst(c, 7, { up: 70, wide: 80, size: 18 });
    if (feeling === 'angry') [-1, 1].forEach((k) => setTimeout(() => me === run && burst([c[0] + k * r.width * 0.55, c[1]], 1, { pic: 'smoke', size: 40, up: 50, wide: 1, ms: 900 }), 250));
  }
  setTimeout(() => {
    if (me !== run || acting[i] !== turn) return;
    const left = +seat.querySelector(':scope>b').textContent; seat.classList.remove('acting');
    seat.querySelector('.mask').outerHTML = !left && s.players[i].sparks ? pm(i, 'sad', '', true) : seatMask(i, left);
  }, ACT);
}

// Counts change as each spark leaves or lands.
function bump(el, by) {
  const m = el.id === 'burnt' ? R.worth(s) : 1;   // the fire's number is points
  el.textContent = +el.textContent + by * m; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  if (el.id === 'burnt') $('.flames').style.setProperty('--k', fireSize(heat(el.textContent / m)));
  if (el.id === 'burnt') tend(heat(el.textContent / m));
}
// Shows on the table what this roll will do, before anyone accepts it.
function preview(o) {
  const out = o.left + o.right + o.fire, put = (el, n, dir) => { if (n) el.insertAdjacentHTML('beforeend', `<em class="delta ${n > 0 && dir !== 'fire' ? 'up' : 'down'}" data-dir="${dir}">${n > 0 ? '+' : '\u2212'}${Math.abs(n)}</em>`); };
  put($(`#seat${s.turn}`), o.steal || -out, 'me'); put($(`#seat${R.leftOf(s)}`), o.left, 'left'); put($(`#seat${R.rightOf(s)}`), o.right, 'right'); put($('#fire'), (o.steal ? -1 : o.fire) * R.worth(s), 'fire');
}
const unpreview = (q = '') => document.querySelectorAll(`.delta${q}`).forEach((e) => e.remove());
function fly(from, to, delay, leaves, lands, then) {
  const me = run; bump(leaves, -1); if (to.id !== 'fire') sfx.flick(middle(to)[0] < middle(from)[0] ? 'left' : 'right', 0.9, delay / 1000);
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), el = sparkAt('', 54, 'token');
  // Thrown in an arc, so the whole table sees who it's going to
  const c = (r) => [r.left + r.width / 2 - 27, r.top + r.height / 2 - 27], [x0, y0] = c(a), [x1, y1] = c(b), up = 50 + Math.hypot(x1 - x0, y1 - y0) * 0.22, N = 10;
  const an = el.animate(Array.from({ length: N + 1 }, (_, k) => { const t = k / N; return { transform: `translate(${x0 + (x1 - x0) * t}px,${y0 + (y1 - y0) * t - up * 4 * t * (1 - t)}px) rotate(${300 * t}deg) scale(${1 + Math.sin(t * Math.PI) * 0.35 - t * 0.3})` }; }), { duration: calm ? 150 : 550, delay, easing: 'cubic-bezier(.3,0,.6,1)', fill: 'both' });
  an.onfinish = () => { el.remove(); if (me === run) { bump(lands, 1); thud(to.id === 'fire' ? '' : 'pat'); then?.(); } };
}

function launch(dir) {
  const o = R.outcome(s);
  if (s.phase !== 'choose' || !o[dir] || sent[dir]) return;
  sent[dir] = true; unpreview('[data-dir=me]'); unpreview(`[data-dir=${dir}]`);
  const to = target(dir), them = dir === 'left' ? R.leftOf(s) : R.rightOf(s); let first = true, hits = 0;
  // Once the first one lands: the fire leaps and the loser is upset, or the neighbor's delighted and the giver's cross.
  const landed = () => {
    if (dir === 'fire') flare(++hits);
    if (!first) return; first = false;
    if (dir === 'fire') react(s.turn, 'sad'); else { react(them, 'joy'); react(s.turn, 'angry', to); }
  };
  document.querySelectorAll('.die').forEach((d, i) => { if (s.dice[i] === dir) { fly(d, to, i * 130, $(`#seat${s.turn}>b`), dir === 'fire' ? $('#burnt') : to.querySelector(':scope>b'), landed); d.classList.add('gone'); } });
  document.querySelector('[data-do=push]')?.remove();
  if (motionSeen) aim();
  if (WAYS.every((k) => !o[k] || sent[k])) { motion.arm('off'); $('#acts').innerHTML = ''; $('#head').textContent = 'Off they go!'; finishTurn(700 + ACT + o[dir] * 130); }
}
async function finishTurn(ms) { const me = run; await wait(ms); if (me === run) set(R.settle(s)); }
function flySteal() { unpreview(); sfx.steal(); fly($('#fire'), $(`#seat${s.turn}`), 0, $('#burnt'), $(`#seat${s.turn}>b`), () => s.players.forEach((p, i) => { if (i === s.turn) react(i, 'joy'); else if (p.sparks) react(i, 'angry', $(`#seat${s.turn}`)); })); finishTurn(700 + ACT); }

// ---- ghosts and candles ----
async function doSpray(ghost) {
  if (!R.canSpray(s)) return;
  const me = run, gone = [ghost]; s = save.night = R.spray(s, ghost); store();
  unpreview(); $('#acts').innerHTML = ''; $('#head').textContent = `${s.players[ghost].name} is out for the round!`; say($('#head').textContent); $('.dice').hidden = false; sfx.spray();
  for (const [k, i] of gone.entries()) {
    const seat = $(`#seat${i}`), [x, y] = middle(seat), m = seat.querySelector('.mask'), can = sparkAt('can', 60, 'spray'), side = x < innerWidth / 2 ? 1 : -1;
    can.style.height = '100px'; can.style.transform = `translate(${x + side * 62 - 30}px,${y - 34}px) scaleX(${-side})`;
    if (!calm) {
      can.animate([{ rotate: '0deg' }, { rotate: `${side * -14}deg` }, { rotate: '0deg' }], { duration: 400, iterations: 5, easing: 'steps(3)' });
      for (let j = 0; j < 5; j++) setTimeout(() => { if (me === run) burst([x, y + 14], 2, { pic: 'puff', size: 64, up: 30, wide: 44, ms: 900 }); }, k * 120 + j * 230);
      m.animate([{ transform: 'none' }, { transform: 'translate(12%,-10%) rotate(20deg) scale(1.2)', offset: 0.35 }, { transform: 'translate(-14%,-30%) rotate(-40deg) scale(1.1)', offset: 0.6 }, { transform: 'translate(20%,-260%) rotate(300deg) scale(.1)' }], { duration: 1500, delay: 250, easing: 'steps(12)', fill: 'forwards' });
    }
  }
  await wait(1900); if (me !== run) return;
  $('#fly').replaceChildren(); gone.forEach((i) => { $(`#seat${i} .mask`).outerHTML = seatMask(i); });
  react(s.turn, 'joy'); finishTurn(1600);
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
    $('#how').textContent = 'Blow on the phone'; $('#snuffs').innerHTML = '<button data-do="pinch">Pinch it out instead</button>';
  } catch { if (me === run) { tend(); save.mic = null; store(); $('#how').textContent = "The microphone isn't available"; $('#snuffs').innerHTML = '<button class="go" data-do="pinch">Pinch it out</button>'; } }
}
let snuffing = -1;
async function blowOut() {
  if (s.phase !== 'snuff' || snuffing === run) return;
  const me = snuffing = run; hush?.(); hush = null; sfx.pfft(); tend();
  $('#snuffs').innerHTML = ''; $('#wick').outerHTML = img('smoke', 'smoke');
  await wait(900); if (me !== run) return;
  $('#last .mask').outerHTML = pm(s.out, 'out', R.banished(s, s.out) ? '' : 'rise', !R.banished(s, s.out));
  $('.snuff h2').textContent = s.then === 'over' ? 'So close!' : R.banished(s, s.out) ? 'Good night!' : 'Boo!';
  $('#how').textContent = s.then === 'over' ? `${s.players[s.out].name} went out last` : R.banished(s, s.out) ? 'The ghost spray still hangs in the air' : 'Now go haunt someone';
  if (s.then !== 'over' && !R.banished(s, s.out)) sfx.boo();
  await wait(2300); if (me === run) set(R.snuffed(s));
}

// ---- choosing masks ----
function wear(m) { F.add(m); save.faces[editing] = m.id; store(); go('home'); }
function picker(doomed) {
  const mine = save.faces[editing], b = (f, i) => `<div class="pickwrap"><button data-do="face" data-f="${f}" aria-pressed="${f === mine}">${mask(F.look(f, i), 'happy', '', false, i)}</button>${F.isAnimal(f) ? '' : `<button class="plain word" data-do="bin" data-f="${f}">${doomed === f ? 'Really?' : 'Remove'}</button>`}</div>`;
  menu.innerHTML = `<h2>Pick a mask</h2><div class="picks" style="--n:4;margin-top:10px">${[...F.all().map((m) => m.id), ...ANIMALS.map(([a]) => a)].map(b).join('')}</div><button class="go" data-do="make">Make my own</button>${save.names.length > R.MIN_PLAYERS ? `<button data-do="drop" data-i="${editing}">Take out ${esc(save.names[editing].trim() || `Player ${editing + 1}`)}</button>` : ''}<button data-do="close">Close</button>`;
  if (!menu.open) menu.showModal();
}

// ---- buttons ----
const go = (p) => { atHome = true; page = p; render(); };
const acts = {
  home: () => go('home'), async enable() { await askMotion(); render(); },
  haunt() { if (R.invaded(s)) set(R.invade(s)); },
  async accept() {
    if (!R.tempted(s)) return;
    const me = run, g = s.players[s.invader].name; s = save.night = R.decline(s); store();
    $('#acts').innerHTML = ''; $('#head').textContent = `${g} lets it ride`; say(`${g} lets the roll stand`); await wait(1100); if (me === run) { $('#head').textContent = `You lose ${s.dice.filter((d) => d !== 'keep').length}`; options(); }
  },
  results() { atHome = false; render(); },
  resume() { atHome = false; askMotion(); stayAwake(); render(); },
  less() { save.names.pop(); store(); render(); }, add() { save.names.push(''); store(); render(); },
  drop(b) { save.names.splice(+b.dataset.i, 1); save.faces.splice(+b.dataset.i, 1); menu.close(); store(); render(); },
  rounds(b) { save.rounds = +b.dataset.r; store(); render(); },
  begin() {
    const names = save.names.map((n, i) => n.trim() || `Player ${i + 1}`);
    atHome = false; holder = null; stayAwake(); const n = R.newNight(names, rounds()); n.players.forEach((p, i) => { p.face = save.faces[i]; }); set(n); askMotion();
  },
  rematch() { atHome = false; const n = R.newNight(s.players.map((p) => p.name), s.rounds); n.players.forEach((p, i) => { p.face = s.players[i].face; }); set(n); },
  // Changed in place, so several people can tap at once
  call(b) {
    s = save.night = R.call(s, +b.dataset.w, +b.dataset.i); store(); sfx.tap();
    document.querySelectorAll(`[data-w="${b.dataset.w}"]`).forEach((e) => e.setAttribute('aria-pressed', e === b));
  },
  light() { set(R.light(s)); },
  pick(b) { editing = +b.dataset.i; picker(); }, make() { menu.close(); go('maker'); },
  face(b) {
    // Taking someone else's mask swaps with them.
    const f = b.dataset.f, other = save.faces.indexOf(f); if (other >= 0) save.faces[other] = save.faces[editing];
    save.faces[editing] = f; store(); menu.close(); render(); sfx.slap();
  },
  bin(b) { const f = b.dataset.f; if (b.textContent !== 'Really?') { picker(f); return; } F.remove(f); save.faces = F.fill(save.faces, save.names.length); store(); render(); picker(); },
  spray(b) { doSpray(+b.dataset.i); }, mic() { $('#how').textContent = 'Say yes to the microphone'; hear(); }, pinch() { blowOut(); },
  take() { holder = s.phase === 'invaded' ? s.hauntedBy : s.turn; set(R.take(s, rng)); }, untake() { if (s.phase === 'shake') set(R.untake(s)); }, flick() { doFlick([1, -0.25], 0, 0.9 + Math.random() * 1.3); }, clash() { doClash(); }, meddle(b) { doMeddle(+b.dataset.i); }, roll() { doRoll(); }, push() { askPush(); }, unpush() { $('#head').textContent = `You lose ${s.dice.filter((d) => d !== 'keep').length}`; options(); }, repush() { doRoll(true); },
  keep() { $('#acts').innerHTML = ''; if (R.outcome(s).steal) flySteal(); else { unpreview(); react(s.turn, 'joy'); finishTurn(1500); } }, async send() {
    // One at a time, so everyone gets their moment
    const me = run, o = R.outcome(s); motion.arm('off'); $('#acts').innerHTML = '';
    for (const d of WAYS) if (o[d] && !sent[d]) { launch(d); await wait(1300); if (me !== run) return; }
  },
  next() { set(R.advance(s)); }, opened() { set(R.opened(s)); }, roared() { set(R.roared(s)); },
  how() {
    menu.innerHTML = `<h2>How to play</h2><ul><li>Roll a die for each spark, up to 3.</li><li><b>Spark:</b> keep it. <b>Arrow:</b> pass it. <b>Flame:</b> burn it.</li><li><b>All sparks:</b> steal one from the fire, or spray a ghost out.</li><li><b>Feeling lucky?</b> Reroll, once a round.</li><li><b>No sparks?</b> You're a ghost. Haunt rolls until a neighbor revives you.</li><li><b>The fire roars</b> about two laps in. Now 3 sides of each die burn, not 1. Sparks go fast and the round wraps up.</li><li><b>Wild turn:</b> flick three cubes. Who does what, and to whom? It can't put anyone out.</li><li><b>Showdown:</b> the last two roll. High number takes sparks.</li><li>Last one lit scores the fire. A right guess scores 3. The last round counts double.</li></ul><button class="go" data-do="close">Got it</button>`;
    if (!menu.open) menu.showModal();
  },
  menu() {
    menu.innerHTML = `<h2>Menu</h2><div class="row"><button data-do="sound">Sound: ${save.sound ? 'on' : 'off'}</button><button data-do="buzz">Buzz: ${save.buzz ? 'on' : 'off'}</button></div><button data-do="how">How to play</button><button data-do="leave">Save and leave</button><p class="hint" style="margin-top:12px">Masks stay on this phone. Sound from the microphone is never recorded or sent. Version ${VERSION}</p><button class="go" data-do="close">Back to the game</button>`;
    if (!menu.open) menu.showModal();
  },
  mute() { save.sound = !save.sound; setSound(save.sound); store(); document.querySelectorAll('.mute').forEach((b) => b.setAttribute('aria-pressed', save.sound)); say(`Sound ${save.sound ? 'on' : 'off'}`); if (save.sound) { wake(); sfx.keep(); } },
  sound() { acts.mute(); acts.menu(); }, buzz() { save.buzz = !save.buzz; setBuzz(save.buzz); store(); acts.menu(); if (save.buzz) sfx.tap(); },
  leave() { menu.close(); go('home'); }, close() { menu.close(); },
};
// Buttons that make their own noise; the rest get a cardboard press
const OWN = new Set(['mute', 'sound', 'flick', 'roll', 'clash', 'push', 'repush', 'call', 'face', 'light']);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  // During the credits a tap only skips ahead, so nobody starts a new game by mistake
  if (roasting) { roasting(); if (!b || ['rematch', 'home'].includes(b.dataset.do)) return; }
  if (!b || busy && !['menu', 'close', 'mute', 'sound', 'buzz', 'leave', 'how'].includes(b.dataset.do)) return;
  if (!OWN.has(b.dataset.do)) sfx.press(); acts[b.dataset.do](b);
});
document.addEventListener('input', (e) => { if (e.target.dataset.name) { save.names[+e.target.dataset.name] = e.target.value; store(); } });

render();
inkOld(F.all()).then((done) => { if (done) { F.saveAll(); if (atHome && page === 'home' && !document.querySelector('input:focus')) render(); } });
if ('serviceWorker' in navigator && !/^(localhost|127\.)/.test(location.hostname) && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
