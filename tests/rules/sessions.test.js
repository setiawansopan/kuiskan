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
  it('peserta membaca soal, status, jadwal, dan hasil soal', async () => {
    for (const bagian of ['host', 'quiz', 'state', 'jadwal', 'reveal']) await assertSucceeds(get(ref(anon('p1'), path(bagian))));
  });
  it('peserta hanya membaca data pemain miliknya sendiri, bukan daftar seluruh kelas', async () => {
    await assertSucceeds(get(ref(anon('p1'), path('players', 'p1'))));
    await assertFails(get(ref(anon('p1'), path('players'))));
    await assertFails(get(ref(anon('p1'), path('players', 'p2'))));
    await assertSucceeds(get(ref(guru('h1'), path('players'))));          // guru pemilik tetap membaca semua
    await assertFails(get(ref(guru('h2'), path('players'))));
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
    await assertSucceeds(get(ref(anon('p1'), path('players', 'p1'))));
    await assertFails(get(ref(anon('p2'), path('players', 'p1'))));       // peserta lain tidak bisa mengintip
  });
  it('tidak bisa mendaftar atas nama uid lain', async () => {
    await assertFails(set(ref(anon('p1'), path('players', 'p2')), { nama: 'Palsu' }));
  });
  it('tidak bisa bergabung ke sesi yang tidak ada', async () => {
    await assertFails(set(ref(anon('p1'), 'sessions/999999/players/p1'), { nama: 'Budi' }));
  });
  it('nama wajib 1 sampai 40 karakter; bidang lain ditolak', async () => {
    await assertFails(gabung('p1', { nama: '' }));
    await assertFails(gabung('p1', { nama: 'x'.repeat(41) }));
    await assertSucceeds(gabung('p1', { nama: 'x'.repeat(40) }));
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
    await assertFails(set(ref(guru('h1'), 'riwayatRinci/h1/' + PIN), rinci({ peserta: { p1: { nama: 'x'.repeat(41), skor: 1, benar: 1 } } })));
    await assertFails(set(ref(guru('h1'), 'riwayatRinci/h1/' + PIN), rinci({ spam: 1 })));
  });
});

