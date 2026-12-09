// Server kasir: tanpa dependensi. Jalankan: node server.js
const http = require("http"), net = require("net"), fs = require("fs"), path = require("path");
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "config.json"), "utf8"));
const DB = path.join(__dirname, "orders.json");
let orders = fs.existsSync(DB) ? JSON.parse(fs.readFileSync(DB, "utf8")) : [];
const save = () => fs.writeFileSync(DB, JSON.stringify(orders));
const rp = n => "Rp" + n.toLocaleString("id-ID");
const W = cfg.lebar || 32;
const pad = (l, r) => l + " ".repeat(Math.max(1, W - l.length - r.length)) + r;

function ticket(o, t, struk) {
  const judul = struk ? "STRUK PEMBAYARAN" : t.toUpperCase();
  const L = [cfg.namaToko || "RESTO", "=== " + judul + " ===", "Meja: " + o.meja + "  #" + o.id.slice(-4).toUpperCase(),
    new Date(o.t).toLocaleString("id-ID"), "-".repeat(W)];
  const its = t === "kasir" ? o.items : o.items.filter(i => i.k === (t === "dapur" ? "makan" : "minum"));
  its.forEach(i => L.push(t === "kasir" ? pad(i.q + "x " + i.n, rp(i.q * i.p)) : i.q + "x " + i.n));
  if (!its.length) return null; // tidak ada item untuk printer ini
  if (o.note) L.push("Catatan: " + o.note);
  if (t === "kasir") L.push("-".repeat(W), pad("TOTAL", rp(o.total)), struk ? "LUNAS - Terima kasih" : "");
  return L.join("\n");
}

function kirim(nama, teks) {
  if (!teks) return;
  const addr = cfg.printers[nama];
  if (!addr) return console.log(`\n[SIMULASI printer ${nama}]\n${teks}\n`);
  const [host, port] = addr.split(":");
  const buf = Buffer.concat([Buffer.from([0x1b, 0x40]), Buffer.from(teks.replace(/[^\x20-\x7e\n]/g, "?") + "\n\n\n\n", "latin1"), Buffer.from([0x1d, 0x56, 0x42, 0x00])]);
  const s = net.connect({ host, port: +port || 9100, timeout: 4000 }, () => s.end(buf));
  s.on("error", e => console.error("Gagal cetak " + nama + ":", e.message));
  s.on("timeout", () => { console.error("Timeout printer " + nama); s.destroy(); });
}
const cetakPesanan = o => ["kasir", "dapur", "bar"].forEach(p => kirim(p, ticket(o, p, false)));

const body = req => new Promise(r => { let d = ""; req.on("data", c => d += c); req.on("end", () => r(d ? JSON.parse(d) : {})); });
const json = (res, x, c = 200) => { res.writeHead(c, { "Content-Type": "application/json" }); res.end(JSON.stringify(x)); };

http.createServer(async (req, res) => {
  try {
    const u = req.url.split("?")[0];
    if (req.method === "GET" && u === "/api/orders") return json(res, orders.filter(o => Date.now() - o.t < 864e5));
    if (req.method === "POST" && u === "/api/orders") {
      const o = await body(req), i = orders.findIndex(x => x.id === o.id);
      if (i < 0) { orders.push(o); cetakPesanan(o); }
      else { if (orders[i].status !== "selesai" && o.status === "selesai") kirim("kasir", ticket(o, "kasir", true)); orders[i] = o; }
      save(); return json(res, { ok: true });
    }
    const m = u.match(/^\/api\/orders\/(\w+)\/print$/);
    if (req.method === "POST" && m) { const o = orders.find(x => x.id === m[1]); if (o) cetakPesanan(o); return json(res, { ok: !!o }); }
    const f = path.join(__dirname, "public", u === "/" ? "index.html" : path.basename(u));
    if (fs.existsSync(f)) { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); return res.end(fs.readFileSync(f)); }
    json(res, { error: "tidak ditemukan" }, 404);
  } catch (e) { console.error(e); json(res, { error: e.message }, 500); }
}).listen(cfg.port || 3000, () => console.log("Kasir jalan di http://localhost:" + (cfg.port || 3000)));
