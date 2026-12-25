// Runs in the page: plays sounds into memory instead of a speaker, and measures them.
export const measure = async (jobs) => {
  const { createKit } = await import('/js/sound.js'), out = {}, rate = 32000, db = (v) => Math.round(200 * Math.log10(v + 1e-9)) / 10;
  for (const [key, secs, steps] of jobs) {
    const ctx = new OfflineAudioContext(2, rate * secs, rate), kit = createKit(ctx);
    for (const [how, ...a] of steps) { if (how === 'bed') { kit.start(); kit.fire(a[0], true, 0.01); kit.sprinkle(secs); } else kit.play(how, ...a); }
    const buf = await ctx.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length, x = Float32Array.from(L, (v, i) => (v + R[i]) / 2);
    // Loudest 100 ms, and what a phone speaker would keep of it (nothing much under 350 Hz)
    const k = Math.exp(-2 * Math.PI * 350 / rate); let lp = 0, lp2 = 0, peak = 0, loud = 0, phone = 0; const win = rate / 10;
    for (let i = 0; i < n; i += win) { let a = 0, b = 0; for (let j = i; j < Math.min(n, i + win); j++) { const v = x[j]; peak = Math.max(peak, Math.abs(L[j]), Math.abs(R[j])); lp = v + (lp - v) * k; const h = v - lp; lp2 = h + (lp2 - h) * k; const h2 = h - lp2; a += v * v; b += h2 * h2; } loud = Math.max(loud, Math.sqrt(a / win)); phone = Math.max(phone, Math.sqrt(b / win)); }
    const total = Math.sqrt(x.reduce((a, v) => a + v * v, 0) / n);
    // Rough pitch of the loud part, early and late: how often the wave crosses zero
    const pitch = (a, b) => { let c = 0; for (let i = Math.floor(a * rate) + 1; i < b * rate; i++) if (x[i] > 0 !== x[i - 1] > 0) c++; return Math.round(c / 2 / (b - a)); };
    let end = n - 1; while (end > 0 && Math.abs(x[end]) < 0.002) end--;
    out[key] = { peak: db(peak), loud: db(loud), phone: db(phone), all: db(total), ends: +(end / rate).toFixed(2), early: pitch(0.03, 0.1), late: pitch(0.18, 0.26), start: pitch(0, 0.2), nan: x.some((v) => !Number.isFinite(v)) };
  }
  return out;
};
