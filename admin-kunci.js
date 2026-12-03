/* =====================================================================
   KALENSARI • Kunci halaman alat admin (Studio ASA27, Studio Gambar, Studio Suara, Model Studio)
   Memakai login admin yang sama dengan Admin Kartu / Panel Admin (Supabase).
   - Sudah masuk Panel Admin / Admin Kartu di browser ini → langsung terbuka.
   - Belum → tampil kotak "Masuk admin" (email + kata sandi, lalu kode 2FA bila akun memakainya).
   - Halaman hanya terbuka bila server menjawab is_admin = true.
   Butuh: config.js, admin-2fa.js, admin-sesi.js (dimuat sebelum file ini).
   ===================================================================== */
(function () {
  if (window.KSKunci) return;
  var KEY = "kalensari_admin_auth";
  var CFG = function () { return window.CLOUD_CONFIG || {}; };
  var BASE = function () { return String(CFG().supabaseUrl || "").replace(/\/$/, ""); };
  var root = document.documentElement; root.classList.add("ks-terkunci");

  // sembunyikan isi halaman sampai lolos pemeriksaan admin
  var st = document.createElement("style");
  st.textContent =
    "html.ks-terkunci body>*:not(#ksKunci){visibility:hidden!important}" +
    "#ksKunci{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;background:radial-gradient(1000px 500px at 50% -150px,#3a1f5a66,transparent),#0c0b10;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#f3eefc}" +
    "#ksKunci .kk{width:min(380px,100%);background:linear-gradient(180deg,#1e1b27,#16141d);border:1px solid #2c2838;border-radius:18px;padding:22px 20px;box-shadow:0 20px 60px #000a}" +
    "#ksKunci h2{margin:0 0 4px;font-size:20px}#ksKunci h2 b{color:#ffc83d}#ksKunci p{margin:0 0 14px;color:#a9a0bd;font-size:13.5px;line-height:1.5}" +
    "#ksKunci label{display:block;font-size:12.5px;font-weight:700;color:#a9a0bd;margin:10px 0 4px}" +
    "#ksKunci input{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:11px;border:1px solid #2c2838;background:#0c0b10;color:#fff;font-size:15px;outline:none}#ksKunci input:focus{border-color:#ffc83d}" +
    "#ksKunci button{width:100%;margin-top:16px;padding:12px;border:0;border-radius:12px;background:linear-gradient(90deg,#ffc83d,#ff8a00);color:#2a1600;font-weight:900;font-size:15px;cursor:pointer}#ksKunci button:disabled{opacity:.6}" +
    "#ksKunci .er{color:#ff8a8a;font-size:13px;min-height:18px;margin-top:10px}#ksKunci .mt{text-align:center;color:#a9a0bd;font-size:14px}" +
    "#ksKunci a{color:#ffc83d}";
  (document.head || root).appendChild(st);

  function ambil() {
    try { var a = JSON.parse(sessionStorage.getItem(KEY) || "null"); if (a && a.refresh_token) return a; } catch (e) {}
    return window.KSSesi ? KSSesi.ambil() : null;
  }
  function simpan(a) {
    try { a ? sessionStorage.setItem(KEY, JSON.stringify(a)) : sessionStorage.removeItem(KEY); } catch (e) {}
    if (a && window.KSSesi) { KSSesi.perbarui(a); if (KSSesi.aal(a.access_token) === "aal2") KSSesi.simpan(a); }
  }
  async function token(grant, body) {
    var r = await fetch(BASE() + "/auth/v1/token?grant_type=" + grant, { method: "POST", headers: { apikey: CFG().supabaseAnonKey, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    var d = await r.json().catch(function () { return {}; });
    if (!r.ok) throw new Error(/invalid login/i.test(d.error_description || d.msg || "") ? "Email atau kata sandi salah." : (d.error_description || d.msg || d.message || ("HTTP " + r.status)));
    return { access_token: d.access_token, refresh_token: d.refresh_token, expires_at: d.expires_at || Math.floor(Date.now() / 1000) + (d.expires_in || 3600), email: (d.user && d.user.email) || body.email || "" };
  }
  async function segarkan(a) {
    if (window.KSSesi) { var b = KSSesi.terbaru(a); if (b && b !== a) a = b; }
    if (a.expires_at * 1000 - Date.now() > 60000) return a;
    var n = await token("refresh_token", { refresh_token: a.refresh_token }); n.email = a.email; return n;
  }
  async function isAdmin(a) {
    var r = await fetch(BASE() + "/rest/v1/rpc/is_admin", { method: "POST", headers: { apikey: CFG().supabaseAnonKey, Authorization: "Bearer " + a.access_token, "Content-Type": "application/json" }, body: "{}" });
    if (!r.ok) return false;
    return (await r.json().catch(function () { return false; })) === true;
  }
  function buka() { root.classList.remove("ks-terkunci"); var k = document.getElementById("ksKunci"); if (k) k.remove(); document.dispatchEvent(new Event("ks-admin-masuk")); }

  function kotak(html) {
    var k = document.getElementById("ksKunci");
    if (!k) { k = document.createElement("div"); k.id = "ksKunci"; document.body.appendChild(k); }
    k.innerHTML = '<div class="kk">' + html + "</div>"; return k;
  }
  function formLogin(pesan) {
    var k = kotak('<h2>🔐 Studio <b>ASA27</b></h2><p>Halaman ini khusus admin. Masuk dengan akun admin Kalensari (sama seperti Admin Kartu / Panel Admin).</p>' +
      '<form id="ksF"><label for="ksE">Email</label><input id="ksE" type="email" autocomplete="username" required>' +
      '<label for="ksP">Kata sandi</label><input id="ksP" type="password" autocomplete="current-password" required>' +
      '<button id="ksB" type="submit">Masuk</button><div class="er" id="ksEr"></div></form>' +
      '<p style="margin:12px 0 0;font-size:12.5px">Sudah masuk di <a href="admin.html">Panel Admin</a> pada browser ini? Muat ulang halaman ini.</p>');
    if (pesan) k.querySelector("#ksEr").textContent = pesan;
    setTimeout(function () { var e = document.getElementById("ksE"); if (e) e.focus(); }, 50);
    k.querySelector("#ksF").onsubmit = async function (ev) {
      ev.preventDefault(); var b = document.getElementById("ksB"), er = document.getElementById("ksEr");
      b.disabled = true; b.textContent = "Memeriksa…"; er.textContent = "";
      try {
        var a = await token("password", { email: document.getElementById("ksE").value.trim(), password: document.getElementById("ksP").value });
        if (!(await isAdmin(a))) {   // akun dengan 2FA: minta kode 6 angka dulu
          if (window.KS2FA && (await KS2FA.status(a.access_token)).aktif) { a = await KS2FA.naikkan(a); if (!(await isAdmin(a))) throw new Error("Akun ini bukan admin."); }
          else throw new Error("Akun ini bukan admin.");
        }
        simpan(a); buka();
      } catch (e) { er.textContent = e.batal ? "Verifikasi 2 langkah dibatalkan." : e.message; b.disabled = false; b.textContent = "Masuk"; }
    };
  }
  async function mulai() {
    if (!BASE()) { kotak('<p class="mt">⚠️ config.js belum termuat — halaman admin tidak bisa dibuka.</p>'); return; }
    var a = ambil();
    if (!a) return formLogin();
    kotak('<p class="mt">🔐 Memeriksa akun admin…</p>');
    try { a = await segarkan(a); if (await isAdmin(a)) { simpan(a); return buka(); } } catch (e) {}
    simpan(null); formLogin("Sesi admin sudah berakhir, silakan masuk lagi.");
  }
  window.KSKunci = { keluar: function () { simpan(null); try { if (window.KSSesi) KSSesi.simpan(null); } catch (e) {} location.reload(); }, akun: function () { var a = ambil(); return a ? a.email : ""; } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mulai); else mulai();
})();
