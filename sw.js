/* Guarda la app en el dispositivo para que abra sin señal. Subir el número en cada versión. */
const V = 'navegante-0.8.0';
const F = ['./', 'index.html', 'estilo.css', 'idioma.js', 'nucleo.js', 'app.js', 'maplibre-gl.js', 'maplibre-gl.css', 'pdf.min.js', 'pdf.worker.min.js', 'jszip.min.js', 'bc-700.woff2', 'bc-800.woff2', 'bc-900.woff2', 'ar-600.woff2', 'ar-700.woff2', 'ar-800.woff2', 'icono-192.png', 'icono-512.png', 'manifest.webmanifest', 'ejemplo.kmz', 'ejemplo.pdf'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(F.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('navegante-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
