import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { ref, get, set, update, serverTimestamp } from 'firebase/database';
import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';
import { dataTanya } from '../../src/lib/tanya.js';
import { dataSesi } from '../../src/lib/sesi.js';
import { kuisBaru } from '../../src/lib/quiz.js';
import { normalPoll, dataPolling } from '../../src/lib/polling.js';
import { dataRodaLive } from '../../src/lib/rodaLive.js';

let env;
const guru = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).database();
const anon = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).database();
const tamu = () => env.unauthenticatedContext().database();

const PIN = '654321';
const jalur = (...p) => ['tanya', PIN, ...p].join('/');
const siapkan = async (status = 'buka') => env.withSecurityRulesDisabled(async ctx => {
  const d = dataTanya('h1', 'Pecahan', Date.now()); d.status = status;
  await set(ref(ctx.database(), 'tanya/' + PIN), d);
});
const sisip = (jalurData, nilai) => env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), jalurData), nilai));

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

describe('tanya: membuat dan mengelola sesi', () => {
  it('guru membuat sesi miliknya; keluaran dataTanya diterima', async () => {
    await assertSucceeds(set(ref(guru('h1'), jalur()), dataTanya('h1', 'Pecahan', Date.now())));
    await assertSucceeds(set(ref(guru('h1'), 'sesiGuru/h1/' + PIN), { jenis: 'tanya', dibuat: Date.now() }));
  });
  it('anonim, tamu, akun nonaktif, dan host palsu ditolak', async () => {
    await assertFails(set(ref(anon('h1'), jalur()), dataTanya('h1', 'x', 1)));
    await assertFails(set(ref(tamu(), jalur()), dataTanya('h1', 'x', 1)));
    await assertFails(set(ref(guru('off'), jalur()), dataTanya('off', 'x', 1)));
    await assertFails(set(ref(guru('h2'), jalur()), dataTanya('h1', 'x', 1)));
  });
  it('judul kosong, status asing, dan bidang tak dikenal ditolak', async () => {
    const d = () => dataTanya('h1', 'x', Date.now());
    await assertFails(set(ref(guru('h1'), jalur()), { ...d(), judul: '' }));
    await assertFails(set(ref(guru('h1'), jalur()), { ...d(), status: 'lain' }));
    await assertFails(set(ref(guru('h1'), jalur()), { ...d(), tambahan: 1 }));
  });
  it('PIN yang dipakai sesi kuis, polling, roda langsung, atau tanya lain tidak bisa dipakai lagi', async () => {
    await sisip('sessions/' + PIN, dataSesi('h2', null, kuisBaru('kompetisi'), Date.now()));
    await assertFails(set(ref(guru('h1'), jalur()), dataTanya('h1', 'x', 1)));
    await env.clearDatabase();
    await sisip('polling/' + PIN, dataPolling('h2', normalPoll({ judul: 'P', jenis: 'awan', tanya: 'Kata?' }), Date.now()));
    await assertFails(set(ref(guru('h1'), jalur()), dataTanya('h1', 'x', 1)));
    await env.clearDatabase();
    await sisip('rodaLive/' + PIN, dataRodaLive('h2', null, 'R', Date.now()));
    await assertFails(set(ref(guru('h1'), jalur()), dataTanya('h1', 'x', 1)));
    await env.clearDatabase();
    await sisip('users/h1', { nama: 'Guru Satu', email: 'h1@x.id', role: 'guru' });
    await siapkan();
    await assertFails(set(ref(guru('h2'), jalur()), dataTanya('h2', 'x', 1)));
  });
  it('sebaliknya, PIN tanya jawab menutup pembuatan kuis, polling, dan roda dengan PIN yang sama', async () => {
    await siapkan();
    await assertFails(set(ref(guru('h2'), 'sessions/' + PIN), dataSesi('h2', null, kuisBaru('kompetisi'), Date.now())));
    await assertFails(set(ref(guru('h2'), 'polling/' + PIN), dataPolling('h2', normalPoll({ judul: 'P', jenis: 'awan', tanya: 'Kata?' }), Date.now())));
    await assertFails(set(ref(guru('h2'), 'rodaLive/' + PIN), dataRodaLive('h2', null, 'R', Date.now())));
  });
  it('hanya host yang membaca seluruh sesi dan mengubah status; peserta membaca bagian yang perlu', async () => {
    await siapkan();
    await assertSucceeds(get(ref(guru('h1'), jalur())));
    await assertFails(get(ref(guru('h2'), jalur())));
    await assertFails(get(ref(anon('p1'), jalur())));
    for (const b of ['host', 'judul', 'status', 'q', 'suara']) await assertSucceeds(get(ref(anon('p1'), jalur(b))));
    await assertFails(get(ref(tamu(), jalur('status'))));
    await assertSucceeds(set(ref(guru('h1'), jalur('status')), 'tutup'));
    await assertFails(set(ref(guru('h2'), jalur('status')), 'tutup'));
    await assertFails(set(ref(anon('p1'), jalur('status')), 'tutup'));
  });
  it('host menghapus sesi bersama indeksnya', async () => {
    await siapkan();
    await sisip('sesiGuru/h1/' + PIN, { jenis: 'tanya', dibuat: 1 });
    await assertFails(update(ref(guru('h2')), { [jalur()]: null }));
    await assertSucceeds(update(ref(guru('h1')), { [jalur()]: null, ['sesiGuru/h1/' + PIN]: null }));
  });
});

