// Service worker de SIDEWAYS: primero red, y si no hay conexión, lo último que se descargó (así el juego abre sin internet).
const V = 'sideways-v62';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== V) await caches.delete(k); await self.clients.claim(); })()); });
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    // siempre la red, nunca la caché HTTP del navegador (si no, mezcla módulos viejos y nuevos)
    try { const res = await fetch(r, { cache: 'no-store' }); if (res.ok) { const c = await caches.open(V); c.put(r, res.clone()); } return res; }
    catch (err) { const c = await caches.match(r); if (c) return c; throw err; }
  })());
});
