/* =====================================================================
   KALENSARI • Hero 3D di meja Gaple (Advanced Server dulu: gaple.html?uji=1)
   - Tiap pemain punya hero / skin 3D (GLB yang sama dengan game) yang berdiri di sisi kartunya:
     kamu di ujung kiri kartu, pemain kiri & kanan di pojok meja, pemain atas di kiri fotonya.
   - Animasi: diam · melempar · kena lemparan · menang · kalah (diambil dari animasi tiap hero;
     yang tidak punya klip memakai gerakan sederhana dari kode).
   - Lempar emoji (bom, tomat, sendal…) berangkat dari tangan hero dan mendarat di kepala hero lawan.
   - Pilihan hero: localStorage 'gpHero' (mis. 'kuntilanak' / 'kuntilanak:merah'), dikirim ke server ('gpHero').
   Data hero & alamat model disalin dari game.html (urlHero, ALL, SKINS) — tambah hero/skin baru di dua tempat.
   ===================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as klonKerangka } from 'three/addons/utils/SkeletonUtils.js';

// ---------- data hero (salinan dari game.html) ----------
const HEROS = [['pocong', 'Ocong', '#e9e6df'], ['kuntilanak', 'Kunti', '#7b2cbf'], ['tuyul', 'Tuyul', '#c9a27a'], ['genderuwo', 'Genderuwo', '#5a3a2a'], ['pitung', 'Si Pitung', '#c1121f'], ['erick', 'Erick', '#e63946'], ['doni', 'Doni', '#d62828'], ['timunmas', 'Timun Mas', '#5fc23a'], ['buto', 'Buto', '#b5332a'], ['lutung', 'Lutung Kasarung', '#c8901a'], ['saras', 'Saras', '#2a7ae0'], ['angling', 'Angling Dharma', '#d4a017'], ['dayang', 'Dayang Sumbi', '#e0703a'], ['nyiroro', 'Nyi Roro Kidul', '#1a9fe8'], ['siliwangi', 'Prabu Siliwangi', '#d4a017'], ['ciung', 'Ciung Wanara', '#d8401a'], ['sangkuriang', 'Sangkuriang', '#c8641a'], ['kiansantang', 'Kian Santang', '#c8a440'], ['wiro', 'Wiro Sableng', '#e0a020'], ['roro', 'Roro Jonggrang', '#a060ff'], ['masdim', 'Masdim', '#c8a020'], ['wewe', 'Wewe Gombel', '#b02020'], ['blorong', 'Nyi Blorong', '#1f8a4c'], ['dewisri', 'Dewi Sri', '#c9a227'], ['arjuna', 'Arjuna', '#d4a017'], ['rawa', 'Rawa Rontek', '#8a1c1c'], ['guntur', 'Guntur', '#2a6cd4'], ['patimura', 'Pattimura', '#c0392b'], ['woyo', 'Boy', '#e67e22']];
const SKINS = { kuntilanak: [['merah', 'Kunti Merah'], ['gothic', 'Lunara'], ['sundel', 'Sundel Bolong']], genderuwo: [['leak', 'Leak'], ['calon', 'Calon Arang'], ['pais', "Pa'is"]], pitung: [['pendekar', 'Aziz Ajiguna']], buto: [['ijo', 'Buto Ijo'], ['golem', 'Golem Ungu'], ['eza', 'Eza']], roro: [['nina', 'Nina'], ['ninanf', 'Nina NF']], dayang: [['mojang', 'Mojang Priangan'], ['fina', 'Fina']], nyiroro: [['susana', 'Susana']], siliwangi: [['klasik', 'Klasik']], ciung: [['epung', 'Epung']], sangkuriang: [['rudok', 'Kiki']], arjuna: [['rudok', 'Rudok']], kiansantang: [['reno', 'Reno'], ['alfi', 'Alfi']], masdim: [['yaya', 'Yaya']], wewe: [['lampir', 'Mak Lampir']], blorong: [['putih', 'Ular Putih']], guntur: [['bahrie', 'Bahrie Key']], rawa: [['rangga', 'Rangga Key']], patimura: [['toni', 'Toni']], dewisri: [['nurhalimah', 'Nurhalimah'], ['oting', 'Oting']], wiro: [['al', 'AL']], lutung: [['fox', 'Blue Fox']], saras: [['lina', 'Lina'], ['santi', 'Santi']], angling: [['andi', 'Anto Wijaya']], timunmas: [['faniya', 'Faniya'], ['airin', 'Airin']], tuyul: [['robot', 'Mini Robot'], ['halloween', 'Tuyul Halloween'], ['mecha', 'Tuyul Robot'], ['setan', 'Anak Setan']], doni: [['robot', 'Robot Manchung'], ['dawala', 'Dawala'], ['manchung', 'Manchung'], ['gendra', 'Gendra']], erick: [['robot', 'Robot Erick'], ['cepot', 'Cepot']], pocong: [['emas', 'Ocong Pink'], ['boneka', 'Ocong Boneka Horor']] };
const TINGGI = { tuyul: .68, genderuwo: 1.2, buto: 1.26, lutung: .97, wewe: .94, rawa: .84, guntur: .84, patimura: .86, woyo: 1.01 };   // relatif terhadap hero biasa (1,7 m di game)
function urlHero(id, skin) {
  if (id == 'kuntilanak') return skin == 'kuntilanak:merah' ? 'model-3d/skinkunti.glb?v=3' : skin == 'kuntilanak:gothic' ? 'model-3d/skinkunti-jalan.glb?v=3' : skin == 'kuntilanak:sundel' ? 'model-3d/skinkunti-sundel.glb?v=3' : 'model-3d/skinkunti-asli.glb?v=3';
  if (id == 'tuyul') return skin == 'tuyul:robot' ? 'model-3d/tuyul-robot.glb?v=3' : skin == 'tuyul:halloween' ? 'model-3d/tuyul-halloween.glb?v=3' : skin == 'tuyul:mecha' ? 'model-3d/tuyul-mecha.glb?v=3' : skin == 'tuyul:setan' ? 'model-3d/tuyul-setan.glb?v=3' : 'model-3d/tuyul.glb';
  if (id == 'pitung') return skin == 'pitung:pendekar' ? 'model-3d/pitung-batik.glb?v=3' : 'model-3d/pitung.glb';
  if (id == 'erick') return skin == 'erick:cepot' ? 'model-3d/erick-cepot.glb?v=2' : skin == 'erick:robot' ? 'model-3d/erick-robot.glb?v=3' : 'model-3d/erick.glb?v=18';
  if (id == 'doni') return skin == 'doni:gendra' ? 'model-3d/doni-gendra.glb?v=1' : skin == 'doni:manchung' ? 'model-3d/doni-manchung.glb?v=1' : skin == 'doni:dawala' ? 'model-3d/doni-dawala.glb?v=2' : skin == 'doni:robot' ? 'model-3d/doni-robot.glb?v=6' : 'model-3d/doni.glb?v=6';
  if (id == 'timunmas') return skin == 'timunmas:airin' ? 'model-3d/timunmas-airin.glb?v=5' : skin == 'timunmas:faniya' ? 'model-3d/timunmas-faniya.glb?v=2' : 'model-3d/timunmas.glb?v=2';
  if (id == 'woyo') return 'model-3d/woyo.glb?v=3';
  if (id == 'patimura') return skin == 'patimura:toni' ? 'model-3d/patimura-toni.glb?v=1' : 'model-3d/patimura.glb?v=3';
  if (id == 'guntur') return skin == 'guntur:bahrie' ? 'model-3d/guntur-bahrie.glb?v=3' : 'model-3d/guntur.glb?v=2';
  if (id == 'rawa') return skin == 'rawa:rangga' ? 'model-3d/rawa-rangga.glb?v=2' : 'model-3d/rawa-rontek.glb?v=2';
  if (id == 'arjuna') return skin == 'arjuna:rudok' ? 'model-3d/arjuna-rudok.glb?v=1' : 'model-3d/arjuna.glb?v=2';
  if (id == 'dewisri') return skin == 'dewisri:oting' ? 'model-3d/dewi-sri-oting.glb?v=3' : skin == 'dewisri:nurhalimah' ? 'model-3d/dewi-sri-nurhalimah.glb?v=2' : 'model-3d/dewi-sri.glb?v=3';
  if (id == 'blorong') return skin == 'blorong:putih' ? 'model-3d/nyi-blorong-putih.glb?v=1' : 'model-3d/nyi-blorong.glb?v=3';
  if (id == 'wewe') return skin == 'wewe:lampir' ? 'model-3d/wewe-lampir.glb?v=1' : 'model-3d/wewe.glb?v=2';
  if (id == 'masdim') return skin == 'masdim:yaya' ? 'model-3d/masdim-yaya.glb?v=1' : 'model-3d/masdim.glb?v=2';
  if (id == 'roro') return skin == 'roro:ninanf' ? 'model-3d/roro-ninanf.glb?v=1' : skin == 'roro:nina' ? 'model-3d/roro-nina.glb?v=1' : 'model-3d/roro-jonggrang.glb?v=3';
  if (id == 'wiro') return skin == 'wiro:al' ? 'model-3d/wiro-al.glb?v=1' : 'model-3d/wiro-sableng.glb?v=6';
  if (id == 'kiansantang') return skin == 'kiansantang:alfi' ? 'model-3d/kiansantang-alfi.glb?v=1' : skin == 'kiansantang:reno' ? 'model-3d/kiansantang-reno.glb?v=2' : 'model-3d/kiansantang.glb?v=3';
  if (id == 'sangkuriang') return skin == 'sangkuriang:rudok' ? 'model-3d/sangkuriang-rudok.glb?v=3' : 'model-3d/sangkuriang.glb?v=3';
  if (id == 'ciung') return skin == 'ciung:epung' ? 'model-3d/ciung-epung.glb?v=1' : 'model-3d/ciung.glb?v=2';
  if (id == 'siliwangi') return skin == 'siliwangi:klasik' ? 'model-3d/siliwangi-klasik.glb?v=1' : 'model-3d/siliwangi.glb?v=4';
  if (id == 'nyiroro') return skin == 'nyiroro:susana' ? 'model-3d/nyi-susana.glb?v=1' : 'model-3d/nyi-roro.glb?v=4';
  if (id == 'dayang') return skin == 'dayang:fina' ? 'model-3d/dayang-fina.glb?v=2' : skin == 'dayang:mojang' ? 'model-3d/dayang-mojang.glb?v=2' : 'model-3d/dayang.glb?v=4';
  if (id == 'angling') return skin == 'angling:andi' ? 'model-3d/anto-wijaya.glb?v=1' : 'model-3d/angling.glb?v=4';
  if (id == 'saras') return skin == 'saras:santi' ? 'model-3d/saras-santi.glb?v=2' : skin == 'saras:lina' ? 'model-3d/saras-lina.glb?v=2' : 'model-3d/saras.glb?v=2';
  if (id == 'lutung') return skin == 'lutung:fox' ? 'model-3d/lutung-fox.glb?v=3' : 'model-3d/lutung.glb?v=3';
  if (id == 'buto') return skin == 'buto:eza' ? 'model-3d/buto-eza.glb?v=2' : skin == 'buto:golem' ? 'model-3d/buto-golem.glb?v=2' : skin == 'buto:ijo' ? 'model-3d/buto-ijo.glb?v=2' : 'model-3d/buto.glb?v=2';
  if (id == 'genderuwo') return skin == 'genderuwo:pais' ? 'model-3d/pais.glb?v=2' : skin == 'genderuwo:calon' ? 'model-3d/calon-arang.glb?v=6' : skin == 'genderuwo:leak' ? 'model-3d/leak.glb?v=7' : 'model-3d/genderuwo.glb?v=8';
  return skin == 'pocong:boneka' ? 'model-3d/skinocong.glb' : 'model-3d/skinocong-lompat.glb';
}
const BOT_HERO = { Kunti: 'kuntilanak', Ocong: 'pocong', Tuyul: 'tuyul', Buto: 'buto', Lutung: 'lutung', Genderuwo: 'genderuwo', Blorong: 'blorong', Wewe: 'wewe' };
const ADA = new Set(HEROS.map(h => h[0]));
function sah(h) { if (typeof h !== 'string') return ''; const [id, s] = h.split(':'); if (!ADA.has(id)) return ''; return s ? ((SKINS[id] || []).some(x => x[0] === s) ? id + ':' + s : id) : id; }
function pilihan() { try { return sah(localStorage.getItem('gpHero')) || 'pocong'; } catch (e) { return 'pocong'; } }
function heroDari(h, nm, d) {   // hero kursi: pilihan pemain → bot sesuai namanya → acak tetap menurut nama
  if (d === 0) return pilihan(); const s = sah(h); if (s) return s;
  const n = String(nm || '').replace(/ \(bot\)$/, ''); if (BOT_HERO[n]) return BOT_HERO[n];
  let x = 0; for (const c of n) x = (x * 31 + c.charCodeAt(0)) >>> 0; return HEROS[x % HEROS.length][0];
}
function namaHero(h) { const [id, s] = h.split(':'); const H = HEROS.find(x => x[0] === id); const S = s && (SKINS[id] || []).find(x => x[0] === s); return S ? S[1] : H ? H[1] : id; }

// ---------- muat model (versi ringan model-3d-hp/ dulu, gagal → model asli) ----------
const CACHE = {};
function rapikan(clip, model) {   // buang geseran mendatar animasi (hero tetap di tempatnya)
  const qt = clip.tracks.find(t => /Hips\.position$/.test(t.name)); if (!qt) return clip;
  const hips = model.getObjectByName(qt.name.split('.')[0]); if (!hips || !hips.parent) return clip;
  model.updateMatrixWorld(true); const pq = new THREE.Quaternion(); hips.parent.getWorldQuaternion(pq);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(pq.invert()).normalize(), v = qt.values, v0 = new THREE.Vector3().fromArray(v, 0), h0 = v0.clone().addScaledVector(up, -v0.dot(up)), p = new THREE.Vector3();
  for (let k = 0; k < v.length; k += 3) { p.fromArray(v, k); h0.clone().addScaledVector(up, p.dot(up)).toArray(v, k); }
  return clip;
}
const KATA = {
  lempar: ['lempar', 'pitch', 'throw', 'basik atak', 'basik', 'serang1', 'serang', 'pukul1', 'pukul', 'tinju', 'cakar1', 'cakar', 'tebas1', 'tebas', 'hook', 'sihir', 'tembak', 'panah', 'attack', 'punch'],
  kena: ['kena', 'hit', 'afraid', 'flee'],
  menang: ['joget', 'dance', 'agree', 'aum', 'silat', 'angkat_tangan', 'gledeg', 'semedi', 'panggil', 'perisai', 'cheer', 'win', 'salto', 'lompat', 'loncat', 'standing jump', 'jump'],
  kalah: ['kalah', 'defeat', 'mati', 'death', 'dying'] };
function muatU(url) {
  return CACHE[url] || (CACHE[url] = new Promise((res, rej) => new GLTFLoader().load(url, gl => {
    const A = gl.animations, cari = (l, tolak) => { for (const n of l) { const c = A.find(a => { const x = a.name.toLowerCase(); return x.includes(n) && !(tolak && tolak.test(x)); }); if (c) return c; } return null; };
    const diam = A.find(a => a.name === 'diamN') || A.find(a => a.name === 'diam') || cari(['idle', 'diamkaki', 'diam', 'melayang', 'wait', 'pocong']) || A[0] || null;
    const K = { diam };
    K.lempar = cari(KATA.lempar, /jalan|lari|run|walk|combo/); K.kena = cari(KATA.kena, /lari|run/); K.menang = cari(KATA.menang, /diam|down|mendarat/); K.kalah = cari(KATA.kalah);
    gl.klip = {}; for (const k in K) if (K[k] && (k === 'diam' || K[k] !== diam)) gl.klip[k] = rapikan(K[k].clone(), gl.scene);
    gl.scene.updateMatrixWorld(true); gl.kotak = new THREE.Box3().setFromObject(gl.scene); res(gl);
  }, undefined, rej)));
}
function muat(url) {   // HP & PC: meja Gaple selalu memakai model ringan (4 hero sekaligus)
  if (!url.startsWith('model-3d/')) return muatU(url); const hp = 'model-3d-hp/' + url.slice(9);
  return CACHE['hp:' + hp] || (CACHE['hp:' + hp] = muatU(hp).catch(() => { delete CACHE[hp]; return muatU(url); }));
}

// ---------- ARENA 3D: kanvas di BELAKANG halaman; meja (HTML) diperkecil di tengah, hero berdiri di tanah sekelilingnya ----------
// Kartu & meja tetap HTML di atas kanvas → tidak pernah tertutup hero. Hero atas berdiri di belakang meja (badan bawahnya tertutup meja).
const DI_HP = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent), HP_LEMAH = DI_HP && ((navigator.deviceMemory || 4) <= 4 || (navigator.hardwareConcurrency || 8) <= 4);
const kv = document.createElement('canvas'); kv.id = 'ghKv'; document.body.insertBefore(kv, document.body.firstChild);
const css = document.createElement('style'); css.textContent = `
#ghKv{position:fixed;inset:0;width:100vw;height:100vh;z-index:0;pointer-events:none;display:block}
body.ghArena{background:#070a16}body.ghArena #app{z-index:1}
body.ghArena #meja{margin:1vh 13vw 0;box-shadow:inset 0 0 40px #0008,0 18px 40px #000c,0 0 0 2px #2a1a0a}
body.ghArena #atas{background:none}
/* arena + sedang main: foto & nama pemain kiri/kanan pindah ke luar meja (di atas hero), meja lega untuk kartu */
body.ghArena.ghOn #meja{overflow:visible}
/* hero di 4 pojok (searah giliran): kamu kiri-bawah → pemain kiri kiri-atas → pemain atas kanan-atas → pemain kanan kanan-bawah.
   Foto & nama: pojok atas di atas kepala hero, pojok bawah di bawah kakinya. */
