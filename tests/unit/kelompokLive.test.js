import { describe, it, expect } from 'vitest';
import { dataKelompok, hasilKelompok, bacaHasil, kelompokSaya, belumDapat, daftarPeserta, BATAS_KELOMPOK } from '../../src/lib/kelompokLive.js';

const grup = [
  { nama: 'Kelompok 1', anggota: [{ uid: 'a', nama: 'Andi' }, { uid: 'b', nama: 'Budi' }] },
  { nama: 'Elang', anggota: [{ uid: 'c', nama: 'Citra' }] }
];

describe('kelompokLive', () => {
  it('dataKelompok: judul dirapikan, dipotong, dan bawaan "Bagi Kelompok"', () => {
    expect(dataKelompok('h1', '  Diskusi   Bab 3 ', 5)).toEqual({ host: 'h1', judul: 'Diskusi Bab 3', createdAt: 5 });
    expect(dataKelompok('h1', '', 5).judul).toBe('Bagi Kelompok');
    expect(dataKelompok('h1', 'x'.repeat(300), 5).judul).toHaveLength(BATAS_KELOMPOK.judul);
  });

  it('hasilKelompok menyimpan nomor pembagian dan uid tiap anggota', () => {
    const h = hasilKelompok(grup, 2);
    expect(h.no).toBe(2);
    expect(h.grup).toHaveLength(2);
    expect(h.grup[0].anggota).toEqual([{ uid: 'a', nama: 'Andi' }, { uid: 'b', nama: 'Budi' }]);
  });

  it('bacaHasil menerima larik maupun objek (Firebase bisa mengembalikan salah satunya) dan data kosong', () => {
    expect(bacaHasil(null)).toEqual({ no: 0, kelompok: [] });
    expect(bacaHasil({})).toEqual({ no: 0, kelompok: [] });
    const dariObjek = { no: 3, grup: { 0: { nama: 'K1', anggota: { 0: { uid: 'a', nama: 'Andi' } } } } };
    expect(bacaHasil(dariObjek)).toEqual({ no: 3, kelompok: [{ nama: 'K1', anggota: [{ uid: 'a', nama: 'Andi' }] }] });
    expect(bacaHasil(hasilKelompok(grup, 1)).kelompok).toHaveLength(2);
  });

  it('kelompokSaya: kelompok, indeks, dan teman tanpa diri sendiri; null bila belum tercantum', () => {
    const h = hasilKelompok(grup, 1);
    expect(kelompokSaya(h, 'a')).toEqual({ no: 1, indeks: 0, nama: 'Kelompok 1', anggota: ['Andi', 'Budi'], teman: ['Budi'] });
    expect(kelompokSaya(h, 'c')).toMatchObject({ indeks: 1, nama: 'Elang', teman: [] });
    expect(kelompokSaya(h, 'zzz')).toBeNull();
    expect(kelompokSaya(null, 'a')).toBeNull();
  });

  it('belumDapat: peserta yang masuk setelah pembagian', () => {
    const peserta = daftarPeserta({ a: { nama: 'Andi' }, c: { nama: 'Citra' }, d: { nama: 'Dewi' } });
    expect(belumDapat(peserta, hasilKelompok(grup, 1)).map(p => p.nama)).toEqual(['Dewi']);
    expect(belumDapat(peserta, null)).toHaveLength(3);          // belum dibagi sama sekali
  });
});
