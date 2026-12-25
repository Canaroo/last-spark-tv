import * as R from './rules.js';
import { createMotion } from './motion.js';
import { ANIMALS, mask, tile, img, bonfire, fireSize, phone, arrow, preload } from './art.js';
import * as F from './faces.js';
import { makerHtml, startMaker, closeMaker } from './maker.js';
import { createBlow, listen } from './blow.js';
import { sfx, wake, setSound } from './feel.js';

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
setSound(save.sound);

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
  onJolt: () => { if (!counting) sfx.rattle(); if (!calm) document.querySelectorAll('.die.hid,.fighter .num').forEach((d) => d.animate([{ transform: `translate(${Math.random() * 16 - 8}px,${-8 - Math.random() * 18}px) rotate(${Math.random() * 40 - 20}deg)` }, { transform: 'none' }], { duration: 150, easing: 'ease-out' })); },
  onShake: () => ({ wild: doSpin, showdown: doClash }[s.phase] || doRoll)(),
  onTilt: (dir) => tilted(dir),
});
addEventListener('devicemotion', (e) => {
  const a = e.accelerationIncludingGravity;
  if (!a || a.x === null) return;
  if (!motionSeen) { motionSeen = true; if (s && !atHome && (s.phase === 'shake' || (s.phase === 'wild' && s.wild.who === null) || (s.phase === 'showdown' && !s.duel.roll)) && !busy) render(); }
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
const top = () => `<div class="top"><span><b>Round ${s.round} of ${s.rounds}</b></span><div class="chips">${R.worth(s) === 2 && s.phase !== 'final' ? '<em class="x2" aria-label="Double points">&times;2</em>' : ''}${s.roaring && s.phase !== 'over' ? '<em class="hot">Roaring</em>' : ''}</div><button data-do="menu">Menu</button></div>`;
const label = { keep: () => 'Keep', left: () => `To ${name(R.leftOf(s))}`, right: () => `To ${name(R.rightOf(s))}`, fire: () => 'Burns' };
// In the showdown, remind everyone who they called.
const riding = () => ( `<p class="hint">${s.players.map((p, i) => {
  const fans = s.calls.map((c, k) => (c === i && k !== i ? name(k) : 0)).filter(Boolean);
  return p.sparks && fans.length ? `Backing ${esc(p.name)}: ${fans.join(', ')}.` : '';
}).filter(Boolean).join(' ')}</p>`);
const hidden = () => `<div class="dice">${`<div class="die hid">${tile('back')}</div>`.repeat(R.diceCount(s))}</div>`;
const minutes = (n, r) => Math.max(5, Math.round((n * 5.3 - 7) * 15 * r / 60 / 5) * 5);
const rounds = () => save.rounds || (save.names.length > 4 ? 3 : 5);

const WILD = {
  jackpot: ['Jackpot!', 'Someone takes the whole fire.', 'takes the whole fire!'],
  double: ['Double up', "The fire doubles someone's sparks.", 'doubles up!'],
  payup: ['Pay up', 'Everyone gives someone a spark.', 'collects from everyone!'],
  swap: ['Switcheroo', 'You swap sparks with someone.', 'swaps with you!'],
  gust: ['Big gust', "Half someone's sparks burn.", 'loses half to the fire!'],
  shelter: ['Umbrella', "One's safe. Everyone else burns one.", 'is safe!'],
};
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
    return `<div class="home"><h1>${img('title', '', 'Last Spark')}</h1><button class="rules" data-do="how">Rules</button><div class="board camp ${n > 5 ? 'crowd' : ''}"><div class="fire">${bonfire(5)}</div>${save.names.map((v, i) => { const at = spot(i, n), [x, y] = cell(i); return `<div class="seat" style="--x:${at.left};--y:${at.top};--gx:${(x * 100).toFixed(1)}%;--gy:${y}%;--per:${n - low}"><button class="plain" data-do="pick" data-i="${i}" aria-label="Change player ${i + 1}'s mask">${mask(F.look(save.faces[i], i), 'happy', '', false, i)}</button><input id="name${i}" data-name="${i}" maxlength="12" autocomplete="off" aria-label="Player ${i + 1} name" placeholder="Player ${i + 1}" value="${esc(v)}"></div>`; }).join('')}</div></div>
    <div class="panel"><div class="count"><button data-do="less" aria-label="One player fewer" ${n <= R.MIN_PLAYERS ? 'disabled' : ''}>&minus;</button><h2>${n} players</h2><button data-do="add" aria-label="One more player" ${n >= R.MAX_PLAYERS ? 'disabled' : ''}>+</button></div>
    <div class="row seg">${[1, 3, 5].map((r) => `<button data-do="rounds" data-r="${r}" aria-pressed="${rounds() === r}">${r} round${r > 1 ? 's' : ''}</button>`).join('')}</div>
    <p class="hint two"><span>Sit in this order</span><span>About ${minutes(n, rounds())} minutes</span></p>${ask ? '<button data-do="enable">Enable Shake</button>' : ''}
    <div class="row">${going ? '<button data-do="begin">New game</button><button class="go" data-do="resume">Keep playing</button>' : '<button class="go" data-do="begin">Light it</button>'}</div></div>`;
  },
  call() {
    return `${top()}<div class="panel full bets"><h2>Who's last standing?</h2><p class="hint two"><span>Everyone picks one</span><span>Right guess: ${R.CALL_POINTS * R.worth(s)} points</span></p>
    <div class="rows" style="--n:${s.players.length}">${s.players.map((p, w) => `<div class="bet"><b>${esc(p.name)}</b>${s.players.map((q, i) => `<button data-do="call" data-w="${w}" data-i="${i}" aria-pressed="${s.calls[w] === i}" aria-label="${esc(p.name)} picks ${esc(q.name)}">${pm(i)}</button>`).join('')}</div>`).join('')}</div>
    <button class="go" data-do="light">Lock it in</button></div>`;
  },
  // Two spins: what happens, then who to
  wild() {
    const { what, who } = s.wild;
    return `${top()}${board()}<div class="panel wild"><div class="cue" id="cue">${motionSeen && who === null ? phone('shake') : ''}<h2 id="head">${what ? WILD[what][0] : 'Wild turn!'}</h2></div>
    ${what ? `<div class="big">${tile(what, '')}<p id="does">${WILD[what][1]}</p></div>` : `<div class="reel">${R.EVENTS.map((e) => `<div data-e="${e}">${tile(e, WILD[e][0])}</div>`).join('')}</div>`}
    <div id="acts">${who === null ? `<button class="go" style="width:100%" data-do="spin">${what ? 'Who is it?' : 'Spin it'}</button>` : ''}</div></div>`;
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
    const ch = R.champions(s), P = s.players, top1 = (k) => { const m = Math.max(...P.map((p) => p[k] || 0)); return m ? [m, P.map((p, i) => (p[k] === m ? name(i) : 0)).filter(Boolean).join(' and ')] : null; };
    const b = top1('burned'), t = top1('stolen'), c = top1('called'), h = top1('haunts'), g = R.grudges(s).slice(0, 3);
    const order = P.map((_, i) => i).sort((x, y) => P[y].score - P[x].score);
    return `<div class="panel full"><div class="champs">${ch.map((i) => pm(i, 'champ', 'hero', true)).join('')}</div><h2>${ch.length > 2 ? `${ch.length}-way tie!` : ch.length > 1 ? `${ch.map(name).join(' and ')} tie!` : `${name(ch[0])} wins!`}</h2>
    <ul class="score">${order.map((i) => `<li class="${ch.includes(i) ? 'win' : ''}">${pm(i)}<span>${name(i)}<small>${P[i].wins} round${P[i].wins === 1 ? '' : 's'} won</small></span><b>${P[i].score}</b></li>`).join('')}</ul>
    ${g.length ? `<div class="grudges"><h3>Grudges</h3>${g.map(({ loser, taker, n }, k) => `<div>${pm(loser, 'angry')}<span>${name(loser)} lost <b>${n}</b> to ${name(taker)}${k ? '' : `<small>${name(loser)}, never forgive them.</small>`}</span>${pm(taker, 'joy')}</div>`).join('')}</div>` : ''}
    <p>${[b && `Most sparks burned: ${b[1]}, ${b[0]}.`, t && `Most stolen back: ${t[1]}, ${t[0]}.`, c && `Best at guessing: ${c[1]}, ${c[0]} right.`, h && `Spookiest ghost: ${h[1]}, ${h[0]}.`].filter(Boolean).join('<br>')}</p>
    <button class="go" data-do="rematch">Again</button><button data-do="home">Done</button></div>`;
  },
};

