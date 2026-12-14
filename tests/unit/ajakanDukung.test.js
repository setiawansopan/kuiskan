import { describe, it, expect } from 'vitest';
import { kelipatanBaru, teksAjakan, LANGKAH_AJAKAN } from '../../src/lib/ajakanDukung.js';

describe('kelipatanBaru', () => {
  it('belum ada ajakan sebelum 25 sesi', () => {
    expect(LANGKAH_AJAKAN).toBe(25);
    expect(kelipatanBaru(0, 0)).toBe(0); expect(kelipatanBaru(24, 0)).toBe(0);
  });
  it('mengajak tepat pada kelipatan 25 dan seterusnya', () => {
    expect(kelipatanBaru(25, 0)).toBe(25); expect(kelipatanBaru(26, 0)).toBe(25);
    expect(kelipatanBaru(50, 25)).toBe(50); expect(kelipatanBaru(100, 75)).toBe(100);
  });
  it('tidak mengulang kelipatan yang sudah diajak', () => {
    expect(kelipatanBaru(25, 25)).toBe(0); expect(kelipatanBaru(49, 25)).toBe(0); expect(kelipatanBaru(30, 50)).toBe(0);
  });
  it('melompati kelipatan yang terlewat: hanya yang terbaru', () => {
    expect(kelipatanBaru(80, 0)).toBe(75);
  });
  it('tahan data aneh', () => {
    expect(kelipatanBaru(undefined, undefined)).toBe(0); expect(kelipatanBaru('x', null)).toBe(0); expect(kelipatanBaru(-30, 0)).toBe(0);
    expect(kelipatanBaru(25.9, 0)).toBe(25);
  });
});

describe('teksAjakan', () => {
  it('menyebut jumlah sesi, gratis, dan biaya server', () => {
    const t = teksAjakan(50);
    expect(t.judul).toContain('50 sesi'); expect(t.isi).toContain('50 sesi'); expect(t.isi).toContain('gratis'); expect(t.isi).toContain('server');
  });
  it('tombol: ajakan utama dan penolakan yang lembut', () => {
    const t = teksAjakan(25);
    expect(t.tombolYa).toContain('Dukung Kuiskan');
    expect(t.tombolNanti).toBe('Nanti saja, lanjutkan');
    expect(JSON.stringify(t)).not.toMatch(/terima kasih/i);
  });
});
