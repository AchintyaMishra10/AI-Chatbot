// Save the app shell only. Never cache chat requests or the user's responses.
const name = 'mishirji-shell-v1';
async function snapshot() {
  const page = await fetch('/', { cache: 'no-store' });
  if (!page.ok) throw Error('Page unavailable');
  const html = await page.clone().text();
  const assets = [...html.matchAll(/(?:href|src)="(\/_expo\/static\/[^"]+\.(?:js|css))"/g)].map(
    (match) => match[1],
  );
  if (!assets.length) throw Error('Missing app files');
  const cache = await caches.open(name);
  await cache.addAll([...new Set(assets), '/inference.js']);
  await cache.put('/', page);
}
self.addEventListener('install', (event) => event.waitUntil(snapshot().then(() => self.skipWaiting())));
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== location.origin || event.request.method !== 'GET') return;
  const page = url.pathname === '/' && event.request.mode === 'navigate';
  if (!page && url.pathname !== '/inference.js' && !url.pathname.startsWith('/_expo/static/')) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(name);
      const cached = await cache.match(page ? '/' : event.request);
      if (cached && !page) return cached;
      try {
        const response = await fetch(event.request);
        if (response.ok) {
          if (!page) await cache.put(event.request, response.clone());
          return response;
        }
        return cached || response;
      } catch {
        return cached || Response.error();
      }
    })(),
  );
});