let page = 'home', heart, shown, editing = 0, hush = null;
function render() {
  if (!screens[page]) page = 'home';
  run++; motion.arm('off'); hush?.(); hush = null; closeMaker(); clearInterval(heart); sent = {}; $('#fly').replaceChildren();
  const view = atHome ? page : s.phase, duel = !atHome && view === 'showdown';
  document.body.classList.toggle('duel', duel); document.body.classList.toggle('roaring', !atHome && !!s.roaring && view !== 'done');
  app.innerHTML = screens[view]();
  // The panel only slides in when the screen really changes.
  app.classList.toggle('still', view === shown || (view === 'choose' && shown === 'shake') || (view === 'wild' && s.wild.what)); shown = view;
  if (view === 'shake' || view === 'wild') walkRing();
  if (view === 'call') seatedTurn = null;
  if (view === 'showdown') {
    if (s.duel.roll) playClash(); else { motion.arm('shake'); if (s.duel.stake === 1) { sfx.wild(); say('Showdown'); } }
  }
  if (view === 'wild') {
    if (!s.wild.what) { sfx.wild(); burst([innerWidth / 2, innerHeight * 0.6], 16, { up: 260, wide: 200, size: 30, ms: 1400 }); say(`Wild turn, ${s.players[s.turn].name}`); }
    if (s.wild.who === null) motion.arm('shake'); else playWild();
  }
  if (view === 'invaded') { sfx.boo(); say(`${s.players[s.hauntedBy].name}'s ghost takes over the roll`); }
  if (view === 'roar') { sfx.roar(); say('The fire roars'); }
  if (view === 'final') { sfx.wild(); say('Final round. Every point counts double'); }
  if (duel) { sfx.heart(); heart = setInterval(() => { if (!document.hidden) sfx.heart(); }, 1200); }
  if (view === 'shake') motion.arm('shake');
  if (view === 'choose') reveal();
  if (view === 'snuff' && save.mic === 'yes') hear();
  if (view === 'maker') startMaker({ onSave: wear, rustle: sfx.slap });
  if (view === 'over' || view === 'done') sfx.win();
  if (view === 'home' || view === 'call' || view === 'pass') hold();
  if (view === 'pass') sfx.slap();
  if (view === 'pass') say(`Pass the phone to ${s.players[s.turn].name}`);
}

