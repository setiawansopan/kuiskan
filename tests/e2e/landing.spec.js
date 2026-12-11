import { test, expect } from '@playwright/test';
import { daftarGuru } from './helpers.js';

test('halaman awal: kotak PIN, tombol Masuk, Panduan, dan bagian fitur', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('Belajar jadi seru');
  await expect(page.locator('#pin')).toBeVisible();
  await expect(page.locator('.ld-pil')).toContainText('Gratis untuk semuaaa');
  await expect(page.locator('#ldMasuk')).toHaveText('Masuk');
  await expect(page.locator('#ldMasuk')).toHaveAttribute('href', '/login');
  for (const id of ['fitur', 'cara']) await expect(page.locator(`section#${id}`)).toBeAttached();
  await expect(page.locator('.ld-faq details')).toHaveCount(5);
  await expect(page.locator('.dukungan-foot')).toHaveCount(0);       // tanpa tombol bagikan/donasi sebelum login

  // tautan menu menggulir ke bagiannya tanpa memuat ulang halaman
  await page.click('.ld-nav a[href="#fitur"]');
  await expect(page).toHaveURL(/\/#fitur$/);
  await expect(page.locator('#hFitur')).toBeInViewport();

  await page.click('#ldMasuk');
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/');
  await page.click('.ld-nav a[href="/panduan"]');
  await expect(page.locator('h1')).toHaveText('Panduan pemakaian Kuiskan');
});

test('kotak PIN: hanya angka, PIN kurang dari 6 angka ditolak, PIN benar menuju halaman peserta', async ({ page }) => {
  await page.goto('/');
  await page.fill('#pin', '12a3');
  await expect(page.locator('#pin')).toHaveValue('123');
  await page.click('#f button[type=submit]');
  await expect(page.locator('#er')).toHaveText('PIN harus 6 angka.');
  await page.fill('#pin', '999999');
  await page.click('#f button[type=submit]');
  await expect(page).toHaveURL(/\/join\/999999$/);
  await expect(page.locator('body')).toContainText('PIN tidak ditemukan');
});

test('di HP kotak PIN langsung terlihat tanpa menggulir dan tidak ada gulir samping', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  const k = await page.locator('#f').boundingBox();
  expect(k.y + k.height).toBeLessThanOrEqual(740);
  await expect(page.locator('#pin')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('guru yang sudah masuk melihat tombol Dasbor di halaman awal', async ({ page }) => {
  await daftarGuru(page);
  await page.goto('/');
  await expect(page.locator('#ldMasuk')).toHaveText('Dasbor');
  await page.click('#ldMasuk');
  await expect(page).toHaveURL(/\/dasbor$/);
});
