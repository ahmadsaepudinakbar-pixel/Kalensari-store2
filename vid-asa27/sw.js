// VID ASA27 — service worker: simpan aplikasi di HP supaya bisa dibuka tanpa internet
const VERSI = 'vid-asa27-v17';
const FILE = ['./', 'index.html', 'manifest.webmanifest', 'ikon-192.png', 'ikon-512.png', 'ikon-maskable.png', 'heic2any.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSI).then(c => c.addAll(FILE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== VERSI).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  // jaringan dulu (supaya update cepat masuk), kalau offline pakai simpanan
  e.respondWith(fetch(r).then(res => { if (res.ok) { const k = res.clone(); caches.open(VERSI).then(c => c.put(r, k)); } return res; })
    .catch(() => caches.match(r, { ignoreSearch: true }).then(x => x || caches.match('index.html'))));
});
