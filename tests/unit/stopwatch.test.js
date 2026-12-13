import { describe, it, expect } from 'vitest';
import { hitungMs, bagiWaktu, formatMs, tambahCatatan, teksCatatan, BATAS_CATATAN } from '../../src/lib/stopwatch.js';

describe('hitungMs', () => {
  it('menjumlahkan waktu terkumpul dan yang berjalan sejak mulai', () => {
    expect(hitungMs(0, 0, 5000)).toBe(0);              // belum jalan
    expect(hitungMs(2500, 0, 9999)).toBe(2500);        // jeda: tidak bertambah
    expect(hitungMs(2500, 10_000, 13_000)).toBe(5500); // jalan lagi setelah jeda
  });
  it('tidak pernah negatif', () => { expect(hitungMs(0, 10_000, 9_000)).toBe(0); });
});

describe('bagiWaktu dan formatMs', () => {
  it('memisahkan menit:detik dan persepuluh detik', () => {
    expect(bagiWaktu(0)).toEqual({ utama: '00:00', persepuluh: 0 });
    expect(bagiWaktu(83_400)).toEqual({ utama: '01:23', persepuluh: 4 });
    expect(bagiWaktu(59_999)).toEqual({ utama: '00:59', persepuluh: 9 });
    expect(bagiWaktu(3_725_000)).toEqual({ utama: '1:02:05', persepuluh: 0 });
  });
  it('masukan tidak sah dianggap nol', () => {
    expect(formatMs(-5)).toBe('00:00.0');
    expect(formatMs(NaN)).toBe('00:00.0');
    expect(formatMs(83_400)).toBe('01:23.4');
  });
});

describe('tambahCatatan', () => {
  it('mencatat total dan selisih dari catatan sebelumnya, tanpa mengubah larik lama', () => {
    const a = tambahCatatan([], 23_400), b = tambahCatatan(a, 61_000);
    expect(a).toEqual([{ no: 1, total: 23_400, selisih: 23_400 }]);
    expect(b[1]).toEqual({ no: 2, total: 61_000, selisih: 37_600 });
    expect(a).toHaveLength(1);
  });
  it('dibatasi jumlah catatannya', () => {
    let d = [];
    for (let i = 0; i < BATAS_CATATAN + 5; i++) d = tambahCatatan(d, i * 1000);
    expect(d).toHaveLength(BATAS_CATATAN);
  });
});

describe('teksCatatan', () => {
  it('menyusun teks siap tempel', () => {
    const d = tambahCatatan(tambahCatatan([], 23_400), 61_000);
    expect(teksCatatan(d)).toBe('Catatan waktu\n1. 00:23.4 (+00:23.4)\n2. 01:01.0 (+00:37.6)');
  });
});
