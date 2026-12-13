import { describe, it, expect } from 'vitest';
import { normalSimpan, bacaSimpan, cariNama, jumlahNama, judulBawaan, BATAS_SIMPAN } from '../../src/lib/kelompokSimpan.js';

describe('normalSimpan', () => {
  it('menerima anggota berupa teks atau objek, merapikan spasi, dan membuang yang kosong', () => {
    const r = normalSimpan('  Proyek   IPA ', [{ nama: 'Elang', anggota: [{ uid: 'x', nama: ' Andi ' }, 'Budi', '', '  '] }, { nama: 'Kosong', anggota: [] }]);
    expect(r).toEqual({ judul: 'Proyek IPA', kelompok: [{ nama: 'Elang', anggota: ['Andi', 'Budi'] }] });
  });
  it('memberi judul bawaan dan nama kelompok bawaan bila kosong', () => {
    const r = normalSimpan('', [{ nama: '', anggota: ['Andi'] }]);
    expect(r.judul).toBe(judulBawaan());
    expect(r.kelompok[0].nama).toBe('Kelompok 1');
  });
  it('membatasi panjang judul dan nama, jumlah kelompok, dan total nama', () => {
    const r = normalSimpan('j'.repeat(300), [{ nama: 'k'.repeat(99), anggota: ['n'.repeat(99)] }]);
    expect(r.judul).toHaveLength(BATAS_SIMPAN.judul);
    expect(r.kelompok[0].nama).toHaveLength(BATAS_SIMPAN.nama);
    expect(r.kelompok[0].anggota[0]).toHaveLength(BATAS_SIMPAN.nama);
    const banyak = Array.from({ length: 150 }, (_, i) => ({ nama: `G${i}`, anggota: ['a', 'b', 'c'] }));
    const b = normalSimpan('x', banyak);
    expect(b.kelompok.length).toBeLessThanOrEqual(BATAS_SIMPAN.kelompok);
    expect(jumlahNama(b.kelompok)).toBeLessThanOrEqual(BATAS_SIMPAN.anggota);
  });
});

describe('bacaSimpan', () => {
  it('membaca larik yang kembali sebagai objek dari database', () => {
    const r = bacaSimpan({ judul: 'J', kelompok: { 0: { nama: 'A', anggota: { 0: 'Andi', 1: 'Budi' } }, 1: { nama: 'B', anggota: ['Citra'] } } });
    expect(r).toEqual({ judul: 'J', kelompok: [{ nama: 'A', anggota: ['Andi', 'Budi'] }, { nama: 'B', anggota: ['Citra'] }] });
    expect(jumlahNama(r.kelompok)).toBe(3);
  });
  it('data kosong atau rusak menjadi kosong', () => {
    expect(bacaSimpan(null)).toEqual({ judul: '', kelompok: [] });
    expect(bacaSimpan({ judul: 5, kelompok: [{ nama: 1 }, null] })).toEqual({ judul: '', kelompok: [] });
  });
});

describe('cariNama', () => {
  const k = [{ nama: 'Elang', anggota: ['Andi Saputra', 'Budi'] }, { nama: 'Harimau', anggota: ['Citra', 'andika'] }];
  it('mencari sebagian nama tanpa peduli huruf besar-kecil', () => {
    expect(cariNama(k, 'AND')).toEqual([{ nama: 'Andi Saputra', kelompok: 'Elang', indeks: 0 }, { nama: 'andika', kelompok: 'Harimau', indeks: 1 }]);
  });
  it('kata kosong atau tidak ada hasilnya kosong', () => {
    expect(cariNama(k, '  ')).toEqual([]);
    expect(cariNama(k, 'zzz')).toEqual([]);
  });
});
