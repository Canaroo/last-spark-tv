// Masks the family made, kept on this phone only. A face is an animal's name or a home-made mask's id.
import { ANIMALS } from './art.js';
const KEY = 'last-spark-masks';
let masks = [];
try { masks = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* none yet */ }
export const all = () => masks;
// Masks that came in from other phones: only for tonight, never saved
const guests = new Map();
export const guest = (m) => { guests.set(m.id, m); };
export const find = (id) => masks.find((m) => m.id === id) || guests.get(id);
function keep(next) { localStorage.setItem(KEY, JSON.stringify(next)); masks = next; }   // throws when the phone is out of room
export const saveAll = () => { try { keep(masks); } catch { /* next time */ } };
export const add = (m) => keep([...masks, m]);
export function remove(id) { try { keep(masks.filter((m) => m.id !== id)); } catch { /* still there */ } }
export const isAnimal = (f) => ANIMALS.some(([n]) => n === f);
export const exists = (f) => isAnimal(f) || !!find(f);
// What to draw for a face: an animal's number or a home-made mask. `i` is the seat, used if the face is gone.
export const look = (f, i) => { const a = ANIMALS.findIndex(([n]) => n === f); return a >= 0 ? a : find(f) || i % ANIMALS.length; };
export const washOf = (f, i) => { const l = look(f, i); return typeof l === 'number' ? ANIMALS[l][1] : l.wash; };
// Give every player a face, keeping choices that still exist and never doubling up.
export function fill(faces, n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(faces[i] && exists(faces[i]) && !out.includes(faces[i]) ? faces[i] : null);
  return out.map((f, i) => f || (out[i] = ANIMALS.map(([a]) => a).find((a) => !out.includes(a))));
}
