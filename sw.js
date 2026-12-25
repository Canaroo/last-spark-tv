// Fresh files when online, the last copy when offline.
const CACHE = 'last-spark-3';
const FILES = [
  './', 'manifest.webmanifest', 'css/style.css', 'fonts/grandstander.woff2',
  'fonts/londrina-solid-latin-400-normal.woff2', 'fonts/londrina-solid-latin-900-normal.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'js/art.js', 'js/blow.js', 'js/faces.js', 'js/feel.js',
  'js/main.js', 'js/maker.js', 'js/motion.js', 'js/papier.js', 'js/rules.js', 'art/bear-happy.webp',
  'art/bear-out.webp', 'art/bear-worried.webp', 'art/btn-blue-s.webp', 'art/btn-blue.webp', 'art/btn-red-s.webp',
  'art/btn-red.webp', 'art/btn-sand-s.webp', 'art/btn-sand.webp', 'art/candle.webp', 'art/card-s.webp',
  'art/card.webp', 'art/cow-happy.webp', 'art/cow-out.webp', 'art/cow-worried.webp', 'art/crown.webp',
  'art/die-back.webp', 'art/die-fire.webp', 'art/die-keep.webp', 'art/die-left.webp', 'art/die-right.webp',
  'art/elephant-happy.webp', 'art/elephant-out.webp', 'art/elephant-worried.webp', 'art/eyes-brows.webp',
  'art/eyes-happy.webp', 'art/eyes-lids.webp', 'art/eyes-out.webp', 'art/eyes-worried.webp', 'art/fire.webp',
  'art/fox-happy.webp', 'art/fox-out.webp', 'art/fox-worried.webp', 'art/frog-happy.webp', 'art/frog-out.webp',
  'art/frog-worried.webp', 'art/ghost.webp', 'art/lion-happy.webp', 'art/lion-out.webp', 'art/lion-worried.webp',
  'art/logs.webp', 'art/owl-happy.webp', 'art/owl-out.webp', 'art/owl-worried.webp', 'art/paper.webp',
  'art/rabbit-happy.webp', 'art/rabbit-out.webp', 'art/rabbit-worried.webp', 'art/scene.webp', 'art/smoke.webp',
  'art/spark.webp', 'art/tag.webp', 'art/tex.webp', 'art/title.webp', 'art/torn.webp', 'art/wick.webp',
];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
