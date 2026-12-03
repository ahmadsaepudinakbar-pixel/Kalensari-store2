// VID ASA27 — service worker: simpan aplikasi di HP supaya bisa dibuka tanpa internet
const VERSI = 'vid-asa27-v24';
const FILE = ['./', 'index.html', 'manifest.webmanifest', 'ikon-192.png', 'ikon-512.png', 'ikon-maskable.png', 'heic2any.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSI).then(c => c.addAll(FILE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== VERSI).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request;
  // file .asep yang dibagikan dari WhatsApp / pengelola file (Bagikan → VID ASA27): simpan sebentar lalu buka di aplikasi
  if (r.method === 'POST' && new URL(r.url).pathname.endsWith('/terima-asep')) {
    e.respondWith((async () => {
      try { const fd = await r.formData(), f = fd.get('f'); if (f && f.size) await (await caches.open('asep-masuk')).put('./asep-masuk', new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-nama': encodeURIComponent(f.name || 'proyek.asep') } })); } catch (x) { }
      return Response.redirect('./?asepMasuk=1', 303);
    })()); return;
  } if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  // jaringan dulu (supaya update cepat masuk), kalau offline pakai simpanan
  e.respondWith(fetch(r).then(res => { if (res.ok) { const k = res.clone(); caches.open(VERSI).then(c => c.put(r, k)); } return res; })
    .catch(() => caches.match(r, { ignoreSearch: true }).then(x => x || caches.match('index.html'))));
});
