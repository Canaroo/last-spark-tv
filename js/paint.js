// Draws the two duels that move: the course for Flap or Flop (on the TV and on the phones) and the table for Marshmallow Shove.
import { ANIMALS } from './art.js';
import { FLAP, TABLE } from './games.js';
const kept = new Map(), pic = (n) => { const src = n.includes(':') ? n : `art/${n}.webp`; let i = kept.get(src); if (!i) { i = new Image(); i.src = src; kept.set(src, i); } return i.complete && i.naturalWidth ? i : null; };
export const ready = (looks) => { for (const n of ['post', 'wing', 'mallow-pink', 'mallow-mint', 'fire', 'tex']) pic(n); looks.forEach((l) => face(null, l, 'happy')); };
function face(g, look, mood, x, y, w) {
  const parts = typeof look === 'number' ? [`${ANIMALS[look][0]}-${mood}`] : [look.src, ...(look.eyes ? [`eyes-${mood}`] : [])];
  for (const p of parts) { const i = pic(p); if (i && g) g.drawImage(i, x - w / 2, y - w / 2, w, w); }
}
export const INK = '#1d1426', SIDES = ['#f7a3b6', '#a9e3c8'];
// Fits a canvas to its box, sharp but never bigger than a slow TV can fill 60 times a second
export function fitted(c, most = 1280) { const r = c.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, most / Math.max(1, r.width)), w = Math.max(1, Math.round(c.clientWidth * k)), h = Math.max(1, Math.round(c.clientHeight * k)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return [c.getContext('2d'), w, h]; }

// One view of the course. `cam` is how far along it we are (in ticks), `at` where on the screen the birds sit (0 to 1).
export function drawCourse(g, x0, w, h, gate, cam, birds, at = 0.28) {
  const k = h / 100, left = cam * FLAP.SPEED - (at * w) / k; g.save(); g.beginPath(); g.rect(x0, 0, w, h); g.clip(); g.translate(x0, 0);
  g.fillStyle = '#3f6f8f'; g.fillRect(0, 0, w, h);
  // Two rows of paper hills, drifting slower than the logs
  for (const [c, speed, base, tall, wide] of [['#355f7d', 0.25, 78, 22, 66], ['#2c4f69', 0.5, 90, 20, 48]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); const off = left * speed; for (let i = Math.floor(off / wide) - 1; (i * wide - off) * k < w + wide * k; i++) { const x = (i * wide - off) * k, t = tall * (0.7 + 0.3 * ((i * 7919) % 5 + 5) % 5 / 5); g.lineTo(x, base * k); g.lineTo(x + wide * 0.5 * k, (base - t) * k); g.lineTo(x + wide * k, base * k); } g.lineTo(w, h); g.fill(); }
  const post = pic('post'), half = FLAP.HALF * 1.18;
  for (let i = Math.max(0, Math.floor((left - FLAP.FIRST) / FLAP.GAP)); ; i++) {
    const p = gate(i), x = (p.x - left) * k; if (x > w + 20 * k) break; if (x < -20 * k) continue; const top = (p.y - p.gap / 2) * k, low = (p.y + p.gap / 2) * k, W = half * 2 * k, H = W * 4;
    if (post) { g.drawImage(post, x - W / 2, low, W, Math.max(H, 100 * k)); g.save(); g.translate(0, top); g.scale(1, -1); g.drawImage(post, x - W / 2, 0, W, Math.max(H, 100 * k)); g.restore(); } else { g.fillStyle = '#5a3a2c'; g.fillRect(x - W / 2, 0, W, top); g.fillRect(x - W / 2, low, W, h); }
  }
  g.fillStyle = '#6d4a3c'; g.fillRect(0, FLAP.FLOOR * k, w, h); g.fillStyle = INK; g.fillRect(0, FLAP.FLOOR * k - Math.max(2, 0.6 * k), w, Math.max(2, 0.6 * k));
  for (const { b, look, name, side } of birds) {
    const x = (b.t * FLAP.SPEED - left) * k, y = b.y * k, S = FLAP.R * 3.1 * k; if (x < -S) continue; g.save(); g.translate(x, y); g.rotate(b.dead ? 2.4 : Math.max(-0.5, Math.min(0.9, b.v * 0.38)));
    const wing = pic('wing'), beat = b.dead ? 1 : b.v < -0.3 ? -0.8 + (b.t % 8) * 0.12 : 0.15; if (wing) for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.rotate(-beat * 0.7); g.drawImage(wing, -S * 1.02, -S * 0.32, S * 0.78, S * 0.58); g.restore(); }
    face(g, look, b.dead ? 'out' : b.v > 0.9 ? 'worried' : 'happy', 0, 0, S); g.restore();
    if (name) { const f = Math.max(14, 5.4 * k); g.font = `800 ${f}px Grandstander,sans-serif`; g.textAlign = 'center'; const tw = g.measureText(name).width + f * 0.9, ty = y + (side ? S * 0.62 : -S * 0.62 - f * 1.35); g.fillStyle = SIDES[side]; g.strokeStyle = INK; g.lineWidth = Math.max(2, f * 0.13); g.beginPath(); g.roundRect(x - tw / 2, ty, tw, f * 1.35, f * 0.4); g.fill(); g.stroke(); g.fillStyle = INK; g.fillText(name, x, ty + f); }
  }
  g.restore();
}

