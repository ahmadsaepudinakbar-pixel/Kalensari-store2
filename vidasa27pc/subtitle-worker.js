// VID ASA27 PC — pekerja Subtitle Otomatis (Whisper, jalan di browser/PC sendiri, tanpa server)
// Model diunduh sekali dari Hugging Face lalu disimpan di browser → berikutnya bisa offline.
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1';

env.allowLocalModels = false;   // model selalu dari Hugging Face (disimpan di cache browser)
env.useBrowserCache = true;

let ASR = null, ASR_KEY = '';

async function siapkan(model, alat) {
  const key = model + '|' + alat;
  if (ASR && ASR_KEY === key) return ASR;
  ASR = null;
  const opsi = {
    device: alat,
    dtype: alat === 'webgpu' ? { encoder_model: 'fp32', decoder_model_merged: 'q4' } : 'q8',
    progress_callback: p => {
      if (p.status === 'progress' && p.total) postMessage({ t: 'unduh', file: p.file, loaded: p.loaded, total: p.total });
      else if (p.status === 'done') postMessage({ t: 'unduhSelesai', file: p.file });
    }
  };
  ASR = await pipeline('automatic-speech-recognition', model, opsi);
  ASR_KEY = key;
  return ASR;
}

onmessage = async e => {
  const m = e.data;
  if (m.t !== 'mulai') return;
  try {
    let alat = m.alat;
    try { await siapkan(m.model, alat); }
    catch (err) {
      if (alat !== 'webgpu') throw err;
      postMessage({ t: 'info', teks: 'Kartu grafis tidak bisa dipakai, pindah ke prosesor (lebih lambat)…' });
      alat = 'wasm'; await siapkan(m.model, alat);
    }
    postMessage({ t: 'siap', alat });
    const hasil = [];
    for (let i = 0; i < m.potong.length; i++) {
      const [a, b] = m.potong[i];
      const audio = m.audio.subarray(Math.round(a * 16000), Math.round(b * 16000));
      postMessage({ t: 'proses', i, n: m.potong.length });
      const opsi = { return_timestamps: true, task: 'transcribe' };
      if (m.bahasa) opsi.language = m.bahasa;
      const o = await ASR(audio, opsi);
      (o.chunks || [{ timestamp: [0, b - a], text: o.text }]).forEach(c => {
        const s = (c.timestamp && c.timestamp[0] != null) ? c.timestamp[0] : 0;
        const t = (c.timestamp && c.timestamp[1] != null) ? c.timestamp[1] : (b - a);
        const teks = (c.text || '').trim();
        if (teks) hasil.push({ s: a + s, e: a + Math.max(t, s + .3), teks });
      });
      postMessage({ t: 'sebagian', hasil });
    }
    postMessage({ t: 'selesai', hasil, alat });
  } catch (err) {
    postMessage({ t: 'gagal', pesan: String(err && err.message || err) });
  }
};
