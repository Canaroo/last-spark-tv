// Every sound in the game, made from filtered noise and struck-wood tones. No audio files, and no two plays are the same.
// `createKit` works on any AudioContext, so the tests can render each sound to numbers and measure it.
const r = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2, VOICES = 56;

export function createKit(ctx) {
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  // sounds -> soft ceiling -> master <- fire bed. The ceiling rounds off pile-ups, so nothing ever crackles for the wrong reason.
  const master = gain(1, ctx.destination), roof = ctx.createWaveShaper(), sounds = gain(0.5, roof); roof.connect(master);
  roof.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 2) * 0.95);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  // At most VOICES at any one moment, counting only what overlaps; anything past that is left out rather than turned to mud
  let booked = [];
  const room = (t, len) => { const now = ctx.currentTime; booked = booked.filter(([, e]) => e > now); let n = 0; for (const [a, e] of booked) if (a <= t && e > t) n++; if (n >= VOICES) return false; booked.push([t, t + len]); return true; };
  // Connects a source through a gain that swells for `up` seconds and dies away by `len`
  function voice(src, chain, t, len, vol, up = 0.002, pan = 0) {
    if (!room(t, len)) return null;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + up); g.gain.exponentialRampToValueAtTime(Math.max(0.0004, vol * 0.015), t + len * 0.96); g.gain.linearRampToValueAtTime(0, t + len);
    let n = src; for (const c of chain) n = n.connect(c); n = n.connect(g);
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; n = n.connect(p); }
    n.connect(sounds); return g;
  }
  // Paper, breath, hiss and flame: noise through a filter that can slide from one pitch to another
  function air(at, len, f, to, { vol = 0.5, q = 1.2, up = 0.004, type = 'bandpass', pan = 0, flap = 0, flapTo = flap, deep = 0.45 } = {}) {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), chain = [k];
    s.buffer = noise; s.loop = true; k.type = type; k.Q.value = q; k.frequency.setValueAtTime(f, t); k.frequency.exponentialRampToValueAtTime(to, t + len);
    if (flap) {   // a flutter, like lips or a loose sheet
      const o = ctx.createOscillator(), d = gain(deep), a = gain(1 - deep); o.type = 'triangle'; o.frequency.setValueAtTime(flap, t); o.frequency.exponentialRampToValueAtTime(flapTo, t + len); o.connect(d).connect(a.gain); o.start(t); o.stop(t + len); chain.push(a);
    }
    if (voice(s, chain, t, len, vol, up, pan)) { s.start(t, Math.random() * 2.5); s.stop(t + len); }
  }
  // Struck wood: a few off-key partials that die quickly, and the click of the stick. `ring` in seconds.
  function wood(at, f, vol, ring = 0.09, pan = 0) {
    const t = ctx.currentTime + at;
    [[1, 1, 1], [2.76, 0.45, 0.6], [5.4, 0.18, 0.35]].forEach(([k, v, l]) => {
      if (f * k > 9000) return; const o = ctx.createOscillator(); o.frequency.setValueAtTime(f * k * 1.06, t); o.frequency.exponentialRampToValueAtTime(f * k, t + 0.02);
      if (voice(o, [], t, ring * l + 0.01, vol * v, 0.0015, pan)) { o.start(t); o.stop(t + ring * l + 0.01); }
    });
    air(at, 0.018, Math.min(6000, f * 4), Math.min(6000, f * 3), { vol: vol * 0.9, q: 0.8, up: 0.001, pan });
  }
  const box = (at, f, vol) => { air(at, 0.07, f, f * 0.7, { vol: vol * 1.6, q: 2.2, up: 0.001 }); wood(at, f * 0.8, vol * 0.6, 0.06); };   // hollow cardboard
  const spit = (at, vol, to = sounds) => {   // one crackle of the fire
    const t = ctx.currentTime + at, len = r(0.006, 0.03), s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain();
    if (!room(t, len)) return;
    s.buffer = noise; k.type = 'bandpass'; k.frequency.value = r(1400, 5200); k.Q.value = r(0.8, 3); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0004, t + len);
    s.connect(k).connect(g).connect(to); s.start(t, Math.random() * 2.5, len + 0.01);
  };
  const crackles = (at, len, n, vol) => { for (let i = 0; i < n; i++) spit(at + Math.random() ** 1.6 * len, vol * r(0.3, 1)); };
  // A hum through a paper comb. `notes` are [start, length, from Hz, to Hz]
  function kazoo(notes, vol, { nose = 1100, wob = 0, saw = 'sawtooth' } = {}) {
    for (const [at, len, f, to] of notes) {
      const t = ctx.currentTime + at, o = ctx.createOscillator(), a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter();
      o.type = saw; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); a.type = 'bandpass'; a.frequency.value = nose; a.Q.value = 1.4; b.type = 'lowpass'; b.frequency.value = 3200;
      if (wob) { const w = ctx.createOscillator(), d = gain(f * 0.035); w.frequency.value = wob; w.connect(d).connect(o.frequency); w.start(t); w.stop(t + len); }
      if (voice(o, [a, b], t, len, vol, 0.025)) { o.start(t); o.stop(t + len); }
    }
  }
  const last = {}, often = (k, gap) => { const t = ctx.currentTime; if (last[k] !== undefined && t - last[k] < gap) return true; last[k] = t; return false; };

  // ---- the campfire: always there, always underneath ----
  const duck = gain(1, master), bed = gain(0, duck), rumble = gain(0.05, bed), wind = gain(0.012, bed), loops = [];
  let heat = 0, chirpAt = 5;
  const sway = (param, rate, deep) => { const o = ctx.createOscillator(), d = gain(deep); o.frequency.value = rate; o.connect(d).connect(param); loops.push(o); };
  function loop(rate, type, f, q, to) { const s = ctx.createBufferSource(), k = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; s.playbackRate.value = rate; k.type = type; k.frequency.value = f; k.Q.value = q; s.connect(k).connect(to); loops.push(s); return k; }
  const body = loop(0.31, 'bandpass', 320, 0.7, rumble), gust = loop(0.83, 'bandpass', 520, 1.6, wind);
  sway(rumble.gain, 0.9, 0.008); sway(rumble.gain, 0.23, 0.01); sway(wind.gain, 0.07, 0.008); sway(gust.frequency, 0.11, 160);
  const start = () => { for (const l of loops) l.start(); };
  // Crackles and crickets for the next `len` seconds, sprinkled at random so there's no loop to notice
  function sprinkle(len) {
    const n = len * (4 + 11 * heat); let k = Math.floor(n) + (Math.random() < n % 1);
    while (k--) spit(Math.random() * len, Math.random() ** 3 * (0.22 + 0.2 * heat) + 0.02, bed);
    if (Math.random() < len * (0.12 + 0.2 * heat)) { const at = Math.random() * len; for (let i = 0; i < 3; i++) spit(at + i * r(0.01, 0.03), r(0.25, 0.4), bed); }   // a pop
    if ((chirpAt -= len) < 0) {
      chirpAt = r(7, 16); if (heat > 0.75) return;
      const f = r(3900, 4500), o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.frequency.value = f; g.gain.value = 0; o.connect(g).connect(bed); let e = t;
      for (let c = 0, m = 2 + Math.floor(Math.random() * 2); c < m; c++, e += r(0.3, 0.42)) for (let i = 0; i < 4; i++) { const p = e + i * 0.038; g.gain.setValueAtTime(0, p); g.gain.linearRampToValueAtTime(0.012, p + 0.008); g.gain.linearRampToValueAtTime(0, p + 0.026); }
      o.start(t); o.stop(e + 0.3);
    }
  }
  const under = (len) => { const t = ctx.currentTime, g = duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0.4, t, 0.03); g.setTargetAtTime(1, t + len, 0.35); };

  // ---- the sounds. Each says how long the fire should duck under it. ----
  const play = {
    press() { box(0, r(480, 560), 0.3); return 0.1; },
    tap() { air(0, 0.05, r(1500, 1900), 900, { vol: 0.5 }); wood(0, r(620, 700), 0.16, 0.05); return 0.1; },
    slap() { air(0, 0.11, r(1000, 1300), 500, { vol: 0.8, q: 0.8 }); air(0.03, 0.12, 3200, 2200, { vol: 0.18 }); return 0.15; },
    slide() { air(0, 0.34, r(1300, 1600), 3000, { vol: 0.34, q: 1, up: 0.16, flap: 31 }); air(0.3, 0.07, 900, 500, { vol: 0.6 }); return 0.4; },
    // Two or three dice knocking about in a box, harder when the phone is shaken harder (k 0 to 1)
    rattle(k = 0.5) {
      if (often('rattle', 0.045)) return 0;
      for (let i = 0, n = 2 + (Math.random() < 0.5); i < n; i++) { const at = i * r(0.018, 0.045), f = r(380, 860); wood(at, f, r(0.2, 0.32) * (0.55 + 0.75 * k), r(0.035, 0.07)); }
      box(0, r(300, 420), 0.2 + 0.25 * k); return 0.15;
    },
    shake(ms = 320) { let at = 0; while (at < ms / 1000) { wood(at, r(380, 860), r(0.22, 0.4), 0.05); box(at + 0.012, r(300, 420), r(0.18, 0.32)); at += r(0.05, 0.085); } return ms / 1000; },
    // A die lands, then hops once or twice, each hop smaller, quicker and higher
    die() {
      let at = 0, gap = r(0.1, 0.13), v = 0.75, f = r(255, 310);
      for (let i = 0, n = 2 + (Math.random() < 0.45); i < n; i++) { box(at, f, v); wood(at, f * 2.7, v * 0.45, 0.05); at += gap; gap *= r(0.55, 0.7); v *= r(0.36, 0.48); f *= r(1.12, 1.3); }
      return 0.3;
    },
    drop() { box(0, 215, 1); wood(0, 170, 0.6, 0.16); wood(0, 540, 0.4, 0.09); air(0, 0.2, 700, 260, { vol: 0.5 }); box(0.13, 290, 0.28); return 0.35; },
    // A paper label slapped onto cardboard
    stamp() { air(0, 0.06, 2600, 1500, { vol: 0.45 }); box(0.045, r(250, 300), 0.75); wood(0.045, r(520, 600), 0.22, 0.05); air(0.05, 0.1, 1100, 500, { vol: 0.6 }); return 0.2; },
    pat() { if (often('pat', 0.05)) return 0; air(0, 0.07, r(900, 1200), 480, { vol: 0.7 }); wood(0, r(290, 340), 0.22, 0.05); return 0.1; },
    keep(at = 0) { wood(at, r(840, 900), 0.42, 0.08); wood(at + 0.055, r(1060, 1130), 0.24, 0.07); return 0.2; },
    // A paper flick. Left falls, right rises, and each leans to its own side.
    flick(dir, vol = 1, at = 0) {
      const l = dir === 'left', f = r(0.94, 1.06); if (!l) vol *= 1.35; const pan = l ? -0.6 : 0.6;
      air(at, 0.03, l ? 2600 * f : 1500 * f, l ? 2000 : 1900, { vol: 0.9 * vol, up: 0.001, pan });
      air(at + 0.02, 0.27, (l ? 2300 : 650) * f, (l ? 520 : 3000) * f, { vol: 2.6 * vol, q: 5, up: 0.05, pan, flap: 42, flapTo: l ? 24 : 60, deep: 0.3 }); return 0.3;
    },
    singe(at = 0) { air(at, 0.32, 5200, 3400, { vol: 0.22, up: 0.02, q: 0.8 }); crackles(at + 0.02, 0.35, 5, 0.6); return 0.35; },
    // Fwoosh and sizzle. n is which spark of this roll it is: the 2nd and 3rd hit harder and higher.
    fwoosh(n = 1) {
      const k = 1 + (Math.min(3, n) - 1) * 0.22; box(0, 230 * k, 0.55 * k);
      air(0, 0.5 + 0.08 * n, 300 * k, 1150 * k, { vol: 1.15 * k, q: 0.9, up: 0.07 }); air(0.05, 0.4, 1500 * k, 3600 * k, { vol: 0.3 * k, up: 0.08 });
      air(0.25, 0.75, 5600, 4200, { vol: 0.15, q: 0.7, up: 0.08, type: 'highpass' }); crackles(0.12, 0.9, 6 + n * 4, 0.8 * k); return 0.9;
    },
    breath() { air(0, 0.85, 480, 1500, { vol: 0.95, q: 2.4, up: 0.74 }); air(0.1, 0.72, 2000, 3600, { vol: 0.16, q: 1.5, up: 0.62 }); air(0.86, 0.06, 1300, 700, { vol: 0.5 }); wood(0.86, 420, 0.16, 0.05); return 0.95; },
    match() { air(0, 0.2, 2600, 4400, { vol: 0.8, q: 1.4, up: 0.03, flap: 75, deep: 0.5 }); air(0.17, 0.55, 700, 2100, { vol: 0.85, q: 0.8, up: 0.05 }); crackles(0.18, 0.5, 9, 0.7); return 0.7; },
    // Out of the coals, then a run up the logs
    steal() { air(0, 0.18, 4200, 2600, { vol: 0.35 }); crackles(0, 0.2, 6, 0.8); [523, 587, 698, 784, 1047].forEach((f, i) => wood(0.16 + i * 0.075, f * r(0.99, 1.01), 0.42, 0.16)); return 0.6; },
    // Pfffft... and a tiny hiss as the ember gives up
    pfft() { air(0, 0.62, 1050, 380, { vol: 1.5, q: 1.1, up: 0.02, flap: 34, flapTo: 13, deep: 0.5 }); air(0, 0.5, 3000, 1500, { vol: 0.2, flap: 34, flapTo: 13, deep: 0.5 }); air(0.72, 0.75, 6200, 3800, { vol: 0.17, q: 0.8, up: 0.05 }); crackles(0.8, 0.5, 2, 0.3); return 1.3; },
    // Breath across a bottle: hoo, hooo
    boo() { for (const [at, len, f, to] of [[0, 0.42, 392, 440], [0.46, 1.05, 440, 311]]) { kazoo([[at, len, f, to]], 0.5, { saw: 'sine', nose: 420, wob: 5.5 }); air(at, len, f, to, { vol: 0.9, q: 14, up: 0.08 }); air(at, len, 1500, 1000, { vol: 0.07, up: 0.06 }); } return 1.4; },
    spray() { [0, 0.42, 0.84].forEach((at) => { air(at, 0.34, 1500, 620, { vol: 0.9, q: 0.8, up: 0.015 }); air(at, 0.3, 4200, 3000, { vol: 0.25, up: 0.01 }); for (let i = 0; i < 4; i++) air(at + r(0.05, 0.36), 0.025, r(2200, 4200), 2000, { vol: 0.35, q: 2 }); }); return 1.3; },
    roar() { air(0, 2.1, 240, 900, { vol: 1.5, q: 0.7, up: 0.5, flap: 9, flapTo: 14, deep: 0.18 }); air(0.1, 1.8, 900, 2400, { vol: 0.4, q: 0.8, up: 0.5 }); crackles(0.1, 2, 26, 1); [0.35, 0.85, 1.4].forEach((at) => { wood(at + r(0, 0.1), r(300, 480), 0.5, 0.1); }); return 2; },
    whoosh(k) { air(0, 0.24 + 0.2 * k, 520 + 500 * k, 1300 + 2100 * k, { vol: 0.6 + 0.6 * k, q: 1.6, up: 0.08, flap: 26 }); return 0.3; },
    clack(k) { if (!often('clack', 0.035)) { wood(0, 330 + 260 * k + r(-40, 60), 0.26 + 0.34 * k, 0.06); box(0, 380, 0.2 + 0.2 * k); } return 0.12; },
    // Something special is up: sticks tumbling up a wooden ladder
    wild() { [392, 494, 440, 587, 523, 698, 784].forEach((f, i) => wood(i * 0.085 + r(0, 0.012), f, 0.42, 0.13)); wood(0.66, 1047, 0.5, 0.25); wood(0.66, 784, 0.35, 0.25); air(0, 0.6, 500, 2000, { vol: 0.25, up: 0.4 }); return 0.9; },
    heart() { wood(0, 165, 0.7, 0.17); wood(0, 430, 0.32, 0.09); air(0, 0.06, 420, 260, { vol: 0.8, q: 2 }); wood(0.21, 145, 0.5, 0.19); wood(0.21, 380, 0.22, 0.09); air(0.21, 0.06, 360, 220, { vol: 0.5, q: 2 }); return 0.4; },
    joy() { if (often('hum', 0.12)) return 0; const f = r(300, 370); kazoo([[0, 0.13, f, f * 1.12], [0.14, 0.13, f * 1.26, f * 1.4], [0.28, 0.24, f * 1.5, f * 1.8]], 0.75); return 0.5; },
    sad() { if (often('hum', 0.12)) return 0; const f = r(270, 310); kazoo([[0, 0.3, f, f * 0.88], [0.32, 0.62, f * 0.84, f * 0.5]], 0.75, { nose: 800, wob: 5 }); return 0.9; },
    angry() { if (often('hum', 0.12)) return 0; const f = r(125, 160); kazoo([[0, 0.14, f, f * 1.3], [0.17, 0.14, f, f * 1.3], [0.34, 0.26, f * 1.1, f * 0.8]], 1, { nose: 750, wob: 24 }); return 0.6; },
    // Flames, paper confetti and wooden chimes. The whole night's winner gets a longer one.
    win(big) {
      play.fwoosh(big ? 3 : 2); const run = big ? [523, 659, 784, 1047, 784, 1047, 1319, 1568] : [523, 659, 784, 1047];
      run.forEach((f, i) => wood(0.16 + i * 0.12, f * r(0.995, 1.005), 0.5, 0.3)); const e = 0.16 + run.length * 0.12; [523, 784, 1047].forEach((f, i) => wood(e + i * 0.02, f, 0.42, 0.55));
      for (let i = 0; i < (big ? 26 : 12); i++) air(0.4 + Math.random() * (big ? 1.9 : 0.9), r(0.03, 0.07), r(2400, 5200), 2200, { vol: r(0.1, 0.26), q: 1.5 }); return big ? 2.4 : 1.4;
    },
    // Duels. A sad trombone made from a paper tube, for anyone who bet wrong
    womp() { kazoo([[0, 0.3, 233, 226], [0.34, 0.3, 220, 213], [0.68, 0.3, 208, 201], [1.02, 0.95, 196, 165]], 1.1, { nose: 620, wob: 6 }); air(1.02, 0.9, 420, 260, { vol: 0.16, q: 2, up: 0.1 }); return 1.9; },
    boom() { box(0, 90, 1.3); wood(0, 70, 1, 0.5); air(0, 1.1, 900, 90, { vol: 1.7, q: 0.6, up: 0.005 }); air(0.05, 1.3, 3000, 400, { vol: 0.5, q: 0.6, up: 0.02 }); crackles(0.1, 1.4, 22, 1); return 1.4; },
    quack() { const f = r(300, 340); kazoo([[0, 0.12, f, f * 0.8], [0.17, 0.16, f * 1.05, f * 0.75]], 1, { nose: 1500 }); return 0.4; },
    snip() { air(0, 0.05, 5200, 3600, { vol: 0.6, q: 2 }); wood(0.05, 1300, 0.45, 0.04); air(0.06, 0.05, 3000, 1800, { vol: 0.5, q: 2 }); return 0.15; },
    flap() { air(0, 0.1, r(500, 640), 260, { vol: 0.75, q: 1, flap: 30 }); return 0; },
    crunch() { box(0, 250, 1); for (let i = 0; i < 6; i++) wood(r(0, 0.16), r(260, 700), r(0.3, 0.6), 0.05); air(0, 0.22, 1400, 400, { vol: 0.8, q: 0.8 }); return 0.3; },
    creak() { kazoo([[0, 0.34, r(90, 110), r(120, 150)]], 0.5, { nose: 900, wob: 17 }); wood(0.1, r(190, 240), 0.3, 0.08); return 0.4; },
    sizzle() { air(0, 0.7, 5600, 4400, { vol: 0.13, q: 0.7, up: 0.2, type: 'highpass' }); crackles(0, 0.7, 5, 0.4); return 0; },
    // Time's nearly up: a log struck twice, deeper each time...
    knock(n) { const f = { 3: 300, 2: 236, 1: 180 }[n]; for (const at of [0, 0.15]) { wood(at, f, 1.1, 0.24); box(at, f * 1.5, 0.9); air(at, 0.05, f * 5, f * 3, { vol: 0.8, q: 1 }); } return 0.6; },
    // ...then a long, rude blast on a wooden horn
    horn() {
      const t = ctx.currentTime, g = gain(0, sounds), a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter(), len = 1.25; a.type = 'bandpass'; a.frequency.value = 720; a.Q.value = 0.8; b.type = 'peaking'; b.frequency.value = 1500; b.gain.value = 9; a.connect(b).connect(g);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.75, t + 0.06); g.gain.setValueAtTime(0.75, t + len - 0.2); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
      for (const d of [1, 1.012, 0.5]) { const o = ctx.createOscillator(), w = ctx.createOscillator(), k = gain(7); o.type = 'sawtooth'; o.frequency.setValueAtTime(150 * d, t); o.frequency.exponentialRampToValueAtTime(208 * d, t + 0.09); o.frequency.setValueAtTime(208 * d, t + len - 0.35); o.frequency.exponentialRampToValueAtTime(140 * d, t + len); w.frequency.value = 27; w.connect(k).connect(o.frequency); o.connect(a); for (const x of [o, w]) { x.start(t); x.stop(t + len); } }
      air(0, 0.9, 900, 700, { vol: 0.35, up: 0.03 }); return 1.3;
    },
  };
  return {
    play(name, ...a) { const len = play[name](...a); if (len) under(len); }, names: Object.keys(play), start, sprinkle, master,
    // How big the fire is, 0 to 1, and whether it's heard at all (it goes quiet while the microphone listens)
    fire(h, heard = true, slow = 0.7) { heat = h; const t = ctx.currentTime; bed.gain.setTargetAtTime(heard ? 0.75 + 0.75 * h : 0, t, heard ? slow : 0.03); body.frequency.setTargetAtTime(320 + 170 * h, t, slow); },
    get busy() { const t = ctx.currentTime; return booked.filter(([a, e]) => a <= t && e > t).length; },
  };
}
