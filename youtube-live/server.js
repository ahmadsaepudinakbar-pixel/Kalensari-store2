// Live Panel multi-akun: setiap orang punya akun sendiri (channel YouTube, video, jadwal, stream key sendiri).
// Role "admin" bisa mengelola semua akun. Tanpa dependensi (Node 18+).
const http = require('http'), fs = require('fs'), path = require('path');
const { spawn } = require('child_process');
const crypto = require('crypto');
const os = require('os');

const PORT = process.env.PORT || 3000;
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const DIR = process.env.VIDEO_DIR || path.join(__dirname, 'videos'); // videos/<akun>/*.mp4
const SEC = path.join(__dirname, 'rahasia.json'); // password (hash) + stream key per akun
const DB = path.join(__dirname, 'data.json');     // pengaturan per akun
fs.mkdirSync(DIR, { recursive: true });

// ---------- Password ----------
const scr = (p, salt) => crypto.scryptSync(p, salt, 32).toString('hex');
const mkHash = p => { const salt = crypto.randomBytes(16).toString('hex'); return { salt, hash: scr(p, salt) }; };
const cekSandi = (rec, p) => {
  const a = Buffer.from(scr(String(p || ''), rec && rec.salt ? rec.salt : '0'.repeat(32)));
  const b = Buffer.from(rec && rec.hash ? rec.hash : '0'.repeat(64));
  return !!(rec && rec.hash) && a.length === b.length && crypto.timingSafeEqual(a, b);
};

// ---------- Data akun ----------
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return {}; } };
const rawS = read(SEC), rawD = read(DB);
const DEF = { nama: '', role: 'user', title: 'Live', videoId: '', startAt: '', durasiJam: 0, harian: false, aktif: false,
  mode: 'urut', playlist: null, kuotaMB: 0 };
let U = rawD.users || {};   // id -> pengaturan
let S = rawS.users || {};   // id -> { salt, hash, key }
if (!rawD.users) { // migrasi dari format lama (satu channel) -> akun "admin"
  const o = rawD;
  U.admin = { ...DEF, role: 'admin', nama: 'Admin', title: o.title || 'Live Slow Rock', videoId: o.videoId || '', startAt: o.startAt || '',
    durasiJam: +o.durasiJam || 0, harian: !!o.harian, aktif: !!o.aktif, mode: o.mode === 'acak' ? 'acak' : 'urut',
    playlist: Array.isArray(o.playlist) ? o.playlist : null };
  S.admin = { key: rawS.key || process.env.STREAM_KEY || '', ...(rawS.salt && rawS.hash ? { salt: rawS.salt, hash: rawS.hash } : {}) };
}
for (const id of Object.keys(U)) { U[id] = { ...DEF, ...U[id] }; if (!has(S, id)) S[id] = {}; }
let A = Object.keys(U).find(i => U[i].role === 'admin');
if (!A) { A = 'admin'; U.admin = { ...DEF, role: 'admin', nama: 'Admin', title: 'Live Slow Rock' }; S.admin = S.admin || { key: process.env.STREAM_KEY || '' }; }
if (!S[A].hash) {
  if (!process.env.ADMIN_PASS) { console.error('Isi ADMIN_PASS dulu (dipakai sekali untuk membuat password akun admin).'); process.exit(1); }
  Object.assign(S[A], mkHash(process.env.ADMIN_PASS));
}
const save = () => fs.writeFileSync(DB, JSON.stringify({ users: U }, null, 1));
const saveSec = () => fs.writeFileSync(SEC, JSON.stringify({ users: S }), { mode: 0o600 });

