// Indeks ringkas untuk daftar di dasbor guru. Daftar kuis, daftar roda, dan kelompok tersimpan hanya butuh judul dan jumlah,
// jadi dasbor mendengarkan indeks kecil ini (sekitar 100 byte per item) dan tidak lagi mengunduh seluruh soal atau seluruh nama.
//   kuisIndeks/<uid>/<id>      { judul, mode, jumlah, createdAt, updatedAt }
//   rodaIndeks/<uid>/<id>      { judul, jumlah, createdAt, updatedAt }
//   kelompokIndeks/<uid>/<id>  { judul, jumlahKelompok, jumlahNama, createdAt }
// Fungsi di sini murni (tanpa Firebase). Penyimpan menulis indeks bersama data aslinya dalam satu update.
import { bacaSimpan, jumlahNama } from './kelompokSimpan.js';

const jml = v => (v && typeof v === 'object' ? Object.keys(v).length : 0);
const judul = s => String(s == null ? '' : s).slice(0, 100);
const waktu = n => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0);

export const indeksKuis = k => ({
  judul: judul(k.judul), mode: k.mode === 'survei' ? 'survei' : 'kompetisi', jumlah: jml(k.questions),
  createdAt: waktu(k.createdAt) || waktu(k.updatedAt), updatedAt: waktu(k.updatedAt)
});

export const indeksRoda = r => ({
  judul: judul(r.judul), jumlah: jml(r.nama),
  createdAt: waktu(r.createdAt) || waktu(r.updatedAt), updatedAt: waktu(r.updatedAt)
});

export function indeksKelompok(r) {
  const b = bacaSimpan(r);
  return { judul: judul(b.judul), jumlahKelompok: b.kelompok.length, jumlahNama: jumlahNama(b.kelompok), createdAt: waktu(r && r.createdAt) };
}

// Indeks dari database menjadi daftar urut terbaru dulu: [{ id, ...isi }].
export const daftarDariIndeks = v =>
  Object.entries(v && typeof v === 'object' ? v : {}).map(([id, x]) => ({ id, ...x })).sort((a, b) => b.createdAt - a.createdAt);
