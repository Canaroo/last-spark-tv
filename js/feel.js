// Sound and vibration, all made on the fly. Both follow the one sound switch.
let ctx, on = true;
export const setSound = (v) => { on = v; };
export function wake() {
  try { ctx ||= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); } catch { /* no audio */ }
}
export function buzz(p) { if (on) try { navigator.vibrate?.(p); } catch { /* not allowed */ } }
function tone(f, len = 0.15, { type = 'triangle', vol = 0.2, to = f, at = 0 } = {}) {
  if (!on || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
}
export const sfx = {
  rattle() { tone(700 + Math.random() * 900, 0.04, { type: 'square', vol: 0.07 }); buzz(25); },
  keep() { tone(660, 0.18, { to: 880 }); buzz(20); },
  pass() { tone(420, 0.2, { to: 300 }); buzz(40); },
  fire() { tone(190, 0.45, { type: 'sawtooth', to: 50, vol: 0.16 }); buzz([70, 40, 110]); },
  steal() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, { at: i * 0.08 })); buzz([30, 30, 30, 30, 90]); },
  win() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.45, { at: i * 0.13 })); buzz([80, 60, 80, 60, 250]); },
  heart() { tone(62, 0.16, { type: 'sine', vol: 0.5 }); tone(52, 0.2, { type: 'sine', vol: 0.4, at: 0.2 }); buzz([35, 140, 30]); },
};