// ---------- Folder & library video ----------
const dirOf = id => path.join(DIR, id), thumbOf = id => path.join(DIR, id, '.thumbs');
const mkdirs = id => fs.mkdirSync(thumbOf(id), { recursive: true });
Object.keys(U).forEach(mkdirs);
const meta = {}; // "akun/nama" -> durasi (detik)
const ada = (id, n) => has(U, id) && /^[^\/\\.][^\/\\]*\.mp4$/i.test(n) && n === path.basename(n) && fs.existsSync(path.join(dirOf(id), n));
function library(id) {
  let fl = [];
  try { fl = fs.readdirSync(dirOf(id), { withFileTypes: true }); } catch {}
  return fl.filter(d => d.isFile() && /^[^.].*\.mp4$/i.test(d.name)).map(d => d.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map(name => { let size = 0; try { size = fs.statSync(path.join(dirOf(id), name)).size; } catch {} return { name, size, durasi: meta[id + '/' + name] }; });
}
const used = id => library(id).reduce((n, v) => n + v.size, 0);
// Migrasi video lama (folder datar) -> videos/<admin>/
try {
  const LAMA = process.env.VIDEO || path.join(__dirname, 'siap.mp4');
  if (fs.existsSync(LAMA) && !fs.existsSync(path.join(dirOf(A), path.basename(LAMA)))) fs.renameSync(LAMA, path.join(dirOf(A), path.basename(LAMA)));
  for (const d of fs.readdirSync(DIR, { withFileTypes: true }))
    if (d.isFile() && /\.mp4$/i.test(d.name) && !fs.existsSync(path.join(dirOf(A), d.name))) fs.renameSync(path.join(DIR, d.name), path.join(dirOf(A), d.name));
  const th = path.join(DIR, '.thumbs');
  if (fs.existsSync(th)) { for (const f of fs.readdirSync(th)) { try { fs.renameSync(path.join(th, f), path.join(thumbOf(A), f)); } catch {} } fs.rmSync(th, { recursive: true, force: true }); }
} catch (e) { console.error('Migrasi video lama gagal:', e.message); }
for (const id of Object.keys(U)) {
  if (!Array.isArray(U[id].playlist)) U[id].playlist = library(id).map(v => v.name);
  if (U[id].mode !== 'acak') U[id].mode = 'urut';
}
save(); saveSec();

const jalan = (cmd, args) => new Promise(res => {
  let out = '';
  const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'ignore'] });
  p.stdout.on('data', d => { out += d; });
  p.on('error', () => res(null));
  p.on('close', c => res(c === 0 ? out : null));
});
const aud = {}, cocok = {}; // ada audio? / h264+aac?
const sig = {}; // "akun/nama" -> tanda parameter video+audio (untuk memilih copy atau encode)
const probe = async (id, n) => {
  const o = await jalan('ffprobe', ['-v', 'error', '-show_entries',
    'format=duration:stream=codec_type,codec_name,profile,level,width,height,pix_fmt,r_frame_rate,sample_rate,channels', '-of', 'json', path.join(dirOf(id), n)]);
  try {
    const j = JSON.parse(o), d = parseFloat(j.format.duration);
    if (d > 0) meta[id + '/' + n] = d;
    const vs = (j.streams || []).find(x => x.codec_type === 'video'), as = (j.streams || []).find(x => x.codec_type === 'audio');
    aud[id + '/' + n] = !!as; cocok[id + '/' + n] = !!(vs && vs.codec_name === 'h264' && as && as.codec_name === 'aac');
    sig[id + '/' + n] = JSON.stringify((j.streams || []).map(x => [x.codec_type, x.codec_name, x.profile, x.level, x.width, x.height, x.pix_fmt, x.r_frame_rate, x.sample_rate, x.channels].join('|')).sort());
  } catch {}
};
Object.keys(U).forEach(id => library(id).forEach(v => probe(id, v.name)));

// Thumbnail dibuat satu per satu (hemat CPU)
let antrian = Promise.resolve(); const sedang = new Map();
function thumb(id, n) {
  const out = path.join(thumbOf(id), n + '.jpg'), k = id + '/' + n;
  if (fs.existsSync(out)) return Promise.resolve(out);
  if (sedang.has(k)) return sedang.get(k);
  const p = (antrian = antrian.then(async () => {
    for (const ss of ['1', '0']) {
      await jalan('ffmpeg', ['-y', '-ss', ss, '-i', path.join(dirOf(id), n), '-frames:v', '1', '-vf', 'scale=320:-2', out]);
      if (fs.existsSync(out) && fs.statSync(out).size > 0) return out;
    }
    return null;
  }).catch(() => null)).finally(() => sedang.delete(k));
  sedang.set(k, p); return p;
}

// ---------- Siaran FFmpeg (satu proses per akun) ----------
// startAt disimpan sebagai "YYYY-MM-DDTHH:MM" dalam WIB (UTC+7)
const ms = s => (s ? new Date(s + ':00+07:00').getTime() : NaN);
const plusDay = s => new Date(ms(s) + 864e5 + 7 * 36e5).toISOString().slice(0, 16);

