import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { ref, get, set, update, remove } from 'firebase/database';
import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';
import { normalPoll, dataPolling, pollBaru } from '../../src/lib/polling.js';
import { normalRoda, rodaBaru } from '../../src/lib/roda.js';
import { dataSesi } from '../../src/lib/sesi.js';

let env;
const guru = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).database();
const anon = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).database();
const tamu = () => env.unauthenticatedContext().database();

const PIN = '123456';
const P = {
  pilihan: () => normalPoll({ judul: 'P1', jenis: 'pilihan', tanya: 'Mana?', opsi: ['a', 'b', 'c'] }),
  awan: () => normalPoll({ judul: 'P2', jenis: 'awan', tanya: 'Satu kata?' }),
  skala: () => normalPoll({ judul: 'P3', jenis: 'skala', tanya: 'Seberapa?', skala: { maks: 5, labelMin: 'Kurang', labelMaks: 'Baik' } })
};
const jalur = (...p) => ['polling', PIN, ...p].join('/');
// Polling berjalan yang disiapkan tanpa aturan.
const siapkan = async (jenis = 'pilihan', status = 'buka') => env.withSecurityRulesDisabled(async ctx => {
  const d = dataPolling('h1', P[jenis](), Date.now()); d.status = status;
  await set(ref(ctx.database(), 'polling/' + PIN), d);
});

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

describe('polls: definisi polling milik guru', () => {
  const simpan = (db, uid, id, p) => set(ref(db, `polls/${uid}/${id}`), { ...p, createdAt: Date.now(), updatedAt: Date.now() });
  it('guru menyimpan ketiga jenis; keluaran normalPoll diterima', async () => {
    for (const j of ['pilihan', 'awan', 'skala']) await assertSucceeds(simpan(guru('h1'), 'h1', 'x' + j, P[j]()));
  });
  it('polling baru dari tombol "Buat polling" (pollBaru) diterima untuk semua jenis', async () => {
    for (const j of ['pilihan', 'awan', 'skala']) await assertSucceeds(simpan(guru('h1'), 'h1', 'b' + j, normalPoll(pollBaru(j))));
  });
  it('hanya pemilik, bukan akun anonim atau nonaktif', async () => {
    await assertFails(simpan(guru('h2'), 'h1', 'a', P.pilihan()));
    await assertFails(simpan(anon('h1'), 'h1', 'a', P.pilihan()));
    await assertFails(simpan(guru('off'), 'off', 'a', P.pilihan()));
    await assertFails(simpan(tamu(), 'h1', 'a', P.pilihan()));
  });
  it('hanya pemilik yang membaca', async () => {
    await assertSucceeds(simpan(guru('h1'), 'h1', 'a', P.pilihan()));
    await assertSucceeds(get(ref(guru('h1'), 'polls/h1')));
    await assertFails(get(ref(guru('h2'), 'polls/h1')));
    await assertFails(get(ref(anon('z'), 'polls/h1/a')));
  });
  it('menolak bentuk yang salah', async () => {
    const d = guru('h1');
    const tulis = (id, o) => simpan(d, 'h1', id, o);
    await assertFails(tulis('1', { ...P.pilihan(), opsi: ['hanya satu'] }));
    await assertFails(tulis('2', { ...P.pilihan(), opsi: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }));
    const tanpa = (p, k) => { const c = { ...p }; delete c[k]; return c; };
    await assertFails(tulis('3', tanpa(P.pilihan(), 'opsi')));
    await assertFails(tulis('4', tanpa(P.skala(), 'skala')));
    await assertFails(tulis('5', { ...P.skala(), skala: { maks: 11, labelMin: '', labelMaks: '' } }));
    await assertFails(tulis('6', { ...P.skala(), skala: { maks: 2, labelMin: '', labelMaks: '' } }));
    await assertFails(tulis('7', { ...P.skala(), skala: { maks: 5.5, labelMin: '', labelMaks: '' } }));
    await assertFails(tulis('8', { ...P.awan(), opsi: ['a', 'b'] }));
    await assertFails(tulis('9', { ...P.pilihan(), jenis: 'lain' }));
    await assertFails(tulis('10', { ...P.pilihan(), tanya: '' }));
    await assertFails(tulis('11', { ...P.pilihan(), tanya: 'x'.repeat(201) }));
    await assertFails(tulis('12', { ...P.pilihan(), judul: '' }));
    await assertFails(tulis('13', { ...P.pilihan(), peretas: 1 }));
    await assertFails(tulis('14', { ...P.pilihan(), opsi: ['a', 'x'.repeat(81)] }));
  });
});

