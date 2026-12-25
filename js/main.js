import * as R from './rules.js';
import { createMotion } from './motion.js';
import { ANIMALS, mask, tile, img, bonfire, fireSize, preload } from './art.js';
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
let atHome = true, busy = false, sent = {}, motionSeen = false, asked = false, run = 0;
const set = (next) => { s = save.night = next; store(); render(); };
const name = (i) => esc(s.players[i].name);
// A player's mask, whoever made it
const pm = (i, ...a) => mask(F.look(s.players[i].face, i), a[0], a[1], a[2], i);
const say = (t) => { $('#say').textContent = t; };

// ---- motion ----
const flip = /iPhone|iPad/.test(navigator.userAgent) ? -1 : 1;
const motion = createMotion({
  onJolt: () => { sfx.rattle(); document.querySelectorAll('.die.hid').forEach((d) => d.classList.add('shake')); },
  onShake: () => doRoll(),
  onTilt: (dir) => launch(dir),
});
addEventListener('devicemotion', (e) => {
  const a = e.accelerationIncludingGravity;
  if (!a || a.x === null) return;
  if (!motionSeen) { motionSeen = true; if (s && !atHome && s.phase === 'shake' && !busy) render(); }
  motion.feed(a.x * flip, a.y * flip, a.z * flip, e.timeStamp);
});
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
// Where someone sits, `steps` seats round to the left from the current player at the bottom of the ring.
// The current player's left is the left of the screen.
const spot = (steps) => {
  const n = s.players.length, a = steps / n * Math.PI * 2;
  return { left: `${50 - 37 * Math.sin(a)}%`, top: `${48 + (n > 5 ? 38 : 34) * Math.cos(a)}%` };
};
const seatsRound = (i, turn) => (i - turn + s.players.length) % s.players.length;
function board() {
  return `<div class="board ${s.players.length > 5 ? 'crowd' : ''}"><div class="fire" id="fire">${bonfire(s.fire)}<b><span id="burnt">${s.fire}</span><span class="words"> in the fire</span></b></div>${s.players.map((p, i) => {
    const at = spot(seatsRound(i, s.turn));
    return `<div class="seat ${i === s.turn ? 'now' : ''}" id="seat${i}" style="left:${at.left};top:${at.top}">${pm(i, mood(p), '', true)}<b>${p.sparks}</b>${R.ghosts(s).includes(i) ? `<button class="plain boo" data-do="haunt" data-i="${i}" aria-label="${esc(p.name)}, haunt this roll"><span>Boo!</span></button>` : ''}<div class="tag"><span>${esc(p.name)}</span></div></div>`;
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
const top = () => `<div class="top"><span><b>Round ${s.round} of ${s.rounds}</b>${R.worth(s) === 2 ? ', double points' : ''}</span><button data-do="menu">Menu</button></div>`;
const label = { keep: () => 'Keep', left: () => `To ${name(R.leftOf(s))}`, right: () => `To ${name(R.rightOf(s))}`, fire: () => 'Burns' };
// In the final two, remind everyone who they called.
const riding = () => (R.alive(s) !== 2 ? '' : `<p class="hint">${s.players.map((p, i) => {
  const fans = s.calls.map((c, k) => (c === i && k !== i ? name(k) : 0)).filter(Boolean);
  return p.sparks && fans.length ? `${fans.join(', ')} called ${esc(p.name)}.` : '';
}).filter(Boolean).join(' ')}</p>`);
const hidden = () => `<div class="dice">${`<div class="die hid">${tile('back')}</div>`.repeat(R.diceCount(s))}</div>`;
const minutes = (n, r) => Math.max(5, Math.round((n * 10.4 - 13) * 12 * r / 60 / 5) * 5);
const rounds = () => save.rounds || (save.names.length > 4 ? 3 : 5);

// ---- screens ----
const screens = {
  home() {
    return `<div class="home"><h1>${img('title', '', 'Last Spark')}</h1><div class="camp">${[[4, 17, 2], [5, 58, 0], [1, 0, 36], [3, 73, 36]].map(([i, x, y]) => mask(i, 'happy', '', true).replace('style="', `style="left:${x}%;top:${y}%;`)).join('')}<div class="fire">${bonfire(9)}</div>${[[0, 17, 72], [2, 59, 72]].map(([i, x, y]) => mask(i, 'happy', '', true).replace('style="', `style="left:${x}%;top:${y}%;`)).join('')}</div></div>
    <div class="panel">${save.night && save.night.phase !== 'done' ? `<button class="go" data-do="resume">Keep playing round ${save.night.round}</button><button data-do="setup">New night</button>` : '<button class="go" data-do="setup">Start a night</button>'}<button data-do="how">How to play</button></div>`;
  },
  setup() {
    const n = save.names.length;
    save.faces = F.fill(save.faces, n);
    return `<div class="panel full" style="justify-content:flex-start"><h2>Who's around the fire?</h2><p class="hint">Go in seating order, each name to the left of the last. Tap a mask to change it or make your own.</p>
    <ol class="names">${save.names.map((v, i) => `<li><button class="plain" data-do="pick" data-i="${i}" aria-label="Change player ${i + 1}'s mask">${mask(F.look(save.faces[i], i), 'happy', '', false, i)}</button><input id="name${i}" data-name="${i}" maxlength="12" autocomplete="off" aria-label="Player ${i + 1} name" placeholder="Player ${i + 1}" value="${esc(v)}">${n > 3 ? `<button data-do="drop" data-i="${i}" aria-label="Remove player ${i + 1}">&times;</button>` : ''}</li>`).join('')}</ol>
    ${n < 8 ? '<button data-do="add">Add a player</button>' : ''}
    <div><div class="row seg">${[1, 3, 5].map((r) => `<button data-do="rounds" data-r="${r}" aria-pressed="${rounds() === r}">${r} round${r > 1 ? 's' : ''}</button>`).join('')}</div><p class="hint" style="margin-top:8px">Roughly ${minutes(n, rounds())} minutes with ${n} players</p></div>
    <button class="go" data-do="begin">Light the fire</button></div>`;
  },
  call() {
    const who = s.calls.indexOf(null), n = s.players.length;
    return `${top()}<div class="clearing">${n < 7 ? `<div class="fire">${bonfire(4)}</div>` : ''}</div><div class="panel"><div class="ask">${pm(who, 'happy', '', true)}<div><h2>${name(who)}, who will be the last one lit?</h2><p class="hint" style="margin-top:6px">Say it out loud. A correct call scores ${R.CALL_POINTS * R.worth(s)}.</p></div></div>
    <div class="picks" style="--n:${[0, 0, 0, 3, 2, 3, 3, 4, 4][n]}">${s.players.map((p, i) => `<button data-do="call" data-i="${i}">${pm(i)}<em>${i === who ? 'Me' : esc(p.name)}</em><span class="backers">${s.calls.map((c, k) => (c === i ? pm(k) : '')).join('')}</span></button>`).join('')}</div></div>`;
  },
  pass() {
    const p = s.players[s.turn];
    return `<div class="wash" style="--c:${F.washOf(s.players[s.turn].face, s.turn)}"></div>${top()}<div class="poster"><div><p>Pass the phone to</p><h2>${name(s.turn)}</h2></div>${pm(s.turn, mood(p), '', true)}<p>${p.sparks} ${p.sparks === 1 ? 'spark' : 'sparks'} left, ${s.fire} in the fire</p><button class="go" data-do="take">I'm ${name(s.turn)}</button></div>`;
  },
  maker: () => makerHtml(esc(save.names[editing].trim() || `Player ${editing + 1}`)),
  snuff() {
    const n = name(s.out), ask = save.mic !== 'yes';
    return `<div class="wash night"></div>${top()}<div class="poster snuff"><div><h2>Out, ${n}!</h2><p id="how">${ask ? 'Your last spark is gone' : 'Blow on the phone'}</p></div>
    <div class="last" id="last">${pm(s.out, 'worried')}<div class="bigcandle">${img('candle')}<i class="wick" id="wick"></i></div></div>
    <div id="snuffs">${ask ? '<button class="go" data-do="mic">Blow it out</button>' : ''}<button data-do="pinch">Pinch it out${ask ? '' : ' instead'}</button></div></div>`;
  },
  shake() {
    return `${top()}${board()}<div class="panel"><h2>${motionSeen ? `Shake it, ${name(s.turn)}!` : `Your roll, ${name(s.turn)}`}</h2>${riding()}${hidden()}<button class="${motionSeen ? '' : 'go'}" data-do="roll">${motionSeen ? 'Tap to roll instead' : 'Roll'}</button></div>`;
  },
  choose() {
    return `${top()}${board()}<div class="panel"><h2 id="head">Here they come</h2><div class="dice">${s.dice.map(() => `<div class="die hid">${tile('back')}</div>`).join('')}</div><div id="acts" style="min-height:92px"></div></div>`;
  },
  over() {
    const { winner, gains } = s.result, order = s.players.map((_, i) => i).sort((a, b) => s.players[b].score - s.players[a].score);
    return `${top()}<div class="panel full">${pm(winner, 'champ', 'hero', true)}<h2>${name(winner)} is the last spark!</h2>
    <ul class="score">${order.map((i) => `<li class="${i === winner ? 'win' : ''}">${pm(i)}<span>${name(i)}<small>${[gains[i].fire && `+${gains[i].fire} from the fire`, gains[i].call && `+${gains[i].call} for the call`].filter(Boolean).join(', ') || `Called ${s.calls[i] === i ? 'themselves' : name(s.calls[i])}`}</small></span><b>${s.players[i].score}</b></li>`).join('')}</ul>
    <button class="go" data-do="next">${s.round === s.rounds ? 'Crown the champion' : s.round + 1 === s.rounds ? 'Final round, double points' : 'Next round'}</button></div>`;
  },
  done() {
    const ch = R.champions(s), P = s.players, top1 = (k) => { const m = Math.max(...P.map((p) => p[k] || 0)); return m ? [m, P.map((p, i) => (p[k] === m ? name(i) : 0)).filter(Boolean).join(' and ')] : null; };
    const b = top1('burned'), t = top1('stolen'), c = top1('called'), h = top1('haunts');
    const order = P.map((_, i) => i).sort((x, y) => P[y].score - P[x].score);
    return `<div class="panel full"><div class="champs">${ch.map((i) => pm(i, 'champ', 'hero', true)).join('')}</div><h2>${ch.map(name).join(' and ')} ${ch.length > 1 ? 'share' : 'wins'} the night</h2>
    <ul class="score">${order.map((i) => `<li class="${ch.includes(i) ? 'win' : ''}">${pm(i)}<span>${name(i)}<small>${P[i].wins} round${P[i].wins === 1 ? '' : 's'} won</small></span><b>${P[i].score}</b></li>`).join('')}</ul>
    <p>${[b && `Most sparks burned: ${b[1]}, ${b[0]}.`, t && `Most stolen back: ${t[1]}, ${t[0]}.`, c && `Best at calling it: ${c[1]}, ${c[0]} right.`, h && `Spookiest ghost: ${h[1]}, ${h[0]}.`].filter(Boolean).join('<br>')}</p>
    <button class="go" data-do="rematch">Rematch</button><button data-do="home">Done for tonight</button></div>`;
  },
};