// The table, seen from the throwing end. Things further away are smaller, so up on the phone is up here too.
export function drawTable(g, w, h, all, looks, held, tick) {
  g.clearRect(0, 0, w, h); const D = 0.7, last = 1 / (1 + D), H = h * 0.8, U = Math.min(w * 0.0072, h * 0.0116), cx = w / 2, floor = h * 0.98;
  const at = (x, y, z = 0) => { const s = 1 / (1 + D * y / 200); return [cx + (x - 50) * s * U, floor - H * (1 - s) / (1 - last) - z * s * U, s * U]; };
  const poly = (pts, fill, line = 0) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); } };
  const ring = (r, fill) => poly(Array.from({ length: 40 }, (_, i) => { const a = i / 20 * Math.PI, y = TABLE.Y + Math.sin(a) * r; return at(TABLE.X + Math.cos(a) * r, y); }), fill, Math.max(2, h * 0.004));
  const fire = pic('fire'), fw = 62 * U * last; if (fire) for (const dx of [-28, 0, 28]) { const [x, y] = at(50 + dx, 200); g.drawImage(fire, (Math.floor(tick / 9 + dx) % 3 + 3) % 3 * 400, 0, 400, 400, x - fw / 2, y - fw * 0.86, fw, fw); }
  poly([at(-3, 0), at(103, 0), at(103, 200), at(-3, 200)], '#a87a48', Math.max(3, h * 0.007)); poly([at(0, 0), at(100, 0), at(100, 199), at(0, 199)], '#e9cf9f');
  for (const x of [25, 50, 75]) { g.strokeStyle = '#d9ba83'; g.lineWidth = 2; g.beginPath(); g.moveTo(...at(x, 0).slice(0, 2)); g.lineTo(...at(x, 199).slice(0, 2)); g.stroke(); }
  ring(TABLE.RINGS[2], '#5a93d3'); ring(TABLE.RINGS[1], '#fffaf0'); ring(TABLE.RINGS[0], '#ffc93c');
  g.fillStyle = INK; g.textAlign = 'center'; for (const [n, r] of [[3, 0], [2, 14.5], [1, 26.5]]) { const [x, y, s] = at(50 + r, 150), f = Math.max(12, 10 * s); g.font = `900 ${f}px Londrina,Impact,sans-serif`; g.fillText(n, x, y + f * 0.36); }
  const one = (m, z = m.h) => { const [x, y] = at(m.x, m.y), [, up, s] = at(m.x, m.y, z), S = TABLE.R * 2.45 * s, flat = z ? 1 : 1 - Math.min(0.12, Math.hypot(m.vx || 0, m.vy || 0) * 0.05); g.fillStyle = '#1d142644'; g.beginPath(); g.ellipse(x, y + S * 0.08, S * 0.5, S * 0.2, 0, 0, 7); g.fill(); const i = pic(m.side ? 'mallow-mint' : 'mallow-pink'); g.save(); g.translate(x, up + S * 0.2); g.scale(2 - flat, flat); g.rotate(Math.sin((m.r || 0) * 0.06) * 0.22); if (i) g.drawImage(i, -S / 2, -S * 0.95, S, S); face(g, looks[m.side], 'happy', 0, -S * 0.36, S * 0.6); g.restore(); };
  for (const m of [...all].filter((x) => !x.off).sort((a, b) => b.y - a.y)) one(m);
  if (held) for (const { side, aim = 0, power = 0, x = 50 } of held) {
    if (power > 0.05) { const a = aim * 0.34, far = 20 + power * 70; g.strokeStyle = INK; g.lineCap = 'round'; for (const [c, l] of [[INK, 9], [SIDES[side], 5]]) { g.strokeStyle = c; g.lineWidth = l * h / 620; g.setLineDash([h * 0.02, h * 0.024]); g.beginPath(); g.moveTo(...at(x, 18).slice(0, 2)); g.lineTo(...at(x + Math.sin(a) * far, 18 + Math.cos(a) * far).slice(0, 2)); g.stroke(); } g.setLineDash([]); }
    one({ side, x: x - aim * power * 5, y: TABLE.START - power * 7, vx: 0, vy: 0, h: 0, r: 0 });
  }
}
