// Measures how readable the text on screen really is: hides the letters, looks at the pixels behind them,
// and returns the contrast against the worst 5% of those pixels, plus how busy they are (0 = one flat colour).
export async function legible(p) {
  await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode().catch(() => {}))]));
  const items = await p.evaluate(() => {
    const out = [];
    // Crooked paper labels are measured straight, or their own border would count as background
    const flat = document.createElement('style'); flat.id = 'flat'; flat.textContent = '.label,.iou{rotate:none!important;animation:none!important}'; document.head.append(flat);
    const hex = (c) => c.match(/[\d.]+/g).map(Number);
    for (const e of document.querySelectorAll('#app *, dialog[open] *, .tv #wait, .tv #wait *')) {
      const input = e.tagName === 'INPUT' && e.type !== 'range' && e.type !== 'file';
      const node = [...e.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
      if (!node && !input) continue;
      if (document.querySelector('dialog[open]') && !e.closest('dialog')) continue;
      if (e.closest('[disabled],[hidden]') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      let r; if (input) r = e.getBoundingClientRect(); else { const g = document.createRange(); g.selectNodeContents(node); r = g.getBoundingClientRect(); }
      if (e.matches('.label')) { const b = e.getBoundingClientRect(); r = new DOMRect(r.left, b.top + 3, r.width, b.height - 6); }
      // Text half scrolled away counts only as far as it shows
      for (let q = e.parentElement; q && q.id !== 'app'; q = q.parentElement) if (/auto|scroll/.test(getComputedStyle(q).overflowY)) { const c = q.getBoundingClientRect(), a = Math.max(r.top, c.top + q.clientTop), b = Math.min(r.bottom, c.bottom - q.clientTop); r = new DOMRect(r.left, a, r.width, Math.max(0, b - a)); }
      // Text cut short with dots only counts as far as it shows
      for (let q = e; q && q.id !== 'app'; q = q.parentElement) if (getComputedStyle(q).overflowX === 'hidden') { const c = q.getBoundingClientRect(); r = new DOMRect(Math.max(r.left, c.left), r.top, Math.min(r.right, c.right) - Math.max(r.left, c.left), r.height); }
      const x = Math.max(0, r.left + (input ? 14 : 0)), y = Math.max(0, r.top + (input ? 12 : 0)), w = Math.min(innerWidth, r.right - (input ? 14 : 0)) - x, h = Math.min(innerHeight, r.bottom - (input ? 12 : 0)) - y;
      if (w < 3 || h < 3) continue;
      const s = getComputedStyle(e);
      out.push({ text: (input ? e.value || e.placeholder : node.textContent).trim().slice(0, 28), x, y, w, h, color: hex(s.color).slice(0, 3), size: parseFloat(s.fontSize) });
    }
    const st = document.createElement('style'); st.id = 'hide-text';
    st.textContent = '*,::placeholder{color:transparent!important;-webkit-text-stroke:0!important;text-shadow:none!important;text-decoration:none!important;caret-color:transparent!important}'; document.head.append(st);
    return out;
  });
  const shot = (await p.screenshot({ scale: 'css' })).toString('base64');
  await p.evaluate(() => document.querySelectorAll('#hide-text,#flat').forEach((e) => e.remove()));
  return p.evaluate(async ([items, shot]) => {
    const i = new Image(); i.src = `data:image/png;base64,${shot}`; await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
    const lin = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), lum = (r, gg, b) => 0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(b);
    return items.map((t) => {
      const d = g.getImageData(t.x, t.y, Math.max(1, t.w), Math.max(1, t.h)).data, T = lum(...t.color), k = [], grey = [];
      for (let j = 0; j < d.length; j += 4) { const L = lum(d[j], d[j + 1], d[j + 2]); k.push((Math.max(L, T) + 0.05) / (Math.min(L, T) + 0.05)); grey.push(d[j] * 0.3 + d[j + 1] * 0.59 + d[j + 2] * 0.11); }
      k.sort((a, b) => a - b); const m = grey.reduce((a, v) => a + v, 0) / grey.length;
      return { text: t.text, size: t.size, contrast: +k[Math.floor(k.length * 0.05)].toFixed(1), busy: +Math.sqrt(grey.reduce((a, v) => a + (v - m) ** 2, 0) / grey.length).toFixed(1) };
    });
  }, [items, shot]);
}
