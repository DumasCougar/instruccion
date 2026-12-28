// Instrucción · funciona sin conexión con lo último que cargó
const V = 'instruccion-0.20.1';
const SHELL = ['./', 'index.html', 'style.css?v=0.20.1', 'app.js?v=0.20.1', 'avatar.js?v=0.20.1', 'pruebas.js?v=0.20.1', 'contador.js?v=0.20.1', 'grupo.js?v=0.20.1', 'retos.js?v=0.20.1', 'saco.js?v=0.20.1', 'diana.js?v=0.20.1', 'anim.js?v=0.20.1', 'voz/index.json', '/rancho/familia/cuenta.js?v=2', 'manifest.webmanifest', 'icons/logo.svg', 'icons/icon-192.png', 'icons/favicon-32.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('instruccion-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.hostname.endsWith('supabase.co')) return;
  if ((u.origin === location.origin && (u.pathname.includes('/instruccion/') || u.pathname.includes('/rancho/familia/'))) || u.hostname.includes('fonts.g')) {
    e.respondWith(fetch(e.request, u.origin === location.origin ? { cache: 'no-cache' } : undefined).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
  }
});