describe('daftar kelas: peserta memilih nama dari daftar', () => {
  const KELAS = ['Andi', 'Budi', 'Citra'];
  const buka = async ({ kelas = KELAS, status = 'lobi' } = {}) => env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.database();
    await set(ref(d, 'sessions/' + PIN), dataSesi('h1', 'q1', kuisKompetisi(), Date.now(), kelas));
    await set(ref(d, path('state')), { status, index: 0 });
  });
  const klaim = (uid, no) => set(ref(anon(uid), path('kursi', String(no))), uid);
  const daftar = (uid, d) => set(ref(anon(uid), path('players', uid)), d);
  const masuk = async (uid, no) => { await klaim(uid, no); await daftar(uid, { nama: KELAS[no], no }); };

  it('guru membuat sesi dengan daftar kelas (maks 200 nama, 40 huruf)', async () => {
    await assertSucceeds(set(ref(guru('h1'), 'sessions/' + PIN), sesi('h1')));
    const d = dataSesi('h1', 'q1', kuisKompetisi(), 1, KELAS);
    await assertSucceeds(set(ref(guru('h1'), 'sessions/222222'), d));
    await assertSucceeds(set(ref(guru('h1'), 'sessions/333333'), { ...d, kelas: Array.from({ length: 200 }, (_, i) => 'N' + i) }));
    await assertFails(set(ref(guru('h1'), 'sessions/444444'), { ...d, kelas: Array.from({ length: 201 }, (_, i) => 'N' + i) }));
    await assertFails(set(ref(guru('h1'), 'sessions/555555'), { ...d, kelas: ['x'.repeat(41)] }));
    await assertFails(set(ref(guru('h1'), 'sessions/666666'), { ...d, kelas: ['ok', ''] }));
  });
  it('peserta membaca daftar kelas dan kursi', async () => {
    await buka();
    await assertSucceeds(get(ref(anon('p1'), path('kelas'))));
    await assertSucceeds(get(ref(anon('p1'), path('kursi'))));
  });
  it('alur normal: klaim kursi lalu daftar dengan nama yang sama dengan daftar', async () => {
    await buka();
    await assertSucceeds(masuk('p1', 0));
    await assertSucceeds(masuk('p2', 2));
  });
  it('nama berbeda dari daftar, atau tanpa nomor, ditolak', async () => {
    await buka();
    await klaim('p1', 0);
    await assertFails(daftar('p1', { nama: 'Budi', no: 0 }));
    await assertFails(daftar('p1', { nama: 'Nama Bebas', no: 0 }));
    await assertFails(daftar('p1', { nama: 'Andi' }));
    await assertFails(daftar('p1', { nama: 'Andi', no: 0.5 }));
    await assertSucceeds(daftar('p1', { nama: 'Andi', no: 0 }));
  });
  it('daftar tanpa mengklaim kursi, atau dengan kursi milik orang lain, ditolak', async () => {
    await buka();
    await assertFails(daftar('p1', { nama: 'Andi', no: 0 }));
    await klaim('p2', 0);
    await assertFails(daftar('p1', { nama: 'Andi', no: 0 }));
  });
  it('satu nama hanya bisa dipakai satu peserta; peserta sama boleh mengulang klaimnya', async () => {
    await buka();
    await assertSucceeds(klaim('p1', 1));
    await assertFails(klaim('p2', 1));
    await assertSucceeds(klaim('p1', 1));
  });
  it('kursi harus ada di daftar dan diklaim atas nama sendiri; tidak bisa dilepas peserta', async () => {
    await buka();
    await assertFails(klaim('p1', 3));
    await assertFails(set(ref(anon('p1'), path('kursi', '0')), 'p2'));
    await assertFails(set(ref(anon('p1'), path('kursi', '0')), null));
    await klaim('p1', 0);
    await assertFails(remove(ref(anon('p1'), path('kursi', '0'))));
    await assertFails(remove(ref(anon('p2'), path('kursi', '0'))));
    await assertFails(set(ref(tamu(), path('kursi', '1')), 'x'));
  });
  it('sesi berdaftar kelas menolak nama bebas; sesi tanpa daftar menolak nomor', async () => {
    await buka();
    await assertFails(daftar('p1', { nama: 'Bebas' }));
    await buka({ kelas: null });
    await assertSucceeds(daftar('p1', { nama: 'Bebas' }));
    await assertFails(daftar('p2', { nama: 'Andi', no: 0 }));
    await assertFails(klaim('p2', 0));
  });
  it('sesi selesai: tidak bisa klaim kursi lagi', async () => {
    await buka({ status: 'selesai' });
    await assertFails(klaim('p1', 0));
  });
  it('pemandu bisa membebaskan kursi (keluarkan peserta) sehingga orang lain bisa memakainya', async () => {
    await buka();
    await masuk('p1', 0);
    await assertSucceeds(update(ref(guru('h1')), { [path('players', 'p1')]: null, [path('kursi', '0')]: null }));
    await assertFails(update(ref(guru('h2')), { [path('players', 'p2')]: null }));
    await assertSucceeds(masuk('p2', 0));
  });
  it('pemandu tetap bisa menulis skor pemain berdaftar kelas', async () => {
    await buka();
    await masuk('p1', 0);
    // Cara aplikasi menulis skor (tutupSoal): satu update dari akar dengan jalur daun.
    await assertSucceeds(update(ref(guru('h1')), {
      [path('players', 'p1', 'skor')]: 900, [path('players', 'p1', 'benar')]: 1, [path('players', 'p1', 'terakhir')]: { benar: true, poin: 900, jawab: 'B' }
    }));
  });
  it('nama sampai 40 huruf kini diterima (nama roda), 41 ditolak', async () => {
    await buka({ kelas: null });
    await assertSucceeds(daftar('p1', { nama: 'x'.repeat(40) }));
    await assertFails(daftar('p2', { nama: 'x'.repeat(41) }));
  });
  it('riwayat sesi berdaftar kelas memuat siswa yang tidak ikut dan diterima aturan', async () => {
    const kuis = normalKuis({ judul: 'K', mode: 'survei', questions: [soal({ key: [] })] });
    const h = susunRiwayat(kuis, { players: { p1: { nama: 'Andi', no: 0 } }, jadwal: {}, answers: {}, kelas: KELAS }, 5);
    if (JSON.stringify(h.rinci.tidakIkut) !== JSON.stringify(['Budi', 'Citra'])) throw new Error('tidakIkut salah: ' + JSON.stringify(h.rinci.tidakIkut));
    await assertSucceeds(set(ref(guru('h1'), 'riwayatRinci/h1/' + PIN), h.rinci));
    await assertFails(set(ref(guru('h1'), 'riwayatRinci/h1/111111'), { ...h.rinci, tidakIkut: ['x'.repeat(41)] }));
  });
});

