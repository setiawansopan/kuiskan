import { test, expect } from '@playwright/test';
import { daftarGuru, tulisDb, bacaDb, unik } from './helpers.js';

// Menjadikan guru yang baru didaftarkan sebagai admin lewat REST emulator (seperti menyunting lewat Console).
async function jadikanAdmin(page, nama) {
  const users = await bacaDb('users');
  const uid = Object.keys(users).find(k => users[k].nama === nama);
  await tulisDb(`admins/${uid}`, true);
  await page.goto('/admin');
}

test('admin menambah guru, guru masuk dengan username atau email', async ({ page, browser }) => {
  const nama = `Admin ${unik()}`;
  await daftarGuru(page, nama);
  await jadikanAdmin(page, nama);
  const user = `bu_sari${unik()}`.slice(0, 20), email = `sari${unik()}@uji.id`;
  await expect(page.locator('#dlg')).toBeHidden();           // formulir ada di modal, tertutup secara bawaan
  await page.click('#buka');
  await expect(page.locator('#dlg')).toBeVisible();
  await page.fill('#tNama', 'Bu Sari');
  await page.fill('#tUser', user.toUpperCase());           // huruf besar dinormalkan
  await page.fill('#tEmail', email);
  await page.fill('#tPw', 'sandi-awal1');
  await page.click('#tambah button[type=submit]');
  await expect(page.locator('#info')).toContainText('Bu Sari');
  await expect(page.locator('#dlg')).toBeHidden();           // modal menutup setelah berhasil
  await expect(page.locator('#daftar')).toContainText('Bu Sari');
  await page.locator('tr', { hasText: 'Bu Sari' }).locator('summary').click();
  await page.locator('tr', { hasText: 'Bu Sari' }).locator('[data-detail]').click();   // username tidak lagi di tabel, tampil di Detail
  await expect(page.locator('#dlgDetail')).toContainText(user);
  await page.click('#detSelesai');
  await expect(page.locator('#daftar')).toContainText(email);
  // admin tetap masuk setelah membuat akun
  await expect(page.locator('#buka')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/admin');

  // username yang sama ditolak; modal tetap terbuka dengan pesan galat
  await page.click('#buka');
  await expect(page.locator('#tNama')).toHaveValue('');      // formulir bersih tiap dibuka
  await page.fill('#tNama', 'Lain'); await page.fill('#tUser', user);
  await page.fill('#tEmail', `lain${unik()}@uji.id`); await page.fill('#tPw', 'sandi-awal1');
  await page.click('#tambah button[type=submit]');
  await expect(page.locator('#tEr')).toContainText('sudah dipakai');
  await expect(page.locator('#dlg')).toBeVisible();
  await page.keyboard.press('Escape');                       // Esc menutup modal
  await expect(page.locator('#dlg')).toBeHidden();

  // guru baru masuk dengan username
  const ctx = await browser.newContext(); const g = await ctx.newPage();
  await g.goto('/login');
  await g.fill('#email', user); await g.fill('#pw', 'sandi-awal1');
  await g.click('form#f button[type=submit]');
  await g.waitForURL('**/dasbor');
  await expect(g.locator('header')).toContainText('Bu Sari');
  await g.click('#selamatTidak');            // login pertama: sambutan menutupi header
  await expect(g.locator('#selamatDlg')).toBeHidden();
  await g.click('#out');
  await g.waitForURL('**/login');            // tunggu keluar selesai sebelum membuka login lagi
  // ... dan dengan email
  await g.goto('/login');
  await g.fill('#email', email); await g.fill('#pw', 'sandi-awal1');
  await g.click('form#f button[type=submit]');
  await g.waitForURL('**/dasbor');
  await g.click('#out');
  await g.waitForURL('**/login');            // tunggu keluar selesai sebelum membuka login lagi
  // sandi salah dan username tak dikenal sama-sama ditolak dengan pesan yang sama
  for (const [id, pw] of [[user, 'salah123'], ['tidak.ada', 'sandi-awal1']]) {
    await g.goto('/login');
    await g.fill('#email', id); await g.fill('#pw', pw);
    await g.click('form#f button[type=submit]');
    await expect(g.locator('#er')).toContainText('salah');
  }
  await ctx.close();

  // akun yang dinonaktifkan admin tidak bisa masuk
  await page.locator('tr', { hasText: email }).getByText('Kelola').click();
  await page.locator('tr', { hasText: email }).getByRole('menuitem', { name: 'Nonaktifkan' }).click();
  const ctx2 = await browser.newContext(); const h = await ctx2.newPage();
  await h.goto('/login');
  await h.fill('#email', user); await h.fill('#pw', 'sandi-awal1');
  await h.click('form#f button[type=submit]');
  await expect(h.locator('.err').first()).toContainText('dinonaktifkan');
  await ctx2.close();
});

test('tabel pengguna menampilkan jumlah kuis, polling, dan roda tiap pengguna', async ({ page }) => {
  const nama = `Admin ${unik()}`;
  await daftarGuru(page, nama);
  await page.click('#baru');
  await page.waitForURL('**/kuis/*/edit');
  await page.goto('/dasbor');
  await expect(page.locator('[data-a="main"]').first()).toBeVisible();
  await page.click('[role=tab]:has-text("Polling")');
  await page.click('#baruPoll');
  await page.waitForURL('**/polling/*/edit');
  await page.goto('/dasbor');
  await page.click('[role=tab]:has-text("Polling")');
  await expect(page.locator('[data-p="main"]').first()).toBeVisible();   // dasbor sudah memuat semua daftar

  await jadikanAdmin(page, nama);
  const baris = page.locator('tr', { hasText: nama });
  await expect(page.locator('#daftar thead')).not.toContainText('Username');   // kolom Username, Kuis, Polling, Roda sudah tidak ada di tabel
  for (const k of ['Kuis', 'Polling', 'Roda']) await expect(page.locator('#daftar thead th', { hasText: new RegExp(`^${k}$`) })).toHaveCount(0);
  await baris.locator('summary').click();
  await baris.locator('[data-detail]').click();   // jumlah kuis, polling, dan roda kini dilihat lewat Detail
  const dlg = page.locator('#dlgDetail');
  await expect(dlg.locator('dt', { hasText: 'Kuis dibuat' }).locator('+ dd')).toHaveText('1');
  await expect(dlg.locator('dt', { hasText: 'Polling dibuat' }).locator('+ dd')).toHaveText('1');
  await expect(dlg.locator('dt', { hasText: 'Daftar roda dibuat' }).locator('+ dd')).toHaveText('0');
});

test('aksi pengguna ada di menu Kelola yang tidak terpotong tabel', async ({ page }) => {
  const nama = `Admin ${unik()}`;
  await daftarGuru(page, nama);
  await jadikanAdmin(page, nama);
  const baris = page.locator('tr', { hasText: nama });
  await expect(baris.getByRole('button', { name: 'Nonaktifkan' })).toHaveCount(0);   // tidak lagi deret tombol di baris
  await baris.getByText('Kelola').click();
  const reset = baris.getByRole('menuitem', { name: 'Reset sandi' }), off = baris.getByRole('menuitem', { name: 'Nonaktifkan' });
  await expect(reset).toBeVisible();
  await expect(off).toBeVisible();
  // butir menu benar-benar bisa diklik (tidak tertutup/terpotong tabel)
  const kotak = await off.boundingBox();
  const atas = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return !!(e && e.closest('.menu-butir')); }, [kotak.x + kotak.width / 2, kotak.y + kotak.height / 2]);
  expect(atas).toBe(true);
  await page.keyboard.press('Escape');
  await expect(reset).toBeHidden();
  await baris.getByText('Kelola').click();
  await page.locator('h1').click();                       // klik di luar menutup
  await expect(reset).toBeHidden();
  await baris.getByText('Kelola').click();
  await reset.click();                                    // memilih butir menutup menu
  await expect(page.locator('#info')).toContainText('Tautan atur ulang');
  await expect(reset).toBeHidden();
});

