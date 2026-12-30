// İlk açılışta her şeyi saklar; sonra internetsiz de açılır.
// Yeni sürüm yayınlayınca CACHE adındaki sayıyı ve ?v= sayılarını (index.html'dekilerle birlikte) artır.
const CACHE = 'rota-7';
const FILES = [
  './',
  'style.css?v=7',
  'icons.js?v=7',
  'data.js?v=7',
  'lang.js?v=7',
  'map.js?v=7',
  'app.js?v=7',
  'manifest.webmanifest',
  'fonts/Book.woff',
  'fonts/Demi.woff',
  'fonts/ExtraBoldOblique.woff',
  'fonts/Heavy.woff',
  'fonts/Light.woff',
  'fonts/Medium.woff',
  'icons/180.png',
  'icons/192.png',
  'icons/512.png',
  'img/canal-s.jpg',
  'img/canal.jpg',
  'img/houses-s.jpg',
  'img/houses.jpg',
  'img/map_world.svg',
  'img/map_world-dark.svg',
  'img/map_create.svg',
  'img/map_create-dark.svg',
  'img/odunpazari-s.jpg',
  'img/odunpazari.jpg',
  'img/omm-s.jpg',
  'img/omm.jpg',
  'img/park-s.jpg',
  'img/park.jpg',
  'img/river-s.jpg',
  'img/river.jpg',
  'img/street-s.jpg',
  'img/street.jpg',
  'img/tree-s.jpg',
  'img/tree.jpg',
  'img/kursunlu-s.jpg',
  'img/kursunlu.jpg',
  'img/kopru-s.jpg',
  'img/kopru.jpg',
  'img/sazova-s.jpg',
  'img/sazova.jpg',
  'img/selale-s.jpg',
  'img/selale.jpg',
  'img/odaart-s.jpg',
  'img/odaart.jpg',
  'img/kentpark-s.jpg',
  'img/kentpark.jpg',
  'img/opus-s.jpg',
  'img/opus.jpg',
  'img/evler-s.jpg',
  'img/evler.jpg',
  'img/eldem-s.jpg',
  'img/eldem.jpg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('rota-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Sayfa: önce internetten en yeni sürüm; internet yoksa ya da yavaşsa saklanan.
  if (e.request.mode === 'navigate') return e.respondWith(page(e.request));
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});

async function page(request) {
  const saved = await caches.match('./');
  const fresh = fetch(request.url, { cache: 'no-cache' }).then((r) => (r.ok ? r : saved || r));
  if (!saved) return fresh;
  return Promise.race([fresh.catch(() => saved), new Promise((r) => setTimeout(r, 3000, saved))]);
}
