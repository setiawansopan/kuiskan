import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { ref, get, set, update, serverTimestamp, remove } from 'firebase/database';
import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';
import { dataSesi, susunRiwayat } from '../../src/lib/sesi.js';
import { normalKuis } from '../../src/lib/quiz.js';
import { KAIH7 } from '../../src/templates/kaih7.js';

let env;
const guru = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).database();
const anon = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).database();
const tamu = () => env.unauthenticatedContext().database();

const PIN = '123456';
const soal = (o = {}) => ({ t: 'Apa?', type: 'single', o: ['a', 'b', 'c'], time: 20, points: 'normal', key: ['B'], ...o });
const kuisKompetisi = () => ({ judul: 'Kuis A', mode: 'kompetisi', questions: [soal(), soal({ type: 'multi', key: ['A', 'C'] })] });
const sesi = (uid = 'h1', k = kuisKompetisi()) => dataSesi(uid, 'q1', k, Date.now());
const path = (...p) => ['sessions', PIN, ...p].join('/');

// Menyiapkan data tanpa aturan: sesi dengan satu pemain terdaftar (p1) dan soal 0 sedang menerima jawaban.
const siapkan = async ({ status = 'soal', aktif = true, batas = Date.now() + 20000, pemain = ['p1'] } = {}) => {
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.database();
    await set(ref(d, 'sessions/' + PIN), sesi());
    await set(ref(d, path('state')), { status, index: 0 });
    await set(ref(d, path('jadwal', '0')), { mulai: Date.now(), batas, aktif });
    for (const p of pemain) await set(ref(d, path('players', p)), { nama: 'Nama ' + p });
  });
};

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
    await set(ref(d, 'users/off'), { nama: 'Guru Off', email: 'o@x.id', role: 'guru', disabled: true });
  });
});

describe('membuat dan menutup sesi', () => {
  it('guru membuat sesi kompetisi (dengan kunci) dan survei (tanpa kunci)', async () => {
    await assertSucceeds(set(ref(guru('h1'), 'sessions/' + PIN), sesi()));
    await assertSucceeds(set(ref(guru('h1'), 'sessions/654321'), sesi('h1', { judul: 'S', mode: 'survei', questions: [soal({ key: [] })] })));
  });
  it('template 7 KAIH (survei dengan kesimpulan) lolos aturan sebagai sesi', async () => {
    await assertSucceeds(set(ref(guru('h1'), 'sessions/' + PIN), sesi('h1', normalKuis(KAIH7))));
  });
  it('peserta anonim, tamu, guru nonaktif tidak bisa membuat sesi', async () => {
    await assertFails(set(ref(anon('p1'), 'sessions/' + PIN), sesi('p1')));
    await assertFails(set(ref(tamu(), 'sessions/' + PIN), sesi('h1')));
    await assertFails(set(ref(guru('off'), 'sessions/' + PIN), sesi('off')));
  });
  it('host harus diri sendiri; PIN harus 6 angka', async () => {
    await assertFails(set(ref(guru('h1'), 'sessions/' + PIN), sesi('h2')));
    await assertFails(set(ref(guru('h1'), 'sessions/12345'), sesi()));
    await assertFails(set(ref(guru('h1'), 'sessions/abcdef'), sesi()));
  });
  it('PIN yang sudah dipakai tidak bisa ditimpa guru lain, tapi pemiliknya boleh mengubah', async () => {
    await assertSucceeds(set(ref(guru('h1'), 'sessions/' + PIN), sesi()));
    await assertFails(set(ref(guru('h2'), 'sessions/' + PIN), sesi('h2')));
    await assertFails(update(ref(guru('h2'), 'sessions/' + PIN), { state: { status: 'selesai', index: 0 } }));
    await assertSucceeds(update(ref(guru('h1'), 'sessions/' + PIN), { state: { status: 'soal', index: 0 } }));
  });
  it('data sesi divalidasi: bidang asing, status dan indeks tidak sah ditolak', async () => {
    await assertFails(set(ref(guru('h1'), 'sessions/' + PIN), { ...sesi(), spam: 'x' }));
    await assertFails(set(ref(guru('h1'), 'sessions/' + PIN), { ...sesi(), state: { status: 'lain', index: 0 } }));
    await assertFails(set(ref(guru('h1'), 'sessions/' + PIN), { ...sesi(), state: { status: 'lobi', index: 99 } }));
    const rusak = sesi(); rusak.quiz.questions[0].time = 45;
    await assertFails(set(ref(guru('h1'), 'sessions/' + PIN), rusak));
  });
  it('hanya pemilik yang bisa menghapus sesi', async () => {
    await siapkan();
    await assertFails(remove(ref(guru('h2'), 'sessions/' + PIN)));
    await assertFails(remove(ref(anon('p1'), 'sessions/' + PIN)));
    await assertSucceeds(remove(ref(guru('h1'), 'sessions/' + PIN)));
  });
});

