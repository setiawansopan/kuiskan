import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { ref, get, set, update, increment, serverTimestamp } from 'firebase/database';
import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';

let env;
const guru = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).database();
const anon = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).database();
const tamu = () => env.unauthenticatedContext().database();

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-kuis', database: { rules: readFileSync('database.rules.json', 'utf8'), host: '127.0.0.1', port: 9000 } });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearDatabase();
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.database();
    await set(ref(d, 'users/g1'), { nama: 'Guru Satu', email: 'g1@x.id', role: 'guru' });
    await set(ref(d, 'users/g2'), { nama: 'Guru Dua', email: 'g2@x.id', role: 'guru' });
    await set(ref(d, 'users/off'), { nama: 'Off', email: 'o@x.id', role: 'guru', disabled: true });
    await set(ref(d, 'admins/admin1'), true);
    await set(ref(d, 'stat/g1'), { kuis: 3, polling: 1, roda: 0 });
  });
});

describe('stat: jumlah kuis, polling, roda tiap guru', () => {
  it('guru mencatat jumlah miliknya sendiri', async () => {
    for (const k of ['kuis', 'polling', 'roda']) await assertSucceeds(set(ref(guru('g1'), `stat/g1/${k}`), 5));
    await assertSucceeds(set(ref(guru('g1'), 'stat/g1/kuis'), 0));
  });
  it('guru tidak bisa menulis jumlah milik guru lain', async () => {
    await assertFails(set(ref(guru('g2'), 'stat/g1/kuis'), 99));
  });
  it('anonim, tamu, dan akun nonaktif ditolak', async () => {
    await assertFails(set(ref(anon('g1'), 'stat/g1/kuis'), 1));
    await assertFails(set(ref(tamu(), 'stat/g1/kuis'), 1));
    await assertFails(set(ref(guru('off'), 'stat/off/kuis'), 1));
  });
  it('hanya angka bulat tak negatif dan jenis yang dikenal', async () => {
    const db = guru('g1');
    await assertFails(set(ref(db, 'stat/g1/kuis'), -1));
    await assertFails(set(ref(db, 'stat/g1/kuis'), 1.5));
    await assertFails(set(ref(db, 'stat/g1/kuis'), '3'));
    await assertFails(set(ref(db, 'stat/g1/kuis'), 100001));
    await assertFails(set(ref(db, 'stat/g1/lain'), 1));
    await assertFails(set(ref(db, 'stat/g1'), { kuis: 1, polling: 1, roda: 1, x: 2 }));
  });
  it('admin membaca semua jumlah; guru hanya miliknya; tamu tidak bisa', async () => {
    await assertSucceeds(get(ref(guru('admin1'), 'stat')));
    await assertSucceeds(get(ref(guru('g1'), 'stat/g1')));
    await assertFails(get(ref(guru('g2'), 'stat/g1')));
    await assertFails(get(ref(guru('g2'), 'stat')));
    await assertFails(get(ref(tamu(), 'stat')));
  });
  it('admin tidak otomatis boleh menulis jumlah milik guru', async () => {
    await assertFails(set(ref(guru('admin1'), 'stat/g1/kuis'), 7));
  });
});

describe('stat: jumlah login dan waktu terakhir masuk', () => {
  it('guru menambah login satu per satu dan mencatat waktu server', async () => {
    const db = guru('g1');
    await assertSucceeds(update(ref(db, 'stat/g1'), { login: increment(1), terakhir: serverTimestamp() }));
    await assertSucceeds(update(ref(db, 'stat/g1'), { login: increment(1), terakhir: serverTimestamp() }));
    const s = (await get(ref(db, 'stat/g1'))).val();
    if (s.login !== 2 || typeof s.terakhir !== 'number') throw new Error(`login/terakhir salah: ${JSON.stringify(s)}`);
  });
  it('login tidak bisa dikurangi, dilompatkan, atau diisi bukan angka bulat', async () => {
    const db = guru('g1');
    await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'stat/g1/login'), 5));
    await assertFails(set(ref(db, 'stat/g1/login'), 4));
    await assertFails(set(ref(db, 'stat/g1/login'), 0));
    await assertFails(set(ref(db, 'stat/g1/login'), 7));
    await assertFails(set(ref(db, 'stat/g1/login'), 5.5));
    await assertFails(set(ref(db, 'stat/g1/login'), '6'));
    await assertSucceeds(set(ref(db, 'stat/g1/login'), 6));
  });
  it('waktu terakhir tidak boleh di masa depan', async () => {
    const db = guru('g1');
    await assertFails(set(ref(db, 'stat/g1/terakhir'), Date.now() + 3600e3));
    await assertFails(set(ref(db, 'stat/g1/terakhir'), 'kemarin'));
    await assertSucceeds(set(ref(db, 'stat/g1/terakhir'), Date.now() - 1000));
  });
  it('guru lain, anonim, tamu, dan akun nonaktif tidak bisa mencatat login', async () => {
    await assertFails(update(ref(guru('g2'), 'stat/g1'), { login: increment(1) }));
    await assertFails(update(ref(anon('g1'), 'stat/g1'), { login: increment(1) }));
    await assertFails(update(ref(tamu(), 'stat/g1'), { login: increment(1) }));
    await assertFails(update(ref(guru('off'), 'stat/off'), { login: increment(1), terakhir: serverTimestamp() }));
  });
});

describe('stat: hitungan sesi dan penanda ajakan dukungan', () => {
  it('sesi hanya boleh naik satu per catatan oleh pemiliknya', async () => {
    await assertSucceeds(update(ref(guru('g1'), 'stat/g1'), { sesi: increment(1) }));
    await assertSucceeds(update(ref(guru('g1'), 'stat/g1'), { sesi: increment(1) }));
    await assertFails(update(ref(guru('g1'), 'stat/g1'), { sesi: increment(2) }));
    await assertFails(set(ref(guru('g1'), 'stat/g1/sesi'), 0));
    await assertFails(update(ref(guru('g2'), 'stat/g1'), { sesi: increment(1) }));
    await assertFails(update(ref(anon('g1'), 'stat/g1'), { sesi: increment(1) }));
    await assertFails(update(ref(guru('off'), 'stat/off'), { sesi: increment(1) }));
  });
  it('dukung: kelipatan terakhir yang diajak, hanya naik, bilangan bulat', async () => {
    const db = guru('g1');
    await assertSucceeds(set(ref(db, 'stat/g1/dukung'), 25));
    await assertSucceeds(set(ref(db, 'stat/g1/dukung'), 50));
    await assertFails(set(ref(db, 'stat/g1/dukung'), 25));
    await assertFails(set(ref(db, 'stat/g1/dukung'), 50.5));
    await assertFails(set(ref(db, 'stat/g1/dukung'), 100001));
    await assertFails(set(ref(guru('g2'), 'stat/g1/dukung'), 75));
    await assertSucceeds(get(ref(db, 'stat/g1')));
  });
});
