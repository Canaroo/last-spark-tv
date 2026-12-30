// A player's phone. It holds no rules: it shows what the TV says this player may do, and sends back what they did.
import { connect } from './net.js';
import { CODE, cleanName, seated } from './guests.js';
import { ANIMALS, mask, img, tile, icon, phone } from './art.js';
import { PLAIN, CHAOS, WILD, meaning } from './dice.js';
import * as F from './faces.js';
import { createMotion } from './motion.js';
import { swipeWay } from './swipe.js';
import { flicker } from './cube.js';
import { createBlow, listen } from './blow.js';
import { createPad } from './duelpad.js';
import { makerHtml, startMaker, closeMaker } from './maker.js';
import { sfx, wake, setSound, setBuzz, buzz } from './feel.js';
import { TOUR } from './tips.js';

const $ = (q) => document.querySelector(q), app = $('#app'), menu = $('#menu');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KEY = 'last-spark-pad'; let me = { name: '', face: '', sound: true, room: '' };
try { me = { ...me, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* first time */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch { /* private mode */ } };
setSound(me.sound); setBuzz(true);

let net = null, code = '', page = 'join', trouble = '', joining = false, seats = [], now = null, seat = -1, mine = false, stops = [], motionSeen = false, picked = null, pressedAt = 0, blowing = null, typed = '', armed = '', pressed = '', primed = false, micOk = false;
const asked = location.search.slice(1).toUpperCase().slice(0, 4); if (CODE.test(asked)) typed = asked;
const room = (p) => `rooms/${code}/${p}`;
const send = (m) => net.push(room('moves'), { uid: net.uid, ...m }).catch(() => {});
const mySeat = () => ({ name: cleanName(me.name) || 'Mystery', face: me.face, here: true });
// A home-made mask is shrunk before it's sent: it only has to look good a hand's width across
async function ownMask() {
  const m = F.isAnimal(me.face) ? null : F.find(me.face); if (!m) return null;
  const pic = new Image(); pic.src = m.src; try { await pic.decode(); } catch { return null; }
  for (const w of [300, 220, 150, 100]) { const c = document.createElement('canvas'); c.width = c.height = w; c.getContext('2d').drawImage(pic, 0, 0, w, w); const src = c.toDataURL('image/webp', 0.84); if (src.length < 118000) return { src, eyes: !!m.eyes, wash: m.wash }; }
  return null;
}
if (!F.exists(me.face)) me.face = ANIMALS[Math.floor(Math.random() * ANIMALS.length)][0];

// ---- getting in ----
async function join() {
  if (joining) return; const c = typed.trim().toUpperCase(); me.name = cleanName(me.name); trouble = '';
  if (!CODE.test(c)) trouble = 'The code is 4 letters. Check the TV.'; else if (!me.name) trouble = 'What do we call you?';
  if (trouble) { draw(); return; }
  joining = true; draw(); askMotion(); wake(); awake();
  try {
    net ||= await connect(); code = c;
    if (!await net.get(room('tv'))) throw new Error('none');
    // The first free animal, so two foxes don't sit down together
    const all = seated(await net.get(room('seats'))), old = all.find((p) => p.uid === net.uid), taken = all.filter((p) => p.uid !== net.uid && p.here).map((p) => p.face);
    if (taken.includes(me.face)) me.face = ANIMALS.map(([a]) => a).find((a) => !taken.includes(a)) || me.face;
    if (!old && all.filter((p) => p.here).length >= 8) throw new Error('full');
    const m = await ownMask(); await net.set(room(`seats/${net.uid}`), { ...mySeat(), at: old?.at || net.now(), ...(m && { mask: m }) });
    me.room = c; store(); history.replaceState(null, '', `?${c}`); follow(); page = 'in';
  } catch (e) { trouble = e.message === 'none' ? 'No campfire with that code. Check the TV.' : e.message === 'full' ? 'Eight players already. Heckle from the sofa.' : "Couldn't get through. Try again."; }
  joining = false; draw();
}
// A phone that was reloaded, or whose browser threw the page away, walks straight back to its seat: nothing to press.
// Only into the room it was in, and only while its seat is still there (pressing "Leave the game" gives the seat up)
let returning = false;
async function rejoin() {
  if (!me.room || typed !== me.room || !CODE.test(me.room)) return; returning = true; draw();
  try {
    net ||= await connect(); code = me.room; const old = (await net.get(room(`seats`)))?.[net.uid];
    if (await net.get(room('tv')) && old) { follow(); page = 'in'; awake(); } else if (!old) { me.room = ''; store(); }
  } catch { /* the join form is right there */ }
  returning = false; draw();
}
function follow() {
  stops.forEach((f) => f?.()); stops = [
    net.on(room('seats'), (all) => { seats = seated(all); seats.forEach((p) => p.mask && F.guest(p.mask)); if (page === 'in') draw(); }),
    net.on(room('now'), heard),
    net.on(room('tv'), (v) => { if (!v && page === 'in') { page = 'join'; trouble = 'The TV put the fire out. Thanks for playing!'; me.room = ''; typed = ''; store(); draw(); } }),
    // Every time the line comes back, sit down again, and leave word in case it drops
    net.online((up) => { document.body.classList.toggle('offline', !up); if (up && page !== 'join') { net.bye(room(`seats/${net.uid}/here`), false); net.set(room(`seats/${net.uid}/here`), true).catch(() => {}); } }),
  ];
}
const leave = () => { stops.forEach((f) => f?.()); stops = []; net?.remove(room(`seats/${net.uid}`)).catch(() => {}); me.room = ''; store(); page = 'join'; now = null; typed = ''; history.replaceState(null, '', location.pathname); draw(); };

// ---- what the TV says ----
function heard(n) {
  if (!n) return; n = JSON.parse(n); const was = mine, before = now; now = { ways: [], btns: [], aim: [], folk: [], who: [], ...n };
  seat = now.folk.findIndex((p) => p.uid === net.uid);
  mine = seat >= 0 && (now.who.includes(seat) || !!now.vote && canVote());
  const personal = mine && (now.lone === seat || now.stuck || now.vote) && now.room === 'game';
  if (personal && (!was || before?.lone !== now.lone || before?.view !== now.view && ['showdown', 'snuff', 'verdict', 'ballot', 'invaded'].includes(now.view))) alertMe();
  overheard(before); if (!now.vote) picked = null; pressedAt = 0;
  // A duel needs people at moments that aren't their turn: to practice, and to bet
  const bk = now.bout ? `${now.bout.run} ${now.bout.step}` : ''; if (bk !== boutWas) { boutWas = bk; const d = now.bout?.who.includes(seat); if (now.bout && !tipped() && (now.bout.step === 'brief' || (now.bout.step === 'go' && d))) alertMe(now.bout.step === 'brief' ? (d ? 'You are in the duel' : 'Place your bet') : 'Get ready'); }
  const got = !!now.cast?.[seat]; if (got !== wonIt) { wonIt = got; if (got && now.btns.some((b) => b.k === 'hurry')) alertMe('Your award'); }
  const wk = now.brawl ? `${now.brawl.run} ${now.brawl.step}` : ''; if (wk !== brawlWas) { brawlWas = wk; if (['brief', 'go'].includes(now.brawl?.step) && now.brawl.who.includes(seat)) alertMe(now.brawl.step === 'go' ? 'Get ready' : 'Everybody duels'); }
  // Only when the job changes: starting afresh halfway through a tilt would take the tilt as level
  const job = mine ? `${now.mode} ${now.id.split('.')[0]} ${now.ways}` : ''; if (job !== armed) { armed = job; motion.arm(mine && now.mode === 'shake' ? 'shake' : mine && now.mode === 'swipe' ? 'tilt' : 'off'); primed = false; }
  // Before the game everyone can try a shake out
  if (now.room === 'lobby' && now.view === 'home' && !now.folk[seat]?.shook && motion.mode === 'off') motion.arm('shake');
  if (now.mode !== 'blow' || !mine) { blowing?.(); blowing = null; } else if (micOk && !blowing) blow();
  draw();
}
let boutWas = '', brawlWas = '', wonIt = false; const tipped = () => now.tip;
const canVote = () => !now.vote.done.includes(seat) && !!now.folk[seat];
function alertMe(word = 'Your turn') {
  if (menu.open && menu.querySelector('.cheat')) menu.close();   // reading time is over
  const f = $('#flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); sfx.wild(); buzz([200, 90, 200, 90, 400]); $('#say').textContent = word;
}

// ---- drawing ----
const look = (p, i) => F.look(p.face, Math.max(0, i));
const face = (i, mood = 'happy', cls = '', candle = false) => mask(look(now.folk[i], i), mood, cls, candle, i);
const btn = (b) => `<button class="${b.go ? 'go' : ''}" data-k="${esc(b.k)}" data-i="${esc(b.i)}" ${b.off ? 'disabled' : ''} aria-pressed="${b.on}">${esc(b.k === 'take' && now.view === 'invaded' ? 'Take over the dice' : b.t)}${b.s ? `<small>${esc(b.s)}</small>` : ''}</button>`;
const buttons = (list = now.btns) => (list.length ? `<div class="btns ${list.length === 2 ? 'two2' : ''}">${list.map(btn).join('')}</div>` : '');
const heckles = () => `<div class="heckles">${[['joy', 'Cheer'], ['angry', 'Boo'], ['sad', 'Sob'], ['mallow', 'Marshmallow']].map(([k, t]) => `<button data-cheer="${k}">${k === 'mallow' ? '<i class="mallow"></i>' : seat >= 0 ? face(seat, k) : mask(F.look(me.face, 0), k)}${t}</button>`).join('')}</div>`;
const card = (h, p = '') => `<div class="card"><h2>${h}</h2>${p ? `<p>${p}</p>` : ''}</div>`;
// The sides of each die, spelled out
const pip = (k) => `<span class="pip">${tile(k === 'burn' ? 'fire' : k, '')}</span>`, line = (k, name, text) => `<li>${pip(k)}<p><b>${name}:</b> ${text}</p></li>`;
const chaosList = () => `<ul class="sides">${Object.entries(CHAOS).map(([k, c]) => line(k, c.name, c.you)).join('')}</ul>`;
const chaosBox = () => `<div class="odds2"><h3>Chaos Die: luck picks one</h3>${chaosList()}</div>`;
const deeds = () => `<div class="deeds">${Object.entries(WILD).map(([k, [n]]) => `<div class="${now.deed ? (now.deed === k ? 'hit' : 'miss') : ''}">${icon(k === 'burn' ? 'fire' : k)}<span>${n}</span></div>`).join('')}</div>`;
const cheatBtn = '<button class="ask" data-cheat>What do the dice do?</button>';
const cheat = () => `<div class="cheat"><h2>The dice</h2><h3>Your dice</h3><ul class="sides">${PLAIN.map((x) => line(...x)).join('')}${line('keep', 'All sparks', 'rob the fire or spray a ghost.')}</ul><h3>The Chaos Die</h3><p>Yours to add once a round. Luck picks the side. It never takes anyone else's last spark.</p>${chaosList()}<h3>Wild turn cubes</h3><p>These turn up by surprise. One cube picks who, one picks to whom, and this one picks what:</p><ul class="sides">${Object.entries(WILD).map(([k, [n, t]]) => line(k, n, t)).join('')}</ul><h3>Duels</h3><p>Once a round, two players fight in a mini game. The winner takes 2 sparks, but never the last one. Everyone else bets: right scores a point, wrong wears the hat.</p></div><button class="go" data-close>Got it</button>`;
// Can this phone feel a shake? 'yes' once it has said so, 'ask' if it wants permission first (iPhones), 'no' if nothing arrives
let asked2 = 0, refused = false; const canAsk = typeof window.DeviceMotionEvent?.requestPermission === 'function';
const feels = () => (motionSeen ? 'yes' : canAsk && !refused ? 'ask' : asked2 && performance.now() - asked2 < 2500 ? 'wait' : 'no');
const shakeHelp = (brief) => (brief && feels() === 'no' ? '' : ({ ask: '<div class="btns"><button data-motion>Turn on shaking</button></div>', no: `<p class="small">${refused ? "Shaking is switched off for this page. The Roll button works just as well. To turn it on, close this tab, scan the code again and tap Allow." : "This phone won't tell us when it's shaken. The Roll button works just as well."}</p>` }[feels()] || ''));
const shakeTest = () => { const ok = now.folk[seat]?.shook; return `<p class="test ${ok ? 'ok' : ''}">${ok ? 'Shaking works!' : motionSeen ? (primed ? 'Now stop!' : 'Give your phone a shake to test it') : ''}</p>${shakeHelp()}`; };
// What's left of this round's kit, always in sight
const kit = (p) => now.bout ? '' : `<div class="kitbar"><span class="which">${now.rounds > 1 ? `Round ${now.round} of ${now.rounds}` : 'One round'}</span>${!p.sparks ? `<span class="used">${p.out ? 'Sprayed out' : "You're a ghost"}</span></div>` : `<span class="${p.pushed ? 'used' : ''}">${p.pushed ? 'Match used' : '1 match left'}</span>${now.chaosOpen ? `<span class="${p.wild ? 'used' : ''}">${p.wild ? 'Chaos used' : '1 Chaos Die'}</span>` : ''}</div>`}`;
const flicks = () => { const [w, x] = now.pair || [], N = (i) => `<b>${seatName(i)}</b>`; return [`Luck picked you. No dice! Flick for <b>who</b>.`, `It's ${w === seat ? '<b>you</b>' : N(w)}! Now flick for <b>what</b>.`, `<b>${WILD[now.deed]?.[0] || ''}!</b> Last flick: to <b>whom</b>?`][now.lot] || ''; };
// ---- your own dice, as they land on the TV, each with the face it goes to ----
const goes = (f) => (f === 'left' || f === 'right' ? (now.twisted ? '' : face(now.sides[f])) : f === 'fire' ? 'Burns' : f ? 'Keep' : '');
const tray = () => (!now.spray && (mine || now.turn === seat) && now.dice?.length ? `<div class="tray" aria-label="${now.turn === seat || !now.folk[now.turn] ? 'Your dice' : `${seatName(now.turn)}'s dice`}">${now.dice.map((d) => `<div class="${d.gone ? 'gone' : ''} ${d.f ? '' : 'wait'}">${tile(d.f || 'back', goes(d.f))}</div>`).join('')}</div>` : '');
// Where to swipe: every direction shows its dice and who's waiting for them
function zones() {
  const kept = now.dice?.filter((d) => d.f === 'keep').length || 0, some2 = (k, n) => `<span class="lots">${tile(k, '').repeat(Math.min(n, 3))}</span>`;
  const z = (k) => (now.ways.includes(k) ? `<div class="zone z-${k}">${k === 'fire' ? '' : face(now.sides[k], 'joy')}${some2(k, now.out[k])}<b>${k === 'fire' ? 'Burns' : seatName(now.sides[k])}</b></div>` : '');
  return `${z('fire')}${z('left')}${z('right')}${kept ? `<div class="zone z-keep">${some2('keep', kept)}<b>Keep</b></div>` : ''}`;
}
// What just happened to you: up for a few seconds, over whatever else is going on
let gossip = { id: '', until: 0 };
function overheard(before) {
  const n = now.news?.[seat]; if (!n || n.id === gossip.id) return; const fresh = !!before; gossip = { ...n, until: fresh ? performance.now() + 7000 : 0 }; if (!fresh) return;
  buzz(n.up ? [60, 60, 60] : [260]); sfx[n.up ? 'keep' : 'pat'](); setTimeout(draw, 7050); $('#say').textContent = n.t;
}
const newsflash = () => (performance.now() < gossip.until ? `<p class="news ${gossip.up ? 'up' : ''}">${esc(gossip.t)}</p>` : '');
// A ghost at work, told from where this player sits: the ghost, whoever's dice they took, or everyone else
function ghostly() {
  const k = now.spook; if (!k) return null; const N = (i) => esc(now.folk[i]?.name || 'Someone'), G = N(k.g), V = N(k.v), me = seat === k.g || (now.stuck && mine), hurt = seat === k.v, pick = k.who && N(k.who[k.k]), other = k.who && N(k.who[1 - k.k]), pts = `${k.pts} point${k.pts > 1 ? 's' : ''}`, them = k.n > 1 ? 'sparks' : 'spark';
  if (me) return {
    steal: [`You stole ${V}'s roll!`, `Throw the dice again. <b>${V} pays, not you.</b>${k.near ? ' An arrow pointing at you brings you back.' : ''}`],
    roll: [`Shake ${V}'s dice!`, `${V} pays for whatever lands.`],
    send: [/^Other way/.test(now.head) ? 'Other way!' : k.saves ? `You get ${k.n}!` : now.head ? esc(now.head) : 'Send them', `These are <b>${V}'s</b> sparks. ${k.saves ? `<b>${k.n > 1 ? 'These bring' : 'This one brings'} you back!</b>` : 'Not your problem.'}`],
    save: [`${V}'s roll saves you!`, `Take the ${them} and <b>you're back in</b>. Or throw ${V}'s dice again, and risk staying a ghost.`],
    side: ['Who should win?', `${pick} is ahead, ${k.rolls && `${k.rolls[k.k]} to ${k.rolls[1 - k.k]}`}. Whoever you <b>don't</b> pick rolls again. If your pick wins, <b>you score ${pts}</b>.`],
    back: [`You're backing ${pick}!`, `${other} has to roll again. If ${pick} still wins, <b>you score ${pts}</b>.`],
    won: [`You picked the winner!`, `<b>+${pts}</b> for you. Not bad for a ghost.`], lost: ['Wrong pick', 'No points for you.'], none: ['You stayed out of it', 'No points. Very dignified.'],
  }[k.t];
  if (hurt && ['steal', 'roll', 'send'].includes(k.t)) return [`${G} stole your roll!`, `${G}'s ghost throws your dice again, but <b>you still pay</b>.`];
  if (hurt && k.t === 'save') return [`Your roll saves ${G}!`, `${G} can take the ${them}, or throw your dice again.`];
  if (k.who?.includes(seat) && k.t === 'back') return k.who[k.k] === seat ? [`${G}'s ghost backs you!`, `${other} has to roll again.`] : [`${G}'s ghost wants ${pick}`, 'So you have to roll again. Rude.'];
  return { steal: [`${G} stole ${V}'s roll!`, `${G} throws the dice. ${V} still pays.`], roll: [`${G} stole ${V}'s roll!`, `${G} throws the dice. ${V} still pays.`], send: [`${G} stole ${V}'s roll!`, `${G} threw the dice. ${V} still pays.`], save: [`${V}'s roll saves ${G}!`, `${G} can take the ${them}, or throw the dice again.`],
    side: [`${G}'s ghost barges in!`, `${G} picks who should win. The other one rolls again.`], back: [`${G} backs ${pick}!`, `So ${other} has to roll again.`], won: [`${G} picked the winner!`, `+${pts} for the ghost.`], lost: [`${G} picked wrong`, 'No points for the ghost.'], none: [`${G} stayed out of it`, ''] }[k.t];
}
// ---- a duel, from where this player sits ----
let arena = null;   // the live controls: { key, node, pad }. Kept in one piece while the words around them change
const seatName = (i) => esc(now.folk[i]?.name || 'Someone'), some = (n) => `${n} spark${n === 1 ? '' : 's'}`;
function bouting(p, lone) {
  const b = now.bout, side = b.who.indexOf(seat), N = b.who.map((i) => (i === null ? '' : seatName(i))), foe = N[1 - side], bet = b.bets[seat], open = arenaWanted() ? '<div class="arena" id="arena"></div>' : '';
  if (b.step === 'menu') return mine ? `${card('Try the duels', `${N[0]} against ${N[1]}. Pick a game.`)}<div class="btns two2 gym">${now.btns.filter((x) => x.k === 'gym').map(btn).join('')}</div>${buttons(now.btns.filter((x) => x.k !== 'gym'))}` : `${face(seat, 'joy', 'hero2')}${card(side >= 0 ? "You're fighting next" : 'Duel practice', `${seatName(0)} is picking a game.`)}${heckles()}`;
  if (b.step === 'pick') {
    if (!mine) return `${face(now.lone, 'angry', 'hero2')}${card(`${N[0]} wants a duel!`, p?.sparks ? 'It could be you. Beg, or point at somebody else.' : "Ghosts can't be picked. Stir the pot.")}${heckles()}`;
    const say = (f) => (f.lost ? `Took ${f.lost} from you` : f.took ? `You took ${f.took}` : `Has ${some(now.folk[f.i].sparks)}`);
    return `${now.stuck && lone ? `<p class="bad">Playing for ${esc(lone.name)}, ${now.gone ? 'who left' : 'whose phone fell asleep'}</p>` : ''}${card('Pick a fight!', 'The winner takes 2 sparks.')}<div class="picks ${b.foes.length > 4 ? 'tight' : ''}" style="--n:${b.foes.length > 6 && innerWidth > 370 ? 3 : 2}">${b.foes.map((f) => `<button data-k="foe" data-i="${f.i}">${face(f.i)}<span>${seatName(f.i)}</span><small>${say(f)}</small></button>`).join('')}</div>`;
  }
  if (b.step === 'brief') {
    if (side >= 0) { const wait = b.ready[side] ? (!b.ready[1 - side] ? `Waiting for ${foe}` : b.wait.length ? `Waiting for bets: ${b.wait.map(seatName).join(', ')}` : 'Here we go...') : ''; return `<div class="card slim"><h2>${b.name}</h2><p>${b.goal}</p></div>${open}<div class="btns">${wait ? `<p class="wait3">${wait}</p>${b.late ? '<button class="go" data-late>Start without them</button>' : ''}` : "<button class=\"go\" data-ready>I'm ready</button>"}</div>`; }
    if (b.gym) return `${card(b.name, `${N[0]} against ${N[1]}. You're next. Probably.`)}${heckles()}`;
    return `${card('Who will win?', `<b>${b.name}:</b> ${b.goal}`)}<div class="picks bets" style="--n:2">${b.who.map((i, k) => `<button class="s${k}" data-bet="${k}" aria-pressed="${betOn(b) === k}">${face(i, 'angry')}<span>${N[k]}</span></button>`).join('')}</div><p class="wait3">${bet ? 'Bet placed. You can still switch.' : `Right: <b>+${b.pts} point${b.pts > 1 ? 's' : ''}</b>. Wrong: a silly hat.`}</p>${bet ? heckles() : ''}`;
  }
  if (b.step === 'go' || b.step === 'play') {
    if (side >= 0) return b.step === 'go' ? `${face(seat, 'worried', 'hero2')}${card('Get ready!', b.goal)}` : `${open}`;
    return `${bet === null || b.gym ? card(b.name, `${N[0]} against ${N[1]}. Eyes on the TV.`) : `${face(b.who[bet], 'angry', 'hero2')}${card(`Go, ${N[bet]}!`, `Your point is riding on ${N[bet]}.`)}`}${heckles()}`;
  }
  // The result
  const W = N[b.won], [paid, fire] = b.paid || [0, 0], got = paid + fire;
  if (side >= 0) return side === b.won ? `${face(seat, 'champ', 'hero2')}${card('You won!', b.gym ? `${foe} wants a rematch.` : got ? `<b>+${some(got)}</b>${paid ? (fire ? `, from ${foe} and the fire` : `, straight from ${foe}`) : `. ${foe} is on their last one, so the fire paid`}.` : 'Nothing left to take. Enjoy the glory.')}` : `${face(seat, 'sad', 'hero2')}${card('You lost', b.gym ? `${W} is being unbearable about it.` : paid ? `${W} takes <b>${some(paid)}</b> from you. Remember this.` : "You keep your last spark. That's something.")}`;
  if (b.gym) return `${card(`${W} wins!`, '')}${heckles()}`;
  if (!b.told) return `${card(`${W} wins!`, bet === null ? "You didn't bet. Bold. Dull, but bold." : '')}${heckles()}`;
  return bet === null ? `${card(`${W} wins!`, "You didn't bet, so nothing for you.")}${heckles()}` : bet === b.won ? `${face(seat, 'joy', 'hero2')}${card('Called it!', `<b>+${b.pts} point${b.pts > 1 ? 's' : ''}</b> for backing ${W}.`)}` : `<div class="hatted">${face(seat, 'sad', 'hero2')}${img('hat', 'dunce')}</div>${card('Wrong!', `You backed ${N[bet]}. Wear the hat until ${p?.sparks ? 'your next turn' : 'the next round'}.`)}`;
}
let wager = { run: -1, k: null }; const betOn = (b) => (wager.run === b.run ? wager.k : null);
const arenaWanted = () => { const w = now?.brawl; if (w) return page === 'in' && !now.tip && w.step === 'play' && w.st && w.up.includes(seat) ? `${w.run} play` : ''; const b = now?.bout; return page === 'in' && b && !now.tip && b.who.includes(seat) && (b.step === 'brief' || b.step === 'play') && b.st ? `${b.run} ${b.step}` : ''; };
function mountArena() {
  const key = arenaWanted(), slot = $('#arena'); if (!key || !slot) { arena?.pad.stop(); arena = null; return; }
  if (arena?.key !== key) { arena?.pad.stop(); const w = now.brawl, b = w ? { ...w, who: [seat] } : now.bout, side = b.who.indexOf(seat), node = document.createElement('div'); node.id = 'arena'; node.className = `arena a-${b.game} ${b.step}`; slot.replaceWith(node); arena = { key, node, pad: createPad({ el: node, game: b.game, side, look: look(now.folk[seat], seat), practice: b.step === 'brief', send, names: b.who.map((i) => now.folk[i].name) }) }; } else if (slot !== arena.node) slot.replaceWith(arena.node);
  arena.pad.update(now.brawl ? mobGame(now.brawl) : now.bout.st);
}
// ---- the duel for everybody ----
const mobGame = (b) => ({ ...b.st, on: [b.st.on?.[seat] ?? null, null] });
function brawling() {
  const b = now.brawl, inn = b.who.includes(seat), up = b.up.includes(seat), pts = `<b>${b.pts} points</b>`, W = b.winner === null ? '' : seatName(b.winner);
  if (b.step === 'brief') return `${card('Everybody duels!', `<b>${b.name}:</b> ${b.goal}`)}<p class="note3">${b.how}</p><p class="note3">Winner scores ${pts}. First one out wears the silly hat.</p>${!inn ? heckles() : b.ready.includes(seat) ? `<p class="wait3">${b.wait.length ? `Waiting for ${b.wait.length > 2 ? `${b.wait.length} more` : b.wait.map(seatName).join(' and ')}` : 'Here we go...'}</p>${heckles()}` : '<div class="btns"><button class="go" data-ready>I\'m ready</button></div>'}`;
  if (b.step === 'go') return `${face(seat, 'worried', 'hero2')}${card('Get ready!', b.goal)}`;
  if (b.step === 'play') return up ? '<div class="arena" id="arena"></div>' : `${face(seat, 'sad', 'hero2')}${card(inn ? "You're out!" : 'They started already', b.up.length > 1 ? `${b.up.length} still in. Eyes on the TV.` : 'Eyes on the TV.')}${heckles()}`;
  if (b.winner === seat) return `${face(seat, 'champ', 'hero2')}${card('You beat everybody!', `<b>+${b.pts} points.</b> Bask in it.`)}`;
  return b.first === seat ? `<div class="hatted">${face(seat, 'sad', 'hero2')}${img('hat', 'dunce')}</div>${card('First one out!', `${W} won. You get the hat, until ${now.folk[seat].sparks ? 'your next turn' : 'the next round'}.`)}` : `${face(b.winner, 'champ', 'hero2')}${card(`${W} wins!`, `+${b.pts} points for them. None for you.`)}${heckles()}`;
}
// ---- call the roll ----
// What this phone just pressed, shown at once: the TV's word for it takes a moment
let shout = { id: '', burn: null };
const callId = () => `${now.round}.${now.id.split('.')[0]}.${now.turn}.${now.call?.by}`;
function calling() {
  const c = now.call, p = now.folk[seat]; if (!c || !p || c.by === seat || now.tip || now.stuck && mine) return '';
  const n = c.right[seat], done = n >= c.need, pips = `<span class="pips3" aria-label="${n} right this round">${Array.from({ length: c.need }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</span>`, res = c.res?.[seat], P = `${c.pts} point${c.pts > 1 ? 's' : ''}`;
  if (c.open) { const mineNow = shout.id === callId() ? shout.burn : c.said[seat] ?? null, b = (v, k, t) => `<button data-call="${v}" aria-pressed="${mineNow === !!v}"><span class="${k}">${tile('fire', '')}</span><span>${t}</span></button>`; return `<div class="calls"><h3>Will they roll a flame?</h3><div class="two">${b(1, 'yep', 'Flame')}${b(0, 'nope', 'No flame')}</div><p class="eg">${me.guessed ? "Passing doesn't count." : 'Pass, pass, keep? That\'s "No flame".'}</p><p>${pips}<span>${done ? 'Point won. Now show off.' : `${c.need} right: <b>+${P}</b>`}</span></p></div>`; }
  if (!res) return ''; const [ok, k, pts] = res; if (!me.guessed) { me.guessed = true; store(); }   // the example has done its job
  return `<div class="calls ${ok ? 'yes' : 'no'}"><h3>${ok ? 'Called it!' : 'Nope.'} ${c.burned ? (ok ? 'Flame!' : 'A flame.') : 'No flames.'}</h3><p>${pips}${pts ? `+${P}` : k >= c.need ? 'That point is yours.' : `${c.need - k} more for a point`}</p></div>`;
}
// The awards. Yours lands on your phone the moment the TV reads it out, and stays: it's made to be screenshotted
function prizegiving(p) {
  const a = now.cast[seat], left = now.cast.filter((x) => !x).length;
  if (!a) return `${face(seat, 'worried', 'hero2')}${card('Award time!', left === 1 ? "You're the last one left. Interesting." : 'Yours is coming. Eyes on the TV.')}${heckles()}${buttons()}`;
  return `<div class="award ${a.w ? 'won' : ''}"><small>Last Spark</small>${face(seat, a.w ? 'champ' : 'joy', 'hero2', !!a.w)}<b class="nm2">${esc(p.name)}</b><h2 class="label">${esc(a.t)}</h2><p>${esc(a.c)}</p><em>${a.w > 1 ? 'Joint winner' : a.w ? 'Winner' : esc(a.p)}, ${p.score} point${p.score === 1 ? '' : 's'}</em></div>${buttons()}`;
}
// Too late for this round: the rules, and all the heckling they like
let leafAt = 0;
function waiting() {
  const soon = now.inNext?.includes(net.uid), T = TOUR(now.rounds, now.folk.length + 1), k = leafAt % T.length, c = T[k];
  return `${card(soon ? "You're in next round!" : "You're in the next game", soon ? "They're finishing this one. You'll start level with last place." : now.round === now.rounds ? "It's the last round. Not long now." : 'All eight seats are taken.')}<div class="leaf2"><div class="turn2"><small>The rules, ${k + 1} of ${T.length}</small><button class="go" data-leaf>${k + 1 < T.length ? 'Next' : 'Again'}</button></div><h3>${c.title}</h3><p>${c.text}</p>${c.list ? `<ul class="sides">${c.list.map(([x, t]) => `<li>${['keep', 'left', 'fire'].includes(x) ? tile(x, '') : img({ spark: 'token', can: 'spray', haunt: 'ghost' }[x] || x)}<p>${t}</p></li>`).join('')}</ul>` : ''}</div>${heckles()}`;
}
const WAIT = { roar: 'The fire roars!', council: 'The Council meets!', slips: 'Eyes on the TV', over: 'Round over', done: 'Game over', final: 'Final round!', tour: 'Rules time' };

function body() {
  const p = now.folk[seat], lone = now.folk[now.lone];
  if (now.room === 'lobby' && now.view === 'home') return mine ? `${face(seat, 'happy', 'hero2', true)}${card("You're the boss", now.folk.length < 3 ? `${3 - now.folk.length} more needed. Go nag someone.` : 'Start when everyone is in.')}${shakeTest()}<div class="btns" style="grid-template-columns:repeat(3,1fr)">${now.btns.filter((b) => b.k === 'rounds').map(btn).join('')}</div>${buttons(now.btns.filter((b) => b.k !== 'rounds'))}` : `${face(seat, 'joy', 'hero2', true)}${card("You're in!", `${esc(now.folk[0]?.name || 'Someone')} starts the game. Look at the TV.`)}${shakeTest()}${heckles()}`;
  if (now.vote) {
    if (!canVote()) return `${card(p ? "Vote's in" : 'Shh. Voting.', 'Act innocent.')}`;
    const list = now.vote.to.filter((i) => i !== seat);
    return `${card('Who burns?', 'Only you can see this.')}<div class="picks" style="--n:${list.length > 6 && innerWidth > 370 ? 3 : 2}">${list.map((i) => `<button data-pick="${i}" aria-pressed="${picked === i}">${face(i)}<span>${esc(now.folk[i].name)}</span><small>${now.folk[i].sparks} sparks</small></button>`).join('')}</div><div class="btns"><button class="go" data-vote ${picked === null ? 'disabled' : ''}>${picked === null ? 'Pick someone' : `Burn ${esc(now.folk[picked].name)}`}</button></div>`;
  }
  if (now.cast && !now.tip) return prizegiving(p);
  if (now.bout && !now.tip) return bouting(p, lone);
  if (now.brawl && !now.tip) return brawling();
  if (now.hasty && !now.tip) { const [n, need] = now.hasty, me2 = now.rushed.includes(seat); return `${card(esc(now.head) || 'The Council meets!', 'Argue! Point at somebody. The vote starts by itself.')}<div class="btns"><button data-k="argued" data-i="" ${me2 ? 'disabled' : ''}>${me2 ? `Waiting for ${Math.max(0, need - n)} more` : 'Vote now'}<small>${n} of ${need} want to</small></button></div>${heckles()}`; }
  const wild = now.view === 'wild', twist = CHAOS[now.twist], next = now.next === seat ? "You're up next." : now.folk[now.next] && now.next !== now.lone ? `Next up: ${esc(now.folk[now.next].name)}.` : '', pot = now.fire ? `Jackpot: <b>${now.fire}</b>.` : "";
  if (now.view === 'over') { const need = now.folk.filter((q, i) => !now.ready.includes(i)).length; return now.ready.includes(seat) ? `${face(seat, 'joy', 'hero2', true)}${card("You're ready", esc(now.hint) || 'Waiting for the others.')}${now.late && need ? '<div class="btns"><button class="go" data-k="next" data-i="">Go without them</button></div>' : ''}${heckles()}` : `${card('Check the scores', 'They\'re on the TV. The next round waits for everyone.')}<ol class="table">${now.folk.map((q, i) => ({ q, i })).sort((a, b) => b.q.score - a.q.score).map(({ q, i }) => `<li class="${i === seat ? 'me' : ''}">${face(i)}<span>${esc(q.name)}</span><b>${q.score}</b></li>`).join('')}</ol><div class="btns"><button class="go" data-k="next" data-i="">I'm ready</button></div>`; }
  if (!mine && now.spray && lone) return `${face(now.lone, 'joy', 'hero2')}${card('Ghost spray!', p?.sparks ? `${esc(lone.name)} rolled all sparks, so a ghost can go. <b>Sprayed ghosts can't haunt or come back</b> until next round. Shout your pick!` : `${esc(lone.name)} may spray you. Then you <b>can't haunt or come back</b> until next round. Beg.`)}${heckles()}`;
  const boo = ghostly();
  const calls = calling();
  if (!mine && boo) return `${now.turn === seat && now.dice?.length ? tray() : calls ? '' : face(now.spook.g, 'out', 'hero2')}${card(...boo)}${calls}${heckles()}`;
  if (!mine && now.view === 'tour' && lone) return `${face(now.lone, 'happy', 'hero2')}${card(`${esc(lone.name)} has the rules`, 'Look at the TV. Try to listen.')}${heckles()}`;
  // Your own roll, even when a ghost or a card has the controls, and the end of your own wild turn
  if (wild && mine && now.mode !== 'flick' && !now.tip) return `${card(esc(now.head) || 'Wild turn!', esc(now.hint))}${deeds()}`;
  if (!mine) return `${wild || calls ? '' : lone ? face(now.lone, 'happy', 'hero2') : ''}${wild ? card(esc(now.head) || 'Wild turn!', now.deed ? '' : `${esc(lone?.name || 'Someone')} flicks. One of these happens:`) + deeds() : twist && lone ? card(twist.shout, esc(meaning(now.twist, lone.name))) : card(lone ? `${esc(lone.name)}'s turn` : WAIT[now.view] || 'Eyes on the TV', p && !p.sparks && now.room === 'game' ? (p.out ? "Sprayed out until next round. Heckling's still allowed." : now.view === 'showdown' ? "You're a ghost. You may get to barge in at the end." : "You're a ghost. Any spark sent your way brings you back.") : lone ? `${next} ${pot}` : 'Meanwhile, be unhelpful:')}${calls}${heckles()}${now.room === 'game' && !wild ? cheatBtn : ''}`;
  const help = now.stuck && lone ? `<p class="bad">Playing for ${esc(lone.name)}, ${now.gone ? 'who left' : 'whose phone fell asleep'}</p>` : '';
  if (now.aim.length) return `${help}${card(twist?.shout || 'Who pays for it?', 'Pick who pays for your roll, then throw.')}<div class="picks" style="--n:${now.aim.length > 6 && innerWidth > 370 ? 3 : 2}">${now.aim.map((i) => `<button data-aim="${i}" aria-pressed="${now.on === i}">${face(i)}<span>${esc(now.folk[i].name)}</span><small>${now.folk[i].sparks} sparks</small></button>`).join('')}</div><div class="btns"><button class="go" data-throw ${now.on < 0 ? 'disabled' : ''}>Throw it</button></div>${buttons()}`;
  const risky = now.btns.some((b) => b.k === 'stake');
  if (now.mode === 'shake') return `${help}${risky ? '' : phone('shake')}${boo && !primed ? card(...boo) : card(primed ? 'Now stop!' : motionSeen ? 'Shake it!' : 'Your roll!', primed ? 'Hold still to roll.' : now.view === 'verdict' ? esc(now.hint) : motionSeen ? 'Then hold still.' : '')}${risky ? chaosBox() : ''}${shakeHelp(true)}${buttons(now.btns.map((b) => (motionSeen && ['roll', 'dare'].includes(b.k) ? { ...b, t: 'Tap to roll', go: false } : b)))}`;
  if (now.mode === 'swipe') return `${help}${boo ? card(...boo) : card(/^Other way/.test(now.head) ? 'Other way!' : now.ways.length > 1 ? 'Swipe them off' : `Swipe ${{ left: 'left', right: 'right' }[now.ways[0]] || 'up'}`, motionSeen ? 'Or tilt your phone.' : '')}<div class="surface zoned">${zones()}</div>${buttons()}`;
  if (now.mode === 'flick') return `${help}${wild ? card('Your wild turn!', flicks()) : card(esc(now.head), esc(now.hint))}${wild ? deeds() : ''}<div class="surface"><b>Flick here!</b></div>${buttons()}`;
  if (now.mode === 'blow') return `${help}${face(seat < 0 ? 0 : seat, 'worried', 'hero2', true)}${card(esc(now.head), blowing ? 'Blow hard at the bottom edge of your phone!' : esc(now.hint))}${blowing ? '<div class="puff"><i id="puff"></i></div>' : ''}<div class="btns">${blowing ? '' : '<button class="go" data-blow>Blow it out</button>'}${now.btns.map((b) => btn({ ...b, t: 'Pinch it out', go: !!blowing })).join('')}</div>`;
  if (boo && (now.btns.length || now.spook.t !== 'send')) return `${help}${tray()}${card(...boo)}${buttons()}`;
  return `${help}${tray()}${now.btns.length || now.head ? card(esc(now.head) || 'Your move', now.tip ? "It's all on the TV." : now.view === 'pass' ? '3 sparks, 1 match and 1 Chaos Die each. Make them last.' : now.spray ? "It can't haunt or come back until next round." : twist ? `${meaning(now.twist)} <b>${esc(now.hint)}</b>` : now.btns.some((b) => b.k === 'repush') ? esc(now.hint) : now.btns.length ? '' : esc(now.hint) || (now.dice?.length ? '' : 'Watch the TV.')) : card('Eyes on the TV')}${buttons()}`;
}
let drawn = '';
function draw() {
  if (page === 'maker') return;
  let html;
  if (returning) html = `<div class="join">${card('Finding your seat...')}</div>`;
  else if (page === 'join') html = `<div class="join"><h1>${img('title', '', 'Last Spark')}</h1><div class="panel"><div class="mine"><button class="plain" data-look aria-label="Change your mask">${mask(F.look(me.face, 0), 'happy', '', false, 0)}</button><button class="plain word" data-look>Change mask</button></div>
    <label>Your name<input id="name" maxlength="12" autocomplete="off" value="${esc(me.name)}"></label><label>Code on the TV<input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(typed)}"></label>${trouble ? `<p class="bad" role="alert">${esc(trouble)}</p>` : ''}<button class="go" data-join ${joining ? 'disabled' : ''}>${joining ? 'Knocking...' : 'Join the fire'}</button></div>
    <a href="tv.html"><button class="link" tabindex="-1">This screen is the TV</button></a></div>`;
  else if (!now) html = `<div class="join">${card('Finding a log to sit on...')}</div>`;
  else {
    const p = now.folk[seat], wash = p ? F.washOf(p.face, seat) : '#23466f';
    html = `<div class="wash" style="--c:${mine ? '#ffc93c' : wash};animation:none"></div><div class="hand2 ${mine ? 'mineTurn' : ''}"><div class="badge">${p ? face(seat, p.sparks ? 'happy' : 'out') + (p.hat ? img('hat', 'dunce') : '') : ''}<div class="nm">${esc(p?.name || me.name)}<small>${now.room === 'lobby' ? `Room ${esc(code)}` : p ? `${p.score} point${p.score === 1 ? '' : 's'}` : now.inNext?.includes(net.uid) ? 'In the next round' : 'In the next game'}</small></div>${p && now.room === 'game' ? `<b class="n" aria-label="${p.sparks} sparks">${p.sparks}</b>` : ''}<button data-menu aria-label="Menu">&#9776;</button></div>
    ${p && now.room === 'game' && !['over', 'done'].includes(now.view) ? newsflash() || kit(p) : ''}<div class="main">${seat < 0 ? waiting() : body()}</div></div>`;
  }
  if (html !== drawn) { arena?.node.remove(); const f = document.activeElement?.id; drawn = html; app.innerHTML = html; if (f && page === 'join') { const e = document.getElementById(f); e?.focus(); e?.setSelectionRange?.(e.value.length, e.value.length); } }
  mountArena();
}
function picker() {
  const taken = seats.filter((p) => p.uid !== net?.uid && p.here).map((p) => p.face);
  menu.innerHTML = `<h2>Pick a mask</h2><div class="picks" style="--n:4;margin:10px 0">${[...F.all().map((m) => m.id), ...ANIMALS.map(([a]) => a)].map((f) => `<button data-face="${esc(f)}" aria-pressed="${f === me.face}" ${taken.includes(f) ? 'disabled' : ''}>${mask(F.look(f, 0), 'happy', '', false, 0)}</button>`).join('')}</div><button class="go" data-make>Make my own</button><button data-close>Close</button>`;
  if (!menu.open) menu.showModal();
}
const wear = async (f) => { me.face = f; store(); menu.close(); if (net && me.room && page !== 'join') { const r = room(`seats/${net.uid}`); await net.set(`${r}/mask`, await ownMask()).catch(() => {}); await net.set(`${r}/face`, f).catch(() => {}); } draw(); sfx.slap(); };

// ---- hands ----
const motion = createMotion({
  onJolt: (() => { let at = 0; return () => { sfx.rattle(0.7); if (performance.now() - at > 260) { at = performance.now(); send({ g: 'jolt' }); } }; })(),
  onReady: () => { primed = true; buzz(60); draw(); },
  onShake: () => { primed = false; document.querySelector('#time')?.remove(); sfx.shake(320); send({ g: now?.room === 'lobby' ? 'shook' : 'shake' }); draw(); }, onTilt: (k) => swiped(k, true),
  onCount: (n) => { document.querySelector('#time')?.remove(); if (n === null) return; sfx.count(n); if (n) document.body.insertAdjacentHTML('beforeend', `<div id="time"><b>${n}</b><span>Stop shaking!</span></div>`); },
});
const flip = /iPhone|iPad/.test(navigator.userAgent) ? -1 : 1;
addEventListener('devicemotion', (e) => { const a = e.accelerationIncludingGravity; if (!a || a.x === null) return; if (!motionSeen) { motionSeen = true; if (page === 'in') draw(); } motion.feed(a.x * flip, a.y * flip, a.z * flip, e.timeStamp); });
async function askMotion() { asked2 = performance.now(); setTimeout(() => { if (page === 'in') draw(); }, 2600); try { if (canAsk) refused = await DeviceMotionEvent.requestPermission() !== 'granted'; } catch { refused = true; /* buttons still work */ } if (page === 'in') draw(); }
let lock; async function awake() { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch { /* fine */ } }
// A locked phone says so itself: the server can take a minute to notice
document.addEventListener('visibilitychange', () => { if (page === 'join' || !net || !code) return; if (!document.hidden) awake(); net.set(room(`seats/${net.uid}/here`), !document.hidden).catch(() => {}); });
let tiltAt = 0;
function swiped(k, tilt) { if (!mine || now.mode !== 'swipe' || !k) return; if (tilt && (!now.ways.includes(k) || performance.now() - tiltAt < 700)) return; if (tilt) tiltAt = performance.now(); sfx.flick(k, 0.9); send({ g: 'swipe', k }); }
const finger = flicker({ drag() {}, drop() {}, flick(d, far, speed) { const l = Math.hypot(...d) || 1; sfx.whoosh(0.5); send({ g: 'flick', x: +(d[0] / l).toFixed(3), y: +(d[1] / l).toFixed(3), deg: Math.round(Math.min(80, far * 0.5)), speed: +Math.min(4, speed).toFixed(2) }); } });
let down = null;
app.addEventListener('pointerdown', (e) => { if (!mine || e.target.closest('button,.picks,input')) return; if (now.mode === 'swipe') down = [e.clientX, e.clientY]; else if (now.mode === 'flick') finger.down(e.clientX, e.clientY, e.timeStamp); else return; app.setPointerCapture(e.pointerId); });
app.addEventListener('pointermove', (e) => finger.move(e.clientX, e.clientY, e.timeStamp));
app.addEventListener('pointerup', (e) => { if (down) { const k = swipeWay(e.clientX - down[0], e.clientY - down[1], now.ways); down = null; swiped(k); } else finger.up(e.clientX, e.clientY, e.timeStamp); });
app.addEventListener('pointercancel', () => { down = null; finger.cancel(); });
async function blow() {
  try { const stop = await listen(createBlow({ onLevel: (n) => { const e = $('#puff'); if (e) e.style.width = `${n * 100}%`; }, onOut: () => { blowing?.(); blowing = null; sfx.pfft(); send({ g: 'do', k: 'pinch', i: '' }); } })); if (now?.mode !== 'blow' || !mine) { stop(); return; } micOk = true; blowing = stop; draw(); } catch { send({ g: 'do', k: 'pinch', i: '' }); }
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset; if (!('mk' in d)) sfx.press();
  if ('join' in d) join(); else if ('look' in d) picker(); else if ('face' in d) wear(d.face); else if ('close' in d) menu.close();
  else if ('make' in d) { menu.close(); const back = page; page = 'maker'; drawn = ''; app.innerHTML = makerHtml(esc(me.name || 'you')); app.querySelector('[data-do=home]').onclick = () => { closeMaker(); page = back; draw(); }; startMaker({ rustle: sfx.slap, onSave: (m) => { F.add(m); closeMaker(); page = back; wear(m.id); } }); }
  else if ('menu' in d) { menu.innerHTML = `<h2>Room ${esc(code)}</h2>${now?.room === 'lobby' ? '<button data-look>Change mask</button>' : ''}${now?.room === 'game' ? cheatBtn : ''}<button data-sound>Sound: ${me.sound ? 'on' : 'off'}</button><button data-leave>Leave the game</button><button class="go" data-close>Back</button>`; menu.showModal(); }
  else if ('motion' in d) askMotion();
  else if ('cheat' in d) { menu.innerHTML = cheat(); if (!menu.open) menu.showModal(); menu.scrollTop = 0; }
  else if ('sound' in d) { me.sound = !me.sound; setSound(me.sound); store(); b.textContent = `Sound: ${me.sound ? 'on' : 'off'}`; } else if ('leave' in d) { menu.close(); leave(); }
  else if ('cheer' in d) { send({ g: 'cheer', k: d.cheer }); document.querySelectorAll('[data-cheer]').forEach((x) => { x.disabled = true; setTimeout(() => { x.disabled = false; }, 1300); }); }
  else if ('ready' in d) { send({ g: 'bout', k: 'ready' }); b.disabled = true; } else if ('late' in d) send({ g: 'bout', k: 'late' });
  else if ('call' in d) { shout = { id: callId(), burn: d.call === '1' }; send({ g: 'call', burn: d.call === '1' }); draw(); } else if ('leaf' in d) { leafAt++; draw(); }
  else if ('bet' in d) { wager = { run: now.bout.run, k: +d.bet }; send({ g: 'bout', k: 'bet', i: +d.bet }); draw(); }
  else if ('pick' in d) { picked = +d.pick; draw(); } else if ('vote' in d) { if (picked !== null) { send({ g: 'vote', i: picked }); b.disabled = true; } }
  else if ('aim' in d) send({ g: 'aim', i: +d.aim }); else if ('throw' in d) { send({ g: 'throw' }); b.disabled = true; } else if ('blow' in d) blow();
  // One press, one move: tapping the same button again waits until the TV has answered
  else if ('k' in d) { const what = `${d.k} ${d.i}`; if (what === pressed && pressedAt && performance.now() - pressedAt < 1200) return; pressed = what; pressedAt = performance.now(); send({ g: 'do', k: d.k, i: d.i }); }
});
document.addEventListener('input', (e) => { if (e.target.id === 'name') { me.name = e.target.value; store(); } if (e.target.id === 'code') { e.target.value = e.target.value.toUpperCase(); typed = e.target.value; } });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && page === 'join') { e.preventDefault(); join(); } });
if (!typed && me.room) typed = me.room;
draw(); rejoin();
// Sound, and on iPhones the shake sensor, need one touch first. Any touch will do
addEventListener('click', () => { if (page !== 'in') return; wake(); awake(); if (canAsk && !motionSeen && !refused) askMotion(); }, { once: true });
