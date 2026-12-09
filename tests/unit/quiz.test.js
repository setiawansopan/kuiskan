import { describe, it, expect } from 'vitest';
import { normalSoal, normalKuis, periksaKuis, pisahKunci, gabungKunci, soalBaru } from '../../src/lib/quiz.js';
import { keJSON, dariJSON, keCSV, dariCSV, contohCSV, parseCSV } from '../../src/lib/exchange.js';
import { KAIH7 } from '../../src/templates/kaih7.js';

describe('normalisasi', () => {
  it('soal benar/salah selalu 2 opsi tetap', () => {
    const s = normalSoal({ t: 'x', type: 'tf', o: ['a', 'b', 'c'], key: ['A'] });
    expect(s.o).toEqual(['Benar', 'Salah']);
  });
  it('kunci di luar jumlah opsi dibuang; soal tunggal hanya satu kunci', () => {
    const s = normalSoal({ t: 'x', type: 'single', o: ['a', 'b', 'c'], key: ['B', 'C', 'F'] });
    expect(s.key).toEqual(['B']);
  });
  it('waktu dan poin tak sah dikembalikan ke bawaan', () => {
    const s = normalSoal({ t: 'x', o: ['a', 'b'], time: 45, points: 'aneh' });
    expect(s.time).toBe(30); expect(s.points).toBe('normal');
  });
  it('gambar harus https', () => {
    expect(normalSoal({ t: 'x', o: ['a', 'b'], img: 'http://x' }).img).toBe('');
    expect(normalSoal({ t: 'x', o: ['a', 'b'], img: 'https://x/y.png' }).img).toBe('https://x/y.png');
  });
  it('streak hanya aktif di mode kompetisi', () => {
    expect(normalKuis({ mode: 'survei', streak: true, questions: [soalBaru()] }).streak).toBe(false);
  });
});

describe('periksa dan kunci', () => {
  it('mode kompetisi menuntut kunci', () => {
    const k = normalKuis({ mode: 'kompetisi', questions: [{ t: 'a', o: ['x', 'y'], type: 'single' }] });
    expect(periksaKuis(k).join()).toMatch(/kunci/);
  });
  it('kunci dipisah dari data publik lalu digabung kembali', () => {
    const k = normalKuis({ mode: 'kompetisi', questions: [{ t: 'a', o: ['x', 'y', 'z'], type: 'multi', key: ['A', 'C'] }] });
    const { pub, keys } = pisahKunci(k);
    expect(JSON.stringify(pub)).not.toMatch(/"key"/);
    expect(keys).toEqual(['A,C']);
    expect(gabungKunci(pub, keys).questions[0].key).toEqual(['A', 'C']);
  });
  it('survei tidak menyimpan kunci', () => {
    expect(pisahKunci(normalKuis({ mode: 'survei', questions: [soalBaru()] })).keys).toBeNull();
  });
});

describe('template 7 KAIH', () => {
  const k = normalKuis(KAIH7);
  it('10 soal, 6 opsi, tanpa poin, soal terakhir pilihan tunggal', () => {
    expect(k.questions).toHaveLength(10);
    expect(k.questions.every(s => s.o.length === 6 && s.points === 'none')).toBe(true);
    expect(k.questions[9].type).toBe('single');
    expect(k.questions[0].type).toBe('multi');
  });
  it('logika kesimpulan ikut terbawa', () => {
    expect(k.kesimpulan.ambangSiap).toBe(60);
    expect(k.kesimpulan.positif).toEqual(['A', 'B', 'C']);
  });
});

describe('impor/ekspor', () => {
  it('JSON bolak-balik tidak mengubah isi', () => {
    const k = normalKuis(KAIH7);
    expect(dariJSON(keJSON(k))).toEqual(k);
  });
  it('JSON rusak ditolak dengan pesan jelas', () => {
    expect(() => dariJSON('{bukan json')).toThrow(/JSON/);
    expect(() => dariJSON('{"questions":[]}')).toThrow(/soal/);
  });
  it('CSV contoh terbaca benar', () => {
    const k = dariCSV(contohCSV());
    expect(k.questions).toHaveLength(3);
    expect(k.questions[0].key).toEqual(['B']);
    expect(k.questions[1]).toMatchObject({ type: 'multi', key: ['A', 'C', 'E'], time: 60, points: 'double' });
    expect(k.questions[2]).toMatchObject({ type: 'tf', o: ['Benar', 'Salah'], time: 10 });
  });
  it('CSV titik koma (Excel Indonesia) dan tanda kutip terbaca', () => {
    const csv = 'Soal;Jenis;A;B;Kunci\r\n"Apa, kah ""ini""?";satu;ya;tidak;A';
    const k = dariCSV(csv);
    expect(k.questions[0].t).toBe('Apa, kah "ini"?');
    expect(k.questions[0].o).toEqual(['ya', 'tidak']);
  });
  it('ekspor CSV lalu impor kembali menghasilkan soal sama', () => {
    const a = dariCSV(contohCSV());
    const b = dariCSV(keCSV(a));
    expect(b.questions).toEqual(a.questions);
  });
  it('jenis tak dikenal memberi pesan dengan nomor baris', () => {
    expect(() => dariCSV('Soal,Jenis,A,B\nx,aneh,a,b')).toThrow(/Baris 2/);
  });
  it('parseCSV mengabaikan baris kosong', () => {
    expect(parseCSV('a,b\n\n1,2\n')).toEqual([['a', 'b'], ['1', '2']]);
  });
});
