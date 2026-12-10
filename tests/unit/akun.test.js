import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { POLA_USERNAME, normalUsername, usernameValid, adalahEmail, pesanError, butuhVerifikasi } from '../../src/lib/akun.js';

describe('username', () => {
  it('menormalkan spasi dan huruf besar', () => {
    expect(normalUsername('  Bu_Sari ')).toBe('bu_sari');
    expect(normalUsername(null)).toBe('');
  });
  it('menerima huruf kecil, angka, garis bawah, strip (3-20)', () => {
    for (const u of ['abc', 'bu_sari', 'pak_budi-2', 'a'.repeat(20)]) expect(usernameValid(u)).toBe(true);
  });
  it('menolak yang terlalu pendek/panjang, berspasi, huruf besar, atau berlambang lain', () => {
    for (const u of ['ab', 'a'.repeat(21), 'bu sari', 'bu.sari', 'Budi', 'bu@sari', '', 'é'.repeat(3)]) expect(usernameValid(u)).toBe(false);
  });
  it('membedakan email dari username', () => {
    expect(adalahEmail('a@b.id')).toBe(true);
    expect(adalahEmail('bu_sari')).toBe(false);
  });
  it('pola sama dengan yang dipakai aturan database', () => {
    const r = JSON.parse(readFileSync('database.rules.json', 'utf8')).rules;
    const dariAturan = x => x.match(/matches\(\/(.+?)\/\)/)[1];
    expect(dariAturan(r.usernames.$username['.validate'])).toBe(POLA_USERNAME.source);
    expect(dariAturan(r.users.$uid.username['.validate'])).toBe(POLA_USERNAME.source);
  });
});

describe('pesanError', () => {
  it('menjelaskan penyebab yang umum saat Firebase belum disiapkan', () => {
    expect(pesanError({ code: 'auth/operation-not-allowed' })).toMatch(/Email\/Password/);
    expect(pesanError({ code: 'auth/configuration-not-found' })).toMatch(/Get started/);
    expect(pesanError({ code: 'auth/unauthorized-domain' })).toMatch(/Authorized domains/);
    expect(pesanError({ code: 'auth/invalid-api-key' })).toMatch(/VITE_FIREBASE_API_KEY/);
  });
  it('pesan untuk kesalahan pengguna biasa tetap ramah dan tidak membocorkan apakah akun ada', () => {
    expect(pesanError({ code: 'auth/user-not-found' })).toBe(pesanError({ code: 'auth/wrong-password' }));
    expect(pesanError({ code: 'auth/email-already-in-use' })).toMatch(/sudah terdaftar/);
  });
  it('kode yang tidak dikenal ikut ditampilkan; tanpa kode tetap ada pesan', () => {
    expect(pesanError({ code: 'auth/aneh' })).toBe('Terjadi kesalahan (auth/aneh). Coba lagi.');
    expect(pesanError(null)).toBe('Terjadi kesalahan. Coba lagi.');
    expect(pesanError(new Error('x'))).toBe('Terjadi kesalahan. Coba lagi.');
  });
});

describe('butuhVerifikasi', () => {
  it('hanya akun bertanda perluVerifikasi yang emailnya belum terverifikasi', () => {
    expect(butuhVerifikasi({ perluVerifikasi: true }, false)).toBe(true);
    expect(butuhVerifikasi({ perluVerifikasi: true }, undefined)).toBe(true);
    expect(butuhVerifikasi({ perluVerifikasi: true }, true)).toBe(false);   // sudah klik tautan
    expect(butuhVerifikasi({ nama: 'Lama' }, false)).toBe(false);            // akun lama / buatan admin
    expect(butuhVerifikasi({ perluVerifikasi: false }, false)).toBe(false);
    expect(butuhVerifikasi(null, false)).toBe(false);
  });
});