describe('roda: daftar nama milik guru', () => {
  const simpan = (db, uid, id, r) => set(ref(db, `roda/${uid}/${id}`), { ...r, createdAt: Date.now(), updatedAt: Date.now() });
  it('keluaran normalRoda diterima; 200 nama diterima, 201 ditolak', async () => {
    await assertSucceeds(simpan(guru('h1'), 'h1', 'a', normalRoda(rodaBaru())));
    const banyak = n => ({ judul: 'Kelas', nama: Array.from({ length: n }, (_, i) => 'N' + i) });
    await assertSucceeds(simpan(guru('h1'), 'h1', 'b', banyak(200)));
    await assertFails(simpan(guru('h1'), 'h1', 'c', banyak(201)));
  });
  it('menolak nama kosong, terlalu panjang, daftar kosong, dan field asing', async () => {
    const d = guru('h1');
    await assertFails(simpan(d, 'h1', 'a', { judul: 'x', nama: ['ok', ''] }));
    await assertFails(simpan(d, 'h1', 'b', { judul: 'x', nama: ['x'.repeat(41)] }));
    await assertFails(simpan(d, 'h1', 'c', { judul: 'x', nama: [] }));
    await assertFails(simpan(d, 'h1', 'd', { judul: '', nama: ['a'] }));
    await assertFails(simpan(d, 'h1', 'e', { judul: 'x', nama: ['a'], lain: 1 }));
  });
  it('hanya pemilik non-anonim yang menulis dan membaca', async () => {
    await assertFails(simpan(guru('h2'), 'h1', 'a', normalRoda(rodaBaru())));
    await assertFails(simpan(anon('h1'), 'h1', 'a', normalRoda(rodaBaru())));
    await assertFails(simpan(guru('off'), 'off', 'a', normalRoda(rodaBaru())));
    await assertSucceeds(simpan(guru('h1'), 'h1', 'a', normalRoda(rodaBaru())));
    await assertSucceeds(get(ref(guru('h1'), 'roda/h1')));
    await assertFails(get(ref(guru('h2'), 'roda/h1')));
  });
});

