// Bagi kelompok: daftar nama diacak lalu dibagi rata. Fungsi di sini murni (tanpa DOM dan Firebase) supaya mudah diuji.
import { acak } from './roda.js';

export const TEMA_HEWAN = ['Elang', 'Harimau', 'Lumba-lumba', 'Kupu-kupu', 'Singa', 'Gajah', 'Panda', 'Kancil', 'Rajawali', 'Penyu',
  'Cenderawasih', 'Komodo', 'Beruang', 'Jerapah', 'Pinguin', 'Kuda Laut', 'Koala', 'Macan Tutul', 'Burung Hantu', 'Orangutan'];

// Mengacak salinan larik (Fisher-Yates). `rand` menghasilkan bilangan [0,1) dan bisa diganti untuk pengujian.
export function kocok(larik, rand = acak) {
  const a = larik.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.min(i, Math.floor(rand() * (i + 1))); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Banyak kelompok untuk n nama. mode 'jumlah': nilai = banyak kelompok; mode 'anggota': nilai = anggota per kelompok.
export function banyakKelompok(n, mode, nilai) {
  const v = Math.floor(Number(nilai));
  if (!(n >= 1) || !(v >= 1)) return 0;
  return mode === 'anggota' ? Math.ceil(n / v) : Math.min(v, n);
}

export const namaKelompok = (i, tema) => (tema === 'hewan' && i < TEMA_HEWAN.length ? TEMA_HEWAN[i] : `Kelompok ${i + 1}`);

// Hasil: [{ nama: 'Kelompok 1', anggota: [...] }]. Sisa pembagian disebar merata (selisih ukuran paling banyak satu),
// jadi 31 nama dalam 5 kelompok menjadi 7, 6, 6, 6, 6, bukan satu kelompok yang tinggal sendirian.
export function bagiKelompok(daftar, { mode = 'jumlah', nilai = 2, tema = 'angka' } = {}, rand = acak) {
  const n = daftar.length, k = banyakKelompok(n, mode, nilai);
  if (!k) return [];
  const acakan = kocok(daftar, rand), dasar = Math.floor(n / k), lebih = n % k, hasil = [];
  let a = 0;
  for (let i = 0; i < k; i++) {
    const ukuran = dasar + (i < lebih ? 1 : 0);
    hasil.push({ nama: namaKelompok(i, tema), anggota: acakan.slice(a, a + ukuran) });
    a += ukuran;
  }
  return hasil;
}

// Teks siap tempel (mis. ke grup WhatsApp kelas).
export function teksKelompok(kelompok, judul = '') {
  const kepala = judul ? [`*${judul}*`, ''] : [];
  return kepala.concat(kelompok.map(g => `*${g.nama}* (${g.anggota.length} orang)\n${g.anggota.map(x => `• ${x}`).join('\n')}`).join('\n\n')).join('\n');
}
