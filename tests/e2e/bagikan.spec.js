import { test, expect } from '@playwright/test';
import { daftarGuru } from './helpers.js';

// Tombol "Bagikan ke WhatsApp" membuka wa.me dengan pesan ajakan dan alamat situs ini.
async function periksaTombol(page) {
  const tombol = page.locator('.dukungan-foot a.wa');
  await expect(tombol).toBeVisible();
  const href = await tombol.getAttribute('href');
  const u = new URL(href);
  expect(u.origin).toBe('https://wa.me');
  const teks = u.searchParams.get('text');
  expect(teks).toContain('Coba juga yuk');
  expect(teks).toContain(new URL(page.url()).origin + '/');
  expect(teks).toContain(new URL(page.url()).origin + '/panduan');   // tautan panduan ikut terkirim
  await expect(tombol).toHaveAttribute('target', '_blank');
}

test('halaman PIN peserta (sebelum login) tidak memuat tombol bagikan maupun donasi', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#pin')).toBeVisible();
  await expect(page.locator('.dukungan-foot')).toHaveCount(0);
  await page.goto('/login');
  await expect(page.locator('#f')).toBeVisible();
  await expect(page.locator('.dukungan-foot')).toHaveCount(0);
});

test('dasbor guru punya tombol bagikan ke WhatsApp', async ({ page }) => {
  await daftarGuru(page);
  await periksaTombol(page);
});

test('footer dukungan berupa satu baris teks tipis di layar lebar, tetap muat di HP', async ({ page }) => {
  await daftarGuru(page);
  const foot = page.locator('.dukungan-foot'), wa = foot.locator('a.wa'), dukung = foot.locator('.dukung');
  await expect(dukung).toContainText('Dukung Kuiskan');
  await page.setViewportSize({ width: 1100, height: 800 });
  const a = await wa.boundingBox(), b = await dukung.boundingBox();
  expect(a.x + a.width).toBeLessThan(b.x);                 // satu baris: WA lalu Dukung
  expect(Math.abs(a.y - b.y)).toBeLessThan(4);
  expect((await foot.boundingBox()).height).toBeLessThan(50);   // tipis, bukan kotak besar
  await expect(foot.locator('.btn')).toHaveCount(0);       // tanpa tombol besar
  await page.setViewportSize({ width: 390, height: 800 });
  const f = await foot.boundingBox();
  expect(f.width).toBeLessThanOrEqual(390);
  expect(f.height).toBeLessThan(90);
});

test('menu Riwayat juga memuat kotak dukungan', async ({ page }) => {
  await daftarGuru(page);
  await page.click('header a[href="/riwayat"]');
  await expect(page.locator('.dukungan-foot a.wa')).toBeVisible();
});

test('tombol Dukung membuka jendela QRIS dengan gambar, tombol unduh, dan bisa ditutup', async ({ page }) => {
  await daftarGuru(page);
  await page.click('header .donasi-top');
  const d = page.locator('#dukungDlg');
  await expect(d).toBeVisible();
  await expect(d.locator('h2')).toContainText('Dukung Kuiskan');
  const gambar = d.locator('#dukungQris');
  await expect(gambar).toBeVisible();
  await expect.poll(() => gambar.evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
  await expect(d.locator('#dukungUnduh')).toHaveAttribute('download', /.+/);
  await expect(d).toContainText('Scan dengan e-wallet atau m-banking');
  expect(await page.evaluate(() => document.querySelector('a[href*="trakteer"]'))).toBeNull();   // Trakteer sudah tidak dipakai
  await page.keyboard.press('Escape');
  await expect(d).toHaveCount(0);
  await page.click('.dukungan-foot .dukung');                  // tombol di footer membuka jendela yang sama
  await expect(page.locator('#dukungDlg')).toBeVisible();
  await page.click('#dukungTutup');
  await expect(page.locator('#dukungDlg')).toHaveCount(0);
  await page.setViewportSize({ width: 360, height: 640 });     // muat di layar HP kecil
  await page.click('header .donasi-top');
  const kotak = await page.locator('#dukungDlg').boundingBox();
  expect(kotak.x).toBeGreaterThanOrEqual(0);
  expect(kotak.x + kotak.width).toBeLessThanOrEqual(360);
});
