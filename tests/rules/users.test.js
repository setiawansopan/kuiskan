import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { ref, get, set, update } from 'firebase/database';
import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';

let env;
const profil = (nama = 'Bu Sari') => ({ nama, email: 'sari@x.id', role: 'guru', createdAt: 1 });
const guru = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).database();
const guruTerverifikasi = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'google.com' }, email_verified: true }).database();
const anon = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).database();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-kuis',
    database: { rules: readFileSync('database.rules.json', 'utf8'), host: '127.0.0.1', port: 9000 }
  });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearDatabase();
  await env.withSecurityRulesDisabled(async ctx => {
    await set(ref(ctx.database(), 'admins/admin1'), true);
    await set(ref(ctx.database(), 'users/guru2'), profil('Pak Budi'));
  });
});

describe('profil pengguna', () => {
  it('guru membuat dan membaca profil sendiri', async () => {
    await assertSucceeds(set(ref(guru('g1'), 'users/g1'), { ...profil(), perluVerifikasi: true }));
    await assertSucceeds(get(ref(guru('g1'), 'users/g1')));
  });
  it('guru tidak bisa membaca profil guru lain atau daftar pengguna', async () => {
    await assertFails(get(ref(guru('g1'), 'users/guru2')));
    await assertFails(get(ref(guru('g1'), 'users')));
  });
  it('guru tidak bisa menulis profil guru lain', async () => {
    await assertFails(set(ref(guru('g1'), 'users/guru2'), profil('Palsu')));
  });
  it('peserta anonim tidak bisa membuat profil guru', async () => {
    await assertFails(set(ref(anon('p1'), 'users/p1'), profil()));
  });
  it('tanpa login ditolak', async () => {
    await assertFails(get(ref(env.unauthenticatedContext().database(), 'users/guru2')));
  });
  it('guru tidak bisa menaikkan diri jadi admin atau mengubah role', async () => {
    await assertFails(set(ref(guru('g1'), 'admins/g1'), true));
    await assertFails(set(ref(guru('g1'), 'users/g1'), { ...profil(), role: 'admin' }));
  });
  it('guru tidak bisa menonaktifkan/mengaktifkan akun lewat profilnya sendiri', async () => {
    await assertFails(set(ref(guru('g1'), 'users/g1'), { ...profil(), disabled: true }));
  });
  it('nama terlalu panjang ditolak', async () => {
    await assertFails(set(ref(guru('g1'), 'users/g1'), profil('x'.repeat(61))));
  });
});

describe('verifikasi email pendaftar baru', () => {
  it('pendaftar email/sandi yang belum terverifikasi harus membuat profil bertanda perluVerifikasi', async () => {
    await assertFails(set(ref(guru('g1'), 'users/g1'), profil()));
    await assertSucceeds(set(ref(guru('g1'), 'users/g1'), { ...profil(), perluVerifikasi: true }));
  });
  it('akun dengan email terverifikasi (mis. Google) membuat profil tanpa tanda', async () => {
    await assertSucceeds(set(ref(guruTerverifikasi('g2'), 'users/g2'), profil()));
  });
  it('tanda hanya boleh bernilai true', async () => {
    await assertFails(set(ref(guru('g1'), 'users/g1'), { ...profil(), perluVerifikasi: false }));
    await assertFails(set(ref(guru('g1'), 'users/g1'), { ...profil(), perluVerifikasi: 'ya' }));
  });
  it('pemilik tidak bisa menghapus atau menambahkan tanda pada profil yang sudah ada', async () => {
    await env.withSecurityRulesDisabled(async ctx => {
      await set(ref(ctx.database(), 'users/g1'), { ...profil(), perluVerifikasi: true });
      await set(ref(ctx.database(), 'users/g3'), profil('Lama'));
    });
    await assertFails(set(ref(guru('g1'), 'users/g1'), profil()));                                    // menghapus tanda
    await assertFails(update(ref(guru('g1'), 'users/g1'), { perluVerifikasi: null }));
    await assertFails(update(ref(guru('g3'), 'users/g3'), { perluVerifikasi: true }));                 // menambah tanda
    await assertSucceeds(update(ref(guru('g1'), 'users/g1'), { nama: 'Bu Sari Baru' }));               // ubah nama tetap bisa
    await assertSucceeds(update(ref(guru('g3'), 'users/g3'), { nama: 'Lama Baru' }));
  });
  it('akun lama dan akun buatan admin tanpa tanda tetap bisa memperbarui profilnya', async () => {
    await assertSucceeds(update(ref(guru('guru2'), 'users/guru2'), { nama: 'Pak Budi Baru' }));
    await assertSucceeds(set(ref(guru('admin1'), 'users/baru1'), { ...profil('Dibuat Admin'), username: 'bu_sari' }));   // admin tidak terkena
  });
});

