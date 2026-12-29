// What arrives from someone else's phone is never trusted: only the shapes the game itself makes get through.
import { ANIMALS } from './art.js';
export const CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/;
export const newCode = (rng) => Array.from({ length: 4 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(rng() * 20)]).join('');
export const cleanName = (n) => String(n ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, 12).trim();
const PIC = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/, WASH = /^rgb\(\d{1,3}(, ?\d{1,3}){2}\)$/;
export function cleanMask(m, uid) {
  if (!m || typeof m.src !== 'string' || m.src.length > 120000 || !PIC.test(m.src)) return null;
  return { id: `guest-${uid}`, src: m.src, eyes: !!m.eyes, wash: WASH.test(m.wash) ? m.wash : 'rgb(217,207,192)', inked: true };
}
// Everyone in the room, in the order they sat down
export const seated = (all) => Object.entries(all || {}).filter(([, v]) => v && typeof v === 'object').map(([uid, v]) => {
  const mask = cleanMask(v.mask, uid);
  return { uid, name: cleanName(v.name) || 'Mystery', face: mask ? mask.id : ANIMALS.some(([a]) => a === v.face) ? v.face : null, mask, here: v.here !== false, at: +v.at || 0 };
}).sort((a, b) => a.at - b.at || (a.uid < b.uid ? -1 : 1));
// A finger's flick, kept within what a real one can do
export const cleanFlick = (m) => { const n = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : d), x = n(m.x, -1, 1, 1), y = n(m.y, -1, 1, 0), l = Math.hypot(x, y) || 1; return { dir: [x / l, y / l], deg: n(m.deg, 0, 80, 0), speed: n(m.speed, 0.2, 4, 1) }; };
