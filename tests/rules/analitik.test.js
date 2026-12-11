import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { ref, get, set, update, remove, increment } from 'firebase/database';
import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';

let env;
const guru = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).database();
const anon = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).database();
const tamu = () => env.unauthenticatedContext().database();
const H = '20260301';

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-kuis', database: { rules: readFileSync('database.rules.json', 'utf8'), host: '127.0.0.1', port: 9000 } });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearDatabase();
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.database();
    await set(ref(d, 'users/g1'), { nama: 'Guru', email: 'g@x.id', role: 'guru' });
    await set(ref(d, 'users/g2'), { nama: 'Guru2', email: 'g2@x.id', role: 'guru' });
    await set(ref(d, 'users/off'), { nama: 'Off', email: 'o@x.id', role: 'guru', disabled: true });
    await set(ref(d, 'admins/adm'), true);
    await set(ref(d, 'users/adm'), { nama: 'Admin', email: 'a@x.id', role: 'guru' });
  });
});
const catat = (db, jalur, v) => update(ref(db, `analitik/hari/${H}`), { [jalur]: v });

describe('analitik: penghitung harian', () => {
  it('guru menambah sesi satu per satu', async () => {
    await assertSucceeds(catat(guru('g1'), 'sesi/kuis', increment(1)));
    await assertSucceeds(catat(guru('g1'), 'sesi/kuis', increment(1)));
    await assertSucceeds(catat(guru('g2'), 'sesi/tanya', increment(1)));
  });
  it('menolak lonjakan, penurunan, nol, pecahan, dan penghapusan', async () => {
    await assertSucceeds(catat(guru('g1'), 'sesi/kuis', increment(1)));
    await assertFails(catat(guru('g1'), 'sesi/kuis', increment(2)));
    await assertFails(catat(guru('g1'), 'sesi/kuis', 1));                // menurunkan/menetapkan ulang
    await assertFails(catat(guru('g1'), 'sesi/kuis', increment(-1)));
    await assertFails(catat(guru('g1'), 'sesi/polling', increment(0)));
    await assertFails(catat(guru('g1'), 'sesi/polling', 0.5));
    await assertFails(remove(ref(guru('g1'), `analitik/hari/${H}/sesi/kuis`)));
  });
  it('peserta dan menit-peserta boleh naik sampai 200 sekali catat', async () => {
    await assertSucceeds(catat(guru('g1'), 'peserta/kuis', increment(35)));
    await assertSucceeds(catat(guru('g1'), 'peserta/kuis', increment(200)));
    await assertFails(catat(guru('g1'), 'peserta/kuis', increment(201)));
    await assertSucceeds(catat(guru('g1'), 'menitPeserta', increment(200)));
    await assertFails(catat(guru('g1'), 'menitPeserta', increment(201)));
    await assertSucceeds(catat(guru('g1'), 'menit', increment(1)));
    await assertFails(catat(guru('g1'), 'menit', increment(2)));
  });
  it('alat hanya roda, timer, kelompok', async () => {
    await assertSucceeds(catat(guru('g1'), 'alat/timer', increment(1)));
    await assertFails(catat(guru('g1'), 'alat/lain', increment(1)));
    await assertFails(catat(guru('g1'), 'sesi/lain', increment(1)));
    await assertFails(catat(guru('g1'), 'peserta/lain', increment(1)));
  });
  it('menolak kunci tak dikenal dan kunci hari yang salah', async () => {
    await assertFails(update(ref(guru('g1'), `analitik/hari/${H}`), { nama: 'Andi' }));
    await assertFails(update(ref(guru('g1'), 'analitik/hari/besok'), { menit: increment(1) }));
    await assertFails(update(ref(guru('g1'), 'analitik/hari/2026-03-01'), { menit: increment(1) }));
  });
  it('peserta anonim, tamu, dan guru nonaktif tidak bisa mencatat', async () => {
    await assertFails(catat(anon('p1'), 'sesi/kuis', increment(1)));
    await assertFails(catat(tamu(), 'sesi/kuis', increment(1)));
    await assertFails(catat(guru('off'), 'sesi/kuis', increment(1)));
  });
});

describe('analitik: guru aktif', () => {
  it('guru hanya menandai dirinya sendiri', async () => {
    await assertSucceeds(set(ref(guru('g1'), `analitik/guru/${H}/g1`), true));
    await assertFails(set(ref(guru('g1'), `analitik/guru/${H}/g2`), true));
    await assertFails(set(ref(guru('g1'), `analitik/guru/${H}/g1`), 'x'));
    await assertFails(set(ref(guru('g1'), 'analitik/guru/besok/g1'), true));
    await assertFails(set(ref(anon('p1'), `analitik/guru/${H}/p1`), true));
    await assertFails(set(ref(guru('off'), `analitik/guru/${H}/off`), true));
  });
});

describe('analitik: membaca', () => {
  it('hanya admin yang bisa membaca', async () => {
    await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), `analitik/hari/${H}/menit`), 3));
    await assertSucceeds(get(ref(guru('adm'), 'analitik/hari')));
    await assertSucceeds(get(ref(guru('adm'), 'analitik/guru')));
    await assertFails(get(ref(guru('g1'), 'analitik/hari')));
    await assertFails(get(ref(anon('p1'), 'analitik')));
    await assertFails(get(ref(tamu(), 'analitik/hari')));
  });
});
