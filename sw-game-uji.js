/* Service worker Kalensari Game Uji (Advanced Server)
   - Kode (html/js/json): jaringan dulu, cadangan dari cache → versi uji selalu terbaru
   - Aset (model GLB, gambar, suara) & three.js dari CDN: cache dulu, diperbarui di belakang layar
   Naikkan VERSI kalau ingin membuang cache lama. */
const VERSI = 'kg-uji-v1';
const CACHE = VERSI;
const INTI = [
  'game3d-uji.html',
  'manifest-game-uji.webmanifest',
  'config.js',
  'qr-mini.js',
  'icons/game-uji-favicon-48.png',
  'icons/game-uji-apple-touch-icon.png'
];
const CDN = ['https://cdn.jsdelivr.net/'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      // satu file gagal tidak membatalkan pemasangan
      .then(c => Promise.all(INTI.map(u => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith('kg-uji-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const simpan = (req, res) => {
  if (res && (res.ok || res.type === 'opaque') && res.status !== 206) {
    const salin = res.clone();
    caches.open(CACHE).then(c => c.put(req, salin)).catch(() => {});
  }
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return; // suara/video berpotongan: biarkan browser
  const url = new URL(req.url);
  const samaAsal = url.origin === self.location.origin;
  const dariCDN = CDN.some(p => req.url.startsWith(p));
  if (!samaAsal && !dariCDN) return; // Supabase, API, dll: jangan disentuh

  const kode = req.mode === 'navigate' || /\.(html|js|json|webmanifest)$/i.test(url.pathname);

  if (samaAsal && kode) {
    // jaringan dulu
    e.respondWith(
      fetch(req).then(res => simpan(req, res)).catch(() =>
        caches.match(req).then(r => r || (req.mode === 'navigate' ? caches.match('game3d-uji.html') : Response.error()))
      )
    );
    return;
  }

  // aset berat: cache dulu + perbarui di belakang layar
  e.respondWith(
    caches.match(req).then(cache => {
      const ambil = fetch(req).then(res => simpan(req, res)).catch(() => cache);
      return cache || ambil;
    })
  );
});