describe('siapa membaca apa', () => {
  beforeEach(() => siapkan());
  it('peserta membaca soal, status, jadwal, hasil, dan daftar pemain', async () => {
    for (const bagian of ['host', 'quiz', 'state', 'jadwal', 'reveal', 'players']) await assertSucceeds(get(ref(anon('p1'), path(bagian))));
  });
  it('peserta tidak bisa membaca kunci jawaban, semua jawaban, atau seluruh sesi', async () => {
    await assertFails(get(ref(anon('p1'), path('kunci'))));
    await assertFails(get(ref(anon('p1'), path('kunci', '0'))));
    await assertFails(get(ref(anon('p1'), path('answers'))));
    await assertFails(get(ref(anon('p1'), 'sessions/' + PIN)));
    await assertFails(get(ref(anon('p1'), 'sessions')));
  });
  it('guru lain tidak bisa membaca kunci dan jawaban sesi orang lain', async () => {
    await assertFails(get(ref(guru('h2'), path('kunci'))));
    await assertFails(get(ref(guru('h2'), path('answers'))));
    await assertFails(get(ref(guru('h2'), 'sessions/' + PIN)));
  });
  it('tamu tanpa login tidak bisa membaca apa pun', async () => {
    await assertFails(get(ref(tamu(), path('state'))));
    await assertFails(get(ref(tamu(), path('quiz'))));
  });
  it('guru pemilik membaca seluruh sesi termasuk kunci dan jawaban', async () => {
    await assertSucceeds(get(ref(guru('h1'), 'sessions/' + PIN)));
    await assertSucceeds(get(ref(guru('h1'), path('kunci'))));
    await assertSucceeds(get(ref(guru('h1'), path('answers'))));
  });
  it('data sesi yang dibaca peserta tidak mengandung kunci', async () => {
    const snap = await get(ref(anon('p1'), path('quiz')));
    if (JSON.stringify(snap.val()).includes('"key"')) throw new Error('kunci bocor di data publik sesi');
  });
});

