import { describe, it, expect } from 'vitest';
import { fotoValid, potongTengah, inisial, sumberFoto, FOTO } from '../../src/lib/foto.js';

const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBD';

describe('fotoValid', () => {
  it('menerima data URL JPEG base64 yang ukurannya wajar', () => { expect(fotoValid(JPEG)).toBe(true); });
  it('menolak yang bukan JPEG data URL, kosong, bukan teks, atau terlalu besar', () => {
    for (const x of ['', null, undefined, 5, 'https://x.id/a.jpg', 'data:image/png;base64,AAAA', 'data:image/jpeg;base64,', 'data:image/jpeg;base64,AA AA', 'data:text/html;base64,AAAA',
      'data:image/jpeg;base64,"><script>alert(1)</script>']) expect(fotoValid(x)).toBe(false);
    expect(fotoValid(FOTO.awalan + 'A'.repeat(FOTO.maxChar))).toBe(false);
    expect(fotoValid(FOTO.awalan + 'A'.repeat(FOTO.maxChar - FOTO.awalan.length))).toBe(true);
  });
});

describe('potongTengah', () => {
  it('memotong persegi dari tengah gambar', () => {
    expect(potongTengah(300, 200)).toEqual({ sx: 50, sy: 0, sisi: 200 });
    expect(potongTengah(200, 300)).toEqual({ sx: 0, sy: 50, sisi: 200 });
    expect(potongTengah(100, 100)).toEqual({ sx: 0, sy: 0, sisi: 100 });
    expect(potongTengah(101, 100)).toEqual({ sx: 0, sy: 0, sisi: 100 });
  });
  it('ukuran tidak sah menjadi null', () => {
    expect(potongTengah(0, 100)).toBeNull();
    expect(potongTengah(100, -1)).toBeNull();
    expect(potongTengah(NaN, 100)).toBeNull();
  });
});

describe('inisial', () => {
  it('mengambil huruf awal kata pertama dan terakhir', () => {
    expect(inisial('Bu Sari Dewi')).toBe('BD');
    expect(inisial('Andi')).toBe('A');
    expect(inisial('  budi   santoso ')).toBe('BS');
    expect(inisial('')).toBe('?');
    expect(inisial(null)).toBe('?');
    expect(inisial('Édith Piaf')).toBe('ÉP');
  });
});

describe('sumberFoto', () => {
  it('unggahan sendiri didahulukan, lalu foto Google (https saja), selain itu null', () => {
    expect(sumberFoto(JPEG, 'https://lh3.googleusercontent.com/a')).toBe(JPEG);
    expect(sumberFoto(null, 'https://lh3.googleusercontent.com/a')).toBe('https://lh3.googleusercontent.com/a');
    expect(sumberFoto('rusak', 'https://lh3.googleusercontent.com/a')).toBe('https://lh3.googleusercontent.com/a');
    expect(sumberFoto(null, 'http://x.id/a.jpg')).toBeNull();
    expect(sumberFoto(null, 'javascript:alert(1)')).toBeNull();
    expect(sumberFoto(null, null)).toBeNull();
  });
});
