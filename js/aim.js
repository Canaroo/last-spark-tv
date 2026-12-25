// Throwing something at a mask. It never misses: whoever is lit when the finger lifts gets it. Pure logic, no DOM.
// `from` is where the throw starts, `to` the finger, `spots` the masks as [id, x, y, radius].
export function lit([fx, fy], [px, py], spots) {
  const dx = px - fx, dy = py - fy, d = Math.hypot(dx, dy); if (d < 26) return null;
  // Right on top of someone, or as good as
  const near = spots.map(([id, x, y, r]) => [id, Math.hypot(px - x, py - y) / r]).sort((a, b) => a[1] - b[1])[0]; if (near && near[1] < 1.25) return near[0];
  // Otherwise whoever lies closest to the line of the throw
  let best = null, off = 0.62;   // about 35 degrees
  for (const [id, x, y] of spots) { const a = x - fx, b = y - fy, l = Math.hypot(a, b) || 1, ang = Math.acos(Math.max(-1, Math.min(1, (a * dx + b * dy) / l / d))), s = ang + Math.max(0, d - l) / 900; if (s < off) { off = s; best = id; } }
  return best;
}