// Satu putaran daftar (urut / acak). Siaran memanggil ini lagi setiap putaran habis, jadi berputar tanpa henti.
function putaran(id, last) {
  const r = U[id].playlist.filter(n => ada(id, n));
  if (U[id].mode === 'acak') {
    for (let j = r.length - 1; j > 0; j--) { const k = crypto.randomInt(j + 1); [r[j], r[k]] = [r[k], r[j]]; }
    if (r.length > 1 && r[0] === last) [r[0], r[r.length - 1]] = [r[r.length - 1], r[0]];
  }
  return r;
}
const buatDaftar = id => putaran(id, null);
const OUT = process.env.RTMP_BASE || 'rtmp://a.rtmp.youtube.com/live2/';
// Re-encode ke format seragam (dipakai kalau video di daftar berbeda-beda formatnya)
const ENC = ['-vf', 'scale=854:480:force_original_aspect_ratio=decrease,pad=854:480:(ow-iw)/2:(oh-ih)/2,fps=30', '-c:v', 'libx264', '-preset', 'veryfast',
  '-b:v', '1500k', '-maxrate', '1500k', '-bufsize', '3000k', '-g', '60', '-keyint_min', '60', '-sc_threshold', '0', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2', '-af', 'aresample=async=1'];
// Semua video punya parameter yang sama? Kalau ya, cukup disalin (CPU ringan). Kalau tidak, harus di-encode.
const seragam = (id, names) => { const t = names.map(n => sig[id + '/' + n]); return t.every(Boolean) && new Set(t).size === 1; };

const run = {}; const R = id => run[id] || (run[id] = { ff: null, want: false, manual: false, sesi: null, cur: null, resume: null, mode: '', paksa: false, baru: false, t0: 0 });

// ARSITEKTUR: satu proses "pengirim" (ffmpeg -c copy ke YouTube) yang hidup terus selama siaran, membaca MPEG-TS dari stdin.
// Video-video diputar satu per satu oleh proses "pengumpan" terpisah yang menulis ke stdin pengirim.
// Pergantian video hanya mengganti pengumpan, sedangkan koneksi RTMP ke YouTube TIDAK PERNAH putus.
function pengumpan(id, e, offset, copy) {
  const f = path.join(dirOf(id), e.n), k = id + '/' + e.n;
  const masuk = ['-re', ...(e.inpoint ? ['-ss', String(e.inpoint)] : []), '-i', f];
  const keluar = ['-output_ts_offset', offset.toFixed(3), '-muxdelay', '0', '-muxpreload', '0', '-flush_packets', '1', '-f', 'mpegts', 'pipe:1'];
  let args;
  if (copy) args = [...masuk, '-map', '0:v:0', '-map', '0:a:0', '-c', 'copy', ...keluar];
  else if (aud[k] === false) args = [...masuk, '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100', '-map', '0:v:0', '-map', '1:a:0', '-shortest', ...ENC, ...keluar];
  else args = [...masuk, '-map', '0:v:0', '-map', '0:a:0', ...ENC, ...keluar];
  return spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostats', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
}

function start(id) {
  const r = R(id);
  if (r.ff || !has(U, id)) return;
  const key = S[id].key, names = buatDaftar(id);
  if (!key || !names.length) {
    console.error(`[${id}] ${!key ? 'Stream key kosong' : 'Daftar siaran kosong'}, coba lagi 15 detik`);
    setTimeout(() => { if (r.want && !r.ff) start(id); }, 15000);
    return;
  }
  const copy = process.env.ENCODE !== '1' && !r.paksa && seragam(id, names) && names.every(n => cocok[id + '/' + n]);
  r.mode = copy ? 'copy' : 'encode'; r.t0 = Date.now();
  const resume = r.resume; r.resume = null;
  console.log(`[${id}] siaran mulai (${r.mode}${resume ? ', lanjut dari ' + resume.n + ' detik ' + resume.inpoint : ''})`);

  const ses = r.sesi = { stop: false, feeder: null, gagal: false };
  let err = '';
  const enc = r.ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'warning', '-nostats', '-fflags', '+genpts', '-analyzeduration', '3000000', '-probesize', '5000000',
    '-f', 'mpegts', '-i', 'pipe:0', '-c', 'copy', '-bsf:a', 'aac_adtstoasc', '-f', 'flv', OUT + key], { stdio: ['pipe', 'ignore', 'pipe'] });
  enc.stdin.on('error', () => {});
  enc.stderr.on('data', d => { err = (err + d).slice(-600); });
  enc.on('error', e => { console.error(`[${id}] ffmpeg gagal jalan:`, e.message); ses.stop = true; if (r.ff === enc) r.ff = null; if (r.want) setTimeout(() => { if (r.want && !r.ff) start(id); }, 10000); });

  // Pemutar: memutar video satu per satu tanpa memutus koneksi
  (async () => {
    let offset = 0, last = null, antri = resume ? [resume] : [], beruntun = 0;
    while (!ses.stop) {
      if (!antri.length) { const p = putaran(id, last); if (!p.length) break; antri = p.map(n => ({ n })); }
      const e = antri.shift(); last = e.n;
      if (!ada(id, e.n)) continue;
      const t1 = Date.now(), d = meta[id + '/' + e.n];
      r.cur = { n: e.n, inpoint: e.inpoint || 0, t: t1 };
      const p = ses.feeder = pengumpan(id, e, offset, copy);
      let ferr = '';
      p.stderr.on('data', x => { ferr = (ferr + x).slice(-300); });
      p.stdout.on('error', () => {});
      p.stdout.pipe(enc.stdin, { end: false });
      const code = await new Promise(res => { p.on('error', () => res(-1)); p.on('close', c => res(c)); });
      p.stdout.unpipe(enc.stdin); ses.feeder = null;
      if (ses.stop) break;
      const wall = (Date.now() - t1) / 1000;
      if (code === 0) { beruntun = 0; offset += d ? Math.max(0, d - (e.inpoint || 0)) : wall; }
      else {
        offset += wall; beruntun++;
        console.error(`[${id}] video "${e.n}" gagal diputar (kode ${code}), lanjut ke video berikutnya. ${ferr.replace(/\s+/g, ' ')}`);
        if (beruntun >= Math.max(3, names.length)) { ses.gagal = true; break; } // semua video bermasalah: mulai ulang siaran
        if (wall < 1) await new Promise(res => setTimeout(res, 1000));
      }
    }
    if (ses.stop) return;
    if (ses.gagal) enc.kill('SIGTERM'); else enc.stdin.end();
  })().catch(e => { console.error(`[${id}] pemutar error:`, e.message); enc.kill('SIGTERM'); });

  enc.on('exit', code => {
    ses.stop = true; if (ses.feeder) ses.feeder.kill('SIGTERM');
    if (r.ff === enc) r.ff = null;
    if (!r.want) return;
    if (r.baru) { r.baru = false; r.resume = null; }               // daftar diubah admin: mulai dari awal
    else if (code === 0 && !ses.gagal) r.resume = null;            // (jarang) selesai normal: mulai lagi dari awal
    else {                                                         // putus tak terduga: lanjut dari kira-kira tempat yang sama
      const c = r.cur, d = c && meta[id + '/' + c.n], pos = c ? c.inpoint + (Date.now() - c.t) / 1000 : 0;
      r.resume = c && d && pos < d - 3 ? { n: c.n, inpoint: +pos.toFixed(2) } : null;
      if (r.mode === 'copy') r.paksa = true;                       // copy bermasalah: pindah ke encode
      console.error(`[${id}] ffmpeg berhenti (kode ${code}), mulai lagi${r.paksa ? ' dengan encode' : ''}. Log akhir:\n` + err.replace(/rtmp:\/\/\S+/g, 'rtmp://***'));
    }
    setTimeout(() => { if (r.want && !r.ff) start(id); }, Date.now() - r.t0 < 10000 ? 10000 : 2000);
  });
}
function stop(id) {
  const r = R(id); r.want = false; r.paksa = false; r.resume = null;
  if (r.sesi) { r.sesi.stop = true; if (r.sesi.feeder) r.sesi.feeder.kill('SIGTERM'); }
  if (r.ff) r.ff.kill('SIGTERM');
}

