// The production build supplies the exact shell paths and their content hash.
const prefix = 'cpr-shell-' + self.registration.scope + '-';
const name = prefix + VERSION;
const assets = SHELL.map(path => new URL(path, self.registration.scope).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(name).then(cache =>
    cache.addAll(assets.map(url => new Request(url, { cache: 'reload' })))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== name) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data === 'apply-update') event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (event.request.mode === 'navigate') url.search = '';
  if (url.href === self.registration.scope) url.pathname += 'index.html';
  if (!assets.includes(url.href)) return;
  event.respondWith(caches.open(name).then(cache => cache.match(url.href))
    .then(hit => hit || fetch(event.request)));
});
