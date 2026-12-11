import { describe, it, expect } from 'vitest';
import { bagiKelompok, banyakKelompok, kocok, namaKelompok, teksKelompok, TEMA_HEWAN } from '../../src/lib/kelompok.js';

const nama = n => Array.from({ length: n }, (_, i) => `S${i + 1}`);
const ukuran = h => h.map(g => g.anggota.length);

describe('banyakKelompok', () => {
  it('mode jumlah dibatasi banyaknya nama; mode anggota dibulatkan ke atas', () => {
    expect(banyakKelompok(31, 'jumlah', 5)).toBe(5);
    expect(banyakKelompok(3, 'jumlah', 9)).toBe(3);
    expect(banyakKelompok(31, 'anggota', 4)).toBe(8);
    expect(banyakKelompok(8, 'anggota', 4)).toBe(2);
    expect(banyakKelompok(3, 'anggota', 10)).toBe(1);
  });
  it('masukan tidak valid menghasilkan 0', () => {
    expect(banyakKelompok(0, 'jumlah', 3)).toBe(0);
    expect(banyakKelompok(10, 'jumlah', 0)).toBe(0);
    expect(banyakKelompok(10, 'jumlah', 'abc')).toBe(0);
    expect(banyakKelompok(10, 'anggota', -2)).toBe(0);
  });
});

describe('bagiKelompok', () => {
  it('semua nama muncul tepat sekali', () => {
    const h = bagiKelompok(nama(31), { mode: 'jumlah', nilai: 5 });
    expect(h.flatMap(g => g.anggota).sort()).toEqual(nama(31).sort());
  });
  it('sisa disebar merata: 31 nama dalam 5 kelompok menjadi 7,6,6,6,6', () => {
    expect(ukuran(bagiKelompok(nama(31), { mode: 'jumlah', nilai: 5 }))).toEqual([7, 6, 6, 6, 6]);
  });
  it('mode anggota: 31 nama, 4 per kelompok menjadi 8 kelompok (4 x7 dan 3)', () => {
    const u = ukuran(bagiKelompok(nama(31), { mode: 'anggota', nilai: 4 }));
    expect(u.length).toBe(8);
    expect(u.reduce((a, b) => a + b, 0)).toBe(31);
    expect(Math.max(...u) - Math.min(...u)).toBeLessThanOrEqual(1);
  });
  it('selisih ukuran kelompok tidak pernah lebih dari satu', () => {
    for (let n = 1; n <= 40; n++) for (let k = 1; k <= n; k++) {
      const u = ukuran(bagiKelompok(nama(n), { mode: 'jumlah', nilai: k }));
      expect(u.length).toBe(k);
      expect(Math.max(...u) - Math.min(...u)).toBeLessThanOrEqual(1);
      expect(Math.min(...u)).toBeGreaterThanOrEqual(1);
    }
  });
  it('nama kembar tetap dipertahankan sebagai dua anggota', () => {
    const h = bagiKelompok(['Budi', 'Budi', 'Ani'], { mode: 'jumlah', nilai: 1 });
    expect(h[0].anggota.slice().sort()).toEqual(['Ani', 'Budi', 'Budi']);
  });
  it('hasil bergantung pada pengacak yang diberikan, dan masukan tidak diubah', () => {
    const asal = nama(6), salinan = asal.slice();
    const a = bagiKelompok(asal, { mode: 'jumlah', nilai: 2 }, () => 0);
    const b = bagiKelompok(asal, { mode: 'jumlah', nilai: 2 }, () => 0.99);
    expect(a).not.toEqual(b);
    expect(asal).toEqual(salinan);
  });
  it('daftar kosong atau nilai salah menghasilkan larik kosong', () => {
    expect(bagiKelompok([], { nilai: 3 })).toEqual([]);
    expect(bagiKelompok(nama(4), { nilai: 0 })).toEqual([]);
  });
  it('urutan nama benar-benar diacak (tidak selalu sama dengan daftar asli)', () => {
    const asal = nama(12);
    const beda = Array.from({ length: 20 }, () => kocok(asal).join()).some(x => x !== asal.join());
    expect(beda).toBe(true);
  });
});

describe('nama kelompok dan teks salin', () => {
  it('tema angka, tema hewan, dan kembali ke angka bila hewan habis', () => {
    expect(namaKelompok(0, 'angka')).toBe('Kelompok 1');
    expect(namaKelompok(1, 'hewan')).toBe(TEMA_HEWAN[1]);
    expect(namaKelompok(TEMA_HEWAN.length, 'hewan')).toBe(`Kelompok ${TEMA_HEWAN.length + 1}`);
    expect(new Set(TEMA_HEWAN).size).toBe(TEMA_HEWAN.length);
  });
  it('teks salin memuat judul, nama kelompok, jumlah, dan anggota', () => {
    const t = teksKelompok([{ nama: 'Kelompok 1', anggota: ['Ani', 'Budi'] }, { nama: 'Kelompok 2', anggota: ['Citra'] }], 'Kelas 7A');
    expect(t).toBe('*Kelas 7A*\n\n*Kelompok 1* (2 orang)\n• Ani\n• Budi\n\n*Kelompok 2* (1 orang)\n• Citra');
  });
});
