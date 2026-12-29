// The line between the TV and the phones: a small shared tree of JSON. Two ways to carry it, with the same six verbs:
// Firebase when the game is hosted, and tools/serve.mjs when it's on localhost (add ?live to use Firebase there too).
import { FIREBASE } from './config.js';
const local = /^(localhost|127\.)/.test(location.hostname) && !new URLSearchParams(location.search).has('live');
export const connect = () => (local ? viaServer() : viaFirebase());

async function viaFirebase() {
  const [{ initializeApp }, A, D] = await Promise.all([import('../vendor/firebase-app.js'), import('../vendor/firebase-auth.js'), import('../vendor/firebase-database.js')]);
  const app = initializeApp(FIREBASE), auth = A.getAuth(app); await auth.authStateReady();
  const uid = (auth.currentUser || (await A.signInAnonymously(auth)).user).uid, db = D.getDatabase(app), at = (p) => D.ref(db, p);
  return {
    uid, now: () => D.serverTimestamp(),
    get: async (p) => (await D.get(at(p))).val(), set: (p, v) => D.set(at(p), v), remove: (p) => D.remove(at(p)), push: (p, v) => D.push(at(p), v),
    on: (p, f, bad = () => {}) => D.onValue(at(p), (x) => f(x.val()), bad), added: (p, f) => D.onChildAdded(at(p), (x) => f(x.key, x.val())),
    // Left behind by the server if this device vanishes
    bye: (p, v) => D.onDisconnect(at(p)).set(v), online: (f) => D.onValue(at('.info/connected'), (x) => f(!!x.val())),
  };
}

async function viaServer() {
  let uid = localStorage.getItem('uid'); if (!uid) localStorage.setItem('uid', uid = `u${Math.random().toString(36).slice(2, 12)}`);
  const subs = new Set(), byes = [], ups = new Set(); let tree = {}, up = false;
  const post = async (op, path, val) => { const r = await fetch('/_db', { method: 'POST', body: JSON.stringify({ op, path, val: val ?? null, uid }) }); if (!r.ok) throw new Error('No line'); };
  const read = (p) => p.split('/').reduce((o, k) => o?.[k], tree) ?? null;
  const line = new EventSource(`/_db?uid=${uid}`);
  await new Promise((done) => {
    line.onmessage = (e) => {
      const { full, path, val } = JSON.parse(e.data);
      if (full) { tree = full; up = true; byes.forEach((b) => post('bye', ...b)); ups.forEach((f) => f(true)); subs.forEach((f) => f()); done(); return; }
      const keys = path.split('/'), last = keys.pop(); let o = tree; for (const k of keys) o = o[k] ??= {}; if (val === null) delete o[last]; else o[last] = val;
      subs.forEach((f) => f(path));
    };
    line.onerror = () => { if (up) { up = false; ups.forEach((f) => f(false)); } };
  });
  const sub = (p, f) => { const g = (path) => { if (!path || path.startsWith(p) || p.startsWith(path)) f(read(p)); }; subs.add(g); g(); return () => subs.delete(g); };
  return {
    uid, now: () => Date.now(), get: async (p) => read(p), set: (p, v) => post('set', p, v), remove: (p) => post('set', p, null),
    push: (p, v) => post('set', `${p}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, v), on: sub,
    added(p, f) { const met = new Set(); return sub(p, (all) => { for (const [k, v] of Object.entries(all || {})) if (!met.has(k)) { met.add(k); f(k, v); } }); },
    bye(p, v) { byes.push([p, v]); return post('bye', p, v); }, online(f) { ups.add(f); f(up); },
  };
}
