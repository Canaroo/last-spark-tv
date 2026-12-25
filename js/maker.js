// The mask maker: paint with a finger or use a photo, and it turns into papier-mache when you lift your finger.
import { SIZE, distances, sculpt, repaint, behind, inkEdge, inside } from './papier.js';
import { img } from './art.js';

const PAINTS = ['#c93a22', '#ef8a1f', '#f3c02f', '#6cae3a', '#2c8f9b', '#2f5fa8', '#7d55ad', '#ee94aa', '#8f5732', '#fbf3df', '#2b1d2e'];
const HEAD = 'M100 30C150 30 180 66 180 108C180 154 146 188 100 188S20 154 20 108C20 66 50 30 100 30Z';
export const SHAPES = {
  round: HEAD,
  cat: `${HEAD}M28 92C18 62 18 30 26 8C48 14 72 28 88 44ZM172 92C182 62 182 30 174 8C152 14 128 28 112 44Z`,
  bear: `${HEAD}M14 44a28 28 0 1 0 56 0a28 28 0 1 0-56 0ZM130 44a28 28 0 1 0 56 0a28 28 0 1 0-56 0Z`,
  bunny: 'M100 62C144 62 168 90 168 126C168 164 140 190 100 190S32 164 32 126C32 90 56 62 100 62ZM50 92C30 56 34 6 56 2C80 6 88 50 86 86ZM150 92C170 56 166 6 144 2C120 6 112 50 114 86Z',
  horns: `${HEAD}M40 78C14 62 4 34 10 6C26 26 46 36 72 40ZM160 78C186 62 196 34 190 6C174 26 154 36 128 40Z`,
};
const K = SIZE / 210;   // the same box the animal masks use, so stick-on eyes line up
const canvas = (n = SIZE) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
let tex;
async function loadTex() {
  if (tex) return tex;
  const i = new Image(); i.src = 'art/tex.webp'; await i.decode();
  const c = document.createElement('canvas'); c.width = SIZE * 2; c.height = SIZE;
  const x = c.getContext('2d'); x.drawImage(i, 0, 0); return (tex = x.getImageData(0, 0, SIZE * 2, SIZE).data);
}

// Masks made before the ink line existed get one, once.
export async function inkOld(masks) {
  let done = false;
  for (const m of masks) if (!m.inked) {
    try {
      const i = new Image(); i.src = m.src; await i.decode(); const c = canvas(i.width), x = c.getContext('2d'); x.drawImage(i, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.width); inkEdge(d.data, inside(d.data, c.width), c.width); x.putImageData(d, 0, 0); m.src = c.toDataURL('image/webp', 0.86); m.inked = done = true;
    } catch { /* leave it as it is */ }
  }
  return done;
}
let live = null;
export function closeMaker() { live?.stop(); live = null; }

export const makerHtml = (who) => `<div class="panel full maker"><h2>A mask for ${who}</h2>
  <div class="stage"><canvas id="mk" width="${SIZE}" height="${SIZE}"></canvas><video id="mkCam" playsinline muted hidden></video><span id="mkEyes">${img('eyes-happy')}</span>
    <svg id="mkGuide" viewBox="-4 -4 210 210" hidden><path d="${HEAD}" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="8 7"/><circle cx="79" cy="104" r="11" fill="none" stroke="#fff" stroke-width="3"/><circle cx="121" cy="104" r="11" fill="none" stroke="#fff" stroke-width="3"/></svg></div>
  <p class="hint" id="mkSay">Paint with your finger.</p>
  <div id="mkTools"><div class="shapes">${Object.entries(SHAPES).map(([n, d]) => `<button class="plain" data-mk="shape" data-v="${n}" aria-label="${n} shape"><svg viewBox="-4 -4 210 210">${d.split('Z').filter(Boolean).map((q) => `<path d="${q}Z"/>`).join('')}</svg></button>`).join('')}</div>
    <div class="paints">${PAINTS.map((c) => `<button class="plain" data-mk="paint" data-v="${c}" aria-label="Paint ${c}" style="--p:${c}"></button>`).join('')}<button class="plain word" data-mk="size">Thin</button></div>
    <label id="mkZoom" hidden>Size <input id="mkRange" type="range" min="0.5" max="3" step="0.01" value="1"></label>
    <div class="row"><button data-mk="fill">Fill</button><button data-mk="undo">Undo</button><button data-mk="eyes">Eyes</button></div>
    <div class="row"><button data-mk="camera">Selfie</button><button data-mk="file">Photo</button></div></div>
  <div class="row" id="mkSnap" hidden><button data-mk="cancelCam">Back</button><button class="go" data-mk="snap">Snap</button></div>
  <div class="row stick" id="mkDone"><button data-do="home">Cancel</button><button class="go" data-mk="save">Wear it</button></div>
  <input id="mkFile" type="file" accept="image/*" hidden></div>`;

