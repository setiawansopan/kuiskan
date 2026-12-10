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

test('halaman PIN peserta punya tombol bagikan ke WhatsApp', async ({ page }) => {
  await page.goto('/');
  await periksaTombol(page);
});

test('dasbor guru punya tombol bagikan ke WhatsApp', async ({ page }) => {
  await daftarGuru(page);
  await periksaTombol(page);
});