// Keep the pictures in play decoded, so nobody's mask blinks in late
let kept = [], keptFor = '';
function hold() { const f = atHome ? save.faces : s.players.map((p) => p.face), k = String(f); if (k !== keptFor) { keptFor = k; kept = preload(f); } return kept; }
// The whole table jumps a little when something lands
const thud = () => { sfx.thud(); if (!calm) app.animate([{ transform: 'translateY(4px)' }, { transform: 'translateY(-2px)' }, { transform: 'none' }], { duration: 130, easing: 'ease-out' }); };

// ---- a turn ----
async function doRoll(again) {
  if (busy) return;
  unpreview(); clearCue();
  if (!again && s.phase !== 'shake') return;
  busy = true; motion.arm('off');
  document.querySelectorAll('.die.hid').forEach((d) => d.classList.add('shake'));
  sfx.rattle(); await wait(350);
  busy = false;
  if (atHome) return;   // left through the menu mid-roll: the dice were never thrown
  set(again ? R.push(s, rng) : R.roll(s, rng));
}

// Hops a highlight along `list` (slowing down) and stops on the last one.
async function hop(list, cls) {
  const me = run;
  for (const [k, e] of list.entries()) {
    list.forEach((x) => x.classList.remove(cls)); e.classList.add(cls); sfx.tick();
    await wait(70 + 260 * (k / list.length) ** 3); if (me !== run) return false;
  }
  return true;
}
const laps = (els, end, n) => Array.from({ length: Math.ceil(n / els.length) * els.length + end + 1 }, (_, k) => els[k % els.length]);
async function doSpin() {
  if (busy || s.phase !== 'wild' || s.wild.who !== null) return;
  motion.arm('off');
  const next = R.spin(s, rng);
  if (next.wild.who !== null) { set(next); return; }
  // Decided and saved first, then shown, so reloading can't change it
  const me = run, reel = [...document.querySelectorAll('.reel>div')]; s = save.night = next; store(); $('#acts').innerHTML = ''; clearCue();
  if (!await hop(laps(reel, R.EVENTS.indexOf(s.wild.what), 14), 'on')) return;
  sfx.keep(); await wait(800); if (me === run) render();
}
async function playWild() {
  const me = run, { what, who } = s.wild, able = R.targets(s, what), seats = able.map((i) => $(`#seat${i}`));
  if (!await hop(able.length > 1 ? laps(seats, able.indexOf(who), 13) : seats, 'chosen')) return;
  sfx.wild(); await wait(300); if (me !== run) return;
  const mine = who === s.turn, line = mine ? { jackpot: 'You take the whole fire!', double: 'You double up!', payup: 'You collect from everyone!', gust: 'You lose half to the fire!', shelter: 'You are safe!' }[what] : `${s.players[who].name} ${WILD[what][2]}`;
  $('#head').textContent = line; say(line); $('#does').textContent = '';
  await wait(500); if (me !== run) return;
  const moves = R.wildMoves(s), place = (x) => (x === 'fire' ? $('#fire') : $(`#seat${x}`)), count = (x) => (x === 'fire' ? $('#burnt') : $(`#seat${x}>b`)); let k = 0;
  const felt = new Set(), feel = (i, f, at) => { if (i !== 'fire' && !felt.has(i)) { felt.add(i); react(i, f, at); } };
  const gap = Math.min(110, 900 / moves.reduce((a, m) => a + m[2], 0));
  for (const [from, to, n] of moves) for (let j = 0; j < n; j++) fly(place(from), place(to), k++ * gap, count(from), count(to), () => {
    if (to === 'fire') { if (j === n - 1) flare(); feel(from, 'sad'); } else { feel(to, 'joy'); feel(from, 'angry', place(to)); }
    if (what === 'shelter') feel(who, 'joy');
  });
  await wait(700 + k * gap + ACT); if (me === run) set(R.wilded(s));
}

