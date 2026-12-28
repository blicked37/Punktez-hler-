const V = 'pz-v5';
const FILES = ['./', 'index.html', 'app.js?v=5', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'data/planechase.json?v=1'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  // nur eigene Caches löschen – der Ursprung blicked37.github.io wird mit anderen Apps geteilt
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pz-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; })
    .catch(() => caches.open(V).then(c => c.match(e.request, { ignoreSearch: false })).then(r => r || caches.open(V).then(c => c.match('index.html')))));
});
