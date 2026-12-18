/* Service Worker de BOTSE · Builds y Mesa
   Estrategia: red primero con respaldo en caché (para que las actualizaciones del
   repositorio lleguen solas) y precarga de los archivos base para uso sin conexión. */
importScripts('./offline-assets.js');
const VERSION = 'botse-v6-offline';
const CORE = [
  './',
  './index.html',
  './styles.css',
  './data.js',
  './rules.js',
  './media.js',
  './i18n-es.js',
  './i18n.js',
  './core.js',
  './views.js',
  './mat.js',
  './city.js',
  './app.js',
  './campaigns.js',
  './offline-assets.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    // si algún archivo falla no se rompe la instalación
    await Promise.all(CORE.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => null)));
    self.skipWaiting();
  })());
});

// Los iconos y medios se precargan tras la activación (y a petición de la página) para no retrasarla.
async function precacheAssets() {
  const c = await caches.open(VERSION);
  for (const u of self.OFFLINE_ASSETS || []) {
    if (await c.match(u, { ignoreSearch: true })) continue;
    await c.add(new Request(u, { cache: 'reload' })).catch(() => null);
  }
}
self.addEventListener('message', (e) => {
  if (e.data === 'precache-assets') e.waitUntil(precacheAssets());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
    // sin await: la precarga no retrasa la activación; la página la vuelve a pedir si se interrumpe
    precacheAssets().catch(() => null);
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;      // datos/imágenes externos: sin tocar
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      // revalida para no servir JS antiguo de la caché HTTP (las navegaciones no admiten opciones)
      const fresh = await (req.mode === 'navigate' ? fetch(req) : fetch(req, { cache: 'no-cache' }));
      if (fresh && fresh.ok) cache.put(req, fresh.clone());
      return fresh;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      // navegación sin conexión: la app completa
      if (req.mode === 'navigate') {
        const shell = await cache.match('./index.html');
        if (shell) return shell;
      }
      return new Response('Sin conexión', { status: 503, statusText: 'offline' });
    }
  })());
});