async function doClash() {
  if (busy || s.phase !== 'showdown' || s.duel.roll) return;
  busy = true; motion.arm('off'); document.querySelectorAll('.num').forEach((d) => d.classList.add('shake')); sfx.rattle(); await wait(300);
  busy = false; if (!atHome) set(R.clash(s, rng));
}
async function playClash() {
  const me = run, { who, roll } = s.duel;
  for (const k of [0, 1]) {
    await wait(k ? 900 : 600); if (me !== run) return;
    const d = $(`#seat${who[k]} .num`); d.className = 'num pop'; d.textContent = roll[k]; thud(); sfx.keep();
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
  d.className = 'num shake'; d.textContent = '?'; sfx.rattle(); await wait(1000); if (me !== run) return;
  d.className = 'num pop'; d.textContent = s.duel.roll[k]; sfx.keep(); await wait(700); if (me === run) finishClash();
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
    dice[i].className = 'die pop'; thud();
    dice[i].innerHTML = tile(f, label[f]());
    sfx[f === 'keep' ? 'keep' : f === 'fire' ? 'fire' : 'pass']();
  }
  await wait(350);
  if (me !== run) return;
  const o = R.outcome(s), out = o.left + o.right + o.fire;
  const victim = s.players[s.turn].name, ghost = R.possessed(s);
  const head = R.canSpray(s) ? 'Ghost spray!' : o.steal ? 'All sparks! Steal one.' : out === 0 ? (ghost ? `${victim}'s untouchable.` : 'Untouchable.') : ghost ? `${victim} loses ${out}` : `You lose ${out}`;
  $('#head').textContent = head; say(head); preview(o);
  // A ghost was waiting for this roll. Let everyone see it, then snatch it away.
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
  motion.arm('off'); clearCue(); $('#head').textContent = 'Reroll everything?'; say('This is your only reroll this round'); sfx.slap();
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
    const e = sparkAt('trail', 24), at = (k) => `translate(${ax + (bx - ax) * k - 12}px,${ay + (by - ay) * k - 12}px)`;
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
function flare() {
  const f = $('#fire'); f.classList.remove('surge'); void f.offsetWidth; f.classList.add('surge');
  burst(middle(f), 11, { up: 190, wide: 130, size: 26, ms: 1300 }); sfx.flare();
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
}
// Shows on the table what this roll will do, before anyone accepts it.
function preview(o) {
  const out = o.left + o.right + o.fire, put = (el, n, dir) => { if (n) el.insertAdjacentHTML('beforeend', `<em class="delta ${n > 0 && dir !== 'fire' ? 'up' : 'down'}" data-dir="${dir}">${n > 0 ? '+' : '\u2212'}${Math.abs(n)}</em>`); };
  put($(`#seat${s.turn}`), o.steal || -out, 'me'); put($(`#seat${R.leftOf(s)}`), o.left, 'left'); put($(`#seat${R.rightOf(s)}`), o.right, 'right'); put($('#fire'), (o.steal ? -1 : o.fire) * R.worth(s), 'fire');
}
const unpreview = (q = '') => document.querySelectorAll(`.delta${q}`).forEach((e) => e.remove());
function fly(from, to, delay, leaves, lands, then) {
  const me = run; bump(leaves, -1);
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), el = sparkAt('', 54);
  // Thrown in an arc, so the whole table sees who it's going to
  const c = (r) => [r.left + r.width / 2 - 27, r.top + r.height / 2 - 27], [x0, y0] = c(a), [x1, y1] = c(b), up = 50 + Math.hypot(x1 - x0, y1 - y0) * 0.22, N = 10;
  const an = el.animate(Array.from({ length: N + 1 }, (_, k) => { const t = k / N; return { transform: `translate(${x0 + (x1 - x0) * t}px,${y0 + (y1 - y0) * t - up * 4 * t * (1 - t)}px) rotate(${300 * t}deg) scale(${1 + Math.sin(t * Math.PI) * 0.35 - t * 0.3})` }; }), { duration: calm ? 150 : 550, delay, easing: 'cubic-bezier(.3,0,.6,1)', fill: 'both' });
  an.onfinish = () => { el.remove(); if (me === run) { bump(lands, 1); thud(); then?.(); } };
}

