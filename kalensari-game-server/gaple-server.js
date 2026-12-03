// Kalensari Game – GAPLE ONLINE (Gaple Pos Ronda) · wasit di server
// 4 kursi saling lawan (tanpa tim). Kursi kosong / pemain keluar diisi bot. Server yang mengocok, mengecek langkah & menghitung poin
// (HP pemain tidak bisa curang: kartu lawan tidak pernah dikirim sebelum ronde selesai).
// Aturan poin: awal 0 (boleh minus) · lewat −10, pembuat lewat (pemasang kartu terakhir) +10 · kartu habis = menang +10 ·
// gaple (meja terkunci): 3 lawan lewat (−10, penggaple +10 dari tiap yang lewat), lalu titik dihitung: paling sedikit menang +10,
// penggaple yang kalah hitungan −20 · titik paling banyak −10 · tanpa target: poin di meja berlanjut terus.
// Pesan klien: gpBuat · gpGabung {code} · gpCepat · gpMulai · gpMain {k:[a,b], sisi:'L'|'R'} · gpLanjut · gpLempar {ke, e} · gpPing
//              gpChat {x} · gpIce · gpRtc {ke, d} · gpMic {on} · gpKeluar
const BOT_NAMA = ['Kunti', 'Ocong', 'Tuyul', 'Buto', 'Lutung', 'Genderuwo', 'Blorong', 'Wewe'];
const BOT_AV = { Kunti: '👻', Ocong: '🧟', Tuyul: '👶', Buto: '👹', Lutung: '🐒', Genderuwo: '🦍', Blorong: '🐍', Wewe: '🧙' };
const TARGETS = [50, 100, 150];
const WAKTU_GILIRAN = 25000;      // pemain manusia: 25 dtk lalu dijalankan otomatis
const TUNGGU_PUTUS = 300000;      // pemain yang ngelag/putus (buka WA, pindah tab) boleh kembali ke kursinya; room tanpa pemain ditunggu 5 menit
const CEPAT_TUNGGU = 20000;       // Cari Acak: tunggu teman 20 dtk lalu kursi kosong diisi bot
const JEDA_PINDAH = 2000;         // minimal 2 dtk sebelum giliran pindah ke pemain berikutnya (termasuk lewat)
const LANJUT_OTO = 5000;          // ronde berikutnya mulai otomatis 5 dtk setelah hasil
const LEMPAR = ['💣', '🩴', '🍅', '🥚', '🐔', '💩', '🌹', '👍', '🥂'];   // emoji yang bisa dilempar ke pemain lain
// Tanpa target / juara: poin di meja terus berlanjut selama room masih ada.
// ---------- POIN GAPLE BERLANJUT (seperti rank, sekadar poin) ----------
// Tiap ronde online, perubahan poin di meja ditambahkan ke total pemain (disimpan di file JSON di server).
// Room dari Main Bareng selalu dihitung (walau sendirian lawan bot); Cari Acak butuh minimal 2 pemain sungguhan. Batas bawah −100.
// Poin minus dipulihkan ke 0 setelah 3 hari (hitung mundur dimulai saat total pertama kali jadi minus).
const fs = require('fs'), path = require('path');
const POIN_FILE = process.env.GP_POIN_FILE || path.join(__dirname, 'gaple-poin.json');
const POIN_MIN = -100, PULIH_MS = 3 * 24 * 3600 * 1000;

