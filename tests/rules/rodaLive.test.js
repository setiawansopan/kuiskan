import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { ref, get, set, update } from 'firebase/database';
import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';
import { dataRodaLive } from '../../src/lib/rodaLive.js';
import { dataSesi } from '../../src/lib/sesi.js';
import { dataPolling, normalPoll } from '../../src/lib/polling.js';

let env;
const guru = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).database();
const anon = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).database();
const tamu = () => env.unauthenticatedContext().database();
const PIN = '246810';
const jalur = (...p) => ['rodaLive', PIN, ...p].join('/');
const siapkan = () => env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'rodaLive/' + PIN), dataRodaLive('h1', 'd1', 'Kelas 7A', Date.now())));

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-kuis', database: { rules: readFileSync('database.rules.json', 'utf8'), host: '127.0.0.1', port: 9000 } });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearDatabase();
  await env.withSecurityRulesDisabled(async ctx => {
    await set(ref(ctx.database(), 'users/h1'), { nama: 'Bu Sari', email: 's@x.id', role: 'guru', createdAt: 1 });
    await set(ref(ctx.database(), 'users/h2'), { nama: 'Pak Budi', email: 'b@x.id', role: 'guru', createdAt: 1, disabled: true });
  });
});

describe('membuka roda langsung', () => {
  it('guru membuka dan indeks sesiGuru ber-jenis roda', async () => {
    await assertSucceeds(update(ref(guru('h1')), { [jalur()]: dataRodaLive('h1', 'd1', 'Kelas', 1), ['sesiGuru/h1/' + PIN]: { jenis: 'roda', dibuat: 1 } }));
  });
  it('peserta anonim, tamu, dan akun nonaktif tidak bisa membuka', async () => {
    await assertFails(set(ref(anon('p1'), jalur()), dataRodaLive('p1', null, 'x', 1)));
    await assertFails(set(ref(tamu(), jalur()), dataRodaLive('h1', null, 'x', 1)));
    await assertFails(set(ref(guru('h2'), jalur()), dataRodaLive('h2', null, 'x', 1)));
  });
  it('tidak bisa membuka atas nama orang lain atau di PIN yang dipakai sesi kuis/polling', async () => {
    await assertFails(set(ref(guru('h1'), jalur()), dataRodaLive('lain', null, 'x', 1)));
    await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'polling/' + PIN), dataPolling('h9', normalPoll({ judul: 'P', jenis: 'awan', tanya: 'q?' }), 1)));
    await assertFails(set(ref(guru('h1'), jalur()), dataRodaLive('h1', null, 'x', 1)));
  });
  it('sesi kuis dan polling tidak bisa mengambil PIN yang dipakai roda langsung', async () => {
    await siapkan();
    await assertFails(set(ref(guru('h1'), 'polling/' + PIN), dataPolling('h1', normalPoll({ judul: 'P', jenis: 'awan', tanya: 'q?' }), 1)));
    const kuis = { judul: 'K', mode: 'survei', questions: [{ tipe: 'single', teks: 'a?', opsi: ['a', 'b'], waktu: 20, poin: 'normal' }] };
    await assertFails(set(ref(guru('h1'), 'sessions/' + PIN), dataSesi('h1', 'q1', kuis, 1)));
  });
  it('judul kosong atau terlalu panjang ditolak', async () => {
    await assertFails(set(ref(guru('h1'), jalur()), { ...dataRodaLive('h1', null, 'x', 1), judul: '' }));
    await assertFails(set(ref(guru('h1'), jalur()), { ...dataRodaLive('h1', null, 'x', 1), judul: 'x'.repeat(101) }));
  });
});