body.ghArena.ghOn .bot.kiri,body.ghArena.ghOn .bot.atas,body.ghArena.ghOn .bot.kanan{transform:none;width:calc(13vw - 10px);flex-direction:column;align-items:center!important;gap:2px}
body.ghArena.ghOn .bot.kiri{top:2px;left:auto;right:calc(100% + 8px)}
body.ghArena.ghOn .bot.atas{top:2px;left:calc(100% + 8px);right:auto}
body.ghArena.ghOn .bot.kanan{top:auto;bottom:2px;right:auto;left:calc(100% + 8px)}
body.ghArena.ghOn .bot .nm{text-align:center!important;font-size:11px}
body.ghArena.ghOn .bot .av{width:32px;height:32px;font-size:17px;border-width:2px}
body.ghArena.ghOn #tangan .kartu{width:clamp(30px,4.6vw,52px)}   /* kartu di tangan sedikit lebih kecil → meja lebih tinggi */
body.ghArena.ghOn #tangan{min-height:60px}body.ghArena.ghOn #bawah{padding-top:3px;padding-bottom:5px}
body.ghArena #meja.m3d #rantai{transform:rotateX(22deg)}   /* arena sudah 3D → meja tidak perlu terlalu miring */
.ghHit{position:fixed;z-index:7;cursor:pointer;display:none}.ghHit.on{display:block}
body.ghOn .bot.kiri,body.ghOn .bot.kanan{top:6px;transform:none}body.ghOn .bot .tumpuk{display:none}
body.ghOn .bot.kiri .nm{text-align:left}body.ghOn .bot.kanan .nm{text-align:right}body.ghOn .bot.kiri{align-items:flex-start}body.ghOn .bot.kanan{align-items:flex-end}
.ghPil{display:flex;gap:10px;align-items:stretch;margin:4px 0 10px;text-align:left}
.ghPv{position:relative;flex:0 0 38%;min-height:190px;border-radius:14px;background:radial-gradient(ellipse at 50% 85%,#2a6b45,#0b2a1c 70%);border:1px solid #ffffff22;overflow:hidden}
.ghPv canvas{position:absolute;inset:0;width:100%;height:100%}.ghPv b{position:absolute;left:0;right:0;bottom:6px;text-align:center;font-size:14px;color:var(--ak);text-shadow:0 2px 2px #000}
.ghPv small{position:absolute;left:0;right:0;top:6px;text-align:center;font-size:11px;color:#cfe3d6}
.ghDf{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
.ghH{display:flex;flex-wrap:wrap;gap:4px;max-height:118px;overflow-y:auto;padding-right:2px}
.ghH button,.ghS button{border:1px solid #ffffff2a!important;background:#0b1a12!important;color:#fff!important;border-radius:9px!important;padding:5px 8px!important;font-size:12px!important;font-weight:800;margin:0!important;cursor:pointer;display:inline-flex;align-items:center;gap:5px}
.ghH button i{width:9px;height:9px;border-radius:50%;flex:none}.ghH button.on,.ghS button.on{border-color:var(--ak)!important;background:#3a2a06!important;color:var(--ak)!important}
.ghS{display:flex;flex-wrap:wrap;gap:4px}.ghS:empty{display:none}.ghLbl{font-size:11px;color:#cfe3d6;font-weight:800}`;
document.head.appendChild(css);
let ren = null;
try { ren = new THREE.WebGLRenderer({ canvas: kv, antialias: !DI_HP, powerPreference: 'high-performance' }); } catch (e) { console.warn('[Gaple hero] WebGL tidak tersedia', e); }
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 2, .1, 600);
cam.position.set(0, 4.2, 10); cam.lookAt(0, .8, 0);
if (ren) {
  ren.outputColorSpace = THREE.SRGBColorSpace; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 1.15; ren.setPixelRatio(Math.min(devicePixelRatio, HP_LEMAH ? 1 : DI_HP ? 1.25 : 1.5));
  document.body.classList.add('ghArena'); setTimeout(() => dispatchEvent(new Event('resize')), 0);   // meja diperkecil → kartu ditata ulang
}
const kanvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
// langit malam & kabut
scene.background = kanvas(4, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#04050f'); g.addColorStop(.5, '#121a3c'); g.addColorStop(.8, '#2a2346'); g.addColorStop(1, '#3a2a3a'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
scene.fog = new THREE.Fog(0x1a1a34, 30, 150);
// cahaya: langit malam + lampu petromaks hangat dari depan-atas (hero tetap jelas) + garis cahaya bulan dari belakang
scene.add(new THREE.HemisphereLight(0xc8c0ff, 0x2a2014, 1.5));
const lampu = new THREE.DirectionalLight(0xffd59a, 2.3); lampu.position.set(-3, 8, 9); scene.add(lampu);
const bulanC = new THREE.DirectionalLight(0x8ab4ff, 1.1); bulanC.position.set(6, 6, -10); scene.add(bulanC);
const tBay = kanvas(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#000b'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
const mBay = new THREE.MeshBasicMaterial({ map: tBay, transparent: true, depthWrite: false });
const tSinar = kanvas(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffd27acc'); g.addColorStop(1, '#ffb04000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
const sinar = (warna, besar) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tSinar, color: warna, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.scale.set(besar, besar, 1); return s; };
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });

// ---------- bantu: layar ↔ tanah ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), bidang = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), _v = new THREE.Vector3(), _u = new THREE.Vector3();
function keTanah(sx, sy) { ndc.set(sx / innerWidth * 2 - 1, -(sy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, cam); return ray.ray.intersectPlane(bidang, new THREE.Vector3()); }
function keLayar(v) { _v.copy(v).project(cam); return { x: (_v.x + 1) / 2 * innerWidth, y: (1 - _v.y) / 2 * innerHeight }; }
function pikselPerMeter(p) { const a = keLayar(p), b = keLayar(_u.copy(p).setY(p.y + 1)); return Math.max(.5, a.y - b.y); }

// ---------- dekor Pos Ronda (bentuk sederhana, ringan untuk HP) ----------
// tiap dekor ditaruh menurut posisi di LAYAR (sx, sy = 0..1) lalu diskalakan menurut tinggi di layar → tampil pas di sisi meja di semua ukuran HP
const DEKOR = [];
function tempel(obj, sx, sy, tinggi) { scene.add(obj); DEKOR.push({ obj, sx, sy, tinggi }); }
function tataDekor() { DEKOR.forEach(d => { if (d.langit) return; const p = keTanah(d.sx * innerWidth, d.sy * innerHeight); if (!p) { d.obj.visible = false; return; } d.obj.visible = true; d.obj.position.copy(p); d.obj.scale.setScalar(d.tinggi * innerHeight / pikselPerMeter(p)); d.obj.rotation.y = Math.atan2(cam.position.x - p.x, cam.position.z - p.z) * .6; }); }
function tanah() {
  const t = kanvas(256, 256, (x, w, h) => { x.fillStyle = '#1d2a17'; x.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { const g = 20 + Math.random() * 40; x.fillStyle = `rgb(${g * .7 | 0},${g + 10 | 0},${g * .5 | 0})`; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 2 + Math.random() * 4); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 60);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshLambertMaterial({ map: t })); g.rotation.x = -Math.PI / 2; scene.add(g);
  const tl = kanvas(256, 256, (x, w) => { const r = x.createRadialGradient(w / 2, w / 2, 10, w / 2, w / 2, w / 2); r.addColorStop(0, '#5a4630'); r.addColorStop(.7, '#4a3a28cc'); r.addColorStop(1, '#4a3a2800'); x.fillStyle = r; x.fillRect(0, 0, w, w); for (let i = 0; i < 500; i++) { x.fillStyle = Math.random() < .5 ? '#00000022' : '#ffffff10'; x.fillRect(Math.random() * w, Math.random() * w, 2, 2); } });
  const lapang = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ map: tl, transparent: true, depthWrite: false })); lapang.rotation.x = -Math.PI / 2; lapang.position.y = .01; lapang.scale.set(26, 20, 1); lapang.position.z = 1; scene.add(lapang);   // tanah lapang di sekitar meja
}
function posRonda() {   // gubuk bambu beratap, kentongan & lampu petromaks · tinggi 1 satuan
  const g = new THREE.Group(), bambu = lam(0xb08a4a), kayu = lam(0x5a3a1c), atap = lam(0x6a4a2a);
  const lantai = new THREE.Mesh(new THREE.BoxGeometry(1.5, .08, .8), kayu); lantai.position.y = .22; g.add(lantai);
  [[-.7, -.36], [.7, -.36], [-.7, .36], [.7, .36]].forEach(([x, z]) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .78, 6), bambu); t.position.set(x, .39, z); g.add(t); });
  const a = new THREE.Mesh(new THREE.ConeGeometry(1.15, .34, 4, 1), atap); a.rotation.y = Math.PI / 4; a.scale.set(1, 1, .62); a.position.y = .95; g.add(a);
  const ken = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .3, 8), lam(0x8a5a2a)); ken.position.set(.55, .6, .4); g.add(ken);   // kentongan
  const pt = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe0a0 })); pt.position.set(-.2, .7, .38); g.add(pt);
  const s = sinar(0xffc060, .9); s.position.copy(pt.position); g.add(s); g.userData.kedip = s;
  return g;
}
function pisang() {   // pohon pisang · tinggi 1 satuan
  const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CylinderGeometry(.04, .06, .62, 7), lam(0x6a7a3a)); b.position.y = .31; g.add(b);
  const daun = lam(0x2f6a2a); daun.side = THREE.DoubleSide;
  for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(.16, .55), daun); d.position.y = .66; d.geometry.translate(0, .27, 0); d.rotation.set(-.9 - Math.random() * .4, i / 6 * Math.PI * 2, 0, 'YXZ'); g.add(d); }
  g.userData.goyang = Math.random() * 6; return g;
}
function kelapa() {
  const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(.025, .045, .9, 6), lam(0x7a5a3a)); b.position.y = .45; b.rotation.z = .08; g.add(b);
  const daun = lam(0x2a5a28); daun.side = THREE.DoubleSide;
  for (let i = 0; i < 7; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(.12, .5), daun); d.geometry.translate(0, .25, 0); d.position.set(.04, .9, 0); d.rotation.set(-1.25, i / 7 * Math.PI * 2, 0, 'YXZ'); g.add(d); }
  g.userData.goyang = Math.random() * 6; return g;
}
function tiangLampu() {   // tiang bambu + petromaks bercahaya
  const g = new THREE.Group(), t = new THREE.Mesh(new THREE.CylinderGeometry(.025, .03, .9, 6), lam(0x9a7a3a)); t.position.y = .45; g.add(t);
  const l = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c0 })); l.position.y = .93; g.add(l);
  const s = sinar(0xffb050, .8); s.position.y = .93; g.add(s); g.userData.kedip = s; return g;
}
function semak() { const g = new THREE.Group(), m = lam(0x24481f); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.28 + Math.random() * .1, 8, 6), m); b.position.set((i - 1.5) * .25, .2, Math.random() * .1); b.scale.y = .8; g.add(b); } return g; }
function bangku() {   // bale bambu kecil
  const g = new THREE.Group(), k = lam(0x9a7040), a = new THREE.Mesh(new THREE.BoxGeometry(1, .06, .35), k); a.position.y = .3; g.add(a);
  [[-.45, -.13], [.45, -.13], [-.45, .13], [.45, .13]].forEach(([x, z]) => { const t = new THREE.Mesh(new THREE.BoxGeometry(.05, .3, .05), k); t.position.set(x, .15, z); g.add(t); }); return g;
}
let KUNANG = null;
function kunang() {   // kunang-kunang di sisi kiri & kanan meja
  const n = HP_LEMAH ? 18 : 40, pos = new Float32Array(n * 3), dasar = [];
  for (let i = 0; i < n; i++) { const kiri = i % 2 === 0, p = keTanah((kiri ? .02 + Math.random() * .12 : .86 + Math.random() * .12) * innerWidth, (.25 + Math.random() * .6) * innerHeight) || new THREE.Vector3(); dasar.push([p.x, .4 + Math.random() * 2.2, p.z, Math.random() * 6]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  KUNANG = new THREE.Points(g, new THREE.PointsMaterial({ map: tSinar, color: 0xd8ff70, size: .35, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); KUNANG.userData.dasar = dasar; scene.add(KUNANG);
}
function bulan() { const s = sinar(0xdde6ff, 1); s.material.fog = false; scene.add(s); DEKOR.push({ obj: s, langit: [.86, .2] }); }
function buatArena() {
  tanah();
  tempel(posRonda(), .5, .33, .24);   // gubuk pos ronda di belakang meja (atapnya terlihat di atas meja)
  tempel(pisang(), .05, .34, .5); tempel(kelapa(), .965, .3, .62); tempel(pisang(), .9, .4, .4); tempel(kelapa(), .1, .27, .55);
  tempel(tiangLampu(), .025, .72, .5); tempel(tiangLampu(), .975, .72, .5);
  tempel(semak(), .03, .99, .12); tempel(semak(), .97, .97, .12);
  bulan();
}
buatArena();
function tataSemua() {
  DEKOR.forEach(d => { if (!d.langit) return; ndc.set(d.langit[0] * 2 - 1, -(d.langit[1] * 2) + 1); ray.setFromCamera(ndc, cam); d.obj.position.copy(ray.ray.origin).addScaledVector(ray.ray.direction, 300); d.obj.scale.setScalar(300 * .09); });
  tataDekor(); if (KUNANG) { scene.remove(KUNANG); KUNANG = null; } kunang();
}

// arah hadap tiap kursi (0 = kamu, 1 = kiri, 2 = atas, 3 = kanan): menghadap kamera, sedikit menyerong ke tengah meja
const HADAP = [.55, .55, -.55, -.55];   // pojok kiri menghadap ke kanan (ke meja), pojok kanan ke kiri
class Kursi {
  constructor(d) {
    this.d = d; this.h = ''; this.tok = 0; this.root = new THREE.Group(); this.badan = new THREE.Group(); this.root.add(this.badan); scene.add(this.root);
    this.bay = new THREE.Mesh(new THREE.PlaneGeometry(.9, .6).rotateX(-Math.PI / 2), mBay); this.bay.position.y = .02; this.root.add(this.bay); this.yaw = 0;   // bayangan bulat di tanah
    this.root.visible = false; this.siap = false; this.fx = null; this.kembaliT = 0; this.pos = null;
    if (d) { const hit = document.createElement('div'); hit.className = 'ghHit'; hit.onclick = () => { if (typeof window.bukaLempar === 'function') window.bukaLempar(d); }; document.body.appendChild(hit); this.hit = hit; }
  }
  pasang(h) {
    if (h === this.h) return; this.h = h; const tok = ++this.tok, id = h.split(':')[0], skin = h.includes(':') ? h : '';
    muat(urlHero(id, skin)).then(gl => {
      if (tok !== this.tok) return;
      while (this.badan.children.length) this.badan.remove(this.badan.children[0]);
      const m = klonKerangka(gl.scene), bb = gl.kotak, tinggi = (bb.max.y - bb.min.y) || 1, k = (TINGGI[id] || 1) / tinggi;
      m.scale.setScalar(k); if (id == 'pocong' && skin != 'pocong:boneka') m.scale.set(k * 1.2, k, k * 1.2);
      m.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k);
      m.traverse(o => { if (o.name === 'gendKepal' || o.name === 'golok' || o.name === 'gitarTangan' || /^(patung_|duyung$|drumSet$|kursiDrum$|pianikaDoni$)/.test(o.name)) o.visible = false;
        if (o.isMesh) { o.frustumCulled = false; if (skin == 'pocong:emas') { o.material = o.material.clone(); o.material.color = new THREE.Color(0xff9ccf); } } });
      this.badan.add(m); this.model = m; this.rel = TINGGI[id] || 1;
      if (this.mixer) this.mixer.stopAllAction(); this.mixer = new THREE.AnimationMixer(m); this.act = {}; this.cur = '';
      for (const n in gl.klip) this.act[n] = this.mixer.clipAction(gl.klip[n]);
      this.siap = true; this.main('diam');
    }).catch(e => console.warn('[Gaple hero] model tidak bisa dimuat', h, e));
  }
  main(n) {   // klip sekali jalan lalu kembali diam; tanpa klip → gerakan dari kode
    clearTimeout(this.kembaliT); if (n !== 'diam') this.fx = { k: n, t0: performance.now() };
    const a = this.act && this.act[n]; if (!a) { if (n !== 'diam' && this.cur !== 'diam') this.main('diam'); return false; }
    const sekali = n !== 'diam'; a.reset(); a.setLoop(sekali ? THREE.LoopOnce : THREE.LoopRepeat, sekali ? 1 : Infinity); a.clampWhenFinished = sekali; a.timeScale = n === 'lempar' ? 1.25 : 1;
    const l = this.act[this.cur]; a.fadeIn(.15).play(); if (l && l !== a) l.fadeOut(.15); this.cur = n;
    if (sekali) { const dur = a.getClip().duration / a.timeScale, batas = n === 'lempar' ? 1.4 : n === 'kena' ? 1.6 : 3.2; this.kembaliT = setTimeout(() => this.main('diam'), Math.min(dur, batas) * 1000 + (n === 'kalah' ? 1500 : 0)); }
    return true;
  }
  efek(now) {   // gerakan tambahan dari kode (selalu ada sedikit, penuh bila hero tak punya klipnya)
    const b = this.badan, Y = this.yaw; b.position.set(0, 0, 0); b.rotation.set(0, Y, 0); b.scale.set(1, 1, 1);
    const f = this.fx; if (!f) return; const t = (now - f.t0) / 1000, punya = this.act && this.act[f.k];
    if (f.k === 'kena') { if (t > .7) { this.fx = null; return; } const g = Math.sin(t * 60) * (1 - t / .7); b.position.x = g * .05; b.rotation.z = g * .12; if (!punya) { b.scale.y = 1 - .12 * Math.sin(Math.min(1, t / .35) * Math.PI); } }
    else if (f.k === 'lempar') { if (t > .6) { this.fx = null; return; } if (!punya) { const s = Math.sin(Math.min(1, t / .6) * Math.PI); b.rotation.x = s * .35; b.rotation.z = -s * .2 * (this.d >= 2 ? -1 : 1); } }
    else if (f.k === 'menang') { if (t > 2.4) { this.fx = null; return; } if (!punya) b.position.y = Math.abs(Math.sin(t * 7)) * .18 * (1 - t / 2.4); b.rotation.y = punya ? Y : Y + Math.sin(t * 5) * .5; }
    else if (f.k === 'kalah') { if (t > 3.5) { this.fx = null; return; } if (!punya) { const s = Math.min(1, t / .5) * (t > 3 ? (3.5 - t) / .5 : 1); b.rotation.x = s * .4; b.scale.y = 1 - s * .1; } }
  }
}
const KURSI = [0, 1, 2, 3].map(d => new Kursi(d));

// ---------- tata letak hero (posisi di layar → titik di tanah arena) ----------
const $ = s => document.querySelector(s);
function letak(d) {   // { x, kaki (y layar telapak kaki), h (tinggi hero di layar, piksel) }
  const W = innerWidth, H = innerHeight, meja = $('#meja'); if (!meja) return null; const M = meja.getBoundingClientRect();
  // 4 pojok: 0 kamu = kiri-bawah · 1 kiri = kiri-atas · 2 atas = kanan-atas · 3 kanan = kanan-bawah
  const kiri = d === 0 || d === 1, lebar = kiri ? M.left : W - M.right, x = kiri ? M.left / 2 + 2 : (M.right + W) / 2 - 2, maks = Math.min(H * .5, lebar * 2.4, 300);
  const kotak = id => { const e = $(id); return e && e.getBoundingClientRect().height ? e.getBoundingClientRect() : null; };
  const lbAtas = kotak(kiri ? '#p1' : '#p2'), lbBawah = kiri ? kotak('#saya') : kotak('#p3');   // foto & nama di pojok atas / pojok bawah
  const atas = lbAtas ? lbAtas.bottom : M.top, bawah = lbBawah ? lbBawah.top : H - 4, tengah = atas + (bawah - atas) * .47;   // pojok bawah sedikit lebih besar (lebih dekat ke kamera)
  if (d === 1 || d === 2) { const h = Math.max(50, Math.min(maks * .9, tengah - atas + 8)); return { x, kaki: atas - 6 + h, h }; }
  const h = Math.max(55, Math.min(maks, bawah + 10 - tengah)); return { x, kaki: bawah + 10, h };
}

// ---------- putaran gambar ----------
let tLalu = 0, aktif = false, ukuran = '';
const jam = new THREE.Clock();
function putar(now) {
  requestAnimationFrame(putar); if (!ren || document.hidden) return;
  if (now - tLalu < (HP_LEMAH ? 40 : DI_HP ? 31 : 16)) return; tLalu = now; const dt = Math.min(.1, jam.getDelta()), dtk = now / 1000;
  const src = typeof window.ghSumber === 'function' ? window.ghSumber() : null;
  const on = !!(src && src.length === 4); if (on !== aktif) { aktif = on; document.body.classList.toggle('ghOn', on); dispatchEvent(new Event('resize')); }   // foto pemain pindah → kartu ditata ulang
  const W = innerWidth, H = innerHeight, uk = W + 'x' + H;
  if (uk !== ukuran) { ukuran = uk; ren.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); tataSemua(); }
  KURSI.forEach((K, d) => {
    const p = on ? letak(d) : null, P = p && keTanah(p.x, p.kaki); K.pos = P ? p : null;
    if (!P) { K.root.visible = false; if (K.hit) K.hit.classList.remove('on'); return; }
    K.pasang(heroDari(src[d][0], src[d][1], d)); K.root.visible = K.siap;
    K.root.position.copy(P); K.root.scale.setScalar(p.h / pikselPerMeter(P) / Math.max(1, K.rel || 1));   // hero raksasa dikecilkan agar muat · hero kecil (Tuyul) tetap kecil
    K.yaw = Math.atan2(cam.position.x - P.x, cam.position.z - P.z) + HADAP[d];
    if (K.mixer) K.mixer.update(dt); K.efek(now);
    if (K.hit) { const w = p.h * .5, atas = p.kaki - p.h * Math.min(1, K.rel || 1), bawah = p.belakang || p.kaki; Object.assign(K.hit.style, { left: p.x - w / 2 + 'px', top: atas + 'px', width: w + 'px', height: Math.max(0, bawah - atas) + 'px' }); K.hit.classList.toggle('on', K.siap && !$('#lapis.on')); }
  });
  // hidupkan arena: daun bergoyang, lampu berkedip, kunang-kunang melayang
  DEKOR.forEach(d => { const o = d.obj, u = o.userData; if (u.goyang != null) o.rotation.z = Math.sin(dtk * 1.3 + u.goyang) * .025; if (u.kedip) u.kedip.material.opacity = .8 + Math.sin(dtk * 9 + (u.goyang || 0)) * .08 + Math.random() * .08; });
  if (KUNANG) { const a = KUNANG.geometry.attributes.position, D = KUNANG.userData.dasar; D.forEach((b, i) => a.setXYZ(i, b[0] + Math.sin(dtk * .7 + b[3]) * .8, b[1] + Math.sin(dtk * 1.1 + b[3] * 2) * .35, b[2] + Math.cos(dtk * .6 + b[3]) * .8)); a.needsUpdate = true; KUNANG.material.opacity = .65 + Math.sin(dtk * 3) * .25; }
  ren.render(scene, cam);
}
requestAnimationFrame(putar);

// ---------- layar pilih hero (Advanced Server: semua hero & skin terbuka) ----------
const PV = { ren: null, sc: null, cam: null, root: null, mix: null, raf: 0, tok: 0 };
function pvMulai(kv2) {
  try { PV.ren = new THREE.WebGLRenderer({ canvas: kv2, alpha: true, antialias: !DI_HP }); } catch (e) { return; }
  PV.ren.outputColorSpace = THREE.SRGBColorSpace; PV.ren.toneMapping = THREE.ACESFilmicToneMapping; PV.ren.toneMappingExposure = 1.2; PV.ren.setPixelRatio(Math.min(devicePixelRatio, 2)); PV.ren.setClearColor(0, 0);
  PV.sc = new THREE.Scene(); PV.cam = new THREE.PerspectiveCamera(30, 1, .1, 50); PV.cam.position.set(0, 1.05, 4.6); PV.cam.lookAt(0, .82, 0);
  PV.sc.add(new THREE.HemisphereLight(0xfff1dc, 0x1c3a28, 2.1)); const l = new THREE.DirectionalLight(0xffe2b0, 2.2); l.position.set(-1, 3, 3); PV.sc.add(l);
  PV.root = new THREE.Group(); PV.sc.add(PV.root); const jm = new THREE.Clock();
  const loop = () => { if (!PV.ren) return; PV.raf = requestAnimationFrame(loop); const w = kv2.clientWidth, h = kv2.clientHeight; if (!w || !h) return;
    if (kv2.width !== Math.round(w * PV.ren.getPixelRatio())) { PV.ren.setSize(w, h, false); PV.cam.aspect = w / h; PV.cam.updateProjectionMatrix(); }
    const dt = Math.min(.1, jm.getDelta()); PV.root.rotation.y += dt * .5; if (PV.mix) PV.mix.update(dt); PV.ren.render(PV.sc, PV.cam); };
  loop();
}
function pvHenti() { cancelAnimationFrame(PV.raf); if (PV.ren) { PV.ren.dispose(); try { PV.ren.forceContextLoss(); } catch (e) { } } PV.ren = null; PV.mix = null; }
function pvTampil(h) {
  const tok = ++PV.tok, id = h.split(':')[0], skin = h.includes(':') ? h : '', lbl = document.getElementById('ghMuat'); if (lbl) lbl.textContent = 'Memuat…';
  muat(urlHero(id, skin)).then(gl => {
    if (tok !== PV.tok || !PV.root) return; while (PV.root.children.length) PV.root.remove(PV.root.children[0]);
    const m = klonKerangka(gl.scene), bb = gl.kotak, k = 1.7 * (TINGGI[id] || 1) / ((bb.max.y - bb.min.y) || 1);
    m.scale.setScalar(k); if (id == 'pocong' && skin != 'pocong:boneka') m.scale.set(k * 1.2, k, k * 1.2);
    m.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k);
    m.traverse(o => { if (o.name === 'gendKepal' || o.name === 'golok' || o.name === 'gitarTangan' || /^(patung_|duyung$|drumSet$|kursiDrum$|pianikaDoni$)/.test(o.name)) o.visible = false; if (o.isMesh) o.frustumCulled = false; });
    PV.root.add(m); PV.root.rotation.y = .4; PV.mix = new THREE.AnimationMixer(m); if (gl.klip.diam) PV.mix.clipAction(gl.klip.diam).play();
    const l2 = document.getElementById('ghMuat'); if (l2) l2.textContent = '';
  }).catch(() => { const l2 = document.getElementById('ghMuat'); if (l2) l2.textContent = 'Model gagal dimuat'; });
}
function bukaPilih(kembali) {
  let pil = pilihan(); const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  window.buka(`<h2>🦸 Hero Gaple</h2><p>Hero kamu berdiri di meja, ikut melempar dan bereaksi. <b>Advanced Server</b>: semua hero & skin terbuka.</p>
  <div class="ghPil"><div class="ghPv"><canvas id="ghPvKv"></canvas><small id="ghMuat"></small><b id="ghNm"></b></div>
  <div class="ghDf"><span class="ghLbl">HERO</span><div class="ghH" id="ghH">${HEROS.map(([id, n, w]) => `<button data-h="${id}"><i style="background:${w}"></i>${esc(n)}</button>`).join('')}</div>
  <span class="ghLbl" id="ghSL">SKIN</span><div class="ghS" id="ghS"></div></div></div>
  <button id="ghPakai">✔ Pakai hero ini</button> <button class="dua" id="ghBatal">← Kembali</button>`);
  const kotak = document.getElementById('kotak'), tandai = () => {
    const id = pil.split(':')[0], sk = SKINS[id] || [];
    kotak.querySelectorAll('#ghH button').forEach(b => b.classList.toggle('on', b.dataset.h === id));
    document.getElementById('ghS').innerHTML = sk.length ? [`<button data-s="${id}" class="${pil === id ? 'on' : ''}">Asli</button>`, ...sk.map(([s, n]) => `<button data-s="${id}:${s}" class="${pil === id + ':' + s ? 'on' : ''}">${esc(n)}</button>`)].join('') : '';
    document.getElementById('ghSL').style.display = sk.length ? '' : 'none'; document.getElementById('ghNm').textContent = namaHero(pil); pvTampil(pil);
  };
  pvMulai(document.getElementById('ghPvKv')); tandai();
  const on = kotak.querySelector('#ghH button.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  document.getElementById('ghH').onclick = e => { const b = e.target.closest('[data-h]'); if (b) { pil = b.dataset.h; tandai(); } };
  document.getElementById('ghS').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { pil = b.dataset.s; tandai(); } };
  const selesai = () => { pvHenti(); if (typeof kembali === 'function') kembali(); else if (typeof window.tutup === 'function') window.tutup(); };
  document.getElementById('ghPakai').onclick = () => { try { localStorage.setItem('gpHero', pil); } catch (e) { } if (typeof window.kirim === 'function') window.kirim({ t: 'gpHero', h: pil }); selesai(); };
  document.getElementById('ghBatal').onclick = selesai;
}

// ---------- dipanggil dari gaple.html ----------
window.GH = {
  pilihan, bukaPilih,
  titik(d, bag) { const K = KURSI[d], p = K && K.pos; if (!p || !K.siap) return null; const t = p.h * Math.min(1, K.rel || 1); return bag === 'tangan' ? { x: p.x + (d >= 2 ? -1 : 1) * p.h * .18, y: p.kaki - t * .62 } : { x: p.x, y: p.kaki - t * .84 }; },
  lempar(d) { const K = KURSI[d]; if (!K || !K.siap) return 0; K.main('lempar'); return K.act && K.act.lempar ? 280 : 150; },   // jeda sebelum benda terbang (tangan mengayun dulu)
  kena(d) { const K = KURSI[d]; if (K && K.siap) K.main('kena'); },
  hasil(men, kalah) { KURSI.forEach((K, d) => { if (!K.siap) return; if (d === men) K.main('menang'); else if (d === kalah) K.main('kalah'); }); },
};
if (typeof window.ghSiap === 'function') window.ghSiap();
