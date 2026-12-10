import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { ref, get, set, update } from 'firebase/database';
import { normalKuis, pisahKunci, kuisBaru } from '../../src/lib/quiz.js';
import { KAIH7 } from '../../src/templates/kaih7.js';
import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';

let env;
const guru = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).database();
const anon = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).database();
const soal = (o = {}) => ({ t: 'Apa?', type: 'single', o: ['a', 'b'], time: 30, points: 'normal', ...o });
// Seperti simpanKuis di aplikasi: kuis dan kuncinya ditulis dalam satu update. Kunci "A" untuk tiap soal bila kompetisi.
const kunciDari = k => (k.mode === 'kompetisi' ? (k.questions || []).map(() => 'A') : null);
const simpan = (db, uid, id, k, kunci = kunciDari(k)) => update(ref(db), { [`quizzes/${uid}/${id}`]: k, [`quizKeys/${uid}/${id}`]: kunci });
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
    await assertSucceeds(simpan(guru('g1'), 'g1', 'k1', kuis(), ['A']));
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
  const tulis = d => simpan(guru('g1'), 'g1', 'k1', d);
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
    await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'quizzes/g1/k1'), kuis({ questions: [soal(), soal()] })));
    await assertFails(set(ref(guru('g1'), 'quizKeys/g1/k1'), ['Z']));
    await assertFails(set(ref(guru('g1'), 'quizKeys/g1/k1'), ['A,A,A,A,A,A,A']));
    await assertSucceeds(set(ref(guru('g1'), 'quizKeys/g1/k1'), ['A,C', 'B']));
  });
});

describe('kesimpulan akhir', () => {
  const tulis = d => simpan(guru('g1'), 'g1', 'k1', d);
  const kes = (o = {}) => ({ ...normalKuis(KAIH7).kesimpulan, ...o });
  it('hasil normalisasi template 7 KAIH lolos aturan database', async () => {
    const { pub } = pisahKunci(normalKuis(KAIH7));
    await assertSucceeds(tulis({ ...pub, createdAt: 1, updatedAt: 1 }));
    await assertSucceeds(tulis(kuis({ kesimpulan: kes() })));
  });
  it('bidang asing, tipe salah, dan angka di luar batas ditolak', async () => {
    await assertFails(tulis(kuis({ kesimpulan: kes({ sampah: 'x' }) })));
    await assertFails(tulis(kuis({ kesimpulan: kes({ aktif: 'ya' }) })));
    await assertFails(tulis(kuis({ kesimpulan: kes({ soalNilai: 99 }) })));
    await assertFails(tulis(kuis({ kesimpulan: kes({ ambangSiap: 101 }) })));
    await assertFails(tulis(kuis({ kesimpulan: kes({ positif: ['Z'] }) })));
  });
  it('teks terlalu panjang dan daftar terlalu banyak ditolak', async () => {
    await assertFails(tulis(kuis({ kesimpulan: kes({ instansi: 'x'.repeat(61) }) })));
    await assertFails(tulis(kuis({ kesimpulan: kes({ hasil: { ...kes().hasil, siap: ['x'.repeat(201), 'y'] } }) })));
    await assertFails(tulis(kuis({ kesimpulan: kes({ kartu: Array(21).fill({ soal: 0, n: 3, judul: 'j', kalimat: 'k' }) }) })));
    await assertFails(tulis(kuis({ kesimpulan: kes({ kartu: [{ soal: 0, n: 3, judul: 'j', kalimat: 'k', iseng: 1 }] }) })));
  });
});

describe('kunci jawaban cocok dengan jumlah soal', () => {
  const dua = () => kuis({ questions: [soal(), soal()] });
  const db = () => guru('g1');
  it('kuis kompetisi dengan kunci tiap soal diterima', async () => {
    await assertSucceeds(simpan(db(), 'g1', 'k1', dua(), ['A', 'B,C']));
  });
  it('kuis kompetisi tanpa kunci ditolak', async () => {
    await assertFails(set(ref(db(), 'quizzes/g1/k1'), kuis()));
    await assertFails(simpan(db(), 'g1', 'k1', kuis(), null));
  });
  it('kunci lebih sedikit dari soal ditolak', async () => {
    await assertFails(simpan(db(), 'g1', 'k1', dua(), ['A']));
  });
  it('kunci lebih banyak dari soal ditolak', async () => {
    await assertFails(simpan(db(), 'g1', 'k1', kuis(), ['A', 'B']));
  });
  it('kunci untuk kuis yang belum ada ditolak', async () => {
    await assertFails(set(ref(db(), 'quizKeys/g1/k1'), ['A']));
  });
  it('kuis survei boleh tanpa kunci', async () => {
    await assertSucceeds(simpan(db(), 'g1', 'k1', kuis({ mode: 'survei' }), null));
  });
  it('mengganti satu kunci pada kuis yang ada diterima', async () => {
    await assertSucceeds(simpan(db(), 'g1', 'k1', dua(), ['A', 'B']));
    await assertSucceeds(set(ref(db(), 'quizKeys/g1/k1/1'), 'C'));
  });
  it('menambah soal tanpa kunci, atau kunci tanpa soal, ditolak', async () => {
    await assertSucceeds(simpan(db(), 'g1', 'k1', dua(), ['A', 'B']));
    await assertFails(set(ref(db(), 'quizzes/g1/k1/questions/2'), soal()));
    await assertFails(set(ref(db(), 'quizKeys/g1/k1/2'), 'A'));
  });
  it('kuis kompetisi bisa diubah menjadi survei (kunci dihapus) dan kembali menjadi kompetisi', async () => {
    await assertSucceeds(simpan(db(), 'g1', 'k1', dua(), ['A', 'B']));
    await assertSucceeds(simpan(db(), 'g1', 'k1', { ...dua(), mode: 'survei' }, null));
    await assertSucceeds(simpan(db(), 'g1', 'k1', dua(), ['A', 'B']));
  });
});

describe('kuis baru dari tombol "+ Buat kuis"', () => {
  // Draf kuis baru disimpan seketika, jadi isi awalnya harus lolos aturan (teks soal dan pilihan tidak boleh kosong).
  it('draf kuis baru bisa disimpan seperti simpanKuis', async () => {
    const { pub, keys } = pisahKunci(normalKuis(kuisBaru()));
    await assertSucceeds(update(ref(guru('g1')), {
      'quizzes/g1/baru': { ...pub, createdAt: 1, updatedAt: 1, kesimpulan: null },
      'quizKeys/g1/baru': keys
    }));
  });
  it('soal kosong (teks atau pilihan "") tetap ditolak', async () => {
    const k = normalKuis(kuisBaru());
    k.questions[0].t = '';
    await assertFails(update(ref(guru('g1')), { 'quizzes/g1/baru': { ...pisahKunci(k).pub, createdAt: 1, updatedAt: 1 }, 'quizKeys/g1/baru': null }));
  });
});