describe('tanya: pertanyaan peserta', () => {
  const tulis = (db, au, slot, v) => set(ref(db, jalur('q', au, String(slot))), v);
  const baru = () => ({ t: 'Apa itu pecahan?', at: serverTimestamp() });

  it('peserta mengirim pertanyaan di slot 0..4 miliknya sendiri', async () => {
    await siapkan();
    for (let i = 0; i < 5; i++) await assertSucceeds(tulis(anon('p1'), 'p1', i, baru()));
  });
  it('slot kelima ke atas ditolak, jadi batas lima pertanyaan dijaga aturan', async () => {
    await siapkan();
    await assertFails(tulis(anon('p1'), 'p1', 5, baru()));
    await assertFails(tulis(anon('p1'), 'p1', 9, baru()));
    await assertFails(tulis(anon('p1'), 'p1', 'x', baru()));
  });
  it('tidak bisa menulis atas nama peserta lain, tamu ditolak', async () => {
    await siapkan();
    await assertFails(tulis(anon('p2'), 'p1', 0, baru()));
    await assertFails(tulis(tamu(), 'p1', 0, baru()));
  });
  it('tidak bisa saat sesi ditutup', async () => {
    await siapkan('tutup');
    await assertFails(tulis(anon('p1'), 'p1', 0, baru()));
  });
  it('sesi yang tidak ada tidak menerima pertanyaan', async () => {
    await assertFails(tulis(anon('p1'), 'p1', 0, baru()));
  });
  it('isi dibatasi: 1..200 huruf, waktu tidak di masa depan, tanpa bidang lain, peserta tak bisa memberi tanda status', async () => {
    await siapkan();
    const db = anon('p1');
    await assertFails(tulis(db, 'p1', 0, { t: '', at: serverTimestamp() }));
    await assertFails(tulis(db, 'p1', 0, { t: 'x'.repeat(201), at: serverTimestamp() }));
    await assertSucceeds(tulis(db, 'p1', 0, { t: 'x'.repeat(200), at: serverTimestamp() }));
    await assertFails(tulis(db, 'p1', 1, { t: 'a', at: Date.now() + 3600e3 }));
    await assertFails(tulis(db, 'p1', 1, { t: 'a', at: serverTimestamp(), s: 'dijawab' }));
    await assertFails(tulis(db, 'p1', 1, { t: 'a', at: serverTimestamp(), u: 'p1' }));
    await assertFails(tulis(db, 'p1', 1, { t: 'a' }));
  });
  it('pertanyaan tidak bisa diubah isinya oleh penanya, tetapi bisa ditarik', async () => {
    await siapkan();
    await assertSucceeds(tulis(anon('p1'), 'p1', 0, baru()));
    await assertFails(tulis(anon('p1'), 'p1', 0, { t: 'Diubah', at: serverTimestamp() }));
    await assertSucceeds(tulis(anon('p1'), 'p1', 0, null));
    await assertSucceeds(tulis(anon('p1'), 'p1', 0, baru()));       // slot yang dikosongkan bisa dipakai lagi
  });
  it('pertanyaan yang sudah diberi tanda guru tidak bisa ditarik penanya; peserta lain tak bisa menghapus', async () => {
    await siapkan();
    await assertSucceeds(tulis(anon('p1'), 'p1', 0, baru()));
    await assertFails(tulis(anon('p2'), 'p1', 0, null));
    await assertSucceeds(set(ref(guru('h1'), jalur('q', 'p1', '0', 's')), 'dijawab'));
    await assertFails(tulis(anon('p1'), 'p1', 0, null));
  });
});

