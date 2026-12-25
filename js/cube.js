// A cube you flick. It turns the way it was swiped, always lands square, and the front face changes while it's out of sight,
// so how hard it was flicked can't change what it lands on.
const SIDES = [['', [0, 0, 1]], ['rotateY(180deg)', [0, 0, -1]], ['rotateY(90deg)', [1, 0, 0]], ['rotateY(-90deg)', [-1, 0, 0]], ['rotateX(90deg)', [0, -1, 0]], ['rotateX(-90deg)', [0, 1, 0]]];
export const cube = (front, others) => `<div class="cube3"><div class="rest"><div class="turn">${SIDES.map(([t], i) => `<div class="side" style="transform:${t} translateZ(calc(var(--c)/2))"><div class="print">${i ? others[(i - 1) % others.length] : front}</div><i></i></div>`).join('')}</div></div></div>`;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// Swiping right turns the front to the right, swiping up turns it up and away.
const axis = ([dx, dy]) => { const d = Math.hypot(dx, dy) || 1; return [-dy / d, dx / d]; };
// Where a direction points after turning `deg` around an axis lying flat on the screen
function turned([x, y, z], [ax, ay], deg) {
  const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), k = (ax * x + ay * y) * (1 - c);
  return [x * c + ay * z * s + ax * k, y * c - ax * z * s + ay * k, z * c + (ax * y - ay * x) * s];
}
const LIGHT = [-0.35, -0.62, 0.7];
export function pose(el, dir, deg) {
  const a = axis(dir); el.querySelector('.turn').style.transform = deg % 360 ? `rotate3d(${a[0]},${a[1]},0,${deg}deg)` : 'none';
  el.querySelectorAll('.side').forEach((f, i) => { const n = turned(SIDES[i][1], a, deg), lit = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]; f.lastElementChild.style.opacity = clamp(0.5 - lit * 0.75, 0, 0.62).toFixed(2); });
}
// How a flick plays out: gentle is one slow turn, a hard one is seven and a leap. `last` keeps everyone waiting longer.
export function plan(speed, last = false) {
  const power = clamp((speed - 0.2) / 2.8, 0, 1);   // finger speed, in pixels a millisecond
  return { power, turns: 1 + Math.round(power * 6) + (last ? 1 : 0), ms: (1000 + 1300 * power) * (last ? 1.3 : 1) };
}
// Spins from `deg` (how far a finger already dragged it) and settles once `front` is showing. Resolves false if the cube goes away.
export function spinCube(el, { dir, deg = 0, speed = 1, last = false, front, clack = () => {} }) {
  const { power, turns, ms } = plan(speed, last), print = el.querySelector('.print'), end = turns * 360; let start = null, swapped = false, quarter = 0;
  return new Promise((done) => {
    const step = (now) => {
      if (!el.isConnected) { done(false); return; }
      start ??= now; const p = Math.min(1, (now - start) / ms), e = 1 - (1 - p) ** (last ? 3.4 : 2.7), at = deg + (end - deg) * e, hop = Math.sin(Math.min(1, p * 1.15) * Math.PI);
      if (!swapped && (at > 90 || p === 1)) { swapped = true; print.innerHTML = front; }
      pose(el, dir, at); el.style.transform = `translateY(${-(8 + 26 * power) * hop}%) scale(${1 + (0.06 + 0.3 * power) * hop})`;
      if (Math.floor(at / 90) > quarter) { quarter = Math.floor(at / 90); clack(1 - p); }
      if (p < 1) { requestAnimationFrame(step); return; }
      el.style.transform = ''; done(true);
    };
    requestAnimationFrame(step);
  });
}
// Follows a finger anywhere on the screen and reports how it let go.
export function flicker({ drag, flick, drop }) {
  let from = null, trail = [];
  return {
    down(x, y, t) { from = [x, y]; trail = [[x, y, t]]; },
    move(x, y, t) { if (!from) return; trail.push([x, y, t]); trail = trail.filter((q) => t - q[2] < 90); drag([x - from[0], y - from[1]], Math.hypot(x - from[0], y - from[1])); },
    up(x, y, t) {
      if (!from) return; const d = [x - from[0], y - from[1]], far = Math.hypot(...d), old = trail.find((q) => t - q[2] < 90) || [x, y, t - 90]; from = null;
      if (far < 24) { drop(); return; }
      flick(d, far, Math.hypot(x - old[0], y - old[1]) / Math.max(16, t - old[2]));
    },
    cancel() { if (from) { from = null; drop(); } },
    get held() { return !!from; },
  };
}