describe('sesiGuru: indeks sesi untuk pembersihan', () => {
  const idx = (jenis = 'sesi') => ({ jenis, dibuat: Date.now() });
  it('guru menulis, membaca, dan menghapus indeks miliknya', async () => {
    await assertSucceeds(set(ref(guru('h1'), 'sesiGuru/h1/' + PIN), idx()));
    await assertSucceeds(set(ref(guru('h1'), 'sesiGuru/h1/654321'), idx('polling')));
    await assertSucceeds(get(ref(guru('h1'), 'sesiGuru/h1')));
    await assertSucceeds(remove(ref(guru('h1'), 'sesiGuru/h1/' + PIN)));
  });
  it('bukan milik orang lain, anonim, nonaktif, atau tamu', async () => {
    await assertFails(set(ref(guru('h2'), 'sesiGuru/h1/' + PIN), idx()));
    await assertFails(set(ref(anon('h1'), 'sesiGuru/h1/' + PIN), idx()));
    await assertFails(set(ref(guru('off'), 'sesiGuru/off/' + PIN), idx()));
    await assertFails(set(ref(tamu(), 'sesiGuru/h1/' + PIN), idx()));
    await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'sesiGuru/h1/' + PIN), idx()));
    await assertFails(get(ref(guru('h2'), 'sesiGuru/h1')));
    await assertFails(get(ref(anon('p1'), 'sesiGuru/h1')));
  });
  it('bentuk divalidasi', async () => {
    const d = guru('h1');
    await assertFails(set(ref(d, 'sesiGuru/h1/' + PIN), { jenis: 'lain', dibuat: 1 }));
    await assertFails(set(ref(d, 'sesiGuru/h1/' + PIN), { jenis: 'sesi', dibuat: 'x' }));
    await assertFails(set(ref(d, 'sesiGuru/h1/' + PIN), { jenis: 'sesi' }));
    await assertFails(set(ref(d, 'sesiGuru/h1/12345'), idx()));
    await assertFails(set(ref(d, 'sesiGuru/h1/' + PIN), { ...idx(), x: 1 }));
  });
  it('sesi dan indeks bisa dibuat dan dihapus bersamaan dalam satu update', async () => {
    const db = guru('h1');
    await assertSucceeds(update(ref(db), { ['sessions/' + PIN]: sesi('h1'), ['sesiGuru/h1/' + PIN]: idx() }));
    await assertSucceeds(update(ref(db), { ['sessions/' + PIN]: null, ['sesiGuru/h1/' + PIN]: null }));
  });
});

describe('papan, jumlah, dan peringkat untuk layar peserta', () => {
  beforeEach(() => siapkan());
  const papan = { jumlah: 3, top: [{ nama: 'Andi', skor: 1800, urut: 1 }, { nama: 'Budi', skor: 900, urut: 2 }, { nama: 'Citra', skor: 900, urut: 2 }] };
  it('guru menulis papan, jumlah, dan urut; semua peserta boleh membacanya', async () => {
    await assertSucceeds(update(ref(guru('h1')), { [path('papan')]: papan, [path('jumlah')]: 3, [path('players', 'p1', 'urut')]: 2 }));
    await assertSucceeds(get(ref(anon('p1'), path('papan'))));
    await assertSucceeds(get(ref(anon('p1'), path('jumlah'))));
    await assertSucceeds(get(ref(anon('p1'), path('players', 'p1', 'urut'))));
  });
  it('peserta tidak bisa menulis papan, jumlah, atau peringkatnya sendiri', async () => {
    await assertFails(set(ref(anon('p1'), path('papan')), papan));
    await assertFails(set(ref(anon('p1'), path('jumlah')), 3));
    await assertFails(set(ref(anon('p1'), path('players', 'p1', 'urut')), 1));
  });
  it('guru lain tidak bisa menulisnya', async () => {
    await assertFails(set(ref(guru('h2'), path('papan')), papan));
    await assertFails(set(ref(guru('h2'), path('jumlah')), 3));
  });
  it('bentuk salah ditolak', async () => {
    await assertFails(set(ref(guru('h1'), path('papan')), { jumlah: 3 }));
    await assertFails(set(ref(guru('h1'), path('papan')), { ...papan, top: [{ nama: '', skor: 1, urut: 1 }] }));
    await assertFails(set(ref(guru('h1'), path('papan')), { ...papan, top: [papan.top[0], papan.top[1], papan.top[2], papan.top[0]] }));
    await assertFails(set(ref(guru('h1'), path('papan')), { ...papan, ekstra: 1 }));
    await assertFails(set(ref(guru('h1'), path('jumlah')), -1));
    await assertFails(set(ref(guru('h1'), path('jumlah')), 'banyak'));
    await assertFails(set(ref(guru('h1'), path('players', 'p1', 'urut')), 0));
  });
});
