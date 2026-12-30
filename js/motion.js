// Turns raw accelerometer readings (gravity included) into jolts, a finished shake, and tilts.
// No browser APIs here, so it can be tested with made-up readings.
// How hard a swing must be (m/s2, on top of gravity), how many it takes, and how long they must go on (ms)
const HARD = 8, SWINGS = 4, LASTS = 300, CALM = 330;   // CALM is how long a hand must be still for the shake to be over
// Nobody shakes forever: after LONG comes 3, 2, 1, a second apart, and then it counts as done
const LONG = 8000;
export function createMotion({ onJolt = () => {}, onShake = () => {}, onTilt = () => {}, onCount = () => {}, onReady = () => {} } = {}) {
  let mode = 'off', g = null, base = null, armedAt = 0, swings = 0, began = 0, last = -1e9, way = null, count = 4, restless = -1e9;
  // Any countdown is over: 0 means time ran out, null means they stopped or the game moved on
  const quit = (n) => { if (count < 4) { count = 4; onCount(n); } };
  return {
    get mode() { return mode; },
    // 'shake' listens for a shake, 'tilt' for a tip left, right or away, 'off' ignores everything.
    arm(m) { quit(null); mode = m; armedAt = null; base = null; swings = 0; way = null; last = -1e9; },
    feed(x, y, z, t) {
      if (!g) g = { x, y, z };
      g.x += (x - g.x) * 0.12; g.y += (y - g.y) * 0.12; g.z += (z - g.z) * 0.12;
      if (armedAt === null) armedAt = t;
      const a = [x - g.x, y - g.y, z - g.z], force = Math.hypot(...a);
      if (force > 5) restless = t;
      if (mode === 'shake') {
        // A shake is a deliberate back and forth: hard swings that keep reversing, for at least half a second.
        // Lifting, turning, passing or bumping the phone pushes it one way, or slowly, so it never adds up.
        if (swings && t - last > CALM) { if (swings >= SWINGS && last - began >= LASTS) { mode = 'off'; quit(null); onShake(); return; } quit(null); swings = 0; way = null; }
        if (force > HARD && (!way || (a[0] * way[0] + a[1] * way[1] + a[2] * way[2]) / force / Math.hypot(...way) < -0.5)) {
          if (!swings) began = t;
          swings++; way = a; last = t;
          if (swings === SWINGS) onReady();   // that's plenty: stopping now rolls
          if (swings > 1) onJolt(force);   // the first moves might be nothing, so the dice stay still
        }
        const due = swings >= SWINGS ? 3 - Math.floor((t - began - LONG) / 1000) : 4;
        if (due < count) { if (due > 0) onCount(count = due); else { mode = 'off'; quit(0); onShake(); return; } }
      } else if (mode === 'tilt' && t - armedAt > 350) {
        if (!base && t - restless < 300) return;   // still shaking after time ran out: wait for a steady hand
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