describe('peserta bergabung', () => {
  beforeEach(() => siapkan({ pemain: [] }));
  const gabung = (uid, d) => set(ref(anon(uid), path('players', uid)), d);
  it('peserta mendaftarkan namanya sendiri', async () => {
    await assertSucceeds(gabung('p1', { nama: 'Budi' }));
    await assertSucceeds(get(ref(anon('p2'), path('players', 'p1'))));
  });
  it('tidak bisa mendaftar atas nama uid lain', async () => {
    await assertFails(set(ref(anon('p1'), path('players', 'p2')), { nama: 'Palsu' }));
  });
  it('tidak bisa bergabung ke sesi yang tidak ada', async () => {
    await assertFails(set(ref(anon('p1'), 'sessions/999999/players/p1'), { nama: 'Budi' }));
  });
  it('nama wajib 1 sampai 30 karakter; bidang lain ditolak', async () => {
    await assertFails(gabung('p1', { nama: '' }));
    await assertFails(gabung('p1', { nama: 'x'.repeat(31) }));
    await assertSucceeds(gabung('p1', { nama: 'x'.repeat(30) }));
    await assertFails(gabung('p2', { nama: 'A', admin: true }));
    await assertFails(gabung('p2', { catatan: 'tanpa nama' }));
  });
  it('tidak bisa mengubah atau menimpa pendaftaran sendiri', async () => {
    await assertSucceeds(gabung('p1', { nama: 'Budi' }));
    await assertFails(gabung('p1', { nama: 'Ganti' }));
    await assertFails(update(ref(anon('p1'), path('players', 'p1')), { nama: 'Ganti' }));
    await assertFails(remove(ref(anon('p1'), path('players', 'p1'))));
  });
  it('peserta tidak bisa menulis skor, jumlah benar, atau hasil terakhir untuk dirinya (saat mendaftar maupun sesudahnya)', async () => {
    await assertFails(gabung('p1', { nama: 'Curang', skor: 99999 }));
    await assertFails(gabung('p1', { nama: 'Curang', benar: 10 }));
    await assertFails(gabung('p1', { nama: 'Curang', terakhir: { benar: true, poin: 1000 } }));
    await assertSucceeds(gabung('p1', { nama: 'Budi' }));
    await assertFails(set(ref(anon('p1'), path('players', 'p1', 'skor')), 99999));
    await assertFails(update(ref(anon('p1'), path('players', 'p1')), { skor: 99999, benar: 9 }));
    await assertFails(set(ref(anon('p1'), path('players', 'p1', 'terakhir')), { benar: true, poin: 1000 }));
  });
  it('tidak bisa bergabung setelah sesi selesai', async () => {
    await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), path('state')), { status: 'selesai', index: 1 }));
    await assertFails(gabung('p1', { nama: 'Telat' }));
  });
  it('guru yang sedang login juga bisa ikut sebagai peserta dengan uid-nya', async () => {
    await assertSucceeds(set(ref(guru('h2'), path('players', 'h2')), { nama: 'Guru Dua' }));
  });
});

describe('guru menulis skor dan status', () => {
  beforeEach(() => siapkan());
  it('guru pemilik menulis skor, jumlah benar, dan hasil terakhir pemain', async () => {
    await assertSucceeds(update(ref(guru('h1')), {
      [path('players', 'p1', 'skor')]: 1500, [path('players', 'p1', 'benar')]: 2,
      [path('players', 'p1', 'terakhir')]: { benar: true, poin: 750, jawab: 'A,C' }
    }));
  });
  it('guru menutup soal: status, jadwal, hasil, dan skor dalam satu update', async () => {
    await assertSucceeds(update(ref(guru('h1')), {
      [path('state')]: { status: 'kunci', index: 0 },
      [path('jadwal', '0', 'aktif')]: false,
      [path('reveal', '0')]: { kunci: 'B', jumlah: [0, 1, 0], total: 1 },
      [path('players', 'p1', 'skor')]: 900
    }));
  });
  it('hasil dan skor yang tidak sah ditolak', async () => {
    await assertFails(set(ref(guru('h1'), path('players', 'p1', 'skor')), 'banyak'));
    await assertFails(set(ref(guru('h1'), path('reveal', '0')), { kunci: 'Z', jumlah: [0], total: 0 }));
    await assertFails(set(ref(guru('h1'), path('reveal', '0')), { kunci: 'B', jumlah: [-1], total: 0 }));
  });
  it('peserta dan guru lain tidak bisa mengubah status, jadwal, hasil, atau skor', async () => {
    for (const db of [anon('p1'), guru('h2')]) {
      await assertFails(set(ref(db, path('state')), { status: 'selesai', index: 0 }));
      await assertFails(set(ref(db, path('jadwal', '0', 'aktif')), true));
      await assertFails(set(ref(db, path('jadwal', '1')), { mulai: 1, batas: 99999999999999, aktif: true }));
      await assertFails(set(ref(db, path('reveal', '0')), { kunci: 'A', jumlah: [1, 0, 0], total: 1 }));
      await assertFails(set(ref(db, path('players', 'p1', 'skor')), 1));
      await assertFails(set(ref(db, path('kunci')), ['A', 'A']));
    }
  });
});

