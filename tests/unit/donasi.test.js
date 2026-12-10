import { describe, it, expect } from 'vitest';
import { URL_DONASI, bersihkanUrlDonasi, tautanDonasiHeader, kotakDukungan } from '../../src/lib/donasi.js';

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
  it('tanpa tautan donasi: header kosong, kotak hanya memuat ajakan bagikan', () => {
    expect(tautanDonasiHeader('')).toBe('');
    const h = kotakDukungan('', 'https://kuiskan.netlify.app/');
    expect(h).toContain('wa.me');
    expect(h).not.toContain('Dukung');
  });
  it('dengan tautan: membuka tab baru secara aman', () => {
    const h = kotakDukungan('https://trakteer.id/kuiskan', 'https://kuiskan.netlify.app/');
    expect(h).toContain('href="https://trakteer.id/kuiskan"');
    expect(h).toContain('rel="noopener noreferrer"');
    expect(h).toContain('Dukung di Trakteer');
    expect(kotakDukungan('https://saweria.co/x', 'https://kuiskan.netlify.app/')).toContain('Dukung Kuiskan');
    expect(tautanDonasiHeader('https://trakteer.id/kuiskan')).toContain('Dukung');
  });
});
