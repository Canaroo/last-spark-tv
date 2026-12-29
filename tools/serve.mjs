// Tiny static server: `npm start`, then open http://localhost:8080 (or your computer's IP on a phone).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT || 8080);
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};

// Stands in for Firebase while testing: one tree of JSON in memory, and everyone hears every change
function line() {
  const tree = {}, lines = new Set();
  const put = (path, val) => { const keys = path.split('/'), last = keys.pop(); let o = tree; for (const k of keys) o = o[k] ??= {}; if (val === null) delete o[last]; else o[last] = val; for (const l of lines) l.res.write(`data: ${JSON.stringify({ path, val })}\n\n`); };
  return (req, res) => {
    const uid = new URL(req.url, 'http://x').searchParams.get('uid');
    if (req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' }); const me = { res, uid, byes: new Map() }; lines.add(me);
      res.write(`data: ${JSON.stringify({ full: tree })}\n\n`); req.on('close', () => { lines.delete(me); for (const [path, val] of me.byes) put(path, val); }); return;
    }
    let body = ''; req.on('data', (d) => { body += d; }); req.on('end', () => { const m = JSON.parse(body); if (m.op === 'bye') for (const l of lines) { if (l.uid === m.uid) l.byes.set(m.path, m.val); } else put(m.path, m.val); res.end('ok'); });
  };
}
export function serve(p = port) {
  const db = line();
  const server = http.createServer((req, res) => {
    if (req.url.startsWith('/_db')) { db(req, res); return; }
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(root, url === '/' ? 'index.html' : url);
    if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404).end('not found'); return; }
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    });
  });
  return new Promise((r) => server.listen(p, '0.0.0.0', () => r(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  serve().then(() => console.log(`Last Spark on http://localhost:${port}`));
}
