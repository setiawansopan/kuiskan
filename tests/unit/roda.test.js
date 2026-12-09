import { describe, it, expect } from 'vitest';
import { parseNama, normalRoda, periksaRoda, rodaBaru, pilihIndeks, indeksDiPenunjuk, sudutAkhir, easeOut, warnaIrisan, acak, BATAS_RODA, DUA_PI } from '../../src/lib/roda.js';

describe('parseNama', () => {
  it('satu nama per baris; kosong dibuang; spasi dirapikan; duplikat dipertahankan', () => {
    expect(parseNama(' Andi \r\n\n  Budi   Santoso\nAndi\n  ').nama).toEqual(['Andi', 'Budi Santoso', 'Andi']);
  });
  it('batas jumlah dan panjang dilaporkan', () => {
    const teks = Array.from({ length: 205 }, (_, i) => 'N' + i).join('\n');
    const r = parseNama(teks + '\n' + 'x'.repeat(60));
    expect(r.nama).toHaveLength(BATAS_RODA.jumlah);
    expect(r.kelebihan).toBe(6);
    const p = parseNama('x'.repeat(60));
    expect(p.nama[0]).toHaveLength(BATAS_RODA.nama);
    expect(p.dipotong).toBe(1);
  });
  it('teks kosong', () => {
    expect(parseNama('').nama).toEqual([]);
    expect(parseNama(null).nama).toEqual([]);
  });
});

describe('normalRoda dan periksaRoda', () => {
  it('menerima nama sebagai objek (hasil Firebase)', () => {
    expect(normalRoda({ judul: ' Kelas  7A ', nama: { 0: 'a', 1: ' b ', 2: '' } })).toEqual({ judul: 'Kelas 7A', nama: ['a', 'b'] });
  });
  it('periksa', () => {
    expect(periksaRoda(normalRoda(rodaBaru()))).toBeNull();
    expect(periksaRoda({ judul: '', nama: ['a'] })).toMatch(/Judul/);
    expect(periksaRoda({ judul: 'x', nama: [] })).toMatch(/minimal satu/);
  });
});

describe('pilihan acak', () => {
  it('acak berada di [0,1)', () => {
    for (let i = 0; i < 200; i++) { const r = acak(); expect(r).toBeGreaterThanOrEqual(0); expect(r).toBeLessThan(1); }
  });
  it('pilihIndeks tidak pernah keluar daftar, termasuk batas atas', () => {
    expect(pilihIndeks(5, 0)).toBe(0);
    expect(pilihIndeks(5, 0.999999)).toBe(4);
    expect(pilihIndeks(5, 1)).toBe(4);
    expect(pilihIndeks(1, 0.7)).toBe(0);
  });
  it('sebaran kira-kira merata', () => {
    const c = [0, 0, 0, 0];
    for (let i = 0; i < 4000; i++) c[pilihIndeks(4)]++;
    for (const x of c) { expect(x).toBeGreaterThan(800); expect(x).toBeLessThan(1200); }
  });
});

describe('geometri roda', () => {
  it('sudutAkhir selalu berhenti tepat di irisan yang dipilih', () => {
    for (const n of [2, 3, 7, 24, 200]) {
      for (const awal of [0, 1.234, -5, 17.5, 100]) {
        for (const geser of [-0.45, -0.2, 0, 0.3, 0.45, 5, -5]) {
          for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 6))) {
            const akhir = sudutAkhir(awal, i, n, 5, geser);
            expect(indeksDiPenunjuk(akhir, n)).toBe(i);
            expect(akhir).toBeGreaterThanOrEqual(awal + 5 * DUA_PI - 1e-9);
            expect(akhir).toBeLessThan(awal + 6 * DUA_PI + 1e-9);
          }
        }
      }
    }
  });
  it('indeksDiPenunjuk pada sudut 0 adalah irisan pertama', () => {
    expect(indeksDiPenunjuk(0, 4)).toBe(0);
    expect(indeksDiPenunjuk(-DUA_PI / 4 * 1.5, 4)).toBe(1);
  });
  it('easeOut: 0 di awal, 1 di akhir, naik terus, dan terkunci di luar 0..1', () => {
    expect(easeOut(0)).toBe(0); expect(easeOut(1)).toBe(1);
    expect(easeOut(-1)).toBe(0); expect(easeOut(9)).toBe(1);
    let p = -1; for (let t = 0; t <= 1; t += 0.05) { const v = easeOut(t); expect(v).toBeGreaterThanOrEqual(p); p = v; }
  });
  it('warna irisan terakhir tidak sama dengan yang pertama', () => {
    for (let n = 2; n < 30; n++) expect(warnaIrisan(n - 1, n, 6)).not.toBe(warnaIrisan(0, n, 6));
  });
});
