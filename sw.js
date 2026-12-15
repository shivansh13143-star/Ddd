/* SK Vision service worker: app shell works offline; three.js, MediaPipe (wasm + ~8 MB hand model) are cached after the first load */
const SHELL = 'skv-shell-v1', LIBS = 'skv-libs-v1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const LIB_HOSTS = ['cdn.jsdelivr.net', 'unpkg.com', 'storage.googleapis.com'];
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== LIBS).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin){            // network first, so updates arrive; cache when offline
    e.respondWith(fetch(r).then(res => { if (res.ok){ const c = res.clone(); caches.open(SHELL).then(k => k.put(r, c)); } return res; })
      .catch(() => caches.match(r, {ignoreSearch: true}).then(m => m || caches.match('index.html'))));
    return;
  }
  if (LIB_HOSTS.includes(u.hostname) && (u.hostname !== 'storage.googleapis.com' || u.pathname.startsWith('/mediapipe-models/'))){
    e.respondWith(caches.open(LIBS).then(async c => {   // cache first; always fetched as CORS so nothing opaque is stored
      const hit = await c.match(u.href); if (hit) return hit;
      const res = await fetch(u.href, {mode: 'cors', credentials: 'omit'});
      if (res.ok) c.put(u.href, res.clone());
      return res;
    }));
  }
});
