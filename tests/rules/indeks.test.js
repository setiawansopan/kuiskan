import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { ref, get, set, update } from 'firebase/database';
import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';
import { indeksKuis, indeksRoda, indeksKelompok } from '../../src/lib/indeks.js';

let env;
const guru = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).database();
const anon = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).database();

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
  });
});

const kuis = indeksKuis({ judul: 'IPA', mode: 'kompetisi', questions: [{}, {}], createdAt: 1, updatedAt: 2 });
const roda = indeksRoda({ judul: 'R', nama: ['a'], createdAt: 1, updatedAt: 2 });
const kel = indeksKelompok({ judul: 'K', kelompok: [{ nama: 'A', anggota: ['x'] }], createdAt: 1 });

describe('indeks dasbor: aturan database', () => {
  it('guru menulis dan membaca indeks miliknya; keluaran pembuat indeks diterima', async () => {
    await assertSucceeds(set(ref(guru('g1'), 'kuisIndeks/g1/a'), kuis));
    await assertSucceeds(set(ref(guru('g1'), 'rodaIndeks/g1/a'), roda));
    await assertSucceeds(set(ref(guru('g1'), 'kelompokIndeks/g1/a'), kel));
    await assertSucceeds(set(ref(guru('g1'), 'indeksSiap/g1'), true));
    await assertSucceeds(get(ref(guru('g1'), 'kuisIndeks/g1')));
  });
  it('penulisan ganda sekaligus dengan data asli (seperti simpanKuis)', async () => {
    await assertSucceeds(update(ref(guru('g1')), { 'rodaIndeks/g1/b': roda, 'roda/g1/b': { judul: 'R', nama: ['a'], createdAt: 1, updatedAt: 2 } }));
    await assertSucceeds(update(ref(guru('g1')), { 'rodaIndeks/g1/b': null, 'roda/g1/b': null }));
  });
  it('akun lain tidak bisa membaca atau menulis indeks orang lain', async () => {
    await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'kuisIndeks/g1/a'), kuis));
    await assertFails(get(ref(guru('g2'), 'kuisIndeks/g1/a')));
    await assertFails(set(ref(guru('g2'), 'kuisIndeks/g1/b'), kuis));
    await assertFails(set(ref(guru('g2'), 'indeksSiap/g1'), true));
    await assertFails(get(ref(env.unauthenticatedContext().database(), 'kuisIndeks/g1')));
  });
  it('peserta anonim dan akun nonaktif tidak bisa menulis', async () => {
    await assertFails(set(ref(anon('g1'), 'kuisIndeks/g1/a'), kuis));
    await assertFails(set(ref(guru('off'), 'kuisIndeks/off/a'), kuis));
    await assertFails(set(ref(guru('off'), 'indeksSiap/off'), true));
  });
  it('bentuk salah ditolak: mode, angka negatif, field asing, tanpa jumlah', async () => {
    await assertFails(set(ref(guru('g1'), 'kuisIndeks/g1/a'), { ...kuis, mode: 'lain' }));
    await assertFails(set(ref(guru('g1'), 'kuisIndeks/g1/a'), { ...kuis, jumlah: -1 }));
    await assertFails(set(ref(guru('g1'), 'kuisIndeks/g1/a'), { ...kuis, isi: 'x' }));
    await assertFails(set(ref(guru('g1'), 'rodaIndeks/g1/a'), { judul: 'R' }));
    await assertFails(set(ref(guru('g1'), 'kelompokIndeks/g1/a'), { judul: 'K', jumlahKelompok: 1 }));
    await assertFails(set(ref(guru('g1'), 'indeksSiap/g1'), false));
  });
});
