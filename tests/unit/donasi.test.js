import { describe, it, expect } from 'vitest';
import { bersihkanUrlQris, tautanDonasiHeader, kotakDukungan, sumberKlikDukung } from '../../src/lib/donasi.js';

describe('donasi QRIS', () => {
  it('alamat gambar: https dan jalur di situs ini diterima', () => {
    expect(bersihkanUrlQris(' https://contoh.id/qris.png ')).toBe('https://contoh.id/qris.png');
    expect(bersihkanUrlQris('/img/qris.png')).toBe('/img/qris.png');
    expect(bersihkanUrlQris('/assets/qris-AbC123.png')).toBe('/assets/qris-AbC123.png');
    expect(bersihkanUrlQris('data:image/png;base64,iVBORw0KGgo=')).toBe('data:image/png;base64,iVBORw0KGgo=');   // gambar kecil disematkan Vite
  });
  it('alamat yang tidak aman atau kosong ditolak', () => {
    for (const v of ['', undefined, null, 'http://contoh.id/q.png', 'javascript:alert(1)', 'data:text/html;base64,AAAA', 'data:image/svg+xml;base64,AAAA', 'data:image/png;base64,AA"onerror=1', '//jahat.id/q.png', 'qris.png', 'https://localhost', '/a b.png', '/x"onerror=1']) {
      expect(bersihkanUrlQris(v)).toBe('');
    }
  });
  it('tanpa gambar QRIS: header kosong, footer hanya memuat ajakan bagikan', () => {
    expect(tautanDonasiHeader('')).toBe('');
    const h = kotakDukungan('', 'https://kuiskan.netlify.app/');
    expect(h).toContain('wa.me');
    expect(h).not.toContain('Dukung');
    expect(h).not.toContain('data-dukung');
  });
  it('dengan gambar: tombol (bukan tautan keluar) yang membuka jendela QRIS', () => {
    const h = kotakDukungan('/img/qris.png', 'https://kuiskan.netlify.app/');
    expect(h).toContain('<button class="dukung" type="button" data-dukung>');
    expect(h).toContain('Dukung Kuiskan');
    expect(h).not.toContain('trakteer');
    expect(tautanDonasiHeader('/img/qris.png')).toContain('data-dukung');
  });
});

describe('sumberKlikDukung', () => {
  // elemen tiruan: closest(selektor) mengembalikan dirinya bila selektor itu cocok
  const el = (...cocok) => ({ closest: sel => (cocok.includes(sel) ? {} : null) });
  it('mengenali tombol header dan footer, dan mengabaikan tombol di kotak ajakan', () => {
    expect(sumberKlikDukung(el('.donasi-top'))).toBe('klikHeader');
    expect(sumberKlikDukung(el('.dukungan-foot'))).toBe('klikFooter');
    expect(sumberKlikDukung(el())).toBeNull();                  // mis. tombol di kotak ajakan (dihitung oleh kotak itu sendiri)
    expect(sumberKlikDukung(null)).toBeNull();
    expect(sumberKlikDukung({})).toBeNull();
  });
  it('tombol yang dibuat oleh tautanDonasiHeader dan kotakDukungan memakai kelas yang dicari', () => {
    expect(tautanDonasiHeader('/q.png')).toContain('class="donasi-top"');
    expect(kotakDukungan('/q.png', 'https://kuiskan.com')).toContain('class="dukungan-foot"');
  });
});
