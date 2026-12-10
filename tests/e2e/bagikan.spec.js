import { test, expect } from '@playwright/test';
import { daftarGuru } from './helpers.js';

// Tombol "Bagikan ke WhatsApp" membuka wa.me dengan pesan ajakan dan alamat situs ini.
async function periksaTombol(page) {
  const tombol = page.locator('.dukungan-box a.wa');
  await expect(tombol).toBeVisible();
  const href = await tombol.getAttribute('href');
  const u = new URL(href);
  expect(u.origin).toBe('https://wa.me');
  const teks = u.searchParams.get('text');
  expect(teks).toContain('Coba juga yuk');
  expect(teks).toContain(new URL(page.url()).origin + '/');
  await expect(tombol).toHaveAttribute('target', '_blank');
}

test('halaman PIN peserta (sebelum login) tidak memuat tombol bagikan maupun donasi', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#pin')).toBeVisible();
  await expect(page.locator('.dukungan-box')).toHaveCount(0);
  await page.goto('/login');
  await expect(page.locator('#f')).toBeVisible();
  await expect(page.locator('.dukungan-box')).toHaveCount(0);
});

test('dasbor guru punya tombol bagikan ke WhatsApp', async ({ page }) => {
  await daftarGuru(page);
  await periksaTombol(page);
});

test('di layar lebar tombol bagikan dan dukung berdampingan kiri-kanan; di HP bertumpuk', async ({ page }) => {
  await daftarGuru(page);
  const wa = page.locator('.dukungan-box a.wa'), dukung = page.locator('.dukungan-box a.sun');
  await page.setViewportSize({ width: 1100, height: 800 });
  let a = await wa.boundingBox(), b = await dukung.boundingBox();
  expect(a.x + a.width).toBeLessThan(b.x);                 // WA di kiri, Dukung di kanan
  expect(Math.abs(a.y - b.y)).toBeLessThan(20);            // sejajar
  await page.setViewportSize({ width: 390, height: 800 });
  a = await wa.boundingBox(); b = await dukung.boundingBox();
  expect(b.y).toBeGreaterThan(a.y + a.height);             // bertumpuk
});

test('menu Riwayat juga memuat kotak dukungan', async ({ page }) => {
  await daftarGuru(page);
  await page.click('header a[href="/riwayat"]');
  await expect(page.locator('.dukungan-box a.wa')).toBeVisible();
});