describe('polling berjalan: membuat dan membaca', () => {
  it('guru membuat sesi polling untuk ketiga jenis', async () => {
    let n = 100000;
    for (const j of ['pilihan', 'awan', 'skala']) await assertSucceeds(set(ref(guru('h1'), 'polling/' + (++n)), dataPolling('h1', P[j](), Date.now())));
  });
  it('tidak bisa untuk orang lain, akun anonim, nonaktif, atau PIN yang bukan 6 angka', async () => {
    await assertFails(set(ref(guru('h2'), jalur()), dataPolling('h1', P.pilihan(), 1)));
    await assertFails(set(ref(anon('h1'), jalur()), dataPolling('h1', P.pilihan(), 1)));
    await assertFails(set(ref(guru('off'), jalur()), dataPolling('off', P.pilihan(), 1)));
    await assertFails(set(ref(guru('h1'), 'polling/12345'), dataPolling('h1', P.pilihan(), 1)));
  });
  it('PIN yang dipakai sesi kuis tidak bisa dipakai polling, dan sebaliknya', async () => {
    await env.withSecurityRulesDisabled(async ctx => {
      await set(ref(ctx.database(), 'sessions/111111'), dataSesi('h2', 'q', { judul: 'K', mode: 'survei', questions: [{ t: 'a', type: 'single', o: ['a', 'b'], time: 20, points: 'normal', key: [] }] }, 1));
    });
    await assertFails(set(ref(guru('h1'), 'polling/111111'), dataPolling('h1', P.pilihan(), 1)));
    await siapkan();
    await assertFails(set(ref(guru('h1'), 'sessions/' + PIN), dataSesi('h1', 'q', { judul: 'K', mode: 'survei', questions: [{ t: 'a', type: 'single', o: ['a', 'b'], time: 20, points: 'normal', key: [] }] }, 1)));
  });
  it('tidak bisa menimpa polling milik guru lain', async () => {
    await siapkan();
    await assertFails(set(ref(guru('h2'), jalur()), dataPolling('h2', P.awan(), 1)));
    await assertFails(remove(ref(guru('h2'), jalur())));
  });
  it('menolak data tanpa host/poll/status, dengan status ngawur, atau field asing', async () => {
    const d = guru('h1'), base = () => dataPolling('h1', P.pilihan(), 1);
    await assertFails(set(ref(d, jalur()), { ...base(), status: 'selesai' }));
    await assertFails(set(ref(d, jalur()), { ...base(), peretas: 1 }));
    await assertFails(set(ref(d, jalur()), { ...base(), host: 'h2' }));
    const { poll, ...tanpaPoll } = base();
    await assertFails(set(ref(d, jalur()), tanpaPoll));
  });
  it('pembacaan: seluruh sesi hanya untuk pemandu; host, poll, status terbuka bagi yang masuk', async () => {
    await siapkan();
    await assertSucceeds(get(ref(guru('h1'), jalur())));
    await assertFails(get(ref(anon('p1'), jalur())));
    await assertFails(get(ref(guru('h2'), jalur())));
    for (const b of ['host', 'poll', 'status']) await assertSucceeds(get(ref(anon('p1'), jalur(b))));
    await assertFails(get(ref(tamu(), jalur('host'))));
    await assertFails(get(ref(anon('p1'), jalur('jawab'))));
  });
});

