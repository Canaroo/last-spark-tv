// Which way a finger went: 'left', 'right', 'fire' (up, where the fire is), or null for too short or downwards.
// `open` lists the ways that still have sparks to send. Neighbors sit up and to the side, so a slanted swipe
// counts for whichever open way is nearest, but a clean swipe the wrong way stays wrong.
export const SWIPE = 44;
const IDEAL = { right: 0, fire: 90, left: 180 };
export function swipeWay(dx, dy, open = [], far = SWIPE) {
  if (Math.hypot(dx, dy) < far) return null;
  const a = Math.atan2(-dy, dx) * 180 / Math.PI, near = (ways) => ways.map((w) => [Math.abs(a < -90 ? a + 360 - IDEAL[w] : a - IDEAL[w]), w]).sort((p, q) => p[0] - q[0])[0];
  const [off, way] = near(['left', 'fire', 'right']), best = near(open.length ? open : ['left']);
  if (off > 45) return null;
  return open.includes(way) || !open.length || best[0] > 78 ? way : best[1];
}