describe('tanya: moderasi oleh guru', () => {
  beforeEach(async () => {
    await siapkan();
    await sisip(jalur('q', 'p1', '0'), { t: 'Pertanyaan satu', at: Date.now() });
    await sisip(jalur('suara', 'p1', '0', 'p2'), true);
  });
  it('host menandai dijawab atau disembunyikan, dan menghapus tanda', async () => {
    const db = guru('h1');
    await assertSucceeds(set(ref(db, jalur('q', 'p1', '0', 's')), 'dijawab'));
    await assertSucceeds(set(ref(db, jalur('q', 'p1', '0', 's')), 'sembunyi'));
    await assertSucceeds(set(ref(db, jalur('q', 'p1', '0', 's')), null));
    await assertFails(set(ref(db, jalur('q', 'p1', '0', 's')), 'aneh'));
  });
  it('guru lain, peserta, dan anonim tidak bisa memberi tanda', async () => {
    await assertFails(set(ref(guru('h2'), jalur('q', 'p1', '0', 's')), 'dijawab'));
    await assertFails(set(ref(anon('p1'), jalur('q', 'p1', '0', 's')), 'dijawab'));
    await assertFails(set(ref(anon('p2'), jalur('q', 'p1', '0', 's')), 'sembunyi'));
  });
  it('host menghapus pertanyaan beserta suaranya, juga saat sesi ditutup', async () => {
    await set(ref(guru('h1'), jalur('status')), 'tutup');
    await assertSucceeds(update(ref(guru('h1')), { [jalur('q', 'p1', '0')]: null, [jalur('suara', 'p1', '0')]: null }));
    await assertFails(update(ref(guru('h2')), { [jalur('q', 'p1', '0')]: null }));
  });
  it('penanya menarik pertanyaannya sendiri bersama suaranya', async () => {
    await assertSucceeds(update(ref(anon('p1')), { [jalur('q', 'p1', '0')]: null, [jalur('suara', 'p1', '0')]: null }));
    const s = await get(ref(guru('h1'), jalur()));
    if (s.child('q').exists() || s.child('suara').exists()) throw new Error('pertanyaan atau suara masih tersisa');
  });
});

describe('tanya: suara', () => {
  beforeEach(async () => {
    await siapkan();
    await sisip(jalur('q', 'p1', '0'), { t: 'Pertanyaan satu', at: Date.now() });
  });
  const suara = (db, au, slot, voter, v = true) => set(ref(db, jalur('suara', au, String(slot), voter)), v);

  it('peserta memberi dan mencabut suaranya sendiri', async () => {
    await assertSucceeds(suara(anon('p2'), 'p1', 0, 'p2'));
    await assertSucceeds(suara(anon('p2'), 'p1', 0, 'p2', null));
    await assertSucceeds(suara(anon('p1'), 'p1', 0, 'p1'));
  });
  it('tidak bisa memberi suara atas nama orang lain atau dengan nilai selain true', async () => {
    await assertFails(suara(anon('p2'), 'p1', 0, 'p3'));
    await assertFails(suara(anon('p2'), 'p1', 0, 'p2', false));
    await assertFails(suara(anon('p2'), 'p1', 0, 'p2', 2));
    await assertFails(suara(tamu(), 'p1', 0, 'p2'));
  });
  it('tidak bisa memberi suara pada pertanyaan yang tidak ada atau saat sesi ditutup', async () => {
    await assertFails(suara(anon('p2'), 'p1', 3, 'p2'));
    await set(ref(guru('h1'), jalur('status')), 'tutup');
    await assertFails(suara(anon('p2'), 'p1', 0, 'p2'));
  });
  it('penanya tidak bisa menulis daftar suara sekaligus (hanya menghapus)', async () => {
    await assertFails(set(ref(anon('p1'), jalur('suara', 'p1', '0')), { a: true, b: true, c: true }));
    await assertSucceeds(suara(anon('p2'), 'p1', 0, 'p2'));
    await assertSucceeds(set(ref(anon('p1'), jalur('suara', 'p1', '0')), null));
  });
});