describe('menjawab soal', () => {
  const jawab = (uid, i, d) => set(ref(anon(uid), path('answers', String(i), uid)), d);
  const ok = () => ({ p: 'B', t: serverTimestamp() });
  beforeEach(() => siapkan({ pemain: ['p1', 'p2'] }));

  it('peserta menjawab soal yang sedang aktif; waktu dicatat server', async () => {
    await assertSucceeds(jawab('p1', 0, ok()));
    await assertSucceeds(jawab('p2', 0, { p: 'A,C', t: serverTimestamp() }));
  });
  it('jawaban tidak bisa diubah, ditimpa, atau dihapus', async () => {
    await assertSucceeds(jawab('p1', 0, ok()));
    await assertFails(jawab('p1', 0, { p: 'A', t: serverTimestamp() }));
    await assertFails(update(ref(anon('p1'), path('answers', '0', 'p1')), { p: 'A' }));
    await assertFails(remove(ref(anon('p1'), path('answers', '0', 'p1'))));
  });
  it('tidak bisa menjawab atas nama peserta lain', async () => {
    await assertFails(set(ref(anon('p1'), path('answers', '0', 'p2')), ok()));
  });
  it('waktu harus waktu server; waktu karangan ditolak', async () => {
    await assertFails(jawab('p1', 0, { p: 'B', t: Date.now() }));
    await assertFails(jawab('p1', 0, { p: 'B', t: 1 }));
  });
  it('format jawaban harus huruf A-F terurut tanpa spasi; bidang asing ditolak', async () => {
    for (const p of ['', 'Z', 'a', 'A, C', 'A,A,A,A,A,A,A', 'AB']) await assertFails(jawab('p1', 0, { p, t: serverTimestamp() }));
    await assertFails(jawab('p1', 0, { ...ok(), skor: 5000 }));
    await assertFails(jawab('p1', 0, { t: serverTimestamp() }));
  });
  it('orang yang belum bergabung tidak bisa menjawab', async () => {
    await assertFails(jawab('p9', 0, ok()));
    await assertFails(set(ref(tamu(), path('answers', '0', 'p9')), ok()));
  });
  it('soal yang belum dibuka atau tidak ada di jadwal tidak bisa dijawab', async () => {
    await assertFails(jawab('p1', 1, ok()));
    await assertFails(jawab('p1', 5, ok()));
  });
  it('soal yang sudah ditutup guru tidak menerima jawaban lagi, walau batas waktu belum lewat', async () => {
    await env.withSecurityRulesDisabled(ctx => update(ref(ctx.database()), { [path('jadwal', '0', 'aktif')]: false, [path('state')]: { status: 'kunci', index: 0 } }));
    await assertFails(jawab('p1', 0, ok()));
  });
  it('lewat batas waktu (plus toleransi) jawaban ditolak', async () => {
    await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), path('jadwal', '0', 'batas')), Date.now() - 5000));
    await assertFails(jawab('p1', 0, ok()));
  });
  it('masih diterima dalam toleransi sesaat setelah batas waktu', async () => {
    await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), path('jadwal', '0', 'batas')), Date.now() - 200));
    await assertSucceeds(jawab('p1', 0, ok()));
  });
  it('peserta hanya bisa membaca jawabannya sendiri, guru membaca semuanya', async () => {
    await assertSucceeds(jawab('p1', 0, ok()));
    await assertSucceeds(jawab('p2', 0, ok()));
    await assertSucceeds(get(ref(anon('p1'), path('answers', '0', 'p1'))));
    await assertFails(get(ref(anon('p1'), path('answers', '0', 'p2'))));
    await assertFails(get(ref(anon('p1'), path('answers', '0'))));
    await assertSucceeds(get(ref(guru('h1'), path('answers'))));
  });
});

