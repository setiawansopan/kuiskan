import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { ref, get, set, update } from 'firebase/database';
import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';
import { dataKelompok, hasilKelompok } from '../../src/lib/kelompokLive.js';
import { dataTanya } from '../../src/lib/tanya.js';
import { dataRodaLive } from '../../src/lib/rodaLive.js';
import { dataSesi } from '../../src/lib/sesi.js';
import { kuisBaru } from '../../src/lib/quiz.js';
import { normalPoll, dataPolling } from '../../src/lib/polling.js';

let env;
const guru = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).database();
const anon = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).database();
const tamu = () => env.unauthenticatedContext().database();

const PIN = '246810';
const jalur = (...p) => ['kelompok', PIN, ...p].join('/');
const siapkan = () => env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'kelompok/' + PIN), dataKelompok('h1', 'Diskusi', Date.now())));
const sisip = (j, v) => env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), j), v));
const grup = [{ nama: 'Kelompok 1', anggota: [{ uid: 'p1', nama: 'Andi' }] }, { nama: 'Elang', anggota: [{ uid: 'p2', nama: 'Budi' }] }];

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-kuis', database: { rules: readFileSync('database.rules.json', 'utf8'), host: '127.0.0.1', port: 9000 } });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearDatabase();
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.database();
    await set(ref(d, 'users/h1'), { nama: 'Guru Satu', email: 'h1@x.id', role: 'guru' });
    await set(ref(d, 'users/h2'), { nama: 'Guru Dua', email: 'h2@x.id', role: 'guru' });
    await set(ref(d, 'users/off'), { nama: 'Off', email: 'o@x.id', role: 'guru', disabled: true });
  });
});

describe('kelompok: membuat dan mengelola sesi', () => {
  it('guru membuat sesi miliknya; keluaran dataKelompok diterima', async () => {
    await assertSucceeds(set(ref(guru('h1'), jalur()), dataKelompok('h1', 'Diskusi', Date.now())));
  });
  it('akun anonim, tamu, guru nonaktif, dan sesi atas nama orang lain ditolak', async () => {
    await assertFails(set(ref(anon('p1'), jalur()), dataKelompok('p1', 'X', Date.now())));
    await assertFails(set(ref(tamu(), jalur()), dataKelompok('h1', 'X', Date.now())));
    await assertFails(set(ref(guru('off'), jalur()), dataKelompok('off', 'X', Date.now())));
    await assertFails(set(ref(guru('h2'), jalur()), dataKelompok('h1', 'X', Date.now())));
  });
  it('PIN yang dipakai sesi kuis, polling, roda langsung, atau tanya jawab tidak bisa dipakai kelompok', async () => {
    const poll = () => dataPolling('h2', normalPoll({ judul: 'P', jenis: 'awan', tanya: 'Kata?' }), Date.now());
    await sisip('sessions/' + PIN, dataSesi('h2', null, kuisBaru('kompetisi'), Date.now()));
    await assertFails(set(ref(guru('h1'), jalur()), dataKelompok('h1', 'x', 1)));
    await env.clearDatabase();
    await sisip('users/h1', { nama: 'Guru Satu', email: 'h1@x.id', role: 'guru' });
    await sisip('polling/' + PIN, poll());
    await assertFails(set(ref(guru('h1'), jalur()), dataKelompok('h1', 'x', 1)));
    await env.clearDatabase();
    await sisip('users/h1', { nama: 'Guru Satu', email: 'h1@x.id', role: 'guru' });
    await sisip('rodaLive/' + PIN, dataRodaLive('h2', null, 'R', Date.now()));
    await assertFails(set(ref(guru('h1'), jalur()), dataKelompok('h1', 'x', 1)));
    await env.clearDatabase();
    await sisip('users/h1', { nama: 'Guru Satu', email: 'h1@x.id', role: 'guru' });
    await sisip('tanya/' + PIN, dataTanya('h2', 'T', Date.now()));
    await assertFails(set(ref(guru('h1'), jalur()), dataKelompok('h1', 'x', 1)));
  });
  it('sebaliknya, PIN kelompok menutup pembuatan kuis, polling, roda langsung, dan tanya jawab dengan PIN yang sama', async () => {
    await siapkan();
    await assertFails(set(ref(guru('h2'), 'sessions/' + PIN), dataSesi('h2', null, kuisBaru('kompetisi'), Date.now())));
    await assertFails(set(ref(guru('h2'), 'polling/' + PIN), dataPolling('h2', normalPoll({ judul: 'P', jenis: 'awan', tanya: 'Kata?' }), Date.now())));
    await assertFails(set(ref(guru('h2'), 'rodaLive/' + PIN), dataRodaLive('h2', null, 'R', Date.now())));
    await assertFails(set(ref(guru('h2'), 'tanya/' + PIN), dataTanya('h2', 'T', Date.now())));
  });
  it('indeks sesiGuru menerima jenis kelompok', async () => {
    await assertSucceeds(set(ref(guru('h1'), `sesiGuru/h1/${PIN}`), { jenis: 'kelompok', dibuat: Date.now() }));
  });
  it('hanya pemilik yang menghapus sesi', async () => {
    await siapkan();
    await assertFails(set(ref(guru('h2'), jalur()), null));
    await assertSucceeds(set(ref(guru('h1'), jalur()), null));
  });
});