function launch(dir) {
  const o = R.outcome(s);
  if (s.phase !== 'choose' || !o[dir] || sent[dir]) return;
  sent[dir] = true; unpreview('[data-dir=me]'); unpreview(`[data-dir=${dir}]`);
  const to = target(dir), them = dir === 'left' ? R.leftOf(s) : R.rightOf(s); let first = true;
  // Once the first one lands: the fire leaps and the loser is upset, or the neighbor's delighted and the giver's cross.
  const landed = () => {
    if (dir === 'fire') flare();
    if (!first) return; first = false;
    if (dir === 'fire') react(s.turn, 'sad'); else { react(them, 'joy'); react(s.turn, 'angry', to); }
  };
  document.querySelectorAll('.die').forEach((d, i) => { if (s.dice[i] === dir) { fly(d, to, i * 130, $(`#seat${s.turn}>b`), dir === 'fire' ? $('#burnt') : to.querySelector(':scope>b'), landed); d.classList.add('gone'); } });
  sfx.pass(); document.querySelector('[data-do=push]')?.remove();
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
  const me = run;
  try {
    const stop = await listen(createBlow({
      onLevel: (p) => { if (me === run) $('#wick')?.style.setProperty('transform', `rotate(${p * 55}deg) scale(${1 - p * 0.55})`); },
      onOut: () => { if (me === run) blowOut(); },
    }));
    if (me !== run) { stop(); return; }
    hush = stop; if (save.mic !== 'yes') { save.mic = 'yes'; store(); }
    $('#how').textContent = 'Blow on the phone'; $('#snuffs').innerHTML = '<button data-do="pinch">Pinch it out instead</button>';
  } catch { if (me === run) { save.mic = null; store(); $('#how').textContent = "The microphone isn't available"; $('#snuffs').innerHTML = '<button class="go" data-do="pinch">Pinch it out</button>'; } }
}
let snuffing = -1;
async function blowOut() {
  if (s.phase !== 'snuff' || snuffing === run) return;
  const me = snuffing = run; hush?.(); hush = null; sfx.puff();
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
    s = save.night = R.call(s, +b.dataset.w, +b.dataset.i); store(); sfx.land();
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
  take() { holder = s.phase === 'invaded' ? s.hauntedBy : s.turn; set(R.take(s, rng)); }, untake() { if (s.phase === 'shake') set(R.untake(s)); }, spin() { doSpin(); }, clash() { doClash(); }, meddle(b) { doMeddle(+b.dataset.i); }, roll() { doRoll(); }, push() { askPush(); }, unpush() { $('#head').textContent = `You lose ${s.dice.filter((d) => d !== 'keep').length}`; options(); }, repush() { doRoll(true); },
  keep() { $('#acts').innerHTML = ''; if (R.outcome(s).steal) flySteal(); else { unpreview(); react(s.turn, 'joy'); finishTurn(1500); } }, async send() {
    // One at a time, so everyone gets their moment
    const me = run, o = R.outcome(s); motion.arm('off'); $('#acts').innerHTML = '';
    for (const d of WAYS) if (o[d] && !sent[d]) { launch(d); await wait(1300); if (me !== run) return; }
  },
  next() { set(R.advance(s)); }, opened() { set(R.opened(s)); }, roared() { set(R.roared(s)); },
  how() {
    menu.innerHTML = `<h2>How to play</h2><ul><li>Roll a die for each spark, up to 3.</li><li><b>Spark:</b> keep it. <b>Arrow:</b> pass it. <b>Flame:</b> burn it.</li><li><b>All sparks:</b> steal one from the fire, or spray a ghost out.</li><li><b>Feeling lucky?</b> Reroll, once a round.</li><li><b>No sparks?</b> You're a ghost. Haunt rolls until a neighbor revives you.</li><li><b>The fire roars</b> about two laps in. Now 3 sides of each die burn, not 1. Sparks go fast and the round wraps up.</li><li><b>Wild turn:</b> spin for a surprise. It can't put you out.</li><li><b>Showdown:</b> the last two roll. High number takes sparks.</li><li>Last one lit scores the fire. A right guess scores 3. The last round counts double.</li></ul><button class="go" data-do="close">Got it</button>`;
    if (!menu.open) menu.showModal();
  },
  menu() {
    menu.innerHTML = `<h2>Menu</h2><button data-do="sound">Sound and buzz: ${save.sound ? 'on' : 'off'}</button><button data-do="how">How to play</button><button data-do="leave">Save and leave</button><p class="hint" style="margin-top:12px">Masks stay on this phone. Sound from the microphone is never recorded or sent.</p><button class="go" data-do="close">Back to the game</button>`;
    if (!menu.open) menu.showModal();
  },
  sound() { save.sound = !save.sound; setSound(save.sound); store(); acts.menu(); },
  leave() { menu.close(); go('home'); }, close() { menu.close(); },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  if (!b || busy && !['menu', 'close', 'sound', 'leave', 'how'].includes(b.dataset.do)) return;
  wake(); acts[b.dataset.do](b);
});
document.addEventListener('input', (e) => { if (e.target.dataset.name) { save.names[+e.target.dataset.name] = e.target.value; store(); } });

render();
if ('serviceWorker' in navigator && !/^(localhost|127\.)/.test(location.hostname) && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
