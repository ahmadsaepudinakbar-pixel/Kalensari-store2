/* =====================================================================
   KALENSARI • Data hero & skin bersama (dipakai Gaple hero 3D & Petualangan)
   Salinan dari game.html (urlHero, ALL, SKINS) — tambah hero/skin baru di game.html DAN di sini.
   ===================================================================== */
export const HEROS = [['pocong', 'Ocong', '#e9e6df'], ['kuntilanak', 'Kunti', '#7b2cbf'], ['tuyul', 'Tuyul', '#c9a27a'], ['genderuwo', 'Genderuwo', '#5a3a2a'], ['pitung', 'Si Pitung', '#c1121f'], ['erick', 'Erick', '#e63946'], ['doni', 'Doni', '#d62828'], ['timunmas', 'Timun Mas', '#5fc23a'], ['buto', 'Buto', '#b5332a'], ['lutung', 'Lutung Kasarung', '#c8901a'], ['saras', 'Saras', '#2a7ae0'], ['angling', 'Angling Dharma', '#d4a017'], ['dayang', 'Dayang Sumbi', '#e0703a'], ['nyiroro', 'Nyi Roro Kidul', '#1a9fe8'], ['siliwangi', 'Prabu Siliwangi', '#d4a017'], ['ciung', 'Ciung Wanara', '#d8401a'], ['sangkuriang', 'Sangkuriang', '#c8641a'], ['kiansantang', 'Kian Santang', '#c8a440'], ['wiro', 'Wiro Sableng', '#e0a020'], ['roro', 'Roro Jonggrang', '#a060ff'], ['masdim', 'Masdim', '#c8a020'], ['wewe', 'Wewe Gombel', '#b02020'], ['blorong', 'Nyi Blorong', '#1f8a4c'], ['dewisri', 'Dewi Sri', '#c9a227'], ['arjuna', 'Arjuna', '#d4a017'], ['rawa', 'Rawa Rontek', '#8a1c1c'], ['guntur', 'Guntur', '#2a6cd4'], ['patimura', 'Pattimura', '#c0392b'], ['woyo', 'Boy', '#e67e22']];
export const SKINS = { kuntilanak: [['merah', 'Kunti Merah'], ['gothic', 'Lunara'], ['sundel', 'Sundel Bolong']], genderuwo: [['leak', 'Leak'], ['calon', 'Calon Arang'], ['pais', "Pa'is"]], pitung: [['pendekar', 'Aziz Ajiguna']], buto: [['ijo', 'Buto Ijo'], ['golem', 'Golem Ungu'], ['eza', 'Eza']], roro: [['nina', 'Nina'], ['ninanf', 'Nina NF']], dayang: [['mojang', 'Mojang Priangan'], ['fina', 'Fina']], nyiroro: [['susana', 'Susana']], siliwangi: [['klasik', 'Klasik']], ciung: [['epung', 'Epung']], sangkuriang: [['rudok', 'Kiki']], arjuna: [['rudok', 'Rudok']], kiansantang: [['reno', 'Reno'], ['alfi', 'Alfi']], masdim: [['yaya', 'Yaya']], wewe: [['lampir', 'Mak Lampir']], blorong: [['putih', 'Ular Putih']], guntur: [['bahrie', 'Bahrie Key']], rawa: [['rangga', 'Rangga Key']], patimura: [['toni', 'Toni']], dewisri: [['nurhalimah', 'Nurhalimah'], ['oting', 'Oting']], wiro: [['al', 'AL']], lutung: [['fox', 'Blue Fox']], saras: [['lina', 'Lina'], ['santi', 'Santi']], angling: [['andi', 'Anto Wijaya']], timunmas: [['faniya', 'Faniya'], ['airin', 'Airin']], tuyul: [['robot', 'Mini Robot'], ['halloween', 'Tuyul Halloween'], ['mecha', 'Tuyul Robot'], ['setan', 'Anak Setan']], doni: [['robot', 'Robot Manchung'], ['dawala', 'Dawala'], ['manchung', 'Manchung'], ['gendra', 'Gendra']], erick: [['robot', 'Robot Erick'], ['cepot', 'Cepot']], pocong: [['emas', 'Ocong Pink'], ['boneka', 'Ocong Boneka Horor']] };
export const TINGGI = { tuyul: .68, genderuwo: 1.2, buto: 1.26, lutung: .97, wewe: .94, rawa: .84, guntur: .84, patimura: .86, woyo: 1.01 };   // relatif terhadap hero biasa (1,7 m di game)
export function urlHero(id, skin) {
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
export const BOT_HERO = { Kunti: 'kuntilanak', Ocong: 'pocong', Tuyul: 'tuyul', Buto: 'buto', Lutung: 'lutung', Genderuwo: 'genderuwo', Blorong: 'blorong', Wewe: 'wewe' };
