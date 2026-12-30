// Some TVs crop the edges of the picture. If this one does, the whole game is shown a little smaller inside a frame,
// so nothing in the game itself has to know. Otherwise this just starts the game.
const KEY = 'last-spark-fit', read = () => { try { return +localStorage.getItem(KEY) || 100; } catch { return 100; } }, framed = self !== top;
export const fit = read();
export function shrink() { try { localStorage.setItem(KEY, { 100: 95, 95: 90 }[read()] || 100); } catch { return; } (framed ? parent : self).location.reload(); }
export function begin() {
  if (framed || fit >= 100) { import('./main.js'); return; }
  document.body.replaceChildren(); const f = document.createElement('iframe'); f.src = location.href; f.title = 'Last Spark'; f.allow = 'autoplay; screen-wake-lock; fullscreen'; const m = (100 - fit) / 2;
  document.documentElement.style.background = '#1d1426'; document.body.style.background = '#1d1426'; f.style.cssText = `position:fixed;left:${m}vw;top:${m}vh;width:${fit}vw;height:${fit}vh;border:0`; document.body.append(f); f.onload = () => f.contentWindow.focus();
}
