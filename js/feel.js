// Sound and vibration, all made on the fly. Both follow the one sound switch.
let ctx, on = true;
export const setSound = (v) => { on = v; };
export function wake() {
  try { ctx ||= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); } catch { /* no audio */ }
}
export function buzz(p) { if (on) try { navigator.vibrate?.(p); } catch { /* not allowed */ } }
function tone(f, len = 0.15, { type = 'triangle', vol = 0.2, to = f, at = 0, hold = false } = {}) {
  if (!on || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); if (hold) g.gain.setValueAtTime(vol, t + len * 0.85); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
}
// A burst of filtered noise: paper rustles when high and long, a knock when low and short.
function paper(len, freq, vol, at = 0) {
  if (!on || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + at, n = Math.ceil(ctx.sampleRate * len), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2; g.gain.value = vol;
  s.connect(f).connect(g).connect(ctx.destination); s.start(t);
}
export const sfx = {
  rattle() { paper(0.07, 500 + Math.random() * 900, 1.1); buzz(25); },
  keep() { paper(0.08, 700, 0.8); tone(660, 0.18, { to: 880 }); buzz(20); },
  pass() { paper(0.22, 2600, 0.6); tone(420, 0.2, { to: 300, vol: 0.1 }); buzz(40); },
  fire() { tone(190, 0.45, { type: 'sawtooth', to: 50, vol: 0.16 }); buzz([70, 40, 110]); },
  // The fire catching a spark: a fizz, a whoosh, then crackles that thin out
  flare() {
    paper(0.16, 6500, 0.9); paper(0.9, 420, 1.8, 0.05); paper(0.6, 1300, 0.8, 0.08); tone(90, 0.6, { type: 'sawtooth', to: 210, vol: 0.12, at: 0.04 });
    for (let i = 0; i < 16; i++) paper(0.012 + Math.random() * 0.03, 2200 + Math.random() * 4200, 0.7 + Math.random() * 1.1, 0.12 + Math.random() ** 1.7 * 1.3);
    buzz([90, 40, 40, 60, 25, 80, 20]);
  },
  // Little voices, a bit different every time
  joy() { const f = 560 + Math.random() * 180; [1, 1.26, 1.5].forEach((k, i) => tone(f * k, 0.13, { to: f * k * 1.25, vol: 0.16, at: i * 0.12 })); },
  sad() { const f = 420 + Math.random() * 80; tone(f, 0.35, { type: 'sine', to: f * 0.8, vol: 0.2 }); tone(f * 0.8, 0.6, { type: 'sine', to: f * 0.48, vol: 0.2, at: 0.36 }); },
  angry() { const f = 120 + Math.random() * 40; [0, 0.17, 0.34].forEach((at) => tone(f, 0.14, { type: 'sawtooth', to: f * 1.4, vol: 0.13, at })); },
  boo() { tone(300, 0.7, { type: 'sine', to: 620, vol: 0.25 }); tone(620, 0.6, { type: 'sine', to: 240, vol: 0.22, at: 0.6 }); buzz([60, 50, 60, 50, 200]); },
  wild() { [440, 554, 659, 880, 1109, 1319].forEach((f, i) => tone(f, 0.22, { type: 'square', vol: 0.07, at: i * 0.07 })); buzz([40, 30, 40, 30, 40, 30, 160]); },
  // A cube flicked, clattering over, and landing: louder the harder it goes
  whoosh(k) { paper(0.2 + 0.25 * k, 900 + 2200 * k, 0.8 + 1.4 * k); buzz(15 + 45 * k); },
  clack(k) { paper(0.035, 380 + 900 * k + Math.random() * 200, 0.6 + 0.9 * k); buzz(10); },
  tick() { tone(980, 0.04, { type: 'square', vol: 0.06 }); buzz(8); },
  spray() { [0, 0.42, 0.84].forEach((at) => paper(0.55, 5200, 1.5, at)); buzz([200, 60, 200, 60, 300]); },
  roar() { sfx.flare(); paper(2, 260, 2.6, 0.1); tone(55, 1.8, { type: 'sawtooth', to: 130, vol: 0.2, at: 0.1 }); buzz([200, 60, 300, 60, 500]); },
  puff() { paper(0.5, 700, 1.3); tone(300, 0.5, { type: 'sine', to: 90, vol: 0.15, at: 0.1 }); buzz(90); },
  // Cardboard landing on a table
  thud() { paper(0.09, 210, 2.2); paper(0.05, 900, 0.6); buzz(25); },
  // Time's nearly up: a sour, sinking pair of notes for 3, 2 and 1, then a long beep. High enough for a phone speaker.
  count(n) {
    if (n) { const f = { 3: 392, 2: 330, 1: 262 }[n]; [f, f * 1.06, f / 2].forEach((k) => tone(k, 0.6, { type: 'sawtooth', to: k * 0.94, vol: 0.2 })); buzz(140); }
    else { [932, 988].forEach((k) => tone(k, 0.9, { type: 'square', vol: 0.16, hold: true })); buzz(700); }
  },
  slap() { paper(0.12, 420, 1.2); },
  land() { paper(0.06, 900, 0.7); buzz(12); },
  steal() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, { at: i * 0.08 })); buzz([30, 30, 30, 30, 90]); },
  win() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.45, { at: i * 0.13 })); buzz([80, 60, 80, 60, 250]); },
  heart() { tone(62, 0.16, { type: 'sine', vol: 0.5 }); tone(52, 0.2, { type: 'sine', vol: 0.4, at: 0.2 }); buzz([35, 140, 30]); },
};