test('login guru dihitung per sesi browser dan tabel bisa diurutkan dari yang paling aktif', async ({ page, browser }) => {
  const nama = `Admin ${unik()}`;
  await daftarGuru(page, nama);
  const users = await bacaDb('users');
  const uid = Object.keys(users).find(k => users[k].nama === nama);
  // daftar = login pertama (sesi browser ini); muat ulang tidak menambah
  await expect.poll(async () => (await bacaDb(`stat/${uid}/login`))).toBe(1);
  await page.reload();
  await expect(page.locator('header')).toContainText(nama);
  expect(await bacaDb(`stat/${uid}/login`)).toBe(1);
  expect(typeof (await bacaDb(`stat/${uid}/terakhir`))).toBe('number');
  // guru kedua yang lebih sering login: data disiapkan lewat emulator
  const lain = `Guru Rajin ${unik()}`;
  const ctx = await browser.newContext(); const q = await ctx.newPage();
  await daftarGuru(q, lain);
  const semua = await bacaDb('users');
  const id2 = Object.keys(semua).find(k => semua[k].nama === lain);
  await tulisDb(`stat/${id2}/login`, 9);
  await ctx.close();
  await tulisDb(`admins/${uid}`, true);
  await page.goto('/admin');
  const nm = () => page.locator('#daftar tbody tr td:first-child').allTextContents();
  await page.selectOption('#urut', 'login');
  await expect.poll(async () => (await nm()).indexOf(lain) < (await nm()).indexOf(nama)).toBe(true);
  await expect(page.locator('tr', { hasText: lain }).locator('td[data-k=login]')).toHaveText('9');
  await expect(page.locator('tr', { hasText: nama }).locator('td[data-k=login]')).toHaveText('1');   // membuka halaman lain di sesi browser yang sama tidak menambah
});

