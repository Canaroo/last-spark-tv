// Sound and vibration, each with its own switch. The sounds themselves are in sound.js.
import { createKit } from './sound.js';
let broken = false, ctx, kit, on = true, buzzing = true, heat = 0.1, heard = true, woke = -1e9, beat, parked;
const AHEAD = 0.25;
// Everything else drops back while The Host is talking
let voice = null; const level = () => (voice ? 0.35 : 1);
// Phones only allow sound from a tap, and stop it for calls and app switches, so every tap makes sure it's running.
export function wake() {
  if (!on || broken || document.hidden) return;
  try {
    if (!ctx) {
      ctx = new AudioContext(); kit = createKit(ctx); kit.start(); kit.fire(heat, heard, 1.5);
      beat = setInterval(() => { if (ctx.state === 'running' && heard && !parked) kit.sprinkle(AHEAD); }, AHEAD * 1000);
    }
    clearTimeout(parked); parked = 0; kit.master.gain.setTargetAtTime(level(), ctx.currentTime, 0.05);
    if (ctx.state !== 'running') { woke = performance.now(); ctx.resume().catch(() => {}); }
  } catch { broken = true; kit = null; /* no audio here */ }
}
for (const e of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(e, wake, { capture: true, passive: true });
// Nobody wants a campfire crackling in their pocket
document.addEventListener('visibilitychange', () => { if (!kit) return; if (document.hidden) ctx.suspend().catch(() => {}); else wake(); });
export function setSound(v) {
  on = v; if (!v) hushVoice(); if (v) { if (kit) wake(); return; }
  if (!kit) return;
  kit.master.gain.cancelScheduledValues(ctx.currentTime); kit.master.gain.setTargetAtTime(0, ctx.currentTime, 0.02); clearTimeout(parked); parked = setTimeout(() => ctx.suspend().catch(() => {}), 200);
}
// Plays one recording over the top. Resolves to its length in seconds once it has begun, or false; `done` is called when it finishes by itself.
export async function speak(file, done) {
  if (!on || !kit || ctx.state !== 'running') return false; let buf; try { buf = await ctx.decodeAudioData(file.slice(0)); } catch { return false; }
  if (!on || !kit) return false; hushVoice();
  const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf; src.connect(g).connect(ctx.destination); const me = voice = { src, g };
  kit.master.gain.setTargetAtTime(level(), ctx.currentTime, 0.08); src.onended = () => { if (voice === me) { voice = null; kit.master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.25); done?.(); } }; src.start(); return buf.duration;
}
export function hushVoice() {
  if (!voice) return; const { src, g } = voice; voice = null; g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); src.stop(ctx.currentTime + 0.15); if (on) kit.master.gain.setTargetAtTime(1, ctx.currentTime, 0.2);
}
export const setBuzz = (v) => { buzzing = v; };
export function buzz(p) { if (buzzing) try { navigator.vibrate?.(p); } catch { /* not allowed */ } }
// The fire's size, 0 to 1. `loud` false silences it, so a listening phone doesn't hear its own fire.
export function fireBed(h, loud = true) { heat = Math.max(0, Math.min(1, h)); heard = loud; kit?.fire(heat, heard); }
export const feelState = () => ({ state: ctx?.state, on, buzzing, heat, heard, parked: !!parked, busy: kit?.busy });
// A sound asked for by the very tap that starts the audio still plays; one asked for while it's asleep is dropped, not saved up.
const play = (...a) => { if (on && kit && (ctx.state === 'running' || performance.now() - woke < 300)) kit.play(...a); };
const make = (name, pulse) => (...a) => { play(name, ...a); if (pulse) buzz(typeof pulse === 'function' ? pulse(...a) : pulse); };
export const sfx = {
  press: make('press'), tap: make('tap', 12), slap: make('slap'), slide: make('slide'),
  rattle: make('rattle', 25), shake: make('shake', [25, 45, 25, 45, 25, 45, 25]), die: make('die', 25), drop: make('drop', 45), pat: make('pat', 25), stamp: make('stamp', 30),
  keep: make('keep', 20), flick: make('flick', 30), singe: make('singe', [50, 40, 70]), fwoosh: make('fwoosh', (n) => [70 + 25 * n, 40, 40, 60, 25, 80, 20]),
  breath: make('breath', [10, 120, 15, 100, 20, 80, 30]), match: make('match', [40, 60, 90]), steal: make('steal', [30, 30, 30, 30, 90]),
  pfft: make('pfft', 90), boo: make('boo', [60, 50, 60, 50, 200]), spray: make('spray', [200, 60, 200, 60, 300]), roar: make('roar', [200, 60, 300, 60, 500]),
  whoosh: make('whoosh', (k) => 15 + 45 * k), clack: make('clack', 10), wild: make('wild', [40, 30, 40, 30, 40, 30, 160]), heart: make('heart', [35, 140, 30]),
  joy: make('joy'), sad: make('sad'), angry: make('angry'), win: make('win', [80, 60, 80, 60, 250]),
  womp: make('womp', [60, 60, 60, 60, 300]), boom: make('boom', [300, 60, 200, 60, 100]), quack: make('quack', 30), snip: make('snip', 30), flap: make('flap', 8), crunch: make('crunch', [120, 40, 60]), creak: make('creak', 20), sizzle: make('sizzle'),
  count(n) { play(n ? 'knock' : 'horn', n); buzz(n ? [90, 60, 140] : 900); },
};