module.exports = function gapleServer({ send, clean, chatSaring, iceUntuk, kodeDipakai, selesai }) {
  const rooms = new Map();        // kode → room
  const kodeBaru = () => { let c; do { c = 'G' + Math.floor(100 + Math.random() * 900); } while (rooms.has(c) || (kodeDipakai && kodeDipakai(c))); return c; };
  const titik = k => k[0] + k[1], jumlah = h => h.reduce((s, k) => s + titik(k), 0), balak = k => k[0] === k[1];
  const kursiWs = (r, ws) => r.kursi.findIndex(k => k && k.ws === ws);
  // ---- penyimpanan poin: kunci 'a:PB0001' (akun) atau 'p:pid' (HP, belum login) → { n, p, m (sejak minus), r (jumlah ronde), t }
  let POIN = {}; try { POIN = JSON.parse(fs.readFileSync(POIN_FILE, 'utf8')) || {}; } catch (e) { POIN = {}; }
  let simpanTO = null;
  const simpan = () => { if (simpanTO) return; simpanTO = setTimeout(() => { simpanTO = null; fs.writeFile(POIN_FILE + '.tmp', JSON.stringify(POIN), e => { if (!e) fs.rename(POIN_FILE + '.tmp', POIN_FILE, () => { }); }); }, 2000); };
  function kunciWs(ws) {
    if (!ws) return '';
    if (ws.akun) { const a = 'a:' + ws.akun, p = ws.pid && 'p:' + ws.pid; if (p && POIN[p] && !POIN[a]) { POIN[a] = POIN[p]; delete POIN[p]; simpan(); } return a; }   // baru login: poin HP pindah ke akun
    return ws.pid ? 'p:' + ws.pid : '';
  }
  function pulihkan(e, now = Date.now()) { if (e && e.p < 0 && e.m && now - e.m >= PULIH_MS) { e.p = 0; e.m = 0; simpan(); } return e; }
  function infoPoin(kc, riwayat) { const e = pulihkan(POIN[kc]); if (!e) return { p: 0, pulih: 0, r: 0, w: 0, g: 0, h: [] }; const o = { p: e.p, pulih: e.p < 0 && e.m ? Math.max(0, e.m + PULIH_MS - Date.now()) : 0 }; if (riwayat) Object.assign(o, { r: e.r || 0, w: e.w || 0, g: e.g || 0, h: e.h || [] }); return o; }
  function tambahPoin(kc, n, d, h) {   // h = catatan riwayat ronde {k:'M'|'G'|'K'|'X', s: sisa titik, l: jumlah pemain sungguhan}
    if (!kc) return; const now = Date.now(), e = pulihkan(POIN[kc] || (POIN[kc] = { n, p: 0, m: 0, r: 0, t: now }), now);
    e.n = n || e.n; e.p = Math.max(POIN_MIN, e.p + d); e.r++; e.t = now;
    if (h) { if (h.k === 'M') e.w = (e.w || 0) + 1; if (h.k === 'G') e.g = (e.g || 0) + 1; (e.h = e.h || []).unshift({ t: now, d, k: h.k, s: h.s, l: h.l, p: e.p }); if (e.h.length > 20) e.h.length = 20; }
    if (e.p < 0) { if (!e.m) e.m = now; } else e.m = 0;
    simpan();
  }
  function papan() { const now = Date.now(); return Object.values(POIN).map(e => pulihkan(e, now)).filter(e => e.r > 0).sort((a, b) => b.p - a.p || b.r - a.r).slice(0, 10).map(e => ({ n: e.n, p: e.p })); }
  const manusia = r => r.kursi.filter(k => k && k.ws);

  function kocok() { const d = []; for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) d.push([a, b]); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[d[i], d[j]] = [d[j], d[i]]; } return d; }
  function botBaru(r) { const dipakai = new Set(r.kursi.filter(Boolean).map(k => k.n)); const n = BOT_NAMA.filter(x => !dipakai.has(x)).sort(() => Math.random() - .5)[0] || 'Bot'; return { ws: null, id: -1 - Math.floor(Math.random() * 1e6), n, av: BOT_AV[n] || '🤖', bot: true, poin: 0, d: 0, tangan: [] }; }

  // ---------- kiriman keadaan ke tiap pemain (kartu lawan disembunyikan) ----------
  function kirimRoom(r, ev) {
    const G = r.g, umum = {
      t: 'gpRoom', code: r.code, state: r.state, host: r.kursi.findIndex(k => k && k.ws === r.host), target: r.target, pub: !!r.pub,
      kursi: r.kursi.map(k => k ? { id: k.id, n: k.n, av: k.av || '', f: k.f || '', bot: !!k.bot, poin: k.poin, d: k.d, jml: k.tangan.length, mic: k.mic ? 1 : 0, a: k.ws && k.ws.akun || '' } : null),
      ronde: G ? G.ronde : 0, rantai: G ? G.rantai : [], L: G ? G.L : null, R: G ? G.R : null, giliran: G ? G.giliran : -1, langkah: G ? G.langkah : 0,
      wajib: G && G.wajib ? 1 : 0, batas: G && G.batasT ? Math.max(0, G.batasT - Date.now()) : 0, ev: ev || null,
      hasil: r.hasil || null, juara: -1, tunggu: r.cepatT ? Math.max(0, r.cepatT - Date.now()) : 0, lanjut: r.lanjutT ? Math.max(0, r.lanjutT - Date.now()) : 0
    };
    umum.hitung = r.g && r.g.hitung ? 1 : 0; umum.catat = r.catat || null;
    r.kursi.forEach((k, i) => { if (k && k.ws) send(k.ws, { ...umum, aku: i, tangan: k.tangan, total: infoPoin(kunciWs(k.ws)) }); });
  }

  // ---------- permainan ----------
  function bisaDi(G, k) {
    if (!G.rantai.length) return G.wajib && !(k[0] === 6 && k[1] === 6) ? [] : ['L'];
    const u = []; if (k[0] === G.L || k[1] === G.L) u.push('L'); if ((k[0] === G.R || k[1] === G.R) && !(G.L === G.R && u.length)) u.push('R'); return u;
  }
  function mulaiPertandingan(r) {
    clearTimeout(r.cepatTO); r.cepatT = 0;
    for (let i = 0; i < 4; i++) if (!r.kursi[i]) r.kursi[i] = botBaru(r);
    r.kursi.forEach(k => { k.poin = 0; k.d = 0; });
    r.state = 'main'; r.juara = null; r.hasil = null; r.g = { ronde: 0, mulai: -1, langkah: 0 };
    rondeBaru(r);
  }
  function rondeBaru(r) {
    const G = r.g, d = kocok(); G.ronde++; r.hasil = null; r.state = 'main'; clearTimeout(r.lanjutTO); r.lanjutTO = null; r.lanjutT = 0;
    r.kursi.forEach((k, i) => { k.tangan = d.slice(i * 7, i * 7 + 7).sort((x, y) => titik(x) - titik(y)); k.d = 0; });
    G.rantai = []; G.L = null; G.R = null; G.lewat = 0; G.terakhir = -1; G.selesai = false; r.catat = null;
    r.kursi.forEach(k => { k.kunci = k.ws ? kunciWs(k.ws) : ''; });   // pemilik kursi ronde ini (kalau keluar di tengah ronde, hasil ronde tetap dicatat untuknya)
    G.hitung = r.kursi.filter(k => k.kunci).length >= (r.lb ? 1 : 2);   // room Main Bareng: selalu dihitung (walau sendirian lawan 3 bot) · Cari Acak: minimal 2 pemain sungguhan
    if (G.mulai < 0) { G.giliran = r.kursi.findIndex(k => k.tangan.some(x => x[0] === 6 && x[1] === 6)); G.wajib = true; } else { G.giliran = G.mulai; G.wajib = false; }
    const kw = r.kursi.map((k, i) => k.tangan.filter(balak).length >= 4 ? i : -1).filter(i => i >= 0); kw.forEach(i => ubah(r, i, 40));   // KWARTET: pegang ≥ 4 balak saat dibagi → +40
    giliranMulai(r, { k: 'ronde', i: G.giliran, kw });
  }
  function giliranMulai(r, ev) {
    const G = r.g; clearTimeout(G.to); G.langkah++; const t = G.langkah, k = r.kursi[G.giliran];
    if (!manusia(r).length) { r.jeda = true; G.batasT = 0; return; }   // semua pemain sedang putus: permainan dijeda sampai ada yang kembali
    const bisa = k.tangan.some(x => bisaDi(G, x).length);
    G.batasT = k.ws && bisa ? Date.now() + WAKTU_GILIRAN : 0;
    kirimRoom(r, ev);
    if (!bisa) { G.to = setTimeout(() => { if (G.langkah === t && !G.selesai) lewat(r); }, JEDA_PINDAH); return; }   // tidak punya kartu cocok: lewat setelah 2 dtk
    if (!k.ws) { G.to = setTimeout(() => { if (G.langkah === t && !G.selesai) jalanBot(r); }, JEDA_PINDAH + Math.random() * 700); return; }   // bot: minimal 2 dtk
    G.to = setTimeout(() => { if (G.langkah === t && !G.selesai) jalanBot(r, true); }, WAKTU_GILIRAN);   // kelamaan → dijalankan otomatis
  }
  function otakBot(r, pi) {
    const G = r.g, p = r.kursi[pi]; let best = null, bs = -1e9;
    p.tangan.forEach((k, ki) => bisaDi(G, k).forEach(sisi => {
      const lama = !G.rantai.length ? null : sisi === 'L' ? G.L : G.R, baru = lama == null ? k[1] : (k[0] === lama ? k[1] : k[0]);
      const punya = p.tangan.filter((q, j) => j !== ki && (q[0] === baru || q[1] === baru)).length;
      let s = titik(k) * 1.2 + (balak(k) ? 6 : 0) + punya * 3 + Math.random() * 2;
      if (G.rantai.length) {
        const nL = sisi === 'L' ? baru : G.L, nR = sisi === 'R' ? baru : G.R, cocok = x => x[0] === nL || x[1] === nL || x[0] === nR || x[1] === nR;
        if (!r.kursi.some(q => q.tangan.some(x => x !== k && cocok(x)))) { const aku = jumlah(p.tangan) - titik(k), menang = r.kursi.every(q => q === p || jumlah(q.tangan) >= aku); s += menang ? 60 : -40; }
      }
      if (s > bs) { bs = s; best = [ki, sisi]; }
    }));
    return best;
  }
  function jalanBot(r, otomatis) { const G = r.g, b = otakBot(r, G.giliran); if (!b) return lewat(r); pasang(r, G.giliran, b[0], b[1], otomatis); }
  function ubah(r, i, n) { r.kursi[i].poin += n; r.kursi[i].d += n; }
  function pasang(r, pi, ki, sisi, otomatis) {
    const G = r.g, p = r.kursi[pi], k = p.tangan.splice(ki, 1)[0];
    G.duaUjung = G.rantai.length > 0 && ((k[0] === G.L && k[1] === G.R) || (k[1] === G.L && k[0] === G.R));   // cocok di ujung kiri DAN kanan
    if (!G.rantai.length) { G.rantai.push({ k, a: k[0], b: k[1], sisi: 'T' }); G.L = k[0]; G.R = k[1]; }
    else if (sisi === 'L') { const a = k[0] === G.L ? k[0] : k[1], b = a === k[0] ? k[1] : k[0]; G.rantai.unshift({ k, a, b, sisi: 'L' }); G.L = b; }
    else { const a = k[0] === G.R ? k[0] : k[1], b = a === k[0] ? k[1] : k[0]; G.rantai.push({ k, a, b, sisi: 'R' }); G.R = b; }
    G.lewat = 0; G.wajib = false; G.terakhir = pi; G.kartuAkhir = k;
    const ev = { k: 'pasang', i: pi, balak: balak(k) ? 1 : 0, oto: otomatis ? 1 : 0 };
    if (!p.tangan.length) return akhirRonde(r, pi, 'habis', -1, ev);
    if (!r.kursi.some(q => q.tangan.some(x => bisaDi(G, x).length))) return digaple(r, pi, ev);
    G.giliran = (G.giliran + 1) % 4; giliranMulai(r, ev);
  }
  function lewat(r) {
    const G = r.g, pi = G.giliran, c = G.terakhir; G.lewat++;
    let ev = { k: 'lewat', i: pi };
    if (c >= 0 && c !== pi) { ubah(r, pi, -10); ubah(r, c, 10); ev = { k: 'lewat', i: pi, c, n: 10 }; }
    if (G.lewat >= 4) return akhirRonde(r, -1, 'mati', -1, ev);
    G.giliran = (G.giliran + 1) % 4; giliranMulai(r, ev);
  }
  function digaple(r, pi, ev0) {
    const G = r.g; G.selesai = true; clearTimeout(G.to); G.batasT = 0; kirimRoom(r, { ...ev0, gaple: 1 });
    [1, 2, 3].forEach((d, n) => setTimeout(() => { if (r.g !== G) return; const q = (pi + d) % 4; ubah(r, q, -10); ubah(r, pi, 10); kirimRoom(r, { k: 'lewat', i: q, c: pi, n: 10, gaple: 1 }); }, 600 + n * 450));
    setTimeout(() => { if (r.g === G) akhirRonde(r, -1, 'gaple', pi); }, 600 + 3 * 450 + 400);
  }
  function jadwalLanjut(r) { const G = r.g; clearTimeout(r.lanjutTO); r.lanjutT = r.lanjutT && r.lanjutT > Date.now() ? r.lanjutT : Date.now() + LANJUT_OTO; r.lanjutTO = setTimeout(() => { if (r.state === 'hasil' && r.g === G) { r.lanjutT = 0; rondeBaru(r); } }, r.lanjutT - Date.now()); }
  function pembuka(tangan, menang) { let b = -1, bj = -1; for (let d = 1; d <= 4; d++) { const i = (menang + d) % 4, j = jumlah(tangan[i]); if (i !== menang && j > bj) { bj = j; b = i; } } return b < 0 ? menang : b; }
  function akhirRonde(r, menang, cara, gp, ev) {
    const G = r.g; G.selesai = true; clearTimeout(G.to); G.batasT = 0; let alasan = '';
    if (cara !== 'habis') {
      const j = r.kursi.map(k => jumlah(k.tangan)), min = Math.min(...j); menang = gp >= 0 && j[gp] === min ? gp : j.indexOf(min);
      alasan = cara === 'gaple' ? `${r.kursi[gp].n} menggaple · dihitung, titik paling sedikit menang` : 'Meja mati · dihitung, titik paling sedikit menang';
    }
    // TUTUP BALAK (kartu terakhir balak) / TUTUP KIRI-KANAN (kartu terakhir cocok di dua ujung) → pemenang +30
    const tb = cara === 'habis' && G.kartuAkhir && balak(G.kartuAkhir), t2 = cara === 'habis' && G.kartuAkhir && G.duaUjung, tutup = tb || t2;
    ubah(r, menang, tutup ? 30 : 10); if (tutup) alasan = `${tb ? 'TUTUP BALAK' : 'TUTUP KIRI-KANAN'}! Kartu terakhir ${G.kartuAkhir.join('|')}${t2 && !tb ? ' cocok di ujung kiri & kanan' : ''}`;
    if (cara === 'gaple' && gp !== menang) { ubah(r, gp, -20); alasan += ` · ${r.kursi[gp].n} menggaple tapi kalah hitungan −20`; }
    G.mulai = pembuka(r.kursi.map(k => k.tangan), menang);   // ronde berikutnya dibuka oleh yang titiknya paling banyak (paling kalah)
    if (G.mulai !== menang) ubah(r, G.mulai, -10);   // titik paling banyak −10
    r.juara = null;   // tanpa target: tidak ada juara, poin berlanjut
    r.hasil = { menang, alasan: alasan || 'Kartunya habis duluan', tangan: r.kursi.map(k => k.tangan), buka: G.mulai, tutup: tutup ? 1 : 0 };
    if (G.hitung) { const nOrg = r.kursi.filter(k => k.kunci).length; r.kursi.forEach((k, i) => { if (k.kunci) tambahPoin(k.kunci, k.n.replace(/ \(bot\)$/, ''), k.d, { k: i === menang ? (cara === 'gaple' && i === gp ? 'G' : 'M') : i === G.mulai ? 'X' : 'K', s: jumlah(k.tangan), l: nOrg }); }); r.catat = r.kursi.map(k => k.kunci ? k.d : null); }   // poin berlanjut
    r.kursi.forEach(k => { if (!k.ws) k.kunci = ''; });
    r.state = 'hasil'; r.lanjutT = Date.now() + LANJUT_OTO; kirimRoom(r, ev || { k: 'akhir' });
    // ronde berikutnya mulai otomatis (5 dtk); host boleh menekan Lanjut lebih cepat
    jadwalLanjut(r);
  }

  // ---------- room ----------
  function keluar(ws, alasan) {
    const r = ws.gpRoom && rooms.get(ws.gpRoom); ws.gpRoom = null; if (!r) return;
    const i = kursiWs(r, ws); if (i < 0) return;
    const putus = alasan === 'terputus' && ws.pid;   // putus koneksi (ngelag): kursi disimpan, pemain bisa masuk lagi
    if (r.state === 'lobi') r.kursi[i] = null;
    else Object.assign(r.kursi[i], { ws: null, bot: true, n: r.kursi[i].n.replace(/ \(bot\)$/, '') + ' (bot)', av: '🤖', f: '', mic: 0, putusPid: putus ? ws.pid : null, putusN: putus ? (ws.name || 'Pemain') : null });   // di tengah main: kursinya dijalankan bot, poin tetap
    r.kursi.forEach(k => { if (k && k.ws) send(k.ws, { t: 'gpInfo', x: putus ? `📶 ${ws.name || 'Pemain'} terputus — kursinya dijalankan bot sampai dia kembali` : `${alasan || 'keluar'}: ${ws.name || 'Pemain'}`, putus: ws.id }); });
    if (!manusia(r).length) {   // tak ada pemain tersisa: kalau ada yang hanya putus, tunggu 90 dtk dulu
      clearTimeout(r.bubarTO); if (r.kursi.some(k => k && k.putusPid)) { r.bubarTO = setTimeout(() => { if (!manusia(r).length) bubar(r); }, TUNGGU_PUTUS); clearTimeout(r.lanjutTO); if (r.state === 'hasil') { r.lanjutTO = null; r.lanjutT = 0; } if (r.g && r.g.giliran === i && !r.g.selesai && r.state === 'main') giliranMulai(r); return; }
      bubar(r); return;
    }
    if (r.host === ws) r.host = manusia(r)[0].ws;
    if (r.state === 'main' && r.g && r.g.giliran === i && !r.g.selesai) giliranMulai(r);   // giliran yang keluar langsung dijalankan bot
    else kirimRoom(r);
  }
  function bubar(r) { clearTimeout(r.bubarTO); clearTimeout(r.cepatTO); clearTimeout(r.lanjutTO); clearTimeout(r.undangTO); if (r.g) clearTimeout(r.g.to); rooms.delete(r.code); if (r.lb && selesai) try { selesai(r.lb, r.code); } catch (e) { } }
  function masuk(ws, r) {
    // masuk lagi setelah ngelag / putus: ambil kembali kursi sendiri (cocokkan pid)
    const j = ws.pid ? r.kursi.findIndex(k => k && ((k.putusPid && k.putusPid === ws.pid) || (k.ws && k.ws !== ws && k.ws.pid === ws.pid))) : -1;
    if (j >= 0) {
      if (ws.gpRoom && ws.gpRoom !== r.code) keluar(ws, 'pindah');
      const k = r.kursi[j], lama = k.ws; if (lama) { lama.gpRoom = null; try { lama.close(); } catch (e) { } }   // koneksi lama yang macet diganti
      Object.assign(k, { ws, id: ws.id, n: k.putusN || ws.name || k.n.replace(/ \(bot\)$/, ''), f: ws.foto || '', av: '', bot: false, mic: 0, putusPid: null, putusN: null, pid: ws.pid });
      if (!k.kunci && r.g && !r.g.selesai) k.kunci = kunciWs(ws);
      ws.gpRoom = r.code; clearTimeout(r.bubarTO); if (!r.host || !r.host.gpRoom || (r.hostPid && ws.pid === r.hostPid)) r.host = ws;
      r.kursi.forEach(q => { if (q && q.ws && q.ws !== ws) send(q.ws, { t: 'gpInfo', x: `✅ ${k.n} kembali ke meja` }); });
      if (r.state === 'hasil' && !r.lanjutTO) { r.lanjutT = 0; jadwalLanjut(r); }
      if (r.jeda) { r.jeda = false; if (r.state === 'main' && r.g && !r.g.selesai) { giliranMulai(r); return true; } }   // lanjutkan permainan yang dijeda
      kirimRoom(r); return true;
    }
    if (ws.gpRoom) keluar(ws, 'pindah');
    if (r.state !== 'lobi') {   // diundang saat permainan berjalan: gantikan salah satu kursi bot (bukan kursi teman yang sedang putus)
      const b = r.kursi.findIndex(k => k && k.bot && !k.putusPid);
      if (b < 0) { send(ws, { t: 'gpErr', x: 'Meja penuh — semua kursi sudah diisi pemain' }); return false; }
      const k = r.kursi[b], nmBot = k.n;
      Object.assign(k, { ws, id: ws.id, pid: ws.pid, n: ws.name || 'Pemain', f: ws.foto || '', av: '', bot: false, mic: 0, poin: 0, d: 0, kunci: '' });   // kartu bot dilanjutkan; poin meja mulai 0
      ws.gpRoom = r.code; clearTimeout(r.bubarTO); if (!r.host || !r.host.gpRoom) r.host = ws;
      r.kursi.forEach(q => { if (q && q.ws && q.ws !== ws) send(q.ws, { t: 'gpInfo', x: `👋 ${k.n} bergabung menggantikan ${nmBot}` }); });
      if (r.jeda) { r.jeda = false; if (r.state === 'main' && r.g && !r.g.selesai) { giliranMulai(r); return true; } }
      if (r.state === 'hasil' && !r.lanjutTO) { r.lanjutT = 0; jadwalLanjut(r); }
      kirimRoom(r); return true;
    }
    const i = r.kursi.findIndex(k => !k); if (i < 0) { send(ws, { t: 'gpErr', x: 'Room penuh (4 pemain)' }); return false; }
    r.kursi[i] = { ws, id: ws.id, pid: ws.pid, n: ws.name || 'Pemain', f: ws.foto || '', av: '', bot: false, poin: 0, d: 0, tangan: [], mic: 0 };
    ws.gpRoom = r.code; if (!r.host || (r.hostPid && ws.pid === r.hostPid)) r.host = ws; kirimRoom(r);
    if (r.undang && r.state === 'lobi' && [...r.undang].every(p => r.kursi.some(k => k && k.ws && k.ws.pid === p))) { clearTimeout(r.undangTO); mulaiPertandingan(r); }   // dari Main Bareng: semua sudah datang → langsung main
    if (r.pub && r.kursi.every(Boolean)) mulaiPertandingan(r);   // Cari Acak: penuh 4 orang → langsung main
    return true;
  }
  function roomBaru(ws, pub, target) {
    const r = { code: kodeBaru(), kursi: [null, null, null, null], host: ws, state: 'lobi', pub, target: TARGETS.includes(target) ? target : 100, g: null };
    rooms.set(r.code, r); return r;
  }

  function daftarMeja() {   // meja Gaple yang ada pemainnya (untuk daftar ROOM AKTIF)
    const L = [];
    rooms.forEach(n => {
      const org = n.kursi.filter(k => k && k.ws), kosong = n.kursi.filter(k => !k || (k.bot && !k.putusPid)).length; if (!org.length) return;
      L.push({ c: n.code, h: (n.host && n.host.name) || org[0].n, o: org.length, k: kosong, st: n.state, r: n.g ? n.g.ronde : 0, nm: org.map(k => k.n).slice(0, 4) });
    });
    return L.sort((a, b) => (b.k > 0) - (a.k > 0) || b.o - a.o).slice(0, 20);
  }
  function pesan(ws, m) {
    const r = ws.gpRoom && rooms.get(ws.gpRoom), i = r ? kursiWs(r, ws) : -1, host = r && r.host === ws;
    switch (m.t) {
      case 'gpDaftar': {   // daftar meja Gaple yang aktif (untuk lobi Main Bareng & halaman Gaple)
        const now = Date.now(); if (now - (ws.gpDaftarT || 0) < 1500) return; ws.gpDaftarT = now;
        send(ws, { t: 'gpDaftar', L: daftarMeja() }); return;
      }
      case 'gpBuat': { const n = roomBaru(ws, false, m.target | 0); masuk(ws, n); return; }
      case 'gpGabung': { const n = rooms.get(String(m.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)); if (!n) { send(ws, { t: 'gpErr', x: 'Kode room tidak ditemukan' }); return; } if (n === r) { kirimRoom(r); return; } masuk(ws, n); return; }
      case 'gpCepat': {
        let n = [...rooms.values()].find(x => x.pub && x.state === 'lobi' && x.kursi.some(k => !k) && x !== r);
        if (!n) { n = roomBaru(ws, true, 100); n.cepatT = Date.now() + CEPAT_TUNGGU; n.cepatTO = setTimeout(() => { if (n.state === 'lobi' && manusia(n).length) mulaiPertandingan(n); }, CEPAT_TUNGGU); }
        masuk(ws, n); return;
      }
      case 'gpPing': send(ws, { t: 'gpPong' }); return;
      case 'gpTeman': {   // tambah teman dari meja: kabari pemain di kursi itu (permintaannya sudah dikirim lewat akun)
        const k = r && i >= 0 && r.kursi[m.ke | 0]; if (!k || !k.ws || k.ws === ws || !ws.akun) return;
        const now = Date.now(); if (now - (ws.gpTemanT || 0) < 2000) return; ws.gpTemanT = now;
        send(k.ws, { t: 'gpTeman', j: m.j === 'ok' ? 'ok' : 'minta', dari: i, id: ws.akun, n: ws.name || 'Pemain' }); return;
      }
      case 'gpLempar': {   // lempar emoji (bom, sendal, tomat…) ke pemain lain
        if (!r || i < 0 || !r.kursi[m.ke | 0] || !LEMPAR.includes(m.e)) return; const now = Date.now();
        if (now - (ws.gpLemparT || 0) < 1200) return; ws.gpLemparT = now;
        r.kursi.forEach(k => { if (k && k.ws) send(k.ws, { t: 'gpLempar', dari: i, ke: m.ke | 0, e: m.e }); }); return;
      }
      case 'gpKeluar': keluar(ws, 'keluar'); send(ws, { t: 'gpKeluar' }); return;
      case 'gpTarget': if (r && host && r.state === 'lobi' && TARGETS.includes(m.target | 0)) { r.target = m.target | 0; kirimRoom(r); } return;
      case 'gpMulai': if (r && host && r.state === 'lobi') mulaiPertandingan(r); return;
      case 'gpLanjut': if (r && host && r.state === 'hasil') { clearTimeout(r.lanjutTO); r.lanjutT = 0; rondeBaru(r); } return;
      case 'gpMain': {
        if (!r || r.state !== 'main' || !r.g || r.g.selesai || r.g.giliran !== i || i < 0) return;
        const k = r.kursi[i], a = (m.k || [])[0] | 0, b = (m.k || [])[1] | 0, ki = k.tangan.findIndex(x => (x[0] === a && x[1] === b) || (x[0] === b && x[1] === a));
        if (ki < 0) return; const u = bisaDi(r.g, k.tangan[ki]); if (!u.length) return; const sisi = u.includes(m.sisi) ? m.sisi : u[0];
        clearTimeout(r.g.to); pasang(r, i, ki, sisi); return;
      }
      case 'gpChat': {
        if (!r || i < 0) return; const now = Date.now(); ws.gpChatT = (ws.gpChatT || []).filter(t => now - t < 10000);
        if (ws.gpChatT.length >= 6 || now - (ws.gpChatT[ws.gpChatT.length - 1] || 0) < 800) { send(ws, { t: 'gpInfo', x: 'Pelan-pelan ngobrolnya 🙂' }); return; }
        const x = chatSaring(m.x); if (!x) return; ws.gpChatT.push(now);
        r.kursi.forEach(k => { if (k && k.ws) send(k.ws, { t: 'gpChat', i, n: ws.name, x }); }); return;
      }
      case 'gpIce': send(ws, { t: 'gpIce', s: iceUntuk(ws) }); return;
      case 'gpRtc': {   // jabat tangan suara (WebRTC) antar-pemain di room yang sama
        if (!r || i < 0 || !m.d) return; if (JSON.stringify(m.d).length > 12000) return;
        const ke = r.kursi.find(k => k && k.ws && k.id === (m.ke | 0) && k.ws !== ws); if (ke) send(ke.ws, { t: 'gpRtc', dari: ws.id, d: m.d }); return;
      }
      case 'gpPoin': send(ws, { t: 'gpPoin', aku: infoPoin(kunciWs(ws), true), top: papan(), min: POIN_MIN, pulihHari: PULIH_MS / 864e5 }); return;
      case 'gpMic': if (r && i >= 0) { r.kursi[i].mic = m.on ? 1 : 0; kirimRoom(r); } return;
    }
  }
  // Main Bareng: lobi memilih mode Gaple → room disiapkan untuk anggota lobi (mereka membuka gaple.html?room=KODE dengan koneksi baru)
  function dariLobi(wsList, lb) {
    const r = { code: kodeBaru(), kursi: [null, null, null, null], host: null, state: 'lobi', pub: false, target: 100, g: null, lb,
      undang: new Set(wsList.map(w => w.pid).filter(Boolean)), hostPid: wsList[0] && wsList[0].pid };
    rooms.set(r.code, r);
    r.undangTO = setTimeout(() => { if (rooms.get(r.code) !== r || r.state !== 'lobi') return; if (manusia(r).length) mulaiPertandingan(r); else bubar(r); }, 25000);   // yang belum datang dalam 25 dtk → kursinya bot
    return r.code;
  }
  return { pesan, keluar, dariLobi, daftarMeja, punyaKode: c => rooms.has(c), jumlahRoom: () => rooms.size };
};
