import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { ref, get, set, update } from 'firebase/database';
import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';

let env;
const guru = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).database();
const anon = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).database();
const soal = (o = {}) => ({ t: 'Apa?', type: 'single', o: ['a', 'b'], time: 30, points: 'normal', ...o });
const kuis = (o = {}) => ({ judul: 'Kuis A', mode: 'kompetisi', createdAt: 1, updatedAt: 1, questions: [soal()], ...o });

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-kuis', database: { rules: readFileSync('database.rules.json', 'utf8'), host: '127.0.0.1', port: 9000 } });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearDatabase();
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.database();
    await set(ref(d, 'users/g1'), { nama: 'A', email: 'a@x.id', role: 'guru' });
    await set(ref(d, 'users/g2'), { nama: 'B', email: 'b@x.id', role: 'guru' });
    await set(ref(d, 'users/off'), { nama: 'C', email: 'c@x.id', role: 'guru', disabled: true });
    await set(ref(d, 'quizzes/g2/k1'), kuis());
    await set(ref(d, 'quizKeys/g2/k1'), ['A']);
  });
});

describe('kuis milik guru', () => {
  it('pemilik membuat, membaca, dan mengubah kuis dan kuncinya', async () => {
    await assertSucceeds(set(ref(guru('g1'), 'quizzes/g1/k1'), kuis()));
    await assertSucceeds(set(ref(guru('g1'), 'quizKeys/g1/k1'), ['A']));
    await assertSucceeds(get(ref(guru('g1'), 'quizzes/g1/k1')));
    await assertSucceeds(get(ref(guru('g1'), 'quizKeys/g1/k1')));
    await assertSucceeds(update(ref(guru('g1'), 'quizzes/g1/k1'), { judul: 'Baru' }));
  });
  it('guru lain tidak bisa membaca atau mengubah kuis dan kunci orang lain', async () => {
    await assertFails(get(ref(guru('g1'), 'quizzes/g2/k1')));
    await assertFails(get(ref(guru('g1'), 'quizKeys/g2/k1')));
    await assertFails(set(ref(guru('g1'), 'quizzes/g2/k1'), kuis({ judul: 'Curang' })));
    await assertFails(set(ref(guru('g1'), 'quizKeys/g2/k1'), ['B']));
  });
  it('peserta anonim dan tanpa login ditolak', async () => {
    await assertFails(get(ref(anon('p1'), 'quizzes/g2/k1')));
    await assertFails(get(ref(anon('p1'), 'quizKeys/g2/k1')));
    await assertFails(set(ref(anon('p1'), 'quizzes/p1/k1'), kuis()));
    await assertFails(get(ref(env.unauthenticatedContext().database(), 'quizzes/g2/k1')));
  });
  it('akun nonaktif tidak bisa menulis', async () => {
    await assertFails(set(ref(guru('off'), 'quizzes/off/k1'), kuis()));
  });
});

describe('validasi isi kuis', () => {
  const tulis = d => set(ref(guru('g1'), 'quizzes/g1/k1'), d);
  it('mode, jenis, waktu, poin tak sah ditolak', async () => {
    await assertFails(tulis(kuis({ mode: 'lain' })));
    await assertFails(tulis(kuis({ questions: [soal({ type: 'esai' })] })));
    await assertFails(tulis(kuis({ questions: [soal({ time: 45 })] })));
    await assertFails(tulis(kuis({ questions: [soal({ points: 'triple' })] })));
  });
  it('judul kosong atau terlalu panjang, soal terlalu panjang, field asing ditolak', async () => {
    await assertFails(tulis(kuis({ judul: '' })));
    await assertFails(tulis(kuis({ judul: 'x'.repeat(101) })));
    await assertFails(tulis(kuis({ questions: [soal({ t: 'x'.repeat(301) })] })));
    await assertFails(tulis(kuis({ spam: 'x' })));
    await assertFails(tulis(kuis({ questions: [soal({ kunci: 'A' })] })));
  });
  it('kunci jawaban tidak boleh ikut tersimpan di data publik kuis', async () => {
    await assertFails(tulis(kuis({ questions: [soal({ key: ['A'] })] })));
  });
  it('gambar harus https; opsi maksimal 6', async () => {
    await assertFails(tulis(kuis({ questions: [soal({ img: 'http://x/y.png' })] })));
    await assertSucceeds(tulis(kuis({ questions: [soal({ img: 'https://x/y.png' })] })));
    await assertFails(tulis(kuis({ questions: [soal({ o: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] })] })));
  });
  it('format kunci harus huruf A-F', async () => {
    await assertFails(set(ref(guru('g1'), 'quizKeys/g1/k1'), ['Z']));
    await assertFails(set(ref(guru('g1'), 'quizKeys/g1/k1'), ['A,A,A,A,A,A,A']));
    await assertSucceeds(set(ref(guru('g1'), 'quizKeys/g1/k1'), ['A,C', 'B']));
  });
});
