// Fresh files when online, the last copy when offline.
const CACHE = 'last-spark-22';
const FILES = [
  './', 'manifest.webmanifest', 'css/style.css', 'fonts/grandstander.woff2',
  'fonts/londrina-solid-latin-900-normal.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'js/aim.js',
  'js/art.js', 'js/blow.js', 'js/council.js', 'js/cube.js', 'js/d20.js', 'js/faces.js', 'js/feel.js',
  'js/headlines.js', 'js/main.js', 'js/maker.js', 'js/motion.js', 'js/papier.js', 'js/quips.js', 'js/rules.js',
  'js/sound.js', 'js/swipe.js', 'js/tips.js', 'js/version.js', 'art/bear-angry.webp', 'art/bear-happy.webp',
  'art/bear-joy.webp', 'art/bear-out.webp', 'art/bear-sad.webp', 'art/bear-worried.webp', 'art/burnt.webp',
  'art/candle.webp', 'art/card.webp', 'art/chicken-angry.webp', 'art/chicken-happy.webp', 'art/chicken-joy.webp',
  'art/chicken-out.webp', 'art/chicken-sad.webp', 'art/chicken-worried.webp', 'art/cow-angry.webp',
  'art/cow-happy.webp', 'art/cow-joy.webp', 'art/cow-out.webp', 'art/cow-sad.webp', 'art/cow-worried.webp',
  'art/crown.webp', 'art/die-back.webp', 'art/die-fire.webp', 'art/die-keep.webp', 'art/die-send.webp',
  'art/die-wild.webp', 'art/dragon-angry.webp', 'art/dragon-happy.webp', 'art/dragon-joy.webp',
  'art/dragon-out.webp', 'art/dragon-sad.webp', 'art/dragon-worried.webp', 'art/edge.webp',
  'art/elephant-angry.webp', 'art/elephant-happy.webp', 'art/elephant-joy.webp', 'art/elephant-out.webp',
  'art/elephant-sad.webp', 'art/elephant-worried.webp', 'art/eyes-angry.webp', 'art/eyes-blush.webp',
  'art/eyes-brows.webp', 'art/eyes-frown.webp', 'art/eyes-happy.webp', 'art/eyes-joy.webp', 'art/eyes-lids.webp',
  'art/eyes-out.webp', 'art/eyes-sad.webp', 'art/eyes-tears.webp', 'art/eyes-worried.webp', 'art/fire.webp',
  'art/fox-angry.webp', 'art/fox-happy.webp', 'art/fox-joy.webp', 'art/fox-out.webp', 'art/fox-sad.webp',
  'art/fox-worried.webp', 'art/frame.webp', 'art/frog-angry.webp', 'art/frog-happy.webp', 'art/frog-joy.webp',
  'art/frog-out.webp', 'art/frog-sad.webp', 'art/frog-worried.webp', 'art/ghost.webp', 'art/grain.webp',
  'art/lion-angry.webp', 'art/lion-happy.webp', 'art/lion-joy.webp', 'art/lion-out.webp', 'art/lion-sad.webp',
  'art/lion-worried.webp', 'art/logs.webp', 'art/match.webp', 'art/monkey-angry.webp', 'art/monkey-happy.webp',
  'art/monkey-joy.webp', 'art/monkey-out.webp', 'art/monkey-sad.webp', 'art/monkey-worried.webp',
  'art/owl-angry.webp', 'art/owl-happy.webp', 'art/owl-joy.webp', 'art/owl-out.webp', 'art/owl-sad.webp',
  'art/owl-worried.webp', 'art/panda-angry.webp', 'art/panda-happy.webp', 'art/panda-joy.webp',
  'art/panda-out.webp', 'art/panda-sad.webp', 'art/panda-worried.webp', 'art/penguin-angry.webp',
  'art/penguin-happy.webp', 'art/penguin-joy.webp', 'art/penguin-out.webp', 'art/penguin-sad.webp',
  'art/penguin-worried.webp', 'art/pig-angry.webp', 'art/pig-happy.webp', 'art/pig-joy.webp', 'art/pig-out.webp',
  'art/pig-sad.webp', 'art/pig-worried.webp', 'art/puff.webp', 'art/rabbit-angry.webp', 'art/rabbit-happy.webp',
  'art/rabbit-joy.webp', 'art/rabbit-out.webp', 'art/rabbit-sad.webp', 'art/rabbit-worried.webp',
  'art/scene.webp', 'art/shark-angry.webp', 'art/shark-happy.webp', 'art/shark-joy.webp', 'art/shark-out.webp',
  'art/shark-sad.webp', 'art/shark-worried.webp', 'art/smoke.webp', 'art/spark.webp', 'art/spray.webp',
  'art/tex.webp', 'art/tiger-angry.webp', 'art/tiger-happy.webp', 'art/tiger-joy.webp', 'art/tiger-out.webp',
  'art/tiger-sad.webp', 'art/tiger-worried.webp', 'art/title.webp', 'art/token.webp', 'art/wick.webp',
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
