import { describe, it, expect } from 'vitest';
import { buatPita, langkahPita, masihTampil, jalankanPita, WARNA_PITA } from '../../src/lib/pita.js';

const urut = (...v) => { let i = 0; return () => v[i++ % v.length]; };

describe('pita', () => {
  it('membuat sebanyak yang diminta, di atas kanvas, dengan warna dari palet', () => {
    const p = buatPita(50, 800, 600);
    expect(p).toHaveLength(50);
    for (const x of p) {
      expect(x.x).toBeGreaterThanOrEqual(0); expect(x.x).toBeLessThanOrEqual(800);
      expect(x.y).toBeLessThan(0);
      expect(x.vy).toBeGreaterThan(0);
      expect(WARNA_PITA).toContain(x.warna);
    }
  });
  it('memakai generator acak yang diberikan (hasil bisa diulang)', () => {
    expect(buatPita(3, 100, 100, urut(0.1, 0.9, 0.5))).toEqual(buatPita(3, 100, 100, urut(0.1, 0.9, 0.5)));
  });
  it('indeks warna tidak keluar dari palet walau acak mengembalikan hampir 1', () => {
    const p = buatPita(5, 100, 100, () => 0.9999999);
    p.forEach(x => expect(WARNA_PITA).toContain(x.warna));
  });
  it('langkahPita jatuh ke bawah, berputar, dan tidak mengubah objek lama', () => {
    const [p] = buatPita(1, 100, 100);
    const awal = { ...p };
    const q = langkahPita(p, 0.5);
    expect(q.y).toBeGreaterThan(p.y);
    expect(q.sudut).not.toBe(p.sudut);
    expect(q).not.toBe(p);
    expect(p).toEqual(awal);
  });
  it('hambatan udara memperlambat gerak mendatar', () => {
    const q = langkahPita({ x: 0, y: 0, vx: 100, vy: 100, sudut: 0, putar: 0, fase: 0 }, 0.5);
    expect(Math.abs(q.vx)).toBeLessThan(100);
  });
  it('masihTampil: false setelah melewati dasar kanvas', () => {
    expect(masihTampil({ y: 100 }, 600)).toBe(true);
    expect(masihTampil({ y: 700 }, 600)).toBe(false);
  });
  it('jalankanPita tidak melakukan apa pun saat gerak dikurangi atau kanvas tidak ada', () => {
    const henti = jalankanPita({ getContext() { throw new Error('tidak boleh dipakai'); } }, { kurangGerak: true });
    expect(typeof henti).toBe('function'); expect(() => henti()).not.toThrow();
    expect(() => jalankanPita(null)()).not.toThrow();
  });
});
