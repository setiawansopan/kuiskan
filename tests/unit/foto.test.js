import { describe, it, expect } from 'vitest';
import { fotoValid, potongTengah, inisial, sumberFoto, versiFotoValid, fotoDariCache, FOTO } from '../../src/lib/foto.js';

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

describe('versiFotoValid', () => {
  it('menerima angka positif, menolak yang lain', () => {
    expect(versiFotoValid(1790000000000)).toBe(true);
    for (const x of [0, -1, NaN, Infinity, '1', null, undefined, {}]) expect(versiFotoValid(x)).toBe(false);
  });
});

describe('fotoDariCache', () => {
  const simpan = (v, d) => JSON.stringify({ v, d });
  it('memakai salinan bila nomor versinya sama dan fotonya sah', () => {
    expect(fotoDariCache(simpan(5, JPEG), 5)).toBe(JPEG);
  });
  it('mengabaikan salinan bila versi berbeda atau fotoV di database belum ada', () => {
    expect(fotoDariCache(simpan(5, JPEG), 6)).toBeNull();
    expect(fotoDariCache(simpan(5, JPEG), undefined)).toBeNull();
    expect(fotoDariCache(simpan(5, JPEG), null)).toBeNull();
    expect(fotoDariCache(simpan(5, JPEG), '5')).toBeNull();
  });
  it('mengabaikan salinan yang rusak, kosong, atau berisi foto tidak sah', () => {
    for (const x of [null, undefined, '', 'bukan json', '{}', '[]', simpan(5, 'https://x.id/a.jpg'), simpan(5, 'data:image/jpeg;base64,"><script>'), simpan(5, null)]) expect(fotoDariCache(x, 5)).toBeNull();
  });
});