describe('kelompok: peserta dan hasil', () => {
  it('peserta menulis namanya sendiri (sekali), boleh keluar, tidak bisa menulis atas nama orang lain', async () => {
    await siapkan();
    await assertSucceeds(set(ref(anon('p1'), jalur('peserta', 'p1')), { nama: 'Andi' }));
    await assertFails(set(ref(anon('p1'), jalur('peserta', 'p1')), { nama: 'Ganti' }));            // tidak bisa mengganti
    await assertFails(set(ref(anon('p1'), jalur('peserta', 'p2')), { nama: 'Budi' }));
    await assertFails(set(ref(anon('p2'), jalur('peserta', 'p2')), { nama: '' }));
    await assertFails(set(ref(anon('p2'), jalur('peserta', 'p2')), { nama: 'x'.repeat(41) }));
    await assertFails(set(ref(anon('p2'), jalur('peserta', 'p2')), { nama: 'Budi', lain: 1 }));
    await assertSucceeds(set(ref(anon('p1'), jalur('peserta', 'p1')), null));
  });
  it('tidak bisa masuk ke sesi yang tidak ada', async () => {
    await assertFails(set(ref(anon('p1'), jalur('peserta', 'p1')), { nama: 'Andi' }));
  });
  it('pemandu bisa mengeluarkan peserta; peserta hanya membaca namanya sendiri', async () => {
    await siapkan();
    await sisip(jalur('peserta', 'p1'), { nama: 'Andi' });
    await sisip(jalur('peserta', 'p2'), { nama: 'Budi' });
    await assertSucceeds(get(ref(anon('p1'), jalur('peserta', 'p1'))));
    await assertFails(get(ref(anon('p1'), jalur('peserta', 'p2'))));
    await assertFails(get(ref(anon('p1'), jalur('peserta'))));
    await assertSucceeds(set(ref(guru('h1'), jalur('peserta', 'p2')), null));
  });
  it('hanya pemandu yang menulis hasil; bentuknya divalidasi', async () => {
    await siapkan();
    await assertSucceeds(set(ref(guru('h1'), jalur('hasil')), hasilKelompok(grup, 1)));
    await assertFails(set(ref(anon('p1'), jalur('hasil')), hasilKelompok(grup, 2)));
    await assertFails(set(ref(guru('h2'), jalur('hasil')), hasilKelompok(grup, 2)));
    await assertFails(set(ref(guru('h1'), jalur('hasil')), { no: 0, grup: hasilKelompok(grup, 1).grup }));
    await assertFails(set(ref(guru('h1'), jalur('hasil')), { no: 1.5, grup: hasilKelompok(grup, 1).grup }));
    await assertFails(set(ref(guru('h1'), jalur('hasil')), { no: 2 }));
    await assertFails(set(ref(guru('h1'), jalur('hasil')), { no: 2, grup: [{ nama: '', anggota: [{ uid: 'p1', nama: 'A' }] }] }));
    await assertFails(set(ref(guru('h1'), jalur('hasil')), { no: 2, grup: [{ nama: 'K', anggota: [{ uid: 'p1' }] }] }));
    await assertFails(set(ref(guru('h1'), jalur('hasil')), { no: 2, grup: [{ nama: 'K', anggota: [{ uid: 'p1', nama: 'A', x: 1 }] }] }));
    await assertFails(set(ref(guru('h1'), jalur('lain')), 1));
  });
  it('pembacaan: seluruh sesi hanya pemandu; host, judul, dan hasil terbuka bagi yang masuk', async () => {
    await siapkan();
    await sisip(jalur('hasil'), hasilKelompok(grup, 1));
    await assertSucceeds(get(ref(guru('h1'), jalur())));
    await assertFails(get(ref(anon('p1'), jalur())));
    await assertFails(get(ref(tamu(), jalur())));
    for (const b of ['host', 'judul', 'hasil']) await assertSucceeds(get(ref(anon('p1'), jalur(b))));
    await assertFails(get(ref(tamu(), jalur('hasil'))));
  });
});

