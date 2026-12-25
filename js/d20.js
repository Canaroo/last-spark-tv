// The showdown's 20-sided die: a paper icosahedron drawn on a canvas. It turns the way it was flicked and always settles
// with the right number facing out, because the number is picked before it moves.
import { plan } from './cube.js';
const G = (1 + Math.sqrt(5)) / 2, sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const V = [[-1, G, 0], [1, G, 0], [-1, -G, 0], [1, -G, 0], [0, -1, G], [0, 1, G], [0, -1, -G], [0, 1, -G], [G, 0, -1], [G, 0, 1], [-G, 0, -1], [-G, 0, 1]].map(unit);
const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
const MID = F.map((f) => f.map((i) => V[i]).reduce((a, v) => a.map((x, k) => x + v[k] / 3), [0, 0, 0]));
// Opposite sides add up to 21, like a real one
const NUM = (() => { const n = Array(20).fill(0), order = [20, 2, 14, 8, 17, 5, 12, 11, 18, 6]; for (const a of order) { const i = n.indexOf(0), j = MID.findIndex((m) => dot(m, MID[i]) < -0.6); n[i] = a; n[j] = 21 - a; } return n; })();
export const sides = () => [...NUM];
// Turns are quaternions: [w, x, y, z]
const mul = ([a, b, c, d], [e, f, g, h]) => [a * e - b * f - c * g - d * h, a * f + b * e + c * h - d * g, a * g - b * h + c * e + d * f, a * h + b * g - c * f + d * e];
const about = ([x, y, z], deg) => { const r = deg * Math.PI / 360, s = Math.sin(r); return [Math.cos(r), x * s, y * s, z * s]; };
const spun = (q, v) => mul(mul(q, [0, ...v]), [q[0], -q[1], -q[2], -q[3]]).slice(1);
const mix = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const e = d < 0 ? b.map((v) => -v) : b; d = Math.min(1, Math.abs(d)); const w = Math.acos(d); if (w < 0.001) return e; return a.map((v, i) => (v * Math.sin((1 - t) * w) + e[i] * Math.sin(t * w)) / Math.sin(w)); };
// The turn that brings one side to the front with its number upright
const front = (k) => {
  const n = unit(MID[k]), ax = cross(n, [0, 0, 1]), l = Math.hypot(...ax), q = l < 1e-6 ? (n[2] > 0 ? [1, 0, 0, 0] : [0, 1, 0, 0]) : about(ax.map((v) => v / l), Math.acos(Math.max(-1, Math.min(1, n[2]))) * 180 / Math.PI);
  const up = spun(q, sub(V[F[k][0]], MID[k])); return mul(about([0, 0, 1], 90 - Math.atan2(up[1], up[0]) * 180 / Math.PI), q);
};
const LIGHT = unit([-0.4, 0.62, 0.72]);

export function createD20(canvas) {
  const c = canvas.getContext('2d'), grain = new Image(); let q = mul(about([1, 0, 0], 18), mul(about([0, 1, 0], -22), front(NUM.indexOf(20)))), base = q, size = 0, won = 0;
  grain.onload = () => draw(); grain.src = 'art/grain.webp';
  function draw() {
    const w = canvas.clientWidth, dpr = Math.min(2, window.devicePixelRatio || 1); if (!w) return;
    if (size !== w * dpr) { size = w * dpr; canvas.width = canvas.height = size; }
    const r = size * 0.44, at = (v) => [size / 2 + v[0] * r, size / 2 - v[1] * r], p = V.map((v) => spun(q, v)); c.clearRect(0, 0, size, size); c.lineJoin = 'round';
    const seen = F.map((f, k) => ({ k, f, n: unit(spun(q, MID[k])) })).filter((x) => x.n[2] > 0.02), path = (f) => { c.beginPath(); f.forEach((i, j) => c[j ? 'lineTo' : 'moveTo'](...at(p[i]))); c.closePath(); };
    // Ink first, fat, so it shows as the outline
    c.strokeStyle = c.fillStyle = '#2b2030'; c.lineWidth = size * 0.034; for (const { f } of seen) { path(f); c.stroke(); }
    for (const { k, f, n } of seen) {
      const lit = Math.max(0, dot(n, LIGHT)), hit = won && NUM[k] === won, m = spun(q, MID[k]), a = p[f[0]], b = p[f[1]], d = p[f[2]];
      path(f); c.fillStyle = hit ? '#fff3c4' : `hsl(${40 - 8 * (1 - lit)} ${88 - 12 * (1 - lit)}% ${38 + 26 * lit}%)`; c.fill();
      c.save(); path(f); c.clip();
      // Paper grain and the number lie flat on their side, however it's turned
      const up = [(a[0] - m[0]), (a[1] - m[1])], across = [(d[0] - b[0]) / 2, (d[1] - b[1]) / 2], flip = across[0] * up[1] - across[1] * up[0] < 0 ? -1 : 1, U = 0.607, W = 0.5257;
      c.setTransform(flip * across[0] / W * r / 100, -flip * across[1] / W * r / 100, -up[0] / U * r / 100, up[1] / U * r / 100, ...at(m));
      if (grain.naturalWidth) { c.globalAlpha = 0.5; c.globalCompositeOperation = 'multiply'; c.drawImage(grain, -90 - k * 7, -90 - k * 5, 260, 260); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      if (n[2] > 0.16) { c.fillStyle = '#1d1426'; c.font = '900 42px Grandstander, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(NUM[k], 0, 5); if (NUM[k] === 6 || NUM[k] === 9) c.fillRect(-10, 23, 20, 4); }
      c.restore(); path(f); c.strokeStyle = '#2b2030'; c.lineWidth = size * 0.011; c.stroke();
    }
  }
  const axis = ([dx, dy]) => { const d = Math.hypot(dx, dy) || 1; return [dy / d, dx / d, 0]; };
  return {
    draw, show(n) { won = n; q = base = front(NUM.indexOf(n)); draw(); },
    drag(dir, deg) { won = 0; q = deg ? mul(about(axis(dir), deg), base) : base; draw(); },
    // Resolves false if the die went away before it landed
    spin({ dir, deg = 0, speed = 1, to, quick = false, clack = () => {} }) {
      if (quick) { this.show(to); return Promise.resolve(true); }
      const { power, turns, ms } = plan(speed, true), from = base, goal = front(NUM.indexOf(to)), ax = axis(dir), end = turns * 360; let start = null, tick = 0; won = 0;
      return new Promise((done) => {
        const step = (now) => {
          if (!canvas.isConnected) { done(false); return; }
          start ??= now; const t = Math.min(1, (now - start) / ms), e = 1 - (1 - t) ** 3.2, at = deg + (end - deg) * e, hop = Math.sin(Math.min(1, t * 1.15) * Math.PI);
          q = mul(about(ax, at), mix(from, goal, Math.min(1, e * 1.25))); canvas.style.transform = `translateY(${-(6 + 20 * power) * hop}%) scale(${1 + (0.05 + 0.2 * power) * hop})`;
          if (Math.floor(at / 72) > tick) { tick = Math.floor(at / 72); clack(1 - t); }
          if (t < 1) { draw(); requestAnimationFrame(step); return; }
          canvas.style.transform = ''; q = base = goal; won = to; draw(); done(true);
        };
        requestAnimationFrame(step);
      });
    },
  };
}