describe('polling berjalan: jawaban peserta', () => {
  const kirim = (db, uid, v) => set(ref(db, jalur('jawab', uid)), v);
  it('pilihan: nomor yang ada diterima; di luar daftar, pecahan, negatif, dan tipe salah ditolak', async () => {
    await siapkan('pilihan');
    const p = anon('p1');
    await assertSucceeds(kirim(p, 'p1', { p: 0 }));
    await assertSucceeds(kirim(p, 'p1', { p: 2 }));
    for (const v of [{ p: 3 }, { p: 5 }, { p: -1 }, { p: 1.5 }, { p: '1' }, { p: 6 }, { n: 3 }, { k: ['a'] }, { p: 1, n: 3 }, { p: 1, x: 1 }])
      await assertFails(kirim(p, 'p1', v));
  });
  it('awan: 1 sampai 3 kata; kosong, 4 kata, terlalu panjang, dan campuran ditolak', async () => {
    await siapkan('awan');
    const p = anon('p1');
    await assertSucceeds(kirim(p, 'p1', { k: ['satu'] }));
    await assertSucceeds(kirim(p, 'p1', { k: ['satu', 'dua', 'tiga'] }));
    for (const v of [{ k: ['a', 'b', 'c', 'd'] }, { k: ['x'.repeat(31)] }, { k: [''] }, { k: [1] }, { p: 0 }, { n: 3 }, { k: ['a'], p: 0 }])
      await assertFails(kirim(p, 'p1', v));
  });
  it('skala: bilangan bulat 1..maks', async () => {
    await siapkan('skala');
    const p = anon('p1');
    for (const n of [1, 3, 5]) await assertSucceeds(kirim(p, 'p1', { n }));
    for (const v of [{ n: 0 }, { n: 6 }, { n: 2.5 }, { n: '3' }, { n: -1 }, { p: 1 }, { n: 3, x: 1 }])
      await assertFails(kirim(p, 'p1', v));
  });
  // Menulis nilai kosong ({} atau larik kosong) sama dengan menghapus; itu diizinkan selama polling terbuka.
  it('jawaban boleh diganti selama polling terbuka, dan boleh dihapus sendiri', async () => {
    await siapkan('pilihan');
    const p = anon('p1');
    await assertSucceeds(kirim(p, 'p1', { p: 0 }));
    await assertSucceeds(kirim(p, 'p1', { p: 1 }));
    await assertSucceeds(remove(ref(p, jalur('jawab', 'p1'))));
  });
  it('polling ditutup: jawaban baru, perubahan, dan penghapusan ditolak', async () => {
    await siapkan('pilihan', 'tutup');
    await assertFails(kirim(anon('p1'), 'p1', { p: 0 }));
    await siapkan('pilihan', 'buka');
    await kirim(anon('p1'), 'p1', { p: 0 });
    await assertSucceeds(update(ref(guru('h1'), jalur()), { status: 'tutup' }));
    await assertFails(kirim(anon('p1'), 'p1', { p: 1 }));
    await assertFails(remove(ref(anon('p1'), jalur('jawab', 'p1'))));
    await assertSucceeds(update(ref(guru('h1'), jalur()), { status: 'buka' }));
    await assertSucceeds(kirim(anon('p1'), 'p1', { p: 1 }));
  });
  it('peserta tidak bisa menulis di slot orang lain atau tanpa masuk', async () => {
    await siapkan('pilihan');
    await assertFails(kirim(anon('p1'), 'p2', { p: 0 }));
    await assertFails(kirim(tamu(), 'p1', { p: 0 }));
  });
  it('peserta hanya membaca jawabannya sendiri', async () => {
    await siapkan('pilihan');
    await kirim(anon('p1'), 'p1', { p: 0 }); await kirim(anon('p2'), 'p2', { p: 1 });
    await assertSucceeds(get(ref(anon('p1'), jalur('jawab', 'p1'))));
    await assertFails(get(ref(anon('p1'), jalur('jawab', 'p2'))));
    await assertFails(get(ref(anon('p1'), jalur('jawab'))));
    const s = await assertSucceeds(get(ref(guru('h1'), jalur('jawab'))));
    if (Object.keys(s.val()).length !== 2) throw new Error('pemandu seharusnya melihat dua jawaban');
  });
  it('peserta tidak bisa mengubah status, polling, atau menghapus sesi', async () => {
    await siapkan('pilihan');
    const p = anon('p1');
    await assertFails(update(ref(p, jalur()), { status: 'tutup' }));
    await assertFails(set(ref(p, jalur('poll', 'tanya')), 'dibajak'));
    await assertFails(remove(ref(p, jalur())));
    await assertFails(set(ref(p, jalur('host')), 'p1'));
  });
  it('pemandu bisa menutup, membuka lagi, menghapus jawaban orang, dan menghapus sesi', async () => {
    await siapkan('awan');
    await kirim(anon('p1'), 'p1', { k: ['x'] });
    const g = guru('h1');
    await assertSucceeds(remove(ref(g, jalur('jawab', 'p1'))));
    await assertSucceeds(update(ref(g, jalur()), { status: 'tutup' }));
    await assertSucceeds(remove(ref(g, jalur())));
  });
  it('pemandu bisa menulis ulang jawaban awan kata orang lain (moderasi), tetapi bentuknya tetap diperiksa', async () => {
    await siapkan('awan');
    await kirim(anon('p1'), 'p1', { k: ['bagus', 'kasar'] });
    const g = guru('h1');
    await assertSucceeds(set(ref(g, jalur('jawab', 'p1')), { k: ['bagus'] }));
    await assertFails(set(ref(g, jalur('jawab', 'p1')), { k: ['a', 'b', 'c', 'd'] }));
    await assertFails(set(ref(g, jalur('jawab', 'p1')), { n: 3 }));
  });
  it('jawaban ditolak bila polling sudah tidak ada', async () => {
    await assertFails(kirim(anon('p1'), 'p1', { p: 0 }));
  });
});