setInterval(() => {
  for (const id of Object.keys(U)) {
    const r = R(id), c = U[id];
    if (r.manual) continue;
    const s = ms(c.startAt);
    if (!c.aktif || isNaN(s)) continue;
    const e = c.durasiJam > 0 ? s + c.durasiJam * 36e5 : Infinity, n = Date.now();
    if (n >= s && n < e) { if (!r.want) { r.want = true; r.paksa = false; start(id); } }
    else if (n >= e) {
      if (r.want) stop(id);
      if (c.harian) { while (ms(c.startAt) + c.durasiJam * 36e5 <= n) c.startAt = plusDay(c.startAt); }
      else c.aktif = false;
      save();
    }
  }
}, 15000);

// ---------- Sesi login ----------
const sesi = new Map(), TTL = 12 * 36e5;
const orang = id => ({ id, role: U[id].role, nama: U[id].nama });
function cekSesi(t) {
  const s = sesi.get(String(t || ''));
  if (!s) return null;
  if (s.exp < Date.now() || !has(U, s.id)) { sesi.delete(t); return null; }
  s.exp = Date.now() + TTL; return orang(s.id);
}
const hapusSesi = (id, kecuali) => { for (const [t, s] of sesi) if (s.id === id && t !== kecuali) sesi.delete(t); };
setInterval(() => { for (const [t, s] of sesi) if (s.exp < Date.now()) sesi.delete(t); }, 10 * 60e3);
const gagal = new Map(); // percobaan login gagal per IP

// ---------- Utilitas HTTP ----------
const send = (r, c, o, t = 'application/json') => {
  r.writeHead(c, { 'content-type': t });
  r.end(typeof o === 'string' ? o : JSON.stringify(o));
};
const body = q => new Promise(res => {
  let b = '';
  q.on('data', d => { b += d; if (b.length > 1e5) q.destroy(); });
  q.on('end', () => { try { res(JSON.parse(b || '{}')); } catch { res({}); } });
});
function sistem() {
  let total = os.totalmem(), sedia = os.freemem();
  try { const a = /MemAvailable:\s+(\d+)/.exec(fs.readFileSync('/proc/meminfo', 'utf8')); if (a) sedia = +a[1] * 1024; } catch {}
  let disk = null;
  try { const d = fs.statfsSync(DIR); disk = { total: d.blocks * d.bsize, bebas: d.bavail * d.bsize }; } catch {}
  return { ramTotal: total, ramPakai: Math.max(0, total - sedia), disk, beban: os.loadavg()[0], cpu: os.cpus().length, app: process.memoryUsage().rss };
}
// Status akun `id` yang dilihat oleh `me`
function status(me, id) {
  const lib = library(id), by = Object.fromEntries(lib.map(v => [v.name, v])), c = U[id];
  const o = { id, nama: c.nama, role: c.role, title: c.title, videoId: c.videoId, startAt: c.startAt, durasiJam: c.durasiJam,
    harian: c.harian, aktif: c.aktif, mode: c.mode, kuotaMB: c.kuotaMB,
    playlist: c.playlist.filter(n => by[n]).map(n => by[n]), library: lib, pakai: lib.reduce((n, v) => n + v.size, 0),
    live: !!R(id).ff, modeSiaran: R(id).ff ? R(id).mode : '', now: Date.now(), keyAkhir: (S[id].key || '').slice(-4), me };
  const pn = o.playlist.map(v => v.name);
  o.seragam = pn.length < 2 || seragam(id, pn);
  o.video = o.pakai;
  if (me.role === 'admin') {
    o.sistem = sistem();
    o.akun = Object.keys(U).map(i => ({ id: i, nama: U[i].nama, role: U[i].role, live: !!R(i).ff, kuotaMB: U[i].kuotaMB, pakai: used(i) }));
  }
  return o;
}
const page = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const namaAman = raw => {
  let n = '';
  try { n = decodeURIComponent(String(raw || '')); } catch {}
  n = path.basename(n.replace(/\\/g, '/')).replace(/\.mp4$/i, '').replace(/[^\w .()\-]/g, '_').replace(/^\.+/, '').trim().slice(0, 100);
  return (n || 'video-' + Date.now()) + '.mp4';
};
const unik = (id, n) => {
  const b = n.replace(/\.mp4$/i, ''); let c = n, i = 1;
  while (fs.existsSync(path.join(dirOf(id), c))) c = b + '-' + (i++) + '.mp4';
  return c;
};
const keyOk = k => /^[\w-]{8,60}$/.test(k);

