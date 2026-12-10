import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { POLA_USERNAME, normalUsername, usernameValid, adalahEmail } from '../../src/lib/akun.js';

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