describe('kelompokSimpan (kelompok yang disimpan guru)', () => {
  const data = (extra = {}) => ({ judul: 'Proyek IPA', kelompok: { 0: { nama: 'Elang', anggota: { 0: 'Andi', 1: 'Budi' } } }, createdAt: 1, updatedAt: 1, ...extra });
  const j = (uid, id = 'a1') => `kelompokSimpan/${uid}/${id}`;

  it('guru menyimpan dan membaca miliknya sendiri', async () => {
    await assertSucceeds(set(ref(guru('h1'), j('h1')), data()));
    await assertSucceeds(get(ref(guru('h1'), j('h1'))));
    await assertSucceeds(get(ref(guru('h1'), 'kelompokSimpan/h1')));
  });
  it('guru lain, peserta anonim, dan tamu tidak bisa membaca atau menulis', async () => {
    await sisip(j('h1'), data());
    for (const d of [guru('h2'), anon('p1'), tamu()]) {
      await assertFails(get(ref(d, j('h1'))));
      await assertFails(set(ref(d, j('h1')), data()));
    }
    await assertFails(set(ref(guru('h2'), j('h1', 'b2')), data()));
    await assertFails(set(ref(anon('p1'), j('p1')), data()));
  });
  it('akun yang dinonaktifkan tidak bisa menyimpan', async () => {
    await assertFails(set(ref(guru('off'), j('off')), data()));
  });
  it('guru bisa mengubah judul dan menghapus', async () => {
    await sisip(j('h1'), data());
    await assertSucceeds(update(ref(guru('h1')), { [`${j('h1')}/judul`]: 'Baru', [`${j('h1')}/updatedAt`]: 2 }));
    await assertSucceeds(update(ref(guru('h1')), { [j('h1')]: null }));
  });
  it('menolak bentuk yang tidak sah', async () => {
    const d = guru('h1');
    await assertFails(set(ref(d, j('h1')), data({ judul: '' })));
    await assertFails(set(ref(d, j('h1')), data({ judul: 'x'.repeat(101) })));
    await assertFails(set(ref(d, j('h1')), data({ kelompok: {} })));
    await assertFails(set(ref(d, j('h1')), data({ kelompok: { 0: { nama: 'E', anggota: { 0: 'x'.repeat(41) } } } })));
    await assertFails(set(ref(d, j('h1')), data({ kelompok: { 0: { nama: 'E', anggota: { 0: '' } } } })));
    await assertFails(set(ref(d, j('h1')), data({ kelompok: { 100: { nama: 'E', anggota: { 0: 'a' } } } })));
    await assertFails(set(ref(d, j('h1')), data({ kelompok: { 0: { nama: 'E', anggota: { 200: 'a' } } } })));
    await assertFails(set(ref(d, j('h1')), data({ kelompok: { 0: { nama: 'E', anggota: { 0: 'a' }, x: 1 } } })));
    await assertFails(set(ref(d, j('h1')), data({ lain: 1 })));
  });
});