export async function startMaker({ onSave, rustle }) {
  closeMaker();
  const $ = (q) => document.querySelector(q), cv = $('#mk'), cx = cv.getContext('2d', { willReadFrequently: true });
  const flat = canvas(), fx = flat.getContext('2d', { willReadFrequently: true });
  let shape = 'round', dist, ops = [{ fill: '#ef8a1f' }], paint = '#2b1d2e', wide = true, eyes = true, tool = 'brush', stroke = null, stream = null, dead = false, high = null;
  live = { stop() { dead = true; stream?.getTracks().forEach((t) => t.stop()); stream = null; } };
  const data = await loadTex(); if (dead) return;
  const say = (t) => { $('#mkSay').textContent = t; };

  function reshape() {
    const c = canvas(), x = c.getContext('2d'); x.setTransform(K, 0, 0, K, 4 * K, 4 * K); for (const d of SHAPES[shape].split('Z')) if (d) x.fill(new Path2D(`${d}Z`));
    const a = x.getImageData(0, 0, SIZE, SIZE).data, m = new Uint8Array(SIZE * SIZE); for (let i = 0; i < m.length; i++) m[i] = a[i * 4 + 3];
    dist = distances(m);
  }
  function line(x, s) {
    x.strokeStyle = x.fillStyle = s.c; x.lineWidth = s.w; x.lineCap = x.lineJoin = 'round';
    x.beginPath(); x.moveTo(...s.pts[0]); x.lineTo(s.pts[0][0] + 0.1, s.pts[0][1]); for (const p of s.pts) x.lineTo(...p); x.stroke();
  }
  function photo(p) {
    // Painted at half size, then grown, so every dab is chunky
    const n = SIZE / 2, small = canvas(n), sx = small.getContext('2d'), w = p.src.width || p.src.videoWidth, h = p.src.height || p.src.videoHeight;
    const k = n / Math.min(w, h) * p.k; 
    sx.drawImage(p.src, n / 2 - w * k / 2 + p.x * n, n / 2 - h * k / 2 + p.y * n, w * k, h * k);
    const d = sx.getImageData(0, 0, n, n), room = behind(d.data, n); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] < 250) d.data.set([233, 220, 192, 255], i);
    const small2 = repaint(d.data, n, (x, y) => [Math.sin(y * 23 + x * 5) * 1.5 + Math.sin(y * 61) * 0.7, Math.sin(x * 19 + 2 + y * 7) * 1.5 + Math.sin(x * 53) * 0.7]); sx.putImageData(d, 0, 0);
    fx.imageSmoothingQuality = 'high'; fx.drawImage(small, 0, 0, SIZE, SIZE);
    // Rosy cheeks, like every good puppet, and plain paint instead of the room behind them
    fx.fillStyle = '#d8453a3d'; for (const c of [70, 130]) { fx.beginPath(); fx.ellipse((c + 4) * K, 137 * K, 12 * K, 9 * K, 0, 0, 7); fx.fill(); }
    const f = fx.getImageData(0, 0, SIZE, SIZE), sum = [0, 0, 0]; let count = 0;
    for (let i = 0; i < dist.length; i += 9) if (dist[i] > 60) { count++; for (let c = 0; c < 3; c++) sum[c] += f.data[i * 4 + c]; }
    const rgb = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)), rim = PAINTS.slice(0, 8).map(rgb).sort((a, b) => [b, a].map((q) => q.reduce((t, v, c) => t + (v - sum[c] / (count || 1)) ** 2, 0)).reduce((x, y) => x - y))[0];
    for (let i = 0; i < dist.length; i++) { const x = i % SIZE, y = (i / SIZE) | 0; const w = (Math.sin(x / 13) + Math.sin(y / 9)) * 0.02, away = ((x / K - 104) / 64) ** 2 + ((y / K - 111) / 82) ** 2; if (away > 1 + w || room[(y >> 1) * n + (x >> 1)] || (dist[i] && dist[i] < 12 + w * 100)) for (let c = 0; c < 3; c++) f.data[i * 4 + c] = rim[c]; }
    fx.putImageData(f, 0, 0);
    high = new Float32Array(SIZE * SIZE); const at = (x, y) => small2[Math.min(n - 1, y) * n + Math.min(n - 1, x)];
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const a = x >> 1, b = y >> 1, u = (x & 1) / 2, v = (y & 1) / 2; high[y * SIZE + x] = (at(a, b) * (1 - u) + at(a + 1, b) * u) * (1 - v) + (at(a, b + 1) * (1 - u) + at(a + 1, b + 1) * u) * v; }
  }
  function render() {
    high = null;
    for (const o of ops) { if (o.fill) { fx.fillStyle = o.fill; fx.fillRect(0, 0, SIZE, SIZE); } else if (o.photo) photo(o.photo); else line(fx, o); }
    const out = cx.createImageData(SIZE, SIZE); sculpt(fx.getImageData(0, 0, SIZE, SIZE).data, dist, data, out.data, SIZE, high); inkEdge(out.data, dist); cx.putImageData(out, 0, 0);
    $('#mkEyes').hidden = !eyes;
    document.querySelectorAll('[data-mk=shape]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === shape));
    document.querySelectorAll('[data-mk=paint]').forEach((b) => b.setAttribute('aria-pressed', tool === 'brush' && b.dataset.v === paint));
    $('#mkZoom').hidden = tool !== 'move';
  }
  const addPhoto = (src) => {
    ops.push({ photo: { src, x: 0, y: 0, k: 1 } }); eyes = false; tool = 'move'; $('#mkRange').value = 1; render(); rustle();
    say('Drag to line up the face, or pick a paint to draw on it.');
  };
  const spot = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * SIZE, (e.clientY - r.top) / r.height * SIZE]; };
  cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); stroke = tool === 'move' ? { from: spot(e) } : { c: paint, w: wide ? 34 : 13, pts: [spot(e)] }; };
  cv.onpointermove = (e) => {
    if (!stroke) return; const p = spot(e);
    if (stroke.from) { const o = ops.at(-1).photo; if (o) { o.x += (p[0] - stroke.from[0]) / SIZE; o.y += (p[1] - stroke.from[1]) / SIZE; } stroke.from = p; if (!stroke.wait) { stroke.wait = true; const s = stroke; requestAnimationFrame(() => { s.wait = false; if (!dead) render(); }); } return; }
    stroke.pts.push(p); cx.globalCompositeOperation = 'source-atop'; line(cx, { ...stroke, pts: stroke.pts.slice(-2) }); cx.globalCompositeOperation = 'source-over';
  };
  cv.onpointerup = cv.onpointercancel = () => { if (!stroke) return; if (stroke.pts) { ops.push(stroke); rustle(); } stroke = null; render(); };
  $('#mkRange').oninput = (e) => { const o = ops.at(-1).photo; if (o) { o.k = +e.target.value; render(); } };
  $('#mkFile').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { addPhoto(await createImageBitmap(f)); } catch { say("That picture couldn't be opened. Try another."); } e.target.value = ''; };
  const camera = (on) => { $('#mkGuide').toggleAttribute('hidden', !on); $('#mkCam').hidden = !on; $('#mkTools').hidden = $('#mkDone').hidden = on; $('#mkSnap').hidden = !on; $('#mkEyes').hidden = on || !eyes; };

  const acts = {
    shape(v) { shape = v; reshape(); render(); rustle(); },
    paint(v) { paint = v; tool = 'brush'; say('Paint with your finger.'); render(); },
    size(_, b) { wide = !wide; b.textContent = wide ? 'Thin' : 'Thick'; },
    fill() { ops.push({ fill: paint }); tool = 'brush'; render(); rustle(); },
    undo() { if (ops.length > 1) ops.pop(); if (!ops.at(-1).photo) tool = 'brush'; render(); rustle(); },
    eyes() { eyes = !eyes; render(); },
    file() { $('#mkFile').click(); },
    async camera() {
      try {
        const got = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } } });
        if (dead) { got.getTracks().forEach((t) => t.stop()); return; }
        stream = got; const v = $('#mkCam'); v.srcObject = got; await v.play(); camera(true); say('Line your eyes up with the circles.');
      } catch { say("The camera isn't available. You can use a photo instead."); }
    },
    snap() {
      const v = $('#mkCam'), n = Math.min(v.videoWidth, v.videoHeight), c = canvas(480), x = c.getContext('2d'); if (!n) return;
      x.translate(480, 0); x.scale(-1, 1); x.drawImage(v, (v.videoWidth - n) / 2, (v.videoHeight - n) / 2, n, n, 0, 0, 480, 480);
      acts.cancelCam(); addPhoto(c);
    },
    cancelCam() { stream?.getTracks().forEach((t) => t.stop()); stream = null; camera(false); say('Paint with your finger.'); },
    save() {
      const c = canvas(300), x = c.getContext('2d'); x.shadowColor = '#1a142088'; x.shadowBlur = 7; x.shadowOffsetX = 2.5; x.shadowOffsetY = 4; x.drawImage(cv, 0, 0, 300, 300);
      const d = fx.getImageData(0, 0, SIZE, SIZE).data, sum = [0, 0, 0]; let n = 0;
      for (let i = 0; i < dist.length; i += 7) if (dist[i] > 6) { n++; for (let k = 0; k < 3; k++) sum[k] += d[i * 4 + k]; }
      const wash = `rgb(${sum.map((v) => Math.round(v / n * 0.5 + 128)).join(',')})`;
      try { onSave({ id: `m${Date.now().toString(36)}`, src: c.toDataURL('image/webp', 0.86), eyes, wash, inked: true }); } catch { say('This phone is out of room. Remove an old mask first.'); }
    },
  };
  live.act = (b) => acts[b.dataset.mk]?.(b.dataset.v, b);
  reshape(); render();
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-mk]'); if (b) live?.act?.(b); });
