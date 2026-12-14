import { describe, it, expect } from 'vitest';
import { ringkasPapan } from '../../src/lib/sesi.js';

describe('ringkasPapan (ringkasan untuk layar peserta)', () => {
  const pemain = {
    a: { nama: 'Andi', skor: 1800, benar: 2 }, b: { nama: 'Budi', skor: 900, benar: 1 }, c: { nama: 'Citra', skor: 900, benar: 1 },
    d: { nama: 'Dewi', skor: 0, benar: 0 }, e: { nama: 'Eko', skor: 300, benar: 1 }
  };
  it('jumlah pemain dan tiga teratas dengan peringkat yang sama untuk skor sama', () => {
    const { papan, urut } = ringkasPapan(pemain);
    expect(papan.jumlah).toBe(5);
    expect(papan.top).toEqual([{ nama: 'Andi', skor: 1800, urut: 1 }, { nama: 'Budi', skor: 900, urut: 2 }, { nama: 'Citra', skor: 900, urut: 2 }]);
    expect(urut).toEqual({ a: 1, b: 2, c: 2, e: 4, d: 5 });
  });
  it('kurang dari tiga pemain, dan tanpa pemain', () => {
    expect(ringkasPapan({ a: pemain.a }).papan.top).toHaveLength(1);
    expect(ringkasPapan({})).toEqual({ papan: { jumlah: 0, top: [] }, urut: {} });
  });
  it('nama kosong atau terlalu panjang tetap sah untuk aturan database (1 sampai 40 huruf)', () => {
    const { papan } = ringkasPapan({ a: { nama: '', skor: 1, benar: 0 }, b: { nama: 'x'.repeat(80), skor: 0, benar: 0 } });
    expect(papan.top[0].nama).toBe('?');
    expect(papan.top[1].nama).toHaveLength(40);
  });
  it('hasilnya tidak memuat nilai undefined (Firebase menolaknya)', () => {
    expect(JSON.stringify(ringkasPapan(pemain)).includes('undefined')).toBe(false);
  });
});
