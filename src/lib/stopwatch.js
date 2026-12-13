// Stopwatch (timer maju): fungsi murni (tanpa DOM) supaya mudah diuji. Waktu dihitung dari jam, bukan dari hitungan tick,
// jadi tetap akurat walau tab sempat tersembunyi.
import { formatWaktu } from './timer.js';

export const BATAS_CATATAN = 200;

// Milidetik yang sudah berjalan: yang terkumpul sebelum jeda ditambah yang berjalan sejak `mulaiMs` (bila sedang jalan).
export const hitungMs = (terkumpulMs, mulaiMs, sekarangMs) => Math.max(0, terkumpulMs + (mulaiMs ? sekarangMs - mulaiMs : 0));

// 83400 -> { utama: "01:23", persepuluh: 4 }; 3725000 -> { utama: "1:02:05", persepuluh: 0 }.
export function bagiWaktu(ms) {
  const t = Math.floor(Math.max(0, Number(ms) || 0) / 100);
  return { utama: formatWaktu(Math.floor(t / 10)), persepuluh: t % 10 };
}
export const formatMs = ms => { const w = bagiWaktu(ms); return `${w.utama}.${w.persepuluh}`; };

// Tambah satu catatan: total waktu saat dicatat dan selisihnya dari catatan sebelumnya. Mengembalikan larik baru.
export function tambahCatatan(daftar, totalMs) {
  if (daftar.length >= BATAS_CATATAN) return daftar;
  const total = Math.max(0, Math.round(totalMs)), sebelum = daftar.length ? daftar[daftar.length - 1].total : 0;
  return daftar.concat({ no: daftar.length + 1, total, selisih: Math.max(0, total - sebelum) });
}

// Teks siap tempel (mis. ke grup WhatsApp atau catatan guru).
export const teksCatatan = daftar => ['Catatan waktu', ...daftar.map(c => `${c.no}. ${formatMs(c.total)} (+${formatMs(c.selisih)})`)].join('\n');