let page = 'home', heart, shown, editing = 0, hush = null;
function render() {
  run++; motion.arm('off'); hush?.(); hush = null; closeMaker(); app.classList.remove('spooky'); clearInterval(heart); sent = {}; $('#fly').replaceChildren();
  const view = atHome ? page : s.phase, duel = !atHome && ['pass', 'shake', 'choose'].includes(view) && R.alive(s) === 2;
  document.body.classList.toggle('duel', duel);
  app.innerHTML = screens[view]();
  // The panel only slides in when the screen really changes.
  app.classList.toggle('still', view === shown || (view === 'choose' && shown === 'shake')); shown = view;
  if (view === 'shake') walkRing();
  if (view === 'call') seatedTurn = null;
  if (duel && view !== 'choose') { sfx.heart(); heart = setInterval(() => { if (!document.hidden) sfx.heart(); }, 1200); }
  if (view === 'shake') motion.arm('shake');
  if (view === 'choose') reveal();
  if (view === 'snuff' && save.mic === 'yes') hear();
  if (view === 'maker') startMaker({ onSave: wear, rustle: sfx.slap });
  if (view === 'over' || view === 'done') sfx.win();
  if (view === 'pass') sfx.slap();
  if (view === 'pass') say(`Pass the phone to ${s.players[s.turn].name}`);
}

