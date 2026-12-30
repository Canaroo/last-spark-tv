// What happens inside each duel: pure logic shared by the TV, the phones and the tests. No DOM, no clocks of its own.
// Flap has to come out the same on every device, so it sticks to + - * / and whole-number randomness.
export function dice(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const shuffle = (list, rng) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---- Flap or Flop. The course is 100 high; time is counted in ticks, 60 a second. ----
export const FLAP = { SPEED: 0.46, GAP: 64, FIRST: 88, R: 4.6, HALF: 6, HOVER: 45, G: 0.052, UP: -1.16, FLOOR: 96 };
export function course(seed, easy = false) {
  const rng = dice(seed), gates = []; let y = 50;
  return (k) => { while (gates.length <= k) { const i = gates.length, gap = easy ? 44 : i < 11 ? 42 - 1.8 * i : Math.max(9, 24 - 1.3 * (i - 10)), step = (rng() * 2 - 1) * 26; y = Math.max(30, Math.min(70, y + step)); gates.push({ x: FLAP.FIRST + i * FLAP.GAP, y, gap }); } return gates[k]; };
}
export const bird = () => ({ t: 0, y: 50, v: 0, dead: false, gates: 0 });
export function fly(b, flap, gate) {
  if (b.dead) return b; const t = b.t + 1; let { v, y, gates } = b;
  if (flap) v = FLAP.UP; else if (t > FLAP.HOVER || v) v += FLAP.G; y += v; if (y < FLAP.R) { y = FLAP.R; v = 0; }
  const x = t * FLAP.SPEED, k = Math.max(0, Math.floor((x - FLAP.FIRST + FLAP.GAP / 2) / FLAP.GAP)), g = gate(k), off = Math.abs(x - g.x); let dead = y > FLAP.FLOOR - FLAP.R;
  if (off < FLAP.HALF + FLAP.R * 0.8 && Math.abs(y - g.y) > g.gap / 2 - FLAP.R) dead = true;
  if (!dead && x > g.x + FLAP.HALF && gates === k) gates++;
  return { t, y, v, dead, gates };
}

// ---- Snip! Four wires: two explode, one stops the bomb, one does nothing. ----
export const WIRES = ['Red', 'Blue', 'Yellow', 'Green'], SNIP_SECS = 10;
// Each player is told one wire that explodes, never the same one, which makes going first exactly fair
export function bomb(rng) { const wires = shuffle(['boom', 'boom', 'stop', 'dud'], rng), bad = shuffle(wires.map((w, i) => (w === 'boom' ? i : -1)).filter((i) => i >= 0), rng); return { wires, clue: bad, cut: [], turn: rng() < 0.5 ? 0 : 1, winner: null }; }
export function snip(b, i) {
  if (b.winner !== null || b.cut.includes(i) || !b.wires[i]) return b; const kind = b.wires[i], me = b.turn;
  return { ...b, cut: [...b.cut, i], turn: 1 - me, winner: kind === 'boom' ? 1 - me : kind === 'stop' ? me : null };
}
// Out of time: a sweaty hand cuts anything but the one they know about
export const slip = (b, rng) => { const free = b.wires.map((_, i) => i).filter((i) => !b.cut.includes(i) && i !== b.clue[b.turn]); return free[Math.floor(rng() * free.length)]; };

// ---- Trapdoor ----
export const TRAP_SECS = 5, FALLS = { 9: 3, 6: 3, 3: 2 }, CRACKS = [1, 3, 8];   // how likely a tile is to break, by its cracks
export function floor(tiles, rng) {
  const n = tiles.length, k = n / 3, mix = shuffle([...Array(k).fill(0), ...Array(k).fill(1), ...Array(k).fill(2)], rng), cracks = {}; tiles.forEach((t, i) => { cracks[t] = mix[i]; });
  const left = [...tiles], falls = []; while (falls.length < FALLS[n]) { const sum = left.reduce((a, t) => a + CRACKS[cracks[t]], 0); let r = rng() * sum, i = 0; while ((r -= CRACKS[cracks[left[i]]]) >= 0 && i < left.length - 1) i++; falls.push(...left.splice(i, 1)); }
  return { tiles, cracks, falls: shuffle(falls, rng), on: [null, null] };
}
export const trapdoors = (rng) => floor([0, 1, 2, 3, 4, 5, 6, 7, 8], rng);
// First come, first served, and no changing your mind
export function stand(f, side, t) { if (f.on[side] !== null || !f.tiles.includes(t) || f.on.includes(t)) return f; const on = [...f.on]; on[side] = t; return { ...f, on }; }
export function seatRest(f, rng) { let g = f; for (const side of rng() < 0.5 ? [0, 1] : [1, 0]) if (g.on[side] === null) { const free = g.tiles.filter((t) => !g.on.includes(t)); g = stand(g, side, free[Math.floor(rng() * free.length)]); } return g; }
// Whoever goes through first loses. Null if both are still standing.
export const dropped = (f) => { for (const t of f.falls) { const k = f.on.indexOf(t); if (k >= 0) return k; } return null; };
export const nextFloor = (f, rng) => floor(f.tiles.filter((t) => !f.falls.includes(t)), rng);

// ---- Marshmallow Shove. The table is 100 wide and 200 long; throws start at y = 12 and the middle of the rings is at 150. ----
export const TABLE = { W: 100, L: 196, R: 6.4, START: 12, X: 50, Y: 150, RINGS: [9, 20, 33], THROWS: 3, SECS: 20 };
const DRAG = 0.985;
export function throwOne(all, side, aim, power, rng) {
  const a = Math.max(-1, Math.min(1, +aim || 0)) * 0.34, p = Math.max(0.12, Math.min(1, +power || 0)), v = (0.55 + p * 1.7) * (1 + (rng() - 0.5) * 0.03), turn = a + (rng() - 0.5) * 0.02;
  return [...all, { side, x: 50, y: TABLE.START, vx: Math.sin(turn) * v, vy: Math.cos(turn) * v, h: 0, vh: 0.35 + p * 0.45, r: 0, off: false }];
}
// One 60th of a second. Returns how hard the hardest knock was, for the noise.
export function slide(all, rng) {
  let knock = 0; const D = TABLE.R * 2;
  for (const m of all) {
    if (m.off) continue; m.x += m.vx; m.y += m.vy; const fast = Math.hypot(m.vx, m.vy); m.r += fast * 2.2 * (m.vx < 0 ? -1 : 1);
    m.vh -= 0.045; m.h += m.vh; if (m.h < 0) { m.h = 0; m.vh = m.vh < -0.16 ? -m.vh * 0.5 : 0; if (m.vh > 0.1 && fast > 0.4) { knock = Math.max(knock, m.vh); m.vx += (rng() - 0.5) * 0.07; } }   // every bounce goes its own way a little
    const drag = m.h > 0.4 ? 0.996 : DRAG; m.vx *= drag; m.vy *= drag; if (fast < 0.035 && !m.h) { m.vx = m.vy = 0; }
    if (m.x < TABLE.R || m.x > TABLE.W - TABLE.R) { m.x = Math.max(TABLE.R, Math.min(TABLE.W - TABLE.R, m.x)); m.vx *= -0.75; knock = Math.max(knock, fast * 0.5); }
    if (m.y > TABLE.L) { m.off = true; m.vx = m.vy = 0; } else if (m.y < TABLE.R) { m.y = TABLE.R; m.vy = Math.abs(m.vy) * 0.6; }
  }
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j]; if (a.off || b.off) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01; if (d >= D || Math.abs(a.h - b.h) > 9) continue;
    const nx = dx / d, ny = dy / d, push = (D - d) / 2; a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
    const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (rel <= 0) continue; const k = rel * 0.92; a.vx -= k * nx; a.vy -= k * ny; b.vx += k * nx; b.vy += k * ny; knock = Math.max(knock, rel); if (rel > 0.3) { a.vh = Math.max(a.vh, rel * 0.25); b.vh = Math.max(b.vh, rel * 0.4); }
  }
  return knock;
}
export const resting = (all) => all.every((m) => m.off || (!m.vx && !m.vy && !m.h));
export const far = (m) => Math.hypot(m.x - TABLE.X, m.y - TABLE.Y);
export const worthOf = (m) => { if (m.off) return 0; const d = far(m), k = TABLE.RINGS.findIndex((r) => d <= r); return k < 0 ? 0 : 3 - k; };
export const tally = (all) => [0, 1].map((side) => all.filter((m) => m.side === side).reduce((a, m) => a + worthOf(m), 0));
// Most points; if level, whoever is closest to the middle; null if nobody is on the table
export function best(all) { const [a, b] = tally(all); if (a !== b) return a > b ? 0 : 1; const on = all.filter((m) => !m.off).sort((p, q) => far(p) - far(q)); return on.length && (on.length < 2 || far(on[0]) !== far(on[1])) ? on[0].side : null; }

