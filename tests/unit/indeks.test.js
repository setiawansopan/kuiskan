import { describe, it, expect } from 'vitest';
import { indeksKuis, indeksRoda, indeksKelompok, daftarDariIndeks } from '../../src/lib/indeks.js';

describe('indeks dasbor', () => {
  it('kuis: judul, mode, jumlah soal (larik atau objek), dan waktu', () => {
    expect(indeksKuis({ judul: 'IPA', mode: 'kompetisi', questions: [{}, {}, {}], createdAt: 5, updatedAt: 9 })).toEqual({ judul: 'IPA', mode: 'kompetisi', jumlah: 3, createdAt: 5, updatedAt: 9 });
    expect(indeksKuis({ judul: 'S', mode: 'survei', questions: { 0: {}, 1: {} }, updatedAt: 7 })).toEqual({ judul: 'S', mode: 'survei', jumlah: 2, createdAt: 7, updatedAt: 7 });
  });
  it('kuis: data aneh tidak membuat nilai undefined (Firebase menolaknya)', () => {
    const x = indeksKuis({});
    expect(x).toEqual({ judul: '', mode: 'kompetisi', jumlah: 0, createdAt: 0, updatedAt: 0 });
    expect(Object.values(x).some(v => v === undefined)).toBe(false);
    expect(indeksKuis({ judul: 'x'.repeat(300), mode: 'aneh' })).toMatchObject({ judul: 'x'.repeat(100), mode: 'kompetisi' });
  });
  it('roda: jumlah nama', () => {
    expect(indeksRoda({ judul: 'R', nama: ['a', 'b'], createdAt: 3, updatedAt: 4 })).toEqual({ judul: 'R', jumlah: 2, createdAt: 3, updatedAt: 4 });
    expect(indeksRoda({ judul: 'R' })).toMatchObject({ jumlah: 0, createdAt: 0 });
  });
  it('kelompok: jumlah kelompok dan nama dari larik atau objek', () => {
    const r = { judul: 'K', kelompok: { 0: { nama: 'A', anggota: { 0: 'x', 1: 'y' } }, 1: { nama: 'B', anggota: ['z'] } }, createdAt: 8 };
    expect(indeksKelompok(r)).toEqual({ judul: 'K', jumlahKelompok: 2, jumlahNama: 3, createdAt: 8 });
    expect(indeksKelompok(null)).toEqual({ judul: '', jumlahKelompok: 0, jumlahNama: 0, createdAt: 0 });
  });
  it('daftarDariIndeks: terbaru dulu, tahan data kosong', () => {
    expect(daftarDariIndeks(null)).toEqual([]);
    expect(daftarDariIndeks({ a: { judul: 'lama', createdAt: 1 }, b: { judul: 'baru', createdAt: 9 } }).map(x => x.id)).toEqual(['b', 'a']);
  });
});
