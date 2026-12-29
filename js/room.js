// The TV's side of the line: opens a room, keeps track of who's in it, tells the phones what to show, and hears their moves.
import { connect } from './net.js';
import { newCode, seated } from './guests.js';
const KEEP = 'last-spark-tv-rooms', DAY = 864e5;
const mine = () => { try { return JSON.parse(localStorage.getItem(KEEP)) || []; } catch { return []; } };
const note = (list) => localStorage.setItem(KEEP, JSON.stringify(list.slice(-10)));

export async function openRoom({ rng, onSeats, onMove, onLine }) {
  const net = await connect(), known = mine(), rooms = known.filter((r) => Date.now() - r.at < DAY / 2);
  // Rooms this TV has finished with are swept away
  for (const old of known.filter((r) => !rooms.includes(r))) net.remove(`rooms/${old.code}`).catch(() => {});
  let code = null;
  const last = rooms.at(-1); if (last && await net.get(`rooms/${last.code}/tv`) === net.uid) code = last.code;   // the page was only reloaded
  for (let k = 0; !code && k < 6; k++) { const c = newCode(rng); if (await net.get(`rooms/${c}/tv`)) continue; try { await net.set(`rooms/${c}`, { tv: net.uid, born: net.now() }); code = c; } catch { /* taken: try another */ if (k === 5) throw new Error('No room'); } }
  if (!code) throw new Error('No room');
  note([...rooms.filter((r) => r.code !== code), { code, at: Date.now() }]);
  const at = (p) => `rooms/${code}/${p}`; await net.remove(at('moves'));   // nothing pressed before a reload counts
  let seats = [], sent = '', timer = 0, next = null;
  net.on(at('seats'), (all) => { seats = seated(all); onSeats(seats); });
  net.added(at('moves'), (id, m) => { net.remove(at(`moves/${id}`)).catch(() => {}); if (m && typeof m === 'object') onMove(String(m.uid), m); });
  net.online(onLine);
  return {
    code, uid: net.uid, get seats() { return seats; },
    // Sent as text, because Firebase drops empty lists. Says it once things have held still for a moment, and only if something changed
    tell(now) {
      next = now; if (timer) return;
      timer = setTimeout(() => { timer = 0; const j = JSON.stringify(next); if (j === sent) return; sent = j; net.set(at('now'), j).catch(() => { sent = ''; }); }, 90);
    },
    drop: (uid) => net.remove(at(`seats/${uid}`)).catch(() => {}),
    async close() { note(mine().filter((r) => r.code !== code)); await net.remove(`rooms/${code}`).catch(() => {}); },
  };
}