test('admin membuka Detail pengguna: profil, status, dan angka aktivitas', async ({ page, browser }) => {
  const nama = `Admin ${unik()}`;
  await daftarGuru(page, nama);
  const lain = `Guru Detail ${unik()}`;
  const ctx = await browser.newContext(); const q = await ctx.newPage();
  await daftarGuru(q, lain);
  const semua = await bacaDb('users');
  const id2 = Object.keys(semua).find(k => semua[k].nama === lain);
  await tulisDb(`users/${id2}/sekolah`, 'SMAN 1 Yogyakarta');
  await tulisDb(`users/${id2}/daerah`, 'Yogyakarta');
  await tulisDb(`stat/${id2}/kuis`, 3);
  await tulisDb(`stat/${id2}/sesi`, 5);
  await ctx.close();
  await jadikanAdmin(page, nama);
  const baris = page.locator('tr', { hasText: lain });
  await baris.locator('summary').click();
  await expect(baris.locator('.menu-butir').first()).toHaveText('Detail');
  await baris.locator('[data-detail]').click();
  const dlg = page.locator('#dlgDetail');
  await expect(dlg).toBeVisible();
  await expect(dlg).toContainText(lain);
  await expect(dlg).toContainText('SMAN 1 Yogyakarta');
  await expect(dlg).toContainText('Yogyakarta');
  await expect(dlg.locator('dt', { hasText: 'Status' }).locator('+ dd')).toContainText('Aktif');
  await expect(dlg.locator('dt', { hasText: 'Kuis dibuat' }).locator('+ dd')).toHaveText('3');
  await expect(dlg.locator('dt', { hasText: 'Sesi dijalankan' }).locator('+ dd')).toHaveText('5');
  await expect(dlg.locator('dt', { hasText: 'Polling dibuat' }).locator('+ dd')).toHaveText('0');
  await expect(dlg).toContainText('tidak ditampilkan');
  await page.click('#detSelesai');
  await expect(dlg).toBeHidden();
  // Detail pengguna lain tidak bocor: buka lagi, isinya milik baris yang dipilih
  await page.locator('tr', { hasText: nama }).locator('summary').click();
  await page.locator('tr', { hasText: nama }).locator('[data-detail]').click();
  await expect(dlg).toContainText(nama);
  await expect(dlg).not.toContainText('SMAN 1 Yogyakarta');
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
});