describe('admin', () => {
  it('admin membaca daftar pengguna dan menonaktifkan akun', async () => {
    await assertSucceeds(get(ref(guru('admin1'), 'users')));
    await assertSucceeds(update(ref(guru('admin1'), 'users/guru2'), { disabled: true }));
  });
  it('akun nonaktif tidak bisa menulis lagi', async () => {
    await env.withSecurityRulesDisabled(ctx => update(ref(ctx.database(), 'users/guru2'), { disabled: true }));
    await assertFails(update(ref(guru('guru2'), 'users/guru2'), { nama: 'Baru' }));
    await assertFails(update(ref(guru('guru2'), 'users/guru2'), { disabled: false }));
  });
  it('admin bisa membaca status admin sendiri, guru biasa tidak bisa membaca admin lain', async () => {
    await assertSucceeds(get(ref(guru('admin1'), 'admins/admin1')));
    await assertFails(get(ref(guru('g1'), 'admins/admin1')));
  });
});

describe('username', () => {
  const entri = (uid = 'g9') => ({ uid, email: 'sari@x.id' });
  const profilU = (username = 'bu_sari') => ({ ...profil(), username });
  const baca = (db, u) => get(ref(db, `usernames/${u}`));
  beforeEach(() => env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'usernames/budi'), { uid: 'guru2', email: 'budi@x.id' })));

  it('siapa pun, termasuk yang belum login, bisa mencari email satu username', async () => {
    await assertSucceeds(baca(env.unauthenticatedContext().database(), 'budi'));
    await assertSucceeds(baca(anon('p1'), 'budi'));
  });
  it('daftar semua username tidak bisa dibaca', async () => {
    await assertFails(get(ref(env.unauthenticatedContext().database(), 'usernames')));
    await assertFails(get(ref(guru('g1'), 'usernames')));
    await assertFails(get(ref(guru('admin1'), 'usernames')));
  });
  it('admin menambah username dan profil lengkap dalam satu update', async () => {
    await assertSucceeds(update(ref(guru('admin1')), { 'users/g9': profilU(), 'usernames/bu_sari': entri() }));
  });
  it('guru biasa dan peserta anonim tidak bisa menambah username', async () => {
    await assertFails(set(ref(guru('g1'), 'usernames/baru'), entri('g1')));
    await assertFails(set(ref(anon('p1'), 'usernames/baru'), entri('p1')));
    await assertFails(set(ref(env.unauthenticatedContext().database(), 'usernames/baru'), entri()));
  });
  it('username yang sudah ada tidak bisa ditimpa, bahkan oleh admin', async () => {
    await assertFails(set(ref(guru('admin1'), 'usernames/budi'), entri('g9')));
  });
  it('admin boleh menghapus username', async () => {
    await assertSucceeds(set(ref(guru('admin1'), 'usernames/budi'), null));
    await assertFails(set(ref(guru('g1'), 'usernames/budi'), null));
  });
  it('bentuk username dan isinya divalidasi', async () => {
    for (const buruk of ['AB', 'ab', 'Budi', 'a b c', 'x'.repeat(21), 'bu@di']) {
      await assertFails(set(ref(guru('admin1'), `usernames/${buruk}`), entri()));
    }
    await assertFails(set(ref(guru('admin1'), 'usernames/baru'), { uid: 'g9' }));
    await assertFails(set(ref(guru('admin1'), 'usernames/baru'), { ...entri(), lain: 1 }));
    await assertFails(set(ref(guru('admin1'), 'usernames/baru'), { uid: 'g9', email: 'x'.repeat(121) }));
  });
  it('guru tidak bisa memberi atau mengganti username di profilnya sendiri', async () => {
    await assertFails(set(ref(guru('g1'), 'users/g1'), profilU('budi')));
    await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'users/g2'), profilU('asli')));
    await assertFails(update(ref(guru('g2'), 'users/g2'), { username: 'lain' }));
    await assertFails(update(ref(guru('g2'), 'users/g2'), { username: null }));
  });
  it('guru tetap bisa mengubah namanya sendiri tanpa menyentuh username', async () => {
    await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'users/g2'), profilU('asli')));
    await assertSucceeds(update(ref(guru('g2'), 'users/g2'), { nama: 'Nama Baru' }));
  });
  it('username di profil harus berbentuk valid', async () => {
    await assertFails(set(ref(guru('admin1'), 'users/g9'), profilU('Salah Bentuk')));
  });

  describe('profil opsional: sekolah dan daerah', () => {
    it('guru mengisi, mengubah, dan menghapus sekolah dan daerah miliknya', async () => {
      await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'users/g2'), profilU('asli')));
      const d = guru('g2');
      await assertSucceeds(update(ref(d, 'users/g2'), { sekolah: 'SMPN 1 Contoh', daerah: 'Bandung' }));
      await assertSucceeds(update(ref(d, 'users/g2'), { sekolah: 'SMPN 2', nama: 'Bu Baru' }));
      await assertSucceeds(update(ref(d, 'users/g2'), { sekolah: null, daerah: null }));
    });
    it('menolak isian kosong atau terlalu panjang, dan bukan teks', async () => {
      await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'users/g2'), profilU('asli')));
      const d = guru('g2');
      await assertFails(update(ref(d, 'users/g2'), { sekolah: '' }));
      await assertFails(update(ref(d, 'users/g2'), { sekolah: 'x'.repeat(81) }));
      await assertFails(update(ref(d, 'users/g2'), { daerah: '' }));
      await assertFails(update(ref(d, 'users/g2'), { daerah: 'x'.repeat(61) }));
      await assertFails(update(ref(d, 'users/g2'), { sekolah: 5 }));
      await assertSucceeds(update(ref(d, 'users/g2'), { sekolah: 'x'.repeat(80), daerah: 'y'.repeat(60) }));
    });
    it('guru lain dan peserta anonim tidak bisa mengubahnya', async () => {
      await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'users/g2'), profilU('asli')));
      await assertFails(update(ref(guru('g1'), 'users/g2'), { sekolah: 'Curang' }));
      await assertFails(update(ref(env.authenticatedContext('p1', { firebase: { sign_in_provider: 'anonymous' } }).database(), 'users/g2'), { sekolah: 'Curang' }));
    });
  });

  describe('fotoProfil (foto kecil guru)', () => {
    const FOTO = 'data:image/jpeg;base64,' + 'A'.repeat(8000);
    const adm = () => env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'admins/admin1'), true));
    it('guru menyimpan, membaca, dan menghapus fotonya sendiri', async () => {
      const d = guru('g1');
      await assertSucceeds(set(ref(d, 'fotoProfil/g1'), FOTO));
      await assertSucceeds(get(ref(d, 'fotoProfil/g1')));
      await assertSucceeds(set(ref(d, 'fotoProfil/g1'), null));
    });
    it('guru lain, peserta anonim, dan tamu tidak bisa membaca atau menulis foto orang lain', async () => {
      await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'fotoProfil/g1'), FOTO));
      for (const d of [guru('g2'), env.authenticatedContext('p1', { firebase: { sign_in_provider: 'anonymous' } }).database(), env.unauthenticatedContext().database()]) {
        await assertFails(get(ref(d, 'fotoProfil/g1')));
        await assertFails(set(ref(d, 'fotoProfil/g1'), FOTO));
        await assertFails(set(ref(d, 'fotoProfil/g1'), null));
      }
    });
    it('admin boleh membaca per akun, tetapi tidak bisa memuat semuanya sekaligus atau menulis', async () => {
      await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'fotoProfil/g1'), FOTO));
      await adm();
      await assertSucceeds(get(ref(guru('admin1'), 'fotoProfil/g1')));
      await assertFails(get(ref(guru('admin1'), 'fotoProfil')));
      await assertFails(set(ref(guru('admin1'), 'fotoProfil/g1'), FOTO));
    });
    it('menolak yang bukan JPEG data URL, terlalu besar, atau berisi karakter di luar base64', async () => {
      const d = guru('g1');
      await assertFails(set(ref(d, 'fotoProfil/g1'), 'data:image/png;base64,AAAA'));
      await assertFails(set(ref(d, 'fotoProfil/g1'), 'https://x.id/a.jpg'));
      await assertFails(set(ref(d, 'fotoProfil/g1'), 'data:image/jpeg;base64,' + 'A'.repeat(16000)));
      await assertFails(set(ref(d, 'fotoProfil/g1'), 'data:image/jpeg;base64,"><script>'));
      await assertFails(set(ref(d, 'fotoProfil/g1'), { a: 1 }));
      await assertSucceeds(set(ref(d, 'fotoProfil/g1'), 'data:image/jpeg;base64,' + 'A'.repeat(15000)));
    });
    it('nomor versi foto (fotoV): angka positif, ditulis bersama foto dalam satu update, dan hanya oleh pemiliknya', async () => {
      await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'users/g1'), profil()));
      const d = guru('g1');
      await assertSucceeds(update(ref(d), { 'fotoProfil/g1': FOTO, 'users/g1/fotoV': 1790000000000 }));
      await assertSucceeds(update(ref(d), { 'fotoProfil/g1': null, 'users/g1/fotoV': null }));
      await assertSucceeds(set(ref(d, 'users/g1/fotoV'), 1790000000001));           // akun lama diberi nomor versi
      for (const x of ['abc', 0, -5, true, { a: 1 }]) await assertFails(set(ref(d, 'users/g1/fotoV'), x));
      await assertFails(set(ref(guru('g2'), 'users/g1/fotoV'), 1790000000002));        // guru lain
      await assertFails(set(ref(anon('p1'), 'users/g1/fotoV'), 1790000000002));        // peserta anonim
    });
    it('akun yang dinonaktifkan tidak bisa mengubah fotonya', async () => {
      await env.withSecurityRulesDisabled(ctx => set(ref(ctx.database(), 'users/offf'), { ...profil('Off'), disabled: true }));
      await assertFails(set(ref(guru('offf'), 'fotoProfil/offf'), FOTO));
      await assertSucceeds(set(ref(guru('g1'), 'fotoProfil/g1'), FOTO));   // pembanding: akun aktif bisa
    });
  });
});
