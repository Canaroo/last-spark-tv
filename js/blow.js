// Hears someone blowing on the microphone. Blowing is low rumble that keeps going; quiet talk and music are not.
// It would rather be too eager than too deaf: someone is standing there puffing at their phone.
// Pure logic: loudness 0 to 1, rumble 0 to 1 (share of the sound's energy below 400 Hz), time in ms.
export function createBlow({ onLevel = () => {}, onOut = () => {} } = {}) {
  let floor = null, power = 0, last = null, done = false;
  return {
    feed(loud, rumble, t) {
      if (done) return;
      const dt = last === null ? 0 : Math.min(100, t - last); last = t;
      if (floor === null) floor = Math.min(loud, 0.027);   // they may be blowing already
      const blowing = (loud > Math.max(0.018, floor * 1.7) && rumble > 0.35) || (loud > Math.max(0.35, floor * 2.5) && rumble > 0.2);   // a real blast counts even on a tinny microphone
      if (!blowing) floor += (loud - floor) * 0.05;
      power = Math.max(0, Math.min(1, power + (blowing ? dt / 280 : -dt / 900)));
      onLevel(power);
      if (power >= 1) { done = true; onOut(); }
    },
  };
}

// Opens the microphone and feeds the detector. Nothing is recorded or sent. Returns a function that closes it.
export async function listen(blow) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
  const ctx = new AudioContext(), an = ctx.createAnalyser(); let id, open = true;
  await ctx.resume(); an.fftSize = 2048; an.smoothingTimeConstant = 0.3; ctx.createMediaStreamSource(stream).connect(an);
  const wave = new Float32Array(an.fftSize), bins = new Float32Array(an.frequencyBinCount), low = Math.ceil(400 / (ctx.sampleRate / an.fftSize));
  const tick = (t) => {
    if (!open) return;
    an.getFloatTimeDomainData(wave); an.getFloatFrequencyData(bins);
    let sum = 0, all = 1e-12, bass = 0;
    for (const v of wave) sum += v * v;
    for (let i = 1; i < bins.length; i++) { const e = 10 ** (bins[i] / 10); all += e; if (i <= low) bass += e; }
    blow.feed(Math.sqrt(sum / wave.length), bass / all, t); id = requestAnimationFrame(tick);
  };
  id = requestAnimationFrame(tick);
  return () => { open = false; cancelAnimationFrame(id); stream.getTracks().forEach((k) => k.stop()); ctx.close().catch(() => {}); };
}
