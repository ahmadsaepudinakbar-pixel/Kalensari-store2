// Live Panel: halaman publik + panel admin + penjadwal FFmpeg. Tanpa dependensi (Node 18+).
const http = require('http'), fs = require('fs'), path = require('path');
const { spawn } = require('child_process');

const PORT = process.env.PORT || 3000;
const PASS = process.env.ADMIN_PASS;
const KEY = process.env.STREAM_KEY;
const VIDEO = process.env.VIDEO || path.join(__dirname, 'siap.mp4');
if (!PASS || !KEY) { console.error('Isi ADMIN_PASS dan STREAM_KEY dulu.'); process.exit(1); }

const DB = path.join(__dirname, 'data.json');
let cfg = { title: 'Live Slow Rock', videoId: '', startAt: '', durasiJam: 0, harian: false, aktif: false };
try { cfg = { ...cfg, ...JSON.parse(fs.readFileSync(DB, 'utf8')) }; } catch {}
const save = () => fs.writeFileSync(DB, JSON.stringify(cfg, null, 1));

// startAt disimpan sebagai "YYYY-MM-DDTHH:MM" dalam WIB (UTC+7)
const ms = s => (s ? new Date(s + ':00+07:00').getTime() : NaN);
const plusDay = s => new Date(ms(s) + 864e5 + 7 * 36e5).toISOString().slice(0, 16);

let ff = null, want = false, manual = false;
function start() {
  if (ff) return;
  ff = spawn('ffmpeg', ['-re', '-stream_loop', '-1', '-i', VIDEO, '-c', 'copy', '-f', 'flv',
    'rtmp://a.rtmp.youtube.com/live2/' + KEY], { stdio: 'ignore' });
  ff.on('exit', () => { ff = null; if (want) setTimeout(() => { if (want && !ff) start(); }, 5000); });
}
function stop() { want = false; if (ff) ff.kill('SIGTERM'); }

setInterval(() => {
  if (manual) return;
  const s = ms(cfg.startAt);
  if (!cfg.aktif || isNaN(s)) return;
  const e = cfg.durasiJam > 0 ? s + cfg.durasiJam * 36e5 : Infinity, n = Date.now();
  if (n >= s && n < e) { if (!want) { want = true; start(); } }
  else if (n >= e) {
    if (want) stop();
    if (cfg.harian) { while (ms(cfg.startAt) + cfg.durasiJam * 36e5 <= n) cfg.startAt = plusDay(cfg.startAt); }
    else cfg.aktif = false;
    save();
  }
}, 15000);

const send = (r, c, o, t = 'application/json') => {
  r.writeHead(c, { 'content-type': t });
  r.end(typeof o === 'string' ? o : JSON.stringify(o));
};
const body = q => new Promise(res => {
  let b = '';
  q.on('data', d => { b += d; if (b.length > 1e5) q.destroy(); });
  q.on('end', () => { try { res(JSON.parse(b || '{}')); } catch { res({}); } });
});
const status = () => ({ ...cfg, live: !!ff, now: Date.now() });
const page = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

http.createServer(async (q, r) => {
  const u = q.url.split('?')[0];
  if (u === '/api/info') {
    return send(r, 200, { title: cfg.title, videoId: cfg.videoId, aktif: cfg.aktif,
      live: !!ff, startMs: ms(cfg.startAt), now: Date.now() });
  }
  if (u.startsWith('/api/admin')) {
    if (q.headers['x-pass'] !== PASS) return send(r, 401, { error: 'Password salah' });
    if (q.method === 'GET') return send(r, 200, status());
    const b = await body(q);
    if (u === '/api/admin') {
      cfg = { ...cfg, title: String(b.title || '').slice(0, 100),
        videoId: String(b.videoId || '').replace(/[^\w-]/g, '').slice(0, 20),
        startAt: String(b.startAt || '').slice(0, 16), durasiJam: Math.max(0, +b.durasiJam || 0),
        harian: !!b.harian, aktif: !!b.aktif };
      save(); return send(r, 200, status());
    }
    if (u === '/api/admin/start') { manual = true; want = true; start(); return send(r, 200, status()); }
    if (u === '/api/admin/stop') { manual = false; cfg.aktif = false; save(); stop(); return send(r, 200, status()); }
  }
  if (u === '/') return send(r, 200, page('index.html'), 'text/html; charset=utf-8');
  if (u === '/admin') return send(r, 200, page('admin.html'), 'text/html; charset=utf-8');
  send(r, 404, { error: 'Tidak ditemukan' });
}).listen(PORT, () => console.log('Live Panel jalan di port ' + PORT));
