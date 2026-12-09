import { describe, it, expect } from 'vitest';
import { pollBaru, normalPoll, periksaPoll, normalKata, jawabanSah, rekapPoll, ukuranKata, dataPolling, salinanPublik, hasilKeSheet, BATAS } from '../../src/lib/polling.js';

const pilihan = () => normalPoll({ judul: 'J', jenis: 'pilihan', tanya: 'T?', opsi: ['Satu', 'Dua', 'Tiga'] });
const awan = () => normalPoll({ judul: 'J', jenis: 'awan', tanya: 'T?' });
const skala = () => normalPoll({ judul: 'J', jenis: 'skala', tanya: 'T?', skala: { maks: 5, labelMin: 'Buruk', labelMaks: 'Bagus' } });

describe('normalPoll dan periksaPoll', () => {
  it('membuang field yang tidak dipakai jenisnya', () => {
    expect(awan()).toEqual({ judul: 'J', jenis: 'awan', tanya: 'T?' });
    expect(normalPoll({ ...pilihan(), skala: { maks: 9 } }).skala).toBeUndefined();
    expect(skala().opsi).toBeUndefined();
  });
  it('jenis tak dikenal menjadi pilihan; opsi dirapikan dan dibatasi 6', () => {
    const p = normalPoll({ judul: ' a  b ', jenis: 'x', tanya: 't', opsi: [' a ', '', 'b', 'c', 'd', 'e', 'f', 'g'] });
    expect(p.jenis).toBe('pilihan');
    expect(p.judul).toBe('a b');
    expect(p.opsi).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });
  it('opsi dari objek (hasil Firebase) juga diterima', () => {
    expect(normalPoll({ judul: 'j', tanya: 't', opsi: { 0: 'a', 1: 'b' } }).opsi).toEqual(['a', 'b']);
  });
  it('mode longgar mempertahankan opsi kosong untuk editor', () => {
    expect(normalPoll({ jenis: 'pilihan', opsi: ['', 'a'] }, true).opsi).toEqual(['', 'a']);
    expect(normalPoll({ jenis: 'pilihan', opsi: ['', 'a'] }).opsi).toEqual(['a']);
  });
  it('polling baru langsung lolos pemeriksaan, jadi bisa disimpan sebelum diedit', () => {
    for (const j of ['pilihan', 'awan', 'skala']) expect(periksaPoll(pollBaru(j))).toBeNull();
  });
  it('skala dibatasi 3..10', () => {
    expect(normalPoll({ jenis: 'skala', skala: { maks: 99 } }).skala.maks).toBe(10);
    expect(normalPoll({ jenis: 'skala', skala: { maks: 1 } }).skala.maks).toBe(3);
    expect(normalPoll({ jenis: 'skala', skala: { maks: 'abc' } }).skala.maks).toBe(5);
  });
  it('batas panjang teks', () => {
    expect(normalPoll({ judul: 'x'.repeat(500), tanya: 'y'.repeat(500) }).judul).toHaveLength(BATAS.judul);
    expect(normalPoll({ judul: 'j', tanya: 'y'.repeat(500) }).tanya).toHaveLength(BATAS.tanya);
  });
  it('periksa: judul, pertanyaan, jumlah dan duplikat pilihan', () => {
    expect(periksaPoll(pilihan())).toBeNull();
    expect(periksaPoll({ ...pilihan(), judul: '' })).toMatch(/Judul/);
    expect(periksaPoll({ ...pilihan(), tanya: '' })).toMatch(/Pertanyaan/);
    expect(periksaPoll(normalPoll({ judul: 'j', tanya: 't', opsi: ['a'] }))).toMatch(/minimal 2/);
    expect(periksaPoll(normalPoll({ judul: 'j', tanya: 't', opsi: ['a', 'A'] }))).toMatch(/sama/);
    expect(periksaPoll(awan())).toBeNull();
    expect(periksaPoll(skala())).toBeNull();
  });
});

describe('normalKata', () => {
  it('huruf kecil, spasi dirapikan, tanda baca di ujung dibuang', () => {
    expect(normalKata('  Bagus!! ')).toBe('bagus');
    expect(normalKata('"Belajar   Bersama"')).toBe('belajar bersama');
    expect(normalKata('...')).toBe('');
    expect(normalKata('c++')).toBe('c');
    expect(normalKata('x'.repeat(100))).toHaveLength(BATAS.kata);
  });
  it('huruf bukan Latin tetap utuh', () => {
    expect(normalKata('Ñandú')).toBe('ñandú');
  });
});