// ---- a turn ----
async function doRoll(again) {
  if (busy) return;
  unpreview();
  if (!again && s.phase !== 'shake') return;
  busy = true; motion.arm('off');
  document.querySelectorAll('.die.hid').forEach((d) => d.classList.add('shake'));
  sfx.rattle(); await wait(350);
  busy = false;
  if (atHome) return;   // left through the menu mid-roll: the dice were never thrown
  set(again ? R.push(s, rng) : R.roll(s, rng));
}

async function reveal() {
  const me = run, dice = [...document.querySelectorAll('.die')];
  if (Number.isInteger(s.hauntedBy)) $('#head').textContent = `${s.players[s.hauntedBy].name} haunts your roll!`;
  for (let i = 0; i < dice.length; i++) {
    dice[i].classList.add('shake');
    await wait(i === dice.length - 1 ? 1000 : 650);
    if (me !== run) return;
    const f = s.dice[i];
    dice[i].className = 'die pop';
    dice[i].innerHTML = tile(f, label[f]());
    sfx[f === 'keep' ? 'keep' : f === 'fire' ? 'fire' : 'pass']();
  }
  await wait(350);
  if (me !== run) return;
  const o = R.outcome(s), out = o.left + o.right + o.fire;
  const head = o.steal ? 'All sparks! Steal one back' : out === 0 ? 'You keep them all' : `You lose ${out}`;
  $('#head').textContent = head; say(head); preview(o);
  const spooks = R.ghosts(s);
  if (R.canPush(s) || spooks.length) {
    const n = s.dice.length, can = R.canPush(s);
    $('#acts').innerHTML = `<div class="row">${can ? '<button class="blue" data-do="push">Push your luck</button>' : ''}<button class="go" data-do="keep" ${spooks.length ? 'disabled' : ''}>${out ? 'Accept' : 'Keep them'}</button></div><p class="hint" style="margin-top:12px">${spooks.length ? 'Ghosts, tap yourself for a new roll!' : `Push once a round: roll again.${s.fire ? ` ${n === 1 ? 'A spark' : 'All sparks'} steals 1!` : ''}`}</p>`;
    // Ghosts get two seconds before the roll can be accepted.
    if (spooks.length) { app.classList.add('spooky'); await wait(2000); if (me === run && $('[data-do=keep]')) $('[data-do=keep]').disabled = false; }
  } else sending();
}