describe('membaca', () => {
  beforeEach(async () => {
    await siapkan();
    await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), jalur('peserta', 'p1')), { nama: 'Andi' }));
  });
  it('peserta membaca host, judul, terpilih, dan datanya sendiri', async () => {
    for (const b of ['host', 'judul', 'terpilih']) await assertSucceeds(get(ref(anon('p1'), jalur(b))));
    await assertSucceeds(get(ref(anon('p1'), jalur('peserta', 'p1'))));
  });
  it('peserta tidak bisa membaca peserta lain atau seluruh node', async () => {
    await assertFails(get(ref(anon('p2'), jalur('peserta', 'p1'))));
    await assertFails(get(ref(anon('p2'), jalur('peserta'))));
    await assertFails(get(ref(anon('p2'), jalur())));
  });
  it('pemandu membaca semuanya; tamu tidak bisa membaca apa pun', async () => {
    await assertSucceeds(get(ref(guru('h1'), jalur())));
    await assertFails(get(ref(tamu(), jalur('host'))));
  });
  it('daftar semua PIN roda tidak bisa dibaca', async () => {
    await assertFails(get(ref(guru('h1'), 'rodaLive')));
  });
});

describe('peserta', () => {
  beforeEach(siapkan);
  it('peserta masuk dengan nama untuk dirinya sendiri', async () => {
    await assertSucceeds(set(ref(anon('p1'), jalur('peserta', 'p1')), { nama: 'Andi' }));
  });
  it('tidak bisa menulis atas nama peserta lain, atau di roda yang tidak ada', async () => {
    await assertFails(set(ref(anon('p1'), jalur('peserta', 'p2')), { nama: 'Andi' }));
    await assertFails(set(ref(anon('p1'), 'rodaLive/999999/peserta/p1'), { nama: 'Andi' }));
  });
  it('nama kosong, terlalu panjang, atau berisi field lain ditolak', async () => {
    await assertFails(set(ref(anon('p1'), jalur('peserta', 'p1')), { nama: '' }));
    await assertFails(set(ref(anon('p1'), jalur('peserta', 'p1')), { nama: 'x'.repeat(41) }));
    await assertFails(set(ref(anon('p1'), jalur('peserta', 'p1')), { nama: 'Andi', skor: 9 }));
  });
  it('nama tidak bisa diganti diam-diam, tetapi peserta boleh keluar sendiri', async () => {
    await set(ref(anon('p1'), jalur('peserta', 'p1')), { nama: 'Andi' });
    await assertFails(set(ref(anon('p1'), jalur('peserta', 'p1')), { nama: 'Budi' }));
    await assertSucceeds(set(ref(anon('p1'), jalur('peserta', 'p1')), null));
  });
  it('pemandu bisa mengeluarkan peserta; guru lain tidak', async () => {
    await set(ref(anon('p1'), jalur('peserta', 'p1')), { nama: 'Andi' });
    await assertFails(set(ref(guru('lain'), jalur('peserta', 'p1')), null));
    await assertSucceeds(set(ref(guru('h1'), jalur('peserta', 'p1')), null));
  });
});

describe('terpilih', () => {
  beforeEach(siapkan);
  it('hanya pemandu yang mengumumkan terpilih', async () => {
    await assertSucceeds(set(ref(guru('h1'), jalur('terpilih')), { uid: 'p1', nama: 'Andi', no: 1 }));
    await assertFails(set(ref(anon('p1'), jalur('terpilih')), { uid: 'p1', nama: 'Andi', no: 2 }));
    await assertFails(set(ref(guru('lain'), jalur('terpilih')), { uid: 'p1', nama: 'Andi', no: 2 }));
  });
  it('bentuk terpilih divalidasi', async () => {
    await assertFails(set(ref(guru('h1'), jalur('terpilih')), { uid: 'p1', nama: 'Andi' }));
    await assertFails(set(ref(guru('h1'), jalur('terpilih')), { uid: 'p1', nama: '', no: 1 }));
    await assertFails(set(ref(guru('h1'), jalur('terpilih')), { uid: 'p1', nama: 'Andi', no: 0 }));
    await assertFails(set(ref(guru('h1'), jalur('terpilih')), { uid: 'p1', nama: 'Andi', no: 1, x: 1 }));
  });
  it('pemandu menutup roda; yang lain tidak bisa', async () => {
    await assertFails(set(ref(guru('lain'), jalur()), null));
    await assertSucceeds(set(ref(guru('h1'), jalur()), null));
  });
});