describe('riwayat sesi', () => {
  const meta = (o = {}) => ({ judul: 'Kuis A', mode: 'kompetisi', selesai: 1, jumlahSoal: 2, jumlahPeserta: 3, ...o });
  const rinci = (o = {}) => ({
    peserta: { p1: { nama: 'Budi', skor: 1500, benar: 2 } },
    soal: [{ t: 'Apa?', o: ['a', 'b'], jumlah: [1, 2], total: 3, kunci: 'B', benar: 2 }], ...o
  });
  it('guru menyimpan dan membaca riwayatnya sendiri', async () => {
    await assertSucceeds(set(ref(guru('h1'), 'riwayat/h1/' + PIN), meta()));
    await assertSucceeds(set(ref(guru('h1'), 'riwayatRinci/h1/' + PIN), rinci()));
    await assertSucceeds(get(ref(guru('h1'), 'riwayat/h1')));
    await assertSucceeds(get(ref(guru('h1'), 'riwayatRinci/h1/' + PIN)));
  });
  it('rincian survei dengan kesimpulan diterima', async () => {
    await assertSucceeds(set(ref(guru('h1'), 'riwayatRinci/h1/' + PIN), rinci({
      kesimpulan: { status: 'siap', persen: 77, responden: 18, instansi: 'SMAN 1', satuan: 'guru', judul: 'SUDAH SIAP', kalimat: 'menjalankan', kartu: [{ judul: 'Sudah berjalan', ringkas: 'Kebiasaan: A dan B.' }] }
    })));
  });
  it('keluaran susunRiwayat yang sebenarnya (kompetisi dan survei 7 KAIH) lolos aturan', async () => {
    const jd = k => Object.fromEntries(k.questions.map((_, i) => [i, { mulai: 0, batas: 30000 }]));
    const komp = normalKuis({ judul: 'K', mode: 'kompetisi', questions: [soal(), soal({ type: 'multi', key: ['A', 'C'] })] });
    const h1 = susunRiwayat(komp, { players: { p1: { nama: 'Budi', skor: 1500, benar: 2 } }, jadwal: jd(komp), answers: { 0: { p1: { p: 'B', t: 5 } } } }, 5);
    await assertSucceeds(set(ref(guru('h1'), 'riwayat/h1/' + PIN), h1.meta));
    await assertSucceeds(set(ref(guru('h1'), 'riwayatRinci/h1/' + PIN), h1.rinci));
    const kaih = normalKuis(KAIH7);
    const h2 = susunRiwayat(kaih, { players: { p1: { nama: 'Budi' } }, jadwal: jd(kaih), answers: { 9: { p1: { p: 'A', t: 5 } }, 0: { p1: { p: 'A,B', t: 5 } } } }, 5);
    await assertSucceeds(set(ref(guru('h1'), 'riwayat/h1/654321'), h2.meta));
    await assertSucceeds(set(ref(guru('h1'), 'riwayatRinci/h1/654321'), h2.rinci));
    const h3 = susunRiwayat(kaih, { players: {}, jadwal: {}, answers: {} }, 5); // tanpa data sama sekali
    await assertSucceeds(set(ref(guru('h1'), 'riwayatRinci/h1/111111'), h3.rinci));
  });
  it('guru lain, peserta, dan tamu tidak bisa membaca atau menulis riwayat orang lain', async () => {
    await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'riwayat/h1/' + PIN), meta()));
    for (const db of [guru('h2'), anon('p1'), tamu()]) {
      await assertFails(get(ref(db, 'riwayat/h1')));
      await assertFails(get(ref(db, 'riwayatRinci/h1/' + PIN)));
      await assertFails(set(ref(db, 'riwayat/h1/' + PIN), meta({ judul: 'Curang' })));
    }
  });
  it('peserta anonim dan guru nonaktif tidak bisa menulis riwayat sendiri', async () => {
    await assertFails(set(ref(anon('p1'), 'riwayat/p1/' + PIN), meta()));
    await assertFails(set(ref(guru('off'), 'riwayat/off/' + PIN), meta()));
  });
  it('isi riwayat divalidasi', async () => {
    await assertFails(set(ref(guru('h1'), 'riwayat/h1/' + PIN), meta({ mode: 'lain' })));
    await assertFails(set(ref(guru('h1'), 'riwayat/h1/' + PIN), meta({ spam: 'x' })));
    await assertFails(set(ref(guru('h1'), 'riwayat/h1/' + PIN), meta({ jumlahPeserta: -1 })));
    await assertFails(set(ref(guru('h1'), 'riwayatRinci/h1/' + PIN), rinci({ peserta: { p1: { nama: 'x'.repeat(31), skor: 1, benar: 1 } } })));
    await assertFails(set(ref(guru('h1'), 'riwayatRinci/h1/' + PIN), rinci({ spam: 1 })));
  });
});