function sending() {
  app.classList.remove('spooky');
  const o = R.outcome(s);
  if (o.steal) { flySteal(); return; }
  if (!(o.left + o.right + o.fire)) { finishTurn(700); return; }
  const ways = [o.left && 'left', o.fire && 'away from you', o.right && 'right'].filter(Boolean);
  if (motionSeen) $('#head').textContent = `Tilt ${ways.join(', then ')}`;
  $('#acts').innerHTML = `<button class="go" style="width:100%" data-do="send">${motionSeen ? 'Or tap to send' : 'Send them off'}</button>`;
  if (motionSeen) motion.arm('tilt');
}

// Counts change as each spark leaves or lands.
function bump(el, by) {
  el.textContent = +el.textContent + by; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  if (el.id === 'burnt') $('.flames').style.setProperty('--k', fireSize(+el.textContent));
}
// Shows on the table what this roll will do, before anyone accepts it.
function preview(o) {
  const out = o.left + o.right + o.fire, put = (el, n, dir) => { if (n) el.insertAdjacentHTML('beforeend', `<em class="delta ${n > 0 && dir !== 'fire' ? 'up' : 'down'}" data-dir="${dir}">${n > 0 ? '+' : '\u2212'}${Math.abs(n)}</em>`); };
  put($(`#seat${s.turn}`), o.steal || -out, 'me'); put($(`#seat${R.leftOf(s)}`), o.left, 'left'); put($(`#seat${R.rightOf(s)}`), o.right, 'right'); put($('#fire'), o.steal ? -1 : o.fire, 'fire');
}
const unpreview = (q = '') => document.querySelectorAll(`.delta${q}`).forEach((e) => e.remove());
function fly(from, to, delay, leaves, lands) {
  const me = run; bump(leaves, -1);
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), d = document.createElement('div');
  d.innerHTML = img('spark'); const el = d.firstChild; $('#fly').append(el);
  const p = (r) => `translate(${r.left + r.width / 2 - 21}px,${r.top + r.height / 2 - 21}px)`;
  const an = el.animate([{ transform: p(a) }, { transform: `${p(b)} rotate(300deg) scale(.7)` }], { duration: calm ? 150 : 650, delay, easing: 'steps(8)', fill: 'both' });
  an.onfinish = () => { el.remove(); if (me === run) { bump(lands, 1); sfx.land(); } };
}

