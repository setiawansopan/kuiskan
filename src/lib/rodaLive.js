// Roda Langsung: peserta masuk lewat PIN/QR, nama mereka mengisi roda, dan HP yang terpilih diberi tanda.
// Fungsi di sini murni (tanpa DOM dan Firebase) supaya mudah diuji.
import { BATAS_RODA } from './roda.js';

const rapikan = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

export const namaPeserta = s => rapikan(s).slice(0, BATAS_RODA.nama);

export function dataRodaLive(uid, daftarId, judul, sekarang = Date.now()) {
  const d = { host: uid, judul: rapikan(judul).slice(0, BATAS_RODA.judul) || 'Roda Putar', createdAt: sekarang };
  if (daftarId) d.daftar = String(daftarId).slice(0, 64);
  return d;
}

// peserta (peta uid -> {nama}) menjadi larik [{uid, nama}] terurut nama (lalu uid agar stabil).
export function daftarPeserta(peserta) {
  const p = peserta && typeof peserta === 'object' ? peserta : {};
  return Object.entries(p)
    .filter(([, v]) => v && typeof v.nama === 'string' && v.nama.trim())
    .map(([uid, v]) => ({ uid, nama: namaPeserta(v.nama) }))
    .sort((a, b) => a.nama.localeCompare(b.nama, 'id') || (a.uid < b.uid ? -1 : 1));
}

// Layar HP yang terpilih hanya muncul untuk undian yang BARU (nomor lebih besar dari yang sudah dilihat).
export function perluTandai(terpilih, uid, nomorTerlihat) {
  return !!(terpilih && typeof terpilih.no === 'number' && terpilih.no > nomorTerlihat && terpilih.uid === uid);
}
