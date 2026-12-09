// Impor dan ekspor kuis: JSON (lengkap) dan Excel (.xlsx, lihat excel.js untuk baca/tulis berkasnya).
import { normalKuis, normalSoal, periksaKuis, HURUF } from './quiz.js';

export const FORMAT = 'kuiskan-kuis';

export const keJSON = k => JSON.stringify({ format: FORMAT, versi: 1, kuis: k }, null, 2);

export function dariJSON(teks) {
  let d;
  try { d = JSON.parse(teks); } catch (e) { throw new Error('File bukan JSON yang valid.'); }
  const k = d && d.format === FORMAT ? d.kuis : d;
  if (!k || !Array.isArray(k.questions) || !k.questions.length) throw new Error('Isi file tidak berisi soal.');
  const rusak = k.questions.findIndex(s => !s || typeof s !== 'object' || Array.isArray(s));
  if (rusak >= 0) throw new Error(`Soal nomor ${rusak + 1} tidak valid: setiap soal harus berupa objek dengan teks, opsi, dan seterusnya.`);
  return normalKuis(k);
}

/* ---------- Excel ---------- */
// Bagian ini hanya mengubah baris-baris sheet (larik dua dimensi) dari/ke kuis; membaca dan menulis berkas .xlsx
// ada di excel.js. Sheet pertama dipakai; baris pertama adalah judul kolom.
export const KOLOM = ['Soal', 'Jenis', 'A', 'B', 'C', 'D', 'E', 'F', 'Kunci', 'Waktu', 'Poin'];
const JENIS_TULIS = { single: 'satu', multi: 'banyak', tf: 'benar-salah' };
const JENIS_BACA = { satu: 'single', single: 'single', banyak: 'multi', multi: 'multi', 'benar-salah': 'tf', tf: 'tf', 'benar/salah': 'tf' };
const POIN_BACA = { normal: 'normal', ganda: 'double', double: 'double', tanpa: 'none', none: 'none', '0': 'none' };

// Nilai sel dari Excel bisa berupa teks, angka, tanggal, atau kosong; semuanya dijadikan teks rapi.
const sel = v => (v === null || v === undefined || v instanceof Date ? '' : String(v).trim());

export function kuisKeBaris(k) {
  return [KOLOM, ...k.questions.map(s => [
    s.t, JENIS_TULIS[s.type], ...HURUF.split('').map((_, i) => (s.type === 'tf' ? '' : s.o[i] || '')),
    s.key.join(','), s.time, s.points === 'double' ? 'ganda' : s.points === 'none' ? 'tanpa' : 'normal'
  ])];
}

export function contohBaris() {
  return [
    KOLOM,
    ['Ibu kota Indonesia adalah…', 'satu', 'Bandung', 'Jakarta', 'Surabaya', 'Medan', '', '', 'B', 30, 'normal'],
    ['Mana yang termasuk bilangan prima?', 'banyak', '2', '4', '7', '9', '11', '', 'A,C,E', 60, 'ganda'],
    ['Matahari terbit dari timur.', 'benar-salah', '', '', '', '', '', '', 'A', 10, 'normal']
  ];
}

// Kunci ditulis A/B/C. Untuk soal benar-salah: A = Benar, B = Salah.
// Mode ditentukan dari isinya: ada satu saja kunci terisi = kompetisi, kalau tidak = survei.
export function dariBaris(baris) {
  if (!Array.isArray(baris) || baris.length < 2) throw new Error('Sheet harus berisi baris judul kolom dan minimal satu soal.');
  const head = baris[0].map(h => sel(h).toLowerCase());
  const idx = n => head.indexOf(n.toLowerCase());
  if (idx('soal') < 0) throw new Error('Kolom "Soal" tidak ditemukan pada baris pertama sheet.');
  const questions = [];
  let adaKunci = false;
  baris.forEach((r, n) => {
    if (n === 0 || !r.some(c => sel(c) !== '')) return; // judul kolom dan baris kosong
    const get = name => (idx(name) >= 0 ? sel(r[idx(name)]) : '');
    const jenisTxt = get('jenis').toLowerCase();
    if (jenisTxt && !JENIS_BACA[jenisTxt]) throw new Error(`Baris ${n + 1}: jenis "${get('jenis')}" tidak dikenal (pakai satu, banyak, atau benar-salah).`);
    if (get('kunci')) adaKunci = true;
    questions.push(normalSoal({
      t: get('soal'), type: JENIS_BACA[jenisTxt] || 'single', o: HURUF.split('').map(h => get(h)), key: get('kunci'),
      time: parseInt(get('waktu'), 10) || 30, points: POIN_BACA[get('poin').toLowerCase()] || 'normal'
    }));
  });
  if (!questions.length) throw new Error('Sheet tidak berisi soal.');
  return normalKuis({ judul: 'Kuis hasil impor', mode: adaKunci ? 'kompetisi' : 'survei', questions });
}

// Kuis dari file impor harus sudah lengkap, karena kuis yang tidak lengkap juga akan ditolak database saat disimpan.
export function pastikanLengkap(k) {
  const m = periksaKuis(k);
  if (m.length) throw new Error('Isi file belum lengkap. ' + m.slice(0, 3).join(' ') + (m.length > 3 ? ` (dan ${m.length - 3} masalah lain)` : ''));
  return k;
}
