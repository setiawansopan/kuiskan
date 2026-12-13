import { test, expect } from '@playwright/test';
import { daftarGuru } from './helpers.js';

test('sambutan muncul pada login pertama dan membuka panduan; login berikutnya tidak menampilkannya', async ({ page, browser }) => {
  const email = await daftarGuru(page, 'Bu Baru', { sambutan: true });
  const dlg = page.locator('#selamatDlg');
  await expect(dlg).toBeVisible();
  await expect(dlg).toContainText('Selamat datang, Bu Baru');
  await expect(page.locator('#selamatTidak')).toHaveText('Tidak, terima kasih');

  await page.click('#selamatPanduan');
  await page.waitForURL('**/panduan');
  await expect(page.locator('h1')).toHaveText('Panduan pemakaian Kuiskan');

  // login kedua di sesi browser baru: sambutan tidak muncul lagi
  const ctx = await browser.newContext();
  const g = await ctx.newPage();
  await g.goto('/login');
  await g.fill('#email', email);
  await g.fill('#pw', 'rahasia1');
  await g.click('form#f button[type=submit]');
  await g.waitForURL('**/dasbor');
  await g.waitForTimeout(1500);
  await expect(g.locator('#selamatDlg')).toHaveCount(0);
  await ctx.close();
});

test('sambutan ditutup dengan Tidak, terima kasih dan tidak muncul lagi setelah muat ulang', async ({ page }) => {
  await daftarGuru(page, 'Pak Baru', { sambutan: true });
  await expect(page.locator('#selamatDlg')).toBeVisible();
  await page.click('#selamatTidak');
  await expect(page.locator('#selamatDlg')).toHaveCount(0);
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(page.locator('#selamatDlg')).toHaveCount(0);
});

test('sambutan tidak muncul lagi saat kembali ke dasbor dalam sesi yang sama', async ({ page }) => {
  await daftarGuru(page, 'Bu Kembali', { sambutan: true });
  await expect(page.locator('#selamatDlg')).toBeVisible();
  await page.click('#selamatTidak');
  await page.click('nav a[href="/panduan"]');
  await page.waitForURL('**/panduan');
  await page.click('a[href="/dasbor"]');
  await page.waitForURL('**/dasbor');
  await page.waitForTimeout(1500);
  await expect(page.locator('#selamatDlg')).toHaveCount(0);
});