// ---- Golden Brown: the same secret moment for both, somewhere between 4 and 13 seconds ----
export const burnsAt = (rng) => Math.round(4000 + 9000 * (rng() + rng()) / 2);
// `held` in ms. The longest that isn't burnt; null when both burned, or dead level
export function toasted(held, burn) { const ok = held.map((h) => h < burn); if (!ok[0] && !ok[1]) return null; if (ok[0] !== ok[1]) return ok[0] ? 0 : 1; return held[0] === held[1] ? null : held[0] > held[1] ? 0 : 1; }
export const SHADES = [[0, 'Raw'], [2200, 'Warm'], [4200, 'Golden'], [6500, 'Brown'], [9000, 'Very brown'], [11000, 'Suspicious']];
export const shade = (ms) => SHADES.filter(([t]) => ms >= t).at(-1)[1];

// ---- Draw! ----
export const FAKES = ['NOT YET', 'COW', 'NOPE', 'NO', 'KNOW', 'SNOW', 'MEOW', 'NOWHERE', 'WAIT', 'NOTHING', 'OWL', 'NEW'], TOO_SLOW = 3000;
// A run of words, [what it says, when in ms], always ending in NOW
export function words(rng) { const n = Math.floor(rng() * 4), list = shuffle(FAKES, rng).slice(0, n); let t = 1300 + rng() * 1600; const out = list.map((w) => { const x = [w, Math.round(t)]; t += 900 + rng() * 1300; return x; }); return [...out, ['NOW', Math.round(t)]]; }
// Each phone times its own player against its own screen: ms after NOW, or -1 for too early. Null means go again.
export function quicker([a, b]) { if (a < 0 && b < 0) return null; if (a < 0) return 1; if (b < 0) return 0; if (a === b) return null; return a < b ? 0 : 1; }
