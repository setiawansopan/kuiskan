import { describe, it, expect } from 'vitest';
import { URL_DONASI, bersihkanUrlDonasi, tautanDonasiHeader, kotakDonasi } from '../../src/lib/donasi.js';

describe('donasi', () => {
  it('tautan bawaan mengarah ke Trakteer', () => {
    expect(URL_DONASI).toBe('https://trakteer.id/sopan_setiawan');
  });
  it('menerima tautan https', () => {
    expect(bersihkanUrlDonasi(' https://trakteer.id/kuiskan ')).toBe('https://trakteer.id/kuiskan');
  });
  it('menolak kosong, http, javascript:, dan sampah', () => {
    for (const v of ['', undefined, null, 'http://trakteer.id/x', 'javascript:alert(1)', 'trakteer.id/x', 'https://localhost']) {
      expect(bersihkanUrlDonasi(v)).toBe('');
    }
  });
  it('tanpa tautan: tidak ada HTML sama sekali', () => {
    expect(tautanDonasiHeader('')).toBe('');
    expect(kotakDonasi('')).toBe('');
  });
  it('dengan tautan: membuka tab baru secara aman', () => {
    const h = kotakDonasi('https://trakteer.id/kuiskan');
    expect(h).toContain('href="https://trakteer.id/kuiskan"');
    expect(h).toContain('rel="noopener noreferrer"');
    expect(tautanDonasiHeader('https://trakteer.id/kuiskan')).toContain('Dukung');
  });
});
