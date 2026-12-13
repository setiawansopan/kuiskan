import { test, expect } from '@playwright/test';
import { daftarGuru } from './helpers.js';

test('stopwatch: mulai, jeda, lanjut, catat waktu, salin, reset; tanpa alarm', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.clock.install();
  await daftarGuru(page);
  await page.click('.tab[data-t=timer]');
  await expect(page.locator('#mulaiStopwatch')).toBeVisible();
  await page.click('#mulaiStopwatch');
  await page.waitForURL('**/stopwatch');
  // jam dihentikan: waktu hanya maju lewat runFor, supaya persepuluh detik bisa diperiksa tepat
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);

  // belum berjalan: nol, tombol catat dan reset belum aktif
  await expect(page.locator('#angka')).toHaveText('00:00.0');
  await expect(page.locator('#mulai')).toHaveText('Mulai');
  await expect(page.locator('#catat')).toBeDisabled();
  await expect(page.locator('#atur')).toBeDisabled();
  await expect(page.locator('nav')).toHaveCount(0);                    // layar bersih seperti timer

  await page.click('#mulai');
  await expect(page.locator('#mulai')).toHaveText('Jeda');
  await page.clock.runFor(23_400);
  await expect(page.locator('#angka')).toHaveText('00:23.4');          // menghitung maju
  await page.click('#catat');                                          // catat tanpa menghentikan
  await expect(page.locator('#mulai')).toHaveText('Jeda');
  await page.clock.runFor(10_000);
  await expect(page.locator('#angka')).toHaveText('00:33.4');

  await page.click('#mulai');                                          // jeda
  await expect(page.locator('#mulai')).toHaveText('Lanjutkan');
  await page.clock.runFor(30_000);
  await expect(page.locator('#angka')).toHaveText('00:33.4');          // berhenti selama jeda
  await page.click('#catat');                                          // mencatat saat jeda juga boleh
  await page.click('#mulai');                                          // lanjut
  await page.clock.runFor(1_600);
  await expect(page.locator('#angka')).toHaveText('00:35.0');

  // catatan: terbaru di atas, ada total dan selisih
  const baris = page.locator('#daftar li');
  await expect(baris).toHaveCount(2);
  await expect(baris.nth(0)).toContainText('00:33.4');
  await expect(baris.nth(0)).toContainText('+00:10.0');
  await expect(baris.nth(1)).toContainText('00:23.4');
  await expect(baris.nth(1)).toContainText('+00:23.4');
  await page.click('#salin');
  await expect(page.locator('#salin')).toHaveText('Tersalin ✓');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Catatan waktu\n1. 00:23.4 (+00:23.4)\n2. 00:33.4 (+00:10.0)');

  // tidak ada alarm: waktu lama berjalan tanpa layar "habis"
  await page.clock.runFor(2 * 3600_000);
  await expect(page.locator('#angka')).toHaveText('2:00:35.0');
  await expect(page.locator('#layar')).not.toHaveClass(/tm-habis/);

  // reset: kembali nol dan catatan kosong
  await page.click('#atur');
  await expect(page.locator('#angka')).toHaveText('00:00.0');
  await expect(page.locator('#mulai')).toHaveText('Mulai');
  await expect(page.locator('#catatanBox')).toBeHidden();
  await expect(page.locator('#catat')).toBeDisabled();

  // keluar: kembali ke tab Timer
  await page.click('#keluar');
  await page.waitForURL('**/dasbor');
  await expect(page.locator('.tab[data-t=timer]')).toHaveAttribute('aria-selected', 'true');
});

test('stopwatch: muat di layar HP tanpa gulir samping dan tombol bisa dipakai', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.clock.install();
  await daftarGuru(page);
  await page.goto('/stopwatch');
  await page.click('#mulai');
  for (let i = 0; i < 6; i++) { await page.clock.runFor(4_000); await page.click('#catat'); }
  await expect(page.locator('#daftar li')).toHaveCount(6);
  const lebih = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(lebih).toBeLessThanOrEqual(0);
  for (const id of ['#mulai', '#catat', '#atur', '#keluar']) await expect(page.locator(id)).toBeVisible();
});
