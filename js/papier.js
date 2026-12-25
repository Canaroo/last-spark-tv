// Turns a flat drawing or photo into papier-mache, on the phone. The same lighting as tools/paper.py,
// using slopes and newsprint worked out ahead of time (art/tex.webp).
export const SIZE = 400;

// How far each pixel is from the outside of the shape (two sweeps, close enough for a dome).
export function distances(alpha, n = SIZE) {
  const d = new Float32Array(n * n), D = Math.SQRT2;
  for (let i = 0; i < n * n; i++) d[i] = alpha[i] > 127 ? 1e6 : 0;
  const at = (x, y) => (x < 0 || y < 0 || x >= n || y >= n ? 0 : d[y * n + x]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; if (d[i]) d[i] = Math.min(d[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + D, at(x + 1, y - 1) + D); }
  for (let y = n - 1; y >= 0; y--) for (let x = n - 1; x >= 0; x--) { const i = y * n + x; if (d[i]) d[i] = Math.min(d[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + D, at(x - 1, y + 1) + D); }
  return d;
}

// flat and out are RGBA bytes, tex is the RGBA bytes of the double-width texture.
// `high` raises parts of it (see repaint).
export function sculpt(flat, dist, tex, out, n = SIZE, high = null) {
  const h = new Float32Array(n * n), R = n * 0.26, P = n * 0.13;
  const soft = new Float32Array(n * n);   // blurred brightness: paint and faces stand out a little
  for (let y = 2; y < n - 2; y++) for (let x = 2; x < n - 2; x++) {
    let v = 0; for (let j = -2; j <= 2; j += 2) for (let i = -2; i <= 2; i += 2) { const k = ((y + j) * n + x + i) * 4; v += flat[k] + flat[k + 1] + flat[k + 2]; }
    soft[y * n + x] = v / 6885;
  }
  for (let i = 0; i < n * n; i++) { const q = 1 - Math.min(1, dist[i] / R); h[i] = P * Math.sqrt(1 - q * q) + (high ? high[i] * 20 : soft[i] * 7); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, o = i * 4, a = (y * 2 * n + x) * 4, b = a + n * 4;
    const edge = Math.min(dist[i], dist[i] - 4 - (tex[b + 2] - 128) / 42 * 3.2);
    if (edge <= 0 || !dist[i]) { out[o + 3] = 0; continue; }
    const xl = x ? h[i - 1] : 0, xr = x < n - 1 ? h[i + 1] : 0, yu = y ? h[i - n] : 0, yd = y < n - 1 ? h[i + n] : 0;
    const gx = (xr - xl) / 2 + (tex[a] - 128) / 64, gy = (yd - yu) / 2 + (tex[a + 1] - 128) / 64;
    const lit = (gx * 0.52 + gy * 0.62 + 0.59) / Math.sqrt(gx * gx + gy * gy + 1);
    const shade = Math.max(0.3, Math.min(1.5, 0.5 + 0.85 * Math.max(0, lit)));
    const ink = tex[b] / 255, thin = tex[b + 1] / 255 * 0.42, tone = 1 + (tex[a + 2] - 128) / 128 * 0.07 - ink * 0.16, shine = Math.max(0, lit) ** 26 * 25;
    const news = 1 - 0.78 * ink;
    for (let c = 0; c < 3; c++) {
      const paper = [233, 220, 192][c] * news * 0.78 + flat[o + c] * 0.22;
      out[o + c] = Math.min(255, (flat[o + c] * tone * (1 - thin) + paper * thin) * shade * [1.03, 1, 0.95][c] + shine);
    }
    out[o + 3] = Math.min(1, edge) * 255;
  }
  return out;
}

// Finds the room behind a face: walk in from the sides and the top for as long as the colour stays much the same,
// never reaching the middle, where the face is. Returns 1 where it's room.
export function behind(px, n) {
  const room = new Float32Array(n * n), W = n + 1;
  const walk = (start, step, len) => {
    const avg = [0, 1, 2].map((c) => px[start * 4 + c]);
    for (let k = 0, i = start; k < len; k++, i += step) {
      const x = (i % n) / n - 0.5, y = Math.floor(i / n) / n - 0.53; if ((x / 0.2) ** 2 + (y / 0.3) ** 2 < 1) return;
      if (px[i * 4 + 3] < 250) { room[i] = 1; const j = i + step * 2; for (let c = 0; c < 3; c++) avg[c] = px[j * 4 + c]; continue; }   // past the edge of the picture
      let d = 0; for (let c = 0; c < 3; c++) d += (px[i * 4 + c] - avg[c]) ** 2; if (d > 1500) return;
      for (let c = 0; c < 3; c++) avg[c] += (px[i * 4 + c] - avg[c]) * 0.12; room[i] = 1;
    }
  };
  for (let y = 0; y < n; y++) { walk(y * n, 1, n / 2); walk(y * n + n - 1, -1, n / 2); }
  for (let x = 0; x < n; x++) walk(x, n, n * 0.4);
  // Most of a patch has to agree, which rounds off streaks and leaves a cut-paper edge
  const a = new Float32Array(W * W), r = Math.round(n / 40), out = new Uint8Array(n * n);
  for (let y = 0; y < n; y++) { let s = 0; for (let x = 0; x < n; x++) { s += room[y * n + x]; a[(y + 1) * W + x + 1] = a[y * W + x + 1] + s; } }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(n, x + r + 1), y1 = Math.min(n, y + r + 1); out[y * n + x] = (a[y1 * W + x1] - a[y0 * W + x1] - a[y1 * W + x0] + a[y0 * W + x0]) > (x1 - x0) * (y1 - y0) * 0.5; }
  return out;
}

// Repaints a photo by hand, more or less: wobbly outlines, a handful of mixed paints laid down in flat torn pieces,
// and dark brush lines for eyes, brows and mouths. Changes `px` (RGBA, n by n) and returns a height for each pixel,
// so every colour sits on the mask as its own layer of paper.
export function repaint(px, n, wobble = () => [0, 0], paints = 7) {
  const N = n * n, grey = new Float32Array(N), src = new Float32Array(N * 3);
  // Wobble, then stretch the light so a dim room still gives strong paint
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const [dx, dy] = wobble(x / n, y / n), sx = Math.max(0, Math.min(n - 1, Math.round(x + dx))), sy = Math.max(0, Math.min(n - 1, Math.round(y + dy))), i = y * n + x, k = (sy * n + sx) * 4;
    for (let c = 0; c < 3; c++) src[i * 3 + c] = px[k + c];
    grey[i] = px[k] * 0.3 + px[k + 1] * 0.59 + px[k + 2] * 0.11;
  }
  const W = n + 1, sum = (f) => { const a = new Float64Array(W * W); for (let y = 0; y < n; y++) { let r = 0; for (let x = 0; x < n; x++) { r += f(y * n + x); a[(y + 1) * W + x + 1] = a[y * W + x + 1] + r; } } return a; };
  const box = (a, x0, y0, x1, y1) => a[y1 * W + x1] - a[y0 * W + x1] - a[y1 * W + x0] + a[y0 * W + x0];
  const around = (a, x, y, r) => { const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(n, x + r + 1), y1 = Math.min(n, y + r + 1); return box(a, x0, y0, x1, y1) / ((x1 - x0) * (y1 - y0)); };
  // Even out light from one side, by comparing each spot with its mirror image across the face
  const raw = sum((i) => grey[i]), third = Math.round(n / 7);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, a = around(raw, x, y, third) + 8, b = around(raw, n - 1 - x, y, third) + 8, k = Math.max(0.6, Math.min(1.7, ((a + b) / 2 / a) ** 0.9));
    grey[i] *= k; for (let c = 0; c < 3; c++) src[i * 3 + c] *= k;
  }
  // Lift a dim picture a little, but leave skin the colour it is
  const sorted = Float32Array.from(grey).sort(), lo = sorted[Math.floor(N * 0.02)], hi = Math.max(lo + 50, sorted[Math.floor(N * 0.98)]), gain = (Math.min(238, hi * 1.12 + 14) - 20) / (hi - lo);
  for (let i = 0; i < N; i++) { const g = grey[i], t = Math.max(12, Math.min(248, (g - lo) * gain + 20)), k = t / Math.max(12, g); for (let c = 0; c < 3; c++) src[i * 3 + c] = Math.max(0, Math.min(255, src[i * 3 + c] * k)); grey[i] = t; }
  // Kuwahara: each spot takes the calmest neighbouring patch, which turns skin and hair into flat dabs with firm edges
  const dab = Math.max(2, Math.round(n / 46)), flat = new Float32Array(N * 3), S = [0, 1, 2].map((c) => sum((i) => src[i * 3 + c])), G = sum((i) => grey[i]), GG = sum((i) => grey[i] ** 2);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let best = 1e9;
    for (const [qx, qy] of [[-dab, -dab], [0, -dab], [-dab, 0], [0, 0]]) {
      const x0 = Math.max(0, x + qx), y0 = Math.max(0, y + qy), x1 = Math.min(n, x + qx + dab + 1), y1 = Math.min(n, y + qy + dab + 1), a = (x1 - x0) * (y1 - y0), v = box(GG, x0, y0, x1, y1) / a - (box(G, x0, y0, x1, y1) / a) ** 2;
      if (v < best) { best = v; for (let c = 0; c < 3; c++) flat[(y * n + x) * 3 + c] = box(S[c], x0, y0, x1, y1) / a; }
    }
  }
  // Mix the paints: group the middle of the picture into a few colours, spread from dark to light
  const inFace = (i) => { const x = (i % n) / n - 0.5, y = Math.floor(i / n) / n - 0.52; return x * x / 0.09 + y * y / 0.15 < 1; }, picks = []; for (let i = 0; i < N; i += 5) if (inFace(i)) picks.push(i);
  // Colour counts for more than brightness, so a cheek in shadow is still the same skin. Start from the most different spots.
  const apart = (i, m) => { const r = flat[i * 3] - m[0], g = flat[i * 3 + 1] - m[1], b = flat[i * 3 + 2] - m[2], l = r * 0.3 + g * 0.59 + b * 0.11; return l * l * 0.5 + (r - l) ** 2 * 2.2 + (g - l) ** 2 * 2.2 + (b - l) ** 2 * 2.2; };
  const spot = (i) => [flat[i * 3], flat[i * 3 + 1], flat[i * 3 + 2]]; let mix = [spot(picks[picks.length >> 1])]; const gap = new Float32Array(picks.length).fill(1e9);
  while (mix.length < paints) { let far = 0; picks.forEach((i, k) => { gap[k] = Math.min(gap[k], apart(i, mix.at(-1))); if (gap[k] > gap[far]) far = k; }); mix.push(spot(picks[far])); }
  const near = (i) => { let b = 0, d = 1e9; mix.forEach((m, k) => { const e = apart(i, m); if (e < d) { d = e; b = k; } }); return b; };
  for (let t = 0; t < 7; t++) { const a = mix.map(() => [0, 0, 0, 0]); for (const i of picks) { const k = a[near(i)]; for (let c = 0; c < 3; c++) k[c] += flat[i * 3 + c]; k[3]++; } mix = mix.map((m, k) => (a[k][3] ? [0, 1, 2].map((c) => a[k][c] / a[k][3]) : m)); }
  const light = (m) => m[0] * 0.3 + m[1] * 0.59 + m[2] * 0.11, pots = mix.map((m) => { const g = light(m); return [1.04, 1, 0.95].map((warm, c) => Math.max(22, Math.min(250, (g + (m[c] - g) * 1.45) * warm * 1.12 + 6))); });
  // Brush lines where something is darker than what surrounds it
  const mean = (x, y, r) => around(G, x, y, r);
  const fine = Math.max(1, Math.round(n / 160)), wide = Math.round(n / 15), high = new Float32Array(N);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, k = near(i), dark = mean(x, y, wide) - mean(x, y, fine), top = Math.max(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]), rich = (src[i * 3] - src[i * 3 + 1]) / (top + 1);
    const ink = Math.max(0, Math.min(1, (dark - 24) / 14)) * Math.max(0, Math.min(1, 2.6 - rich * 5));   // lips are rich red, so they stay red
    for (let c = 0; c < 3; c++) px[i * 4 + c] = pots[k][c] * (1 - ink) + [43, 29, 46][c] * ink;
    high[i] = light(mix[k]) / 255 + ink * 0.25;
  }
  return high;
}

// A brushed charcoal line just inside the edge, like the one the animal masks have (see `ink` in tools/assets.py).
export function inkEdge(px, dist, n = SIZE) {
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) / n, y = Math.floor(i / n) / n, w = n * 0.027 * (1 + 0.12 * Math.sin(x * 21 + y * 9) + 0.1 * Math.sin(y * 34 - x * 13) + 0.04 * Math.sin((x + y * 1.7) * 140));
    const k = Math.max(0, Math.min(1, w - dist[i] + 1)); if (!px[i * 4 + 3] || !k) continue;
    [43, 32, 48].forEach((v, c) => { px[i * 4 + c] = px[i * 4 + c] * (1 - k) + v * k; });
  }
  return px;
}
// How far each pixel is from the edge of what's painted, ignoring its soft shadow
export const inside = (px, n) => distances(Uint8Array.from({ length: n * n }, (_, i) => (px[i * 4 + 3] > 150 ? 255 : 0)), n);
