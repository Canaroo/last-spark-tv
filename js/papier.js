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
export function sculpt(flat, dist, tex, out, n = SIZE) {
  const h = new Float32Array(n * n), R = n * 0.26, P = n * 0.13;
  const soft = new Float32Array(n * n);   // blurred brightness: paint and faces stand out a little
  for (let y = 2; y < n - 2; y++) for (let x = 2; x < n - 2; x++) {
    let v = 0; for (let j = -2; j <= 2; j += 2) for (let i = -2; i <= 2; i += 2) { const k = ((y + j) * n + x + i) * 4; v += flat[k] + flat[k + 1] + flat[k + 2]; }
    soft[y * n + x] = v / 6885;
  }
  for (let i = 0; i < n * n; i++) { const q = 1 - Math.min(1, dist[i] / R); h[i] = P * Math.sqrt(1 - q * q) + soft[i] * 7; }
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

// Fewer, richer colours, so a photo looks painted.
export function posterize(px, levels = 7) {
  for (let i = 0; i < px.length; i += 4) {
    const g = px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11, q = Math.round(g / 255 * levels) / levels * 255, k = (q * 0.75 + g * 0.25) / Math.max(1, g);
    for (let c = 0; c < 3; c++) px[i + c] = Math.max(0, Math.min(255, (g + (px[i + c] - g) * 1.45) * k * 1.06 + 6));
  }
  return px;
}