describe('jawabanSah', () => {
  it('pilihan: nomor harus ada di daftar', () => {
    const p = pilihan();
    expect(jawabanSah(p, 0)).toEqual({ p: 0 });
    expect(jawabanSah(p, '2')).toEqual({ p: 2 });
    for (const x of [3, -1, 1.5, 'a', null, undefined]) expect(jawabanSah(p, x)).toBeNull();
  });
  it('awan: maksimal 3 kata, duplikat dan kosong dibuang', () => {
    expect(jawabanSah(awan(), ['Satu', 'satu', '', 'Dua', 'Tiga', 'Empat'])).toEqual({ k: ['satu', 'dua', 'tiga'] });
    expect(jawabanSah(awan(), 'a, b\nc')).toEqual({ k: ['a', 'b', 'c'] });
    expect(jawabanSah(awan(), ['', '  ', '!!'])).toBeNull();
    expect(jawabanSah(awan(), '')).toBeNull();
  });
  it('skala: bilangan bulat 1..maks', () => {
    const p = skala();
    expect(jawabanSah(p, 1)).toEqual({ n: 1 });
    expect(jawabanSah(p, '5')).toEqual({ n: 5 });
    for (const x of [0, 6, 2.5, 'x', null]) expect(jawabanSah(p, x)).toBeNull();
  });
});

describe('rekapPoll', () => {
  it('pilihan: menghitung per opsi, mengabaikan nomor di luar daftar', () => {
    const r = rekapPoll(pilihan(), { a: { p: 0 }, b: { p: 2 }, c: { p: 2 }, d: { p: 9 }, e: null });
    expect(r).toEqual({ jenis: 'pilihan', jumlah: [1, 0, 2], total: 3 });
  });
  it('pilihan: tanpa jawaban', () => {
    expect(rekapPoll(pilihan(), null)).toEqual({ jenis: 'pilihan', jumlah: [0, 0, 0], total: 0 });
  });
  it('awan: menghitung kata unik per penjawab dan mengurutkan', () => {
    const r = rekapPoll(awan(), {
      a: { k: ['Rajin', 'bersih'] }, b: { k: { 0: 'rajin', 1: 'RAJIN' } }, c: { k: ['bersih', 'jujur'] }, d: { k: [] }, e: {}
    });
    expect(r.total).toBe(3);
    expect(r.kata).toEqual([{ k: 'bersih', n: 2 }, { k: 'rajin', n: 2 }, { k: 'jujur', n: 1 }]);
  });
  it('skala: rata-rata satu desimal, nilai di luar rentang diabaikan', () => {
    const r = rekapPoll(skala(), { a: { n: 5 }, b: { n: 4 }, c: { n: 4 }, d: { n: 9 }, e: { n: 0 } });
    expect(r.jumlah).toEqual([0, 0, 0, 2, 1]);
    expect(r.total).toBe(3);
    expect(r.rata).toBe(4.3);
  });
  it('skala kosong: rata-rata 0', () => {
    expect(rekapPoll(skala(), {}).rata).toBe(0);
  });
});

describe('ukuranKata', () => {
  it('antara min dan maks, makin sering makin besar', () => {
    expect(ukuranKata(1, 10)).toBe(1);
    expect(ukuranKata(10, 10)).toBe(4.2);
    expect(ukuranKata(5, 10)).toBeGreaterThan(ukuranKata(2, 10));
    expect(ukuranKata(1, 1)).toBeGreaterThanOrEqual(1);
    expect(ukuranKata(1, 1)).toBeLessThanOrEqual(4.2);
  });
});

describe('dataPolling dan salinanPublik', () => {
  it('menyalin polling tanpa cap waktu, status awal buka', () => {
    const d = dataPolling('u1', { ...pilihan(), createdAt: 5, updatedAt: 6 }, 123);
    expect(d).toEqual({ host: 'u1', poll: { judul: 'J', jenis: 'pilihan', tanya: 'T?', opsi: ['Satu', 'Dua', 'Tiga'] }, status: 'buka', createdAt: 123 });
    expect(salinanPublik(skala()).skala).toEqual({ maks: 5, labelMin: 'Buruk', labelMaks: 'Bagus' });
  });
});

describe('hasilKeSheet', () => {
  it('pilihan: jumlah dan persen per opsi, ringkasan di lembar pertama', () => {
    const p = pilihan(), s = hasilKeSheet(p, rekapPoll(p, { a: { p: 0 }, b: { p: 0 }, c: { p: 1 } }));
    expect(s.map(x => x.nama)).toEqual(['Ringkasan', 'Hasil']);
    expect(s[1].baris[1]).toEqual(['A', 'Satu', 2, '67%']);
    expect(s[0].baris).toContainEqual(['Jumlah penjawab', 3]);
  });
  it('awan dan skala menghasilkan baris', () => {
    const a = awan(), sa = hasilKeSheet(a, rekapPoll(a, { x: { k: ['baik'] } }));
    expect(sa[1].baris[1]).toEqual(['baik', 1, '100%']);
    const k = skala(), sk = hasilKeSheet(k, rekapPoll(k, { x: { n: 3 } }));
    expect(sk[1].baris[1]).toEqual([1, 'Buruk', 0, '0%']);
    expect(sk[1].baris.at(-1)).toEqual(['Rata-rata', '', 3, '']);
  });
});
