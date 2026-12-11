import { describe, it, expect } from 'vitest';
import { daftarPertanyaan, urutkan, kelompokkan, slotKosong, jumlahMilik, teksPertanyaan, judulTanya, dataTanya, tanyaKeSheet, BATAS_TANYA } from '../../src/lib/tanya.js';

const q = {
  a: { 0: { t: 'Apa itu pecahan?', at: 100 }, 1: { t: 'Kenapa begitu?', at: 300, s: 'dijawab' } },
  b: { 0: { t: 'Boleh diulang?', at: 200 }, 2: { t: 'Rahasia', at: 250, s: 'sembunyi' } }
};
const suara = { a: { 0: { b: true, c: true, d: true }, 1: { b: true } }, b: { 0: { a: true } } };

describe('daftarPertanyaan', () => {
  it('menggabungkan q dan suara, menghitung suara, dan menandai milikku dan sudah memberi suara', () => {
    const d = daftarPertanyaan(q, suara, 'b');
    expect(d).toHaveLength(4);
    const a0 = d.find(x => x.id === 'a/0');
    expect(a0).toMatchObject({ t: 'Apa itu pecahan?', suara: 3, sudahVote: true, milikku: false, s: 'baru', au: 'a', slot: '0' });
    expect(d.find(x => x.id === 'b/0')).toMatchObject({ milikku: true, sudahVote: false, suara: 1 });
    expect(d.find(x => x.id === 'a/1').s).toBe('dijawab');
  });
  it('mengabaikan data rusak, teks kosong, dan status tak dikenal', () => {
    const d = daftarPertanyaan({ x: { 0: { t: '  ' }, 1: null, 2: { t: 'ok', s: 'aneh' } }, y: 'salah' }, null);
    expect(d).toHaveLength(1);
    expect(d[0].s).toBe('baru');
    expect(daftarPertanyaan(null, null)).toEqual([]);
  });
  it('hanya suara bernilai true yang dihitung', () => {
    const d = daftarPertanyaan({ a: { 0: { t: 'x', at: 1 } } }, { a: { 0: { p: true, q: false, r: 'ya' } } });
    expect(d[0].suara).toBe(1);
  });
});

describe('urutan dan pengelompokan', () => {
  it('suara terbanyak di atas, sama banyak yang lebih dulu dikirim di atas', () => {
    const u = urutkan(daftarPertanyaan(q, suara)).map(x => x.id);
    expect(u).toEqual(['a/0', 'a/1', 'b/0', 'b/2'].sort((x, y) => u.indexOf(x) - u.indexOf(y)));
    expect(u[0]).toBe('a/0');
    const sama = urutkan([{ id: 'p/0', suara: 2, at: 50 }, { id: 'q/0', suara: 2, at: 10 }, { id: 'r/0', suara: 5, at: 99 }]).map(x => x.id);
    expect(sama).toEqual(['r/0', 'q/0', 'p/0']);
  });
  it('kelompokkan memisahkan baru, dijawab, dan disembunyikan; peserta tidak melihat yang disembunyikan', () => {
    const d = daftarPertanyaan(q, suara);
    const k = kelompokkan(d);
    expect(k.baru.map(x => x.id)).toEqual(['a/0', 'b/0']);
    expect(k.dijawab.map(x => x.id)).toEqual(['a/1']);
    expect(k.sembunyi.map(x => x.id)).toEqual(['b/2']);
    expect(kelompokkan(d, { termasukSembunyi: false }).sembunyi).toEqual([]);
  });
});

describe('slot dan batas', () => {
  it('slotKosong mengisi 0..4 lalu -1; slot yang dikosongkan dipakai lagi', () => {
    expect(slotKosong({}, 'u')).toBe(0);
    expect(slotKosong({ u: { 0: { t: 'a' }, 1: { t: 'b' } } }, 'u')).toBe(2);
    expect(slotKosong({ u: { 0: { t: 'a' }, 2: { t: 'c' } } }, 'u')).toBe(1);
    const penuh = Object.fromEntries(Array.from({ length: BATAS_TANYA.perPeserta }, (_, i) => [i, { t: 'x' }]));
    expect(slotKosong({ u: penuh }, 'u')).toBe(-1);
    expect(jumlahMilik({ u: penuh }, 'u')).toBe(5);
    expect(jumlahMilik({}, 'u')).toBe(0);
  });
  it('teks dirapikan dan dipotong sampai 200 huruf', () => {
    expect(teksPertanyaan('  a   b \n c ')).toBe('a b c');
    expect(teksPertanyaan('x'.repeat(300))).toHaveLength(200);
    expect(teksPertanyaan(null)).toBe('');
  });
  it('judul kosong menjadi Tanya Jawab; data sesi baru dibuka', () => {
    expect(judulTanya('  ')).toBe('Tanya Jawab');
    expect(judulTanya('x'.repeat(150))).toHaveLength(100);
    expect(dataTanya('guru1', 'Pecahan', 5)).toEqual({ host: 'guru1', judul: 'Pecahan', status: 'buka', createdAt: 5 });
  });
});

describe('tanyaKeSheet', () => {
  it('lembar Pertanyaan terurut menurut suara dan memuat ringkasan', () => {
    const s = tanyaKeSheet('Pecahan', daftarPertanyaan(q, suara));
    expect(s.map(x => x.nama)).toEqual(['Pertanyaan', 'Ringkasan']);
    expect(s[0].baris[0]).toEqual(['No', 'Pertanyaan', 'Suara', 'Status', 'Dikirim']);
    expect(s[0].baris[1].slice(0, 3)).toEqual([1, 'Apa itu pecahan?', 3]);
    expect(s[1].baris).toContainEqual(['Jumlah pertanyaan', 4]);
    expect(s[1].baris).toContainEqual(['Sudah dijawab', 1]);
  });
});
