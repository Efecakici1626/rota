// İlk açılışta her şeyi saklar; sonra internetsiz de açılır.
// Yeni sürüm yayınlayınca CACHE adındaki sayıyı artır.
const CACHE = 'rota-3';
const FILES = [
  './',
  'style.css',
  'icons.js',
  'data.js',
  'lang.js',
  'map.js',
  'app.js',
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
  'img/map_create.svg',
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
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
