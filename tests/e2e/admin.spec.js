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
  await expect(page.locator('#daftar')).toContainText(user);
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
  await page.locator('tr', { hasText: user }).getByRole('button', { name: 'Nonaktifkan' }).click();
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
  await expect(baris.locator('td[data-k=kuis]')).toHaveText('1');
  await expect(baris.locator('td[data-k=polling]')).toHaveText('1');
  await expect(baris.locator('td[data-k=roda]')).toHaveText('0');
});