function launch(dir) {
  const o = R.outcome(s);
  if (s.phase !== 'choose' || !o[dir] || sent[dir]) return;
  sent[dir] = true; unpreview('[data-dir=me]'); unpreview(`[data-dir=${dir}]`);
  const to = dir === 'fire' ? $('#fire') : $(`#seat${dir === 'left' ? R.leftOf(s) : R.rightOf(s)}`);
  document.querySelectorAll('.die').forEach((d, i) => { if (s.dice[i] === dir) { fly(d, to, i * 130, $(`#seat${s.turn} b`), dir === 'fire' ? $('#burnt') : to.querySelector('b')); d.classList.add('gone'); } });
  sfx[dir === 'fire' ? 'fire' : 'pass']();
  if (['left', 'right', 'fire'].every((k) => !o[k] || sent[k])) { motion.arm('off'); $('#acts').innerHTML = ''; finishTurn(1500); }
}
async function finishTurn(ms) { const me = run; await wait(ms); if (me === run) set(R.settle(s)); }
function flySteal() { unpreview(); sfx.steal(); fly($('#fire'), $(`#seat${s.turn}`), 0, $('#burnt'), $(`#seat${s.turn} b`)); finishTurn(1500); }

// ---- ghosts and candles ----
async function haunting(i) {
  if (busy || !app.classList.contains('spooky') || !R.ghosts(s).includes(i)) return;
  busy = true; app.classList.remove('spooky'); sfx.boo(); $('#head').textContent = `${s.players[i].name} haunts your roll!`;
  $('#acts').innerHTML = ''; unpreview();
  const g = $(`#seat${i} .mask`), a = g.getBoundingClientRect(), b = $('.dice').getBoundingClientRect();
  if (!calm) g.animate([{ transform: 'none' }, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(2.6) rotate(-8deg)` }], { duration: 700, easing: 'steps(7)', fill: 'forwards' });
  document.querySelectorAll('.die').forEach((d) => { d.className = 'die hid shake'; d.innerHTML = tile('back'); });
  $('.board').style.zIndex = 3;
  await wait(1000); busy = false;
  if (!atHome) set(R.haunt(s, i, rng));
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
  $('#last .mask').outerHTML = pm(s.out, 'out', 'rise', true);
  $('.snuff h2').textContent = s.then === 'over' ? 'So close!' : 'Boo!';
  $('#how').textContent = s.then === 'over' ? `${s.players[s.out].name} was the last one out` : s.players[s.out].haunted ? 'Back among the ghosts' : 'You can haunt one roll this round';
  if (s.then !== 'over') sfx.boo();
  await wait(2300); if (me === run) set(R.snuffed(s));
}

// ---- choosing masks ----
function wear(m) { F.add(m); save.faces[editing] = m.id; store(); go('setup'); }
function picker(doomed) {
  const mine = save.faces[editing], b = (f, i) => `<div class="pickwrap"><button data-do="face" data-f="${f}" aria-pressed="${f === mine}">${mask(F.look(f, i), 'happy', '', false, i)}</button>${F.isAnimal(f) ? '' : `<button class="plain word" data-do="bin" data-f="${f}">${doomed === f ? 'Really?' : 'Remove'}</button>`}</div>`;
  menu.innerHTML = `<h2>Pick a mask</h2><div class="picks" style="--n:4;margin-top:10px">${[...F.all().map((m) => m.id), ...ANIMALS.map(([a]) => a)].map(b).join('')}</div><button class="go" data-do="make">Make a mask</button><button data-do="close">Close</button>`;
  if (!menu.open) menu.showModal();
}

// ---- buttons ----
const go = (p) => { atHome = true; page = p; render(); };
const acts = {
  home: () => go('home'), setup: () => go('setup'),
  resume() { atHome = false; askMotion(); stayAwake(); render(); },
  add() { save.names.push(''); store(); render(); },
  drop(b) { save.names.splice(+b.dataset.i, 1); save.faces.splice(+b.dataset.i, 1); store(); render(); },
  rounds(b) { save.rounds = +b.dataset.r; store(); render(); },
  begin() {
    const names = save.names.map((n, i) => n.trim() || `Player ${i + 1}`);
    atHome = false; stayAwake(); const n = R.newNight(names, rounds()); n.players.forEach((p, i) => { p.face = save.faces[i]; }); set(n); askMotion();
  },
  rematch() { atHome = false; const n = R.newNight(s.players.map((p) => p.name), s.rounds); n.players.forEach((p, i) => { p.face = s.players[i].face; }); set(n); },
  call(b) { set(R.call(s, s.calls.indexOf(null), +b.dataset.i)); },
  pick(b) { editing = +b.dataset.i; picker(); }, make() { menu.close(); go('maker'); },
  face(b) {
    // Taking someone else's mask swaps with them.
    const f = b.dataset.f, other = save.faces.indexOf(f); if (other >= 0) save.faces[other] = save.faces[editing];
    save.faces[editing] = f; store(); menu.close(); render(); sfx.slap();
  },
  bin(b) { const f = b.dataset.f; if (b.textContent !== 'Really?') { picker(f); return; } F.remove(f); save.faces = F.fill(save.faces, save.names.length); store(); render(); picker(); },
  haunt(b) { haunting(+b.dataset.i); }, mic() { $('#how').textContent = 'Say yes to the microphone'; hear(); }, pinch() { blowOut(); },
  take() { set(R.take(s)); }, roll() { doRoll(); }, push() { app.classList.remove('spooky'); doRoll(true); },
  keep() { sending(); }, send() { ['left', 'fire', 'right'].forEach(launch); },
  next() { set(R.advance(s)); },
  how() {
    menu.innerHTML = `<h2>How to play</h2><ul><li>Everyone starts a round with 3 sparks. Roll one die for each spark, up to 3.</li><li><b>Spark:</b> keep it. <b>Arrow:</b> pass it that way. <b>Flame:</b> it burns in the fire.</li><li>No sparks? Blow out your candle: you're a <b>ghost</b>. Once a round, tap yourself on the table to force someone to roll again. A neighbor's spark brings you back.</li><li><b>Push your luck</b> once a round to roll again. If every die is a spark, you also steal one from the fire.</li><li>The last one lit scores every spark in the fire. Calling the winner scores 3. When you play 3 or 5 rounds, the last is worth double.</li></ul><button class="go" data-do="close">Got it</button>`;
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

render(); const kept = preload(); // held so the pictures stay decoded
if ('serviceWorker' in navigator && !/^(localhost|127\.)/.test(location.hostname) && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
