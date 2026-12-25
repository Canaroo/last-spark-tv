// Turns raw accelerometer readings (gravity included) into jolts, a finished shake, and tilts.
// No browser APIs here, so it can be tested with made-up readings.
export function createMotion({ onJolt = () => {}, onShake = () => {}, onTilt = () => {} } = {}) {
  let mode = 'off', g = null, base = null, armedAt = 0, jolts = 0, last = -1e9;
  return {
    // 'shake' listens for a shake, 'tilt' for a tip left, right or away, 'off' ignores everything.
    arm(m) { mode = m; armedAt = null; base = null; jolts = 0; last = -1e9; },
    feed(x, y, z, t) {
      if (!g) g = { x, y, z };
      g.x += (x - g.x) * 0.12; g.y += (y - g.y) * 0.12; g.z += (z - g.z) * 0.12;
      if (armedAt === null) armedAt = t;
      if (mode === 'shake') {
        const force = Math.hypot(x - g.x, y - g.y, z - g.z);
        if (force > 8 && t - last > 70) {
          jolts = t - last > 700 ? 1 : jolts + 1;
          last = t;
          onJolt(force);
        } else if (jolts >= 4 && t - last > 420) { mode = 'off'; onShake(); }
      } else if (mode === 'tilt' && t - armedAt > 350) {
        if (!base) { base = { ...g }; return; }
        const dx = g.x - base.x, dy = g.y - base.y;
        // Left edge down raises x; top edge down lowers y (Android signs).
        if (dx > 3.2) onTilt('left');
        else if (dx < -3.2) onTilt('right');
        else if (dy < -3) onTilt('fire');
      }
    },
  };
}
