// VID ASA27 PC — service worker: simpan aplikasi di PC supaya bisa dibuka tanpa internet
const VERSI = 'vidasa27pc-v10';
const FILE = ['./', 'index.html', 'manifest.webmanifest', 'ikon-192.png', 'ikon-512.png', 'ikon-maskable.png', 'heic2any.min.js', 'subtitle-worker.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSI).then(c => c.addAll(FILE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('vidasa27pc-') && n !== VERSI).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  // mesin AI Subtitle (Transformers.js + ONNX Runtime dari jsDelivr): simpan sekali, berikutnya dipakai offline
  if (u.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(caches.open('vidasa27pc-ai').then(c => c.match(r).then(x => x || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }))));
    return;
  }
  if (u.origin !== location.origin) return;
  // jaringan dulu (supaya update cepat masuk), kalau offline pakai simpanan
  e.respondWith(fetch(r).then(res => { if (res.ok) { const k = res.clone(); caches.open(VERSI).then(c => c.put(r, k)); } return res; })
    .catch(() => caches.match(r, { ignoreSearch: true }).then(x => x || caches.match('index.html'))));
});
