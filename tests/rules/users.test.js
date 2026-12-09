import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { ref, get, set, update } from 'firebase/database';
import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';

let env;
const profil = (nama = 'Bu Sari') => ({ nama, email: 'sari@x.id', role: 'guru', createdAt: 1 });
const guru = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).database();
const anon = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).database();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-kuis',
    database: { rules: readFileSync('database.rules.json', 'utf8'), host: '127.0.0.1', port: 9000 }
  });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearDatabase();
  await env.withSecurityRulesDisabled(async ctx => {
    await set(ref(ctx.database(), 'admins/admin1'), true);
    await set(ref(ctx.database(), 'users/guru2'), profil('Pak Budi'));
  });
});

describe('profil pengguna', () => {
  it('guru membuat dan membaca profil sendiri', async () => {
    await assertSucceeds(set(ref(guru('g1'), 'users/g1'), profil()));
    await assertSucceeds(get(ref(guru('g1'), 'users/g1')));
  });
  it('guru tidak bisa membaca profil guru lain atau daftar pengguna', async () => {
    await assertFails(get(ref(guru('g1'), 'users/guru2')));
    await assertFails(get(ref(guru('g1'), 'users')));
  });
  it('guru tidak bisa menulis profil guru lain', async () => {
    await assertFails(set(ref(guru('g1'), 'users/guru2'), profil('Palsu')));
  });
  it('peserta anonim tidak bisa membuat profil guru', async () => {
    await assertFails(set(ref(anon('p1'), 'users/p1'), profil()));
  });
  it('tanpa login ditolak', async () => {
    await assertFails(get(ref(env.unauthenticatedContext().database(), 'users/guru2')));
  });
  it('guru tidak bisa menaikkan diri jadi admin atau mengubah role', async () => {
    await assertFails(set(ref(guru('g1'), 'admins/g1'), true));
    await assertFails(set(ref(guru('g1'), 'users/g1'), { ...profil(), role: 'admin' }));
  });
  it('guru tidak bisa menonaktifkan/mengaktifkan akun lewat profilnya sendiri', async () => {
    await assertFails(set(ref(guru('g1'), 'users/g1'), { ...profil(), disabled: true }));
  });
  it('nama terlalu panjang ditolak', async () => {
    await assertFails(set(ref(guru('g1'), 'users/g1'), profil('x'.repeat(61))));
  });
});

describe('admin', () => {
  it('admin membaca daftar pengguna dan menonaktifkan akun', async () => {
    await assertSucceeds(get(ref(guru('admin1'), 'users')));
    await assertSucceeds(update(ref(guru('admin1'), 'users/guru2'), { disabled: true }));
  });
  it('akun nonaktif tidak bisa menulis lagi', async () => {
    await env.withSecurityRulesDisabled(ctx => update(ref(ctx.database(), 'users/guru2'), { disabled: true }));
    await assertFails(update(ref(guru('guru2'), 'users/guru2'), { nama: 'Baru' }));
    await assertFails(update(ref(guru('guru2'), 'users/guru2'), { disabled: false }));
  });
  it('admin bisa membaca status admin sendiri, guru biasa tidak bisa membaca admin lain', async () => {
    await assertSucceeds(get(ref(guru('admin1'), 'admins/admin1')));
    await assertFails(get(ref(guru('g1'), 'admins/admin1')));
  });
});