// Token pratinjau berumur pendek (tag <video> tidak bisa mengirim header)
const tokens = new Map();
function kirimVideo(q, r, f) {
  let st; try { st = fs.statSync(f); } catch { return send(r, 404, { error: 'Tidak ditemukan' }); }
  let s = 0, e = st.size - 1, code = 200;
  const h = { 'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'cache-control': 'private, no-store' };
  const m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || '');
  if (m) {
    if (m[1] === '' && m[2] !== '') s = Math.max(0, st.size - +m[2]);
    else { s = +m[1]; if (m[2] !== '') e = Math.min(+m[2], e); }
    if (s > e || s >= st.size) { r.writeHead(416, { 'content-range': 'bytes */' + st.size }); return r.end(); }
    code = 206; h['content-range'] = `bytes ${s}-${e}/${st.size}`;
  }
  h['content-length'] = e - s + 1;
  r.writeHead(code, h);
  const rs = fs.createReadStream(f, { start: s, end: e });
  r.on('close', () => rs.destroy());
  rs.pipe(r);
}

const STATIS = {
  '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json; charset=utf-8', 'no-cache'],
  '/sw.js': ['sw.js', 'text/javascript; charset=utf-8', 'no-cache'],
  '/offline.html': ['offline.html', 'text/html; charset=utf-8', 'no-cache'],
  '/icon-192.png': ['icon-192.png', 'image/png', 'public, max-age=86400'],
  '/icon-512.png': ['icon-512.png', 'image/png', 'public, max-age=86400'],
  '/icon-maskable.png': ['icon-maskable.png', 'image/png', 'public, max-age=86400'],
  '/.well-known/assetlinks.json': ['assetlinks.json', 'application/json; charset=utf-8', 'no-cache'], // dari PWABuilder, untuk APK tanpa bar alamat
};
const selesai = new Map(); // upid -> nama file final (supaya unggahan yang sudah selesai tidak diulang)
const srv = http.createServer(async (q, r) => {
  const u = q.url.split('?')[0], sp = new URL(q.url, 'http://x').searchParams;
  const ip = q.headers['x-real-ip'] || q.socket.remoteAddress;

  // Halaman publik: /?c=<akun>
  if (u === '/api/info') {
    const c = sp.get('c'), id = c ? (has(U, c) ? c : null) : Object.keys(U)[0];
    if (!id) return send(r, 200, { title: 'Channel tidak ditemukan', videoId: '', aktif: false, live: false, startMs: NaN, now: Date.now() });
    const x = U[id];
    return send(r, 200, { title: x.title, videoId: x.videoId, aktif: x.aktif, live: !!R(id).ff, startMs: ms(x.startAt), now: Date.now() });
  }

  if (u === '/api/login' && q.method === 'POST') {
    const g = gagal.get(ip) || { n: 0, t: 0 };
    if (Date.now() - g.t >= 15 * 60e3) g.n = 0;
    if (g.n >= 8) { q.resume(); return send(r, 429, { error: 'Terlalu banyak percobaan. Coba lagi 15 menit lagi' }); }
    const b = await body(q), id = String(b.user || '').trim().toLowerCase();
    if (!(has(U, id) && cekSandi(S[id], b.pass))) { gagal.set(ip, { n: g.n + 1, t: Date.now() }); return send(r, 401, { error: 'Username atau password salah' }); }
    gagal.delete(ip);
    const t = crypto.randomBytes(24).toString('hex');
    sesi.set(t, { id, exp: Date.now() + TTL });
    return send(r, 200, { token: t, me: orang(id) });
  }
  if (u === '/api/logout' && q.method === 'POST') { sesi.delete(String(q.headers['x-token'] || '')); q.resume(); return send(r, 200, { ok: true }); }

  // Pratinjau video: pakai token pendek
  if (u.startsWith('/api/admin/media/') && q.method === 'GET') {
    let n = ''; try { n = decodeURIComponent(u.slice(17)); } catch {}
    const k = tokens.get(sp.get('t'));
    if (!k || k.exp < Date.now() || k.name !== n || !ada(k.id, n)) return send(r, 403, { error: 'Token tidak valid atau kedaluwarsa' });
    return kirimVideo(q, r, path.join(dirOf(k.id), n));
  }

  if (u.startsWith('/api/admin')) {
    const tokenSesi = q.headers['x-token'], me = cekSesi(tokenSesi);
    if (!me) { q.resume(); return send(r, 401, { error: 'Sesi habis, silakan masuk lagi' }); }
    // akun yang dituju: diri sendiri, atau akun lain kalau admin
    const tgt = raw => { const id = raw ? String(raw) : me.id; return has(U, id) && (id === me.id || me.role === 'admin') ? id : null; };

    // ----- Unggah per potongan (bisa dilanjutkan kalau koneksi putus) -----
    if (u === '/api/admin/upload-status' && q.method === 'GET') {
      const id = tgt(sp.get('u')), upid = String(sp.get('upid') || '');
      if (!id || !/^[a-f0-9]{16,32}$/.test(upid)) return send(r, 400, { error: 'Permintaan tidak valid' });
      if (selesai.has(upid)) return send(r, 200, { selesai: true });
      let size = 0; try { size = fs.statSync(path.join(dirOf(id), '.up-' + upid + '.part')).size; } catch {}
      return send(r, 200, { size });
    }
    if (u === '/api/admin/upload-chunk' && q.method === 'POST') {
      const id = tgt(q.headers['x-u']);
      if (!id) { q.resume(); return send(r, 403, { error: 'Akses ditolak' }); }
      const upid = String(q.headers['x-upid'] || ''), off = +q.headers['x-offset'], total = +q.headers['x-total'], len = +q.headers['content-length'] || 0;
      const max = (+process.env.MAX_MB || 4096) * 1048576;
      if (!/^[a-f0-9]{16,32}$/.test(upid) || !(total > 0) || total > max || !(off >= 0) || !len || len > 16 * 1048576 || off + len > total) {
        q.resume(); return send(r, 400, { error: 'Potongan unggahan tidak valid' });
      }
      const kuota = U[id].kuotaMB * 1048576;
      if (kuota && used(id) + total > kuota) { q.resume(); return send(r, 413, { error: 'Kuota penyimpanan akun ini tidak cukup' }); }
      const tmp = path.join(dirOf(id), '.up-' + upid + '.part');
      let size = 0; try { size = fs.statSync(tmp).size; } catch {}
      if (off !== size) { q.resume(); return send(r, 409, { error: 'Posisi tidak cocok', size }); }
      const out = fs.createWriteStream(tmp, { flags: 'a' }); let n = 0;
      q.on('data', d => { n += d.length; });
      q.on('aborted', () => out.destroy());   // potongan setengah jalan tetap tersimpan; klien lanjut dari ukuran file di server
      out.on('error', () => send(r, 500, { error: 'Gagal menyimpan file (disk penuh?)' }));
      out.on('finish', async () => {
        if (n !== len) { let s2 = 0; try { s2 = fs.statSync(tmp).size; } catch {} return send(r, 409, { error: 'Potongan tidak lengkap', size: s2 }); }
        if (off + len < total) return send(r, 200, { size: off + len });
        if (!has(U, id)) { fs.unlink(tmp, () => {}); return send(r, 404, { error: 'Akun sudah dihapus' }); }
        const final = unik(id, namaAman(q.headers['x-name']));
        fs.renameSync(tmp, path.join(dirOf(id), final));
        U[id].playlist.push(final); save();
        selesai.set(upid, final); setTimeout(() => selesai.delete(upid), 36e5);
        await probe(id, final);
        send(r, 200, { selesai: true, ...status(me, id) });
      });
      q.pipe(out);
      return;
    }
    if (u === '/api/admin/upload' && q.method === 'POST') {
      const id = tgt(q.headers['x-u']);
      if (!id) { q.resume(); return send(r, 403, { error: 'Akses ditolak' }); }
      const tmp = path.join(dirOf(id), '.' + crypto.randomBytes(6).toString('hex') + '.part'), max = (+process.env.MAX_MB || 4096) * 1048576;
      const len = +q.headers['content-length'] || 0;
      if (!len || len > max) { q.resume(); return send(r, 413, { error: 'Ukuran file tidak valid atau terlalu besar' }); }
      const kuota = U[id].kuotaMB * 1048576;
      if (kuota && used(id) + len > kuota) { q.resume(); return send(r, 413, { error: 'Kuota penyimpanan akun ini tidak cukup' }); }
      const nama = namaAman(q.headers['x-name']);
      const out = fs.createWriteStream(tmp); let n = 0;
      q.on('data', d => { n += d.length; });
      q.on('aborted', () => { out.destroy(); fs.unlink(tmp, () => {}); });
      out.on('error', () => { fs.unlink(tmp, () => {}); send(r, 500, { error: 'Gagal menyimpan file (disk penuh?)' }); });
      out.on('finish', async () => {
        if (n !== len) { fs.unlink(tmp, () => {}); return send(r, 400, { error: 'Unggahan tidak lengkap' }); }
        if (!has(U, id)) { fs.unlink(tmp, () => {}); return send(r, 404, { error: 'Akun sudah dihapus' }); }
        const final = unik(id, nama);
        fs.renameSync(tmp, path.join(dirOf(id), final));
        U[id].playlist.push(final); save();
        await probe(id, final);
        send(r, 200, status(me, id));
      });
      q.pipe(out);
      return;
    }
    if (u.startsWith('/api/admin/thumb/') && q.method === 'GET') {
      const id = tgt(sp.get('u'));
      let n = ''; try { n = decodeURIComponent(u.slice(17)); } catch {}
      if (!id || !ada(id, n)) return send(r, 404, { error: 'Tidak ditemukan' });
      const f = await thumb(id, n);
      if (!f) return send(r, 404, { error: 'Thumbnail gagal dibuat' });
      r.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400' });
      return fs.createReadStream(f).pipe(r);
    }
    if (q.method === 'GET') {
      const id = tgt(sp.get('u'));
      return id ? send(r, 200, status(me, id)) : send(r, 403, { error: 'Akses ditolak' });
    }

    const b = await body(q);
    const id = tgt(b.u);
    const adminSaja = () => { if (me.role !== 'admin') { send(r, 403, { error: 'Hanya admin yang boleh' }); return false; } return true; };

    // ----- kelola akun (admin) -----
    if (u === '/api/admin/akun/baru') {
      if (!adminSaja()) return;
      const nid = String(b.id || '').trim().toLowerCase(), nama = String(b.nama || '').trim().slice(0, 40), pw = String(b.pass || ''), key = String(b.key || '').trim();
      if (!/^[a-z0-9][a-z0-9_-]{2,19}$/.test(nid)) return send(r, 400, { error: 'Username 3-20 karakter: huruf kecil, angka, - atau _' });
      if (has(U, nid)) return send(r, 400, { error: 'Username sudah dipakai' });
      if (pw.length < 10) return send(r, 400, { error: 'Password minimal 10 karakter' });
      if (key && !keyOk(key)) return send(r, 400, { error: 'Format stream key tidak valid' });
      U[nid] = { ...DEF, nama: nama || nid, title: nama || nid, playlist: [], kuotaMB: Math.max(0, +b.kuotaMB || 0) };
      S[nid] = { key, ...mkHash(pw) };
      mkdirs(nid); save(); saveSec();
      return send(r, 200, status(me, id || me.id));
    }
    if (u === '/api/admin/akun/ubah') {
      if (!adminSaja()) return;
      const t = String(b.id || '');
      if (!has(U, t)) return send(r, 404, { error: 'Akun tidak ditemukan' });
      if (b.nama !== undefined) U[t].nama = String(b.nama).trim().slice(0, 40) || t;
      if (b.kuotaMB !== undefined) U[t].kuotaMB = Math.max(0, +b.kuotaMB || 0);
      save(); return send(r, 200, status(me, id || me.id));
    }
    if (u === '/api/admin/akun/reset') {
      if (!adminSaja()) return;
      const t = String(b.id || ''), pw = String(b.pass || '');
      if (!has(U, t)) return send(r, 404, { error: 'Akun tidak ditemukan' });
      if (pw.length < 10) return send(r, 400, { error: 'Password minimal 10 karakter' });
      Object.assign(S[t], mkHash(pw)); saveSec();
      hapusSesi(t, t === me.id ? tokenSesi : undefined);
      return send(r, 200, status(me, id || me.id));
    }
    if (u === '/api/admin/akun/hapus') {
      if (!adminSaja()) return;
      const t = String(b.id || '');
      if (!has(U, t)) return send(r, 404, { error: 'Akun tidak ditemukan' });
      if (t === me.id) return send(r, 400, { error: 'Tidak bisa menghapus akunmu sendiri' });
      stop(t); hapusSesi(t);
      fs.rmSync(dirOf(t), { recursive: true, force: true }); fs.unlink(path.join(__dirname, 'playlist-' + t + '.txt'), () => {});
      for (const k of Object.keys(meta)) if (k.startsWith(t + '/')) { delete meta[k]; delete sig[k]; }
      delete U[t]; delete S[t]; delete run[t]; save(); saveSec();
      return send(r, 200, status(me, me.id));
    }

    // ----- ganti password sendiri -----
    if (u === '/api/admin/sandi') {
      const pb = String(b.passBaru || '');
      if (!cekSandi(S[me.id], b.passLama)) return send(r, 400, { error: 'Password lama salah' });
      if (pb.length < 10) return send(r, 400, { error: 'Password baru minimal 10 karakter' });
      Object.assign(S[me.id], mkHash(pb)); saveSec(); hapusSesi(me.id, tokenSesi);
      return send(r, 200, status(me, id || me.id));
    }

    // ----- per akun -----
    if (!id) return send(r, 403, { error: 'Akses ditolak' });
    if (u === '/api/admin/token') {
      const n = String(b.name || '');
      if (!ada(id, n)) return send(r, 404, { error: 'Video tidak ditemukan' });
      for (const [k, v] of tokens) if (v.exp < Date.now()) tokens.delete(k);
      const t = crypto.randomBytes(24).toString('hex');
      tokens.set(t, { id, name: n, exp: Date.now() + 30 * 60e3 });
      return send(r, 200, { t });
    }
    if (u === '/api/admin/playlist') {
      const order = Array.isArray(b.order) ? [...new Set(b.order.map(String).filter(n => ada(id, n)))] : [];
      const mode = b.mode === 'acak' ? 'acak' : 'urut';
      const berubah = JSON.stringify([order, mode]) !== JSON.stringify([U[id].playlist, U[id].mode]);
      U[id].playlist = order; U[id].mode = mode; save();
      if (berubah && R(id).ff) { const x = R(id); x.baru = true; x.paksa = false; x.ff.kill('SIGTERM'); } // siaran jalan: mulai ulang sebentar lagi dengan daftar baru
      return send(r, 200, status(me, id));
    }
    if (u === '/api/admin/hapus') {
      const n = String(b.name || '');
      if (!ada(id, n)) return send(r, 404, { error: 'Video tidak ditemukan' });
      U[id].playlist = U[id].playlist.filter(x => x !== n); save();
      try { fs.unlinkSync(path.join(dirOf(id), n)); } catch {}
      fs.unlink(path.join(thumbOf(id), n + '.jpg'), () => {}); delete meta[id + '/' + n]; delete sig[id + '/' + n];
      return send(r, 200, status(me, id));
    }
    if (u === '/api/admin/rahasia') { // stream key
      const key = String(b.key || '').trim();
      if (!keyOk(key)) return send(r, 400, { error: 'Format stream key tidak valid' });
      S[id].key = key; saveSec();
      return send(r, 200, status(me, id));
    }
    if (u === '/api/admin') {
      U[id] = { ...U[id], title: String(b.title || '').slice(0, 100),
        videoId: String(b.videoId || '').replace(/[^\w-]/g, '').slice(0, 24),
        startAt: String(b.startAt || '').slice(0, 16), durasiJam: Math.max(0, +b.durasiJam || 0),
        harian: !!b.harian, aktif: !!b.aktif };
      save(); return send(r, 200, status(me, id));
    }
    if (u === '/api/admin/start') {
      if (!S[id].key) return send(r, 400, { error: 'Stream key belum diisi' });
      if (!buatDaftar(id).length) return send(r, 400, { error: 'Daftar video siaran masih kosong' });
      const x = R(id); x.manual = true; x.want = true; x.paksa = false; start(id); return send(r, 200, status(me, id));
    }
    if (u === '/api/admin/stop') { const x = R(id); x.manual = false; U[id].aktif = false; save(); stop(id); return send(r, 200, status(me, id)); }
  }
  // File PWA (daftar putih, tidak ada akses ke file lain)
  if (has(STATIS, u) && (q.method === 'GET' || q.method === 'HEAD')) {
    const [f, tipe, cc] = STATIS[u];
    let b; try { b = fs.readFileSync(path.join(__dirname, f)); } catch { return send(r, 404, { error: 'Tidak ditemukan' }); }
    const h = { 'content-type': tipe, 'content-length': b.length, 'cache-control': cc };
    if (u === '/sw.js') h['service-worker-allowed'] = '/';
    r.writeHead(200, h); return r.end(q.method === 'HEAD' ? undefined : b);
  }
  if (u === '/') return send(r, 200, page('index.html'), 'text/html; charset=utf-8');
  if (u === '/admin') return send(r, 200, page('admin.html'), 'text/html; charset=utf-8');
  send(r, 404, { error: 'Tidak ditemukan' });
});
srv.requestTimeout = 0;      // Node 18+ default-nya memutus request yang lebih dari 5 menit (unggahan besar dari HP)
srv.headersTimeout = 60000;
srv.listen(PORT, () => console.log('Live Panel jalan di port ' + PORT));
// Bersihkan sisa unggahan yang tidak dilanjutkan > 2 hari
setInterval(() => { for (const id of Object.keys(U)) { try { for (const f of fs.readdirSync(dirOf(id))) { if (!/^\.up-[a-f0-9]+\.part$/.test(f)) continue; const p = path.join(dirOf(id), f); if (Date.now() - fs.statSync(p).mtimeMs > 48 * 36e5) fs.unlinkSync(p); } } catch {} } }, 36e5);
