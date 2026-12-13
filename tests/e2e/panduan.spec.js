import { test, expect } from '@playwright/test';
import { daftarGuru } from './helpers.js';
import { readdirSync } from 'node:fs';

const BAGIAN = ['mendaftar', 'kuis', 'main', 'polling', 'roda', 'roda-langsung', 'kelompok', 'tanya', 'timer', 'peserta'];
const BERKAS = readdirSync('public/img/panduan').filter(f => f.endsWith('.webp'));

test('panduan terbuka tanpa login dan tidak dialihkan ke halaman masuk', async ({ page }) => {
  await page.goto('/panduan');
  await expect(page).toHaveURL(/\/panduan$/);
  await expect(page.locator('h1')).toHaveText('Panduan pemakaian Kuiskan');
  for (const id of BAGIAN) await expect(page.locator(`section#${id} h2`)).toBeAttached();
  await expect(page.locator('#pdMasuk')).toHaveText('Masuk');
});

test('semua gambar panduan termuat dan tiap gambar punya teks alternatif', async ({ page }) => {
  await page.goto('/panduan');
  const img = page.locator('.panduan img');
  await expect(img).toHaveCount(BERKAS.length);    // tiap berkas dipakai, tidak ada yang yatim (menunggu halaman dirender)
  // gambar bermalas-muat: gulir ke tiap gambar supaya benar-benar diminta
  for (let i = 0; i < await img.count(); i++) await img.nth(i).scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluateAll(l => l.filter(x => !x.complete || x.naturalWidth === 0).length)).toBe(0);
  expect(await img.evaluateAll(l => l.filter(x => !x.alt.trim()).length)).toBe(0);
  // ukuran berkas sesuai atribut width/height (mencegah layar melompat saat gambar termuat)
  expect(await img.evaluateAll(l => l.filter(x => x.naturalWidth !== Number(x.getAttribute('width')) || x.naturalHeight !== Number(x.getAttribute('height'))).map(x => x.src))).toEqual([]);
});

test('daftar isi menggulir ke bagian tanpa memuat ulang, dan alamat dengan # langsung ke bagian itu', async ({ page }) => {
  await page.goto('/panduan');
  await page.click('.daftar-isi a[href="#polling"]');
  await expect(page).toHaveURL(/\/panduan#polling$/);
  await expect(page.locator('section#polling h2')).toBeInViewport();
  await page.goto('/panduan#roda');
  await expect(page.locator('section#roda h2')).toBeInViewport();
});

test('bagian roda putar menjelaskan contoh pemakaiannya', async ({ page }) => {
  await page.goto('/panduan#roda');
  const bag = page.locator('section#roda');
  await expect(bag).toContainText('memilih secara acak dan adil');
  for (const t of ['Memilih siswa', 'Membagi tugas', 'Menentukan urutan', 'Memilih topik', 'Undian hadiah kecil', 'Pemecah suasana']) await expect(bag.locator('li b', { hasText: t })).toBeVisible();
});

test('panduan terhubung dari halaman PIN, halaman masuk, dan menu dasbor', async ({ page }) => {
  await page.goto('/');
  await page.click('a[href="/panduan"]');
  await expect(page.locator('h1')).toHaveText('Panduan pemakaian Kuiskan');
  await page.goto('/login');
  await page.click('a[href="/panduan"]');
  await expect(page).toHaveURL(/\/panduan$/);
  await daftarGuru(page);
  await page.click('header a[href="/panduan"]');
  await expect(page).toHaveURL(/\/panduan$/);
  await expect(page.locator('#pdMasuk')).toHaveText('Dasbor');   // sudah login: tautan ke dasbor, bukan ke halaman masuk
  await page.click('#pdMasuk');
  await expect(page).toHaveURL(/\/dasbor$/);
});

test('panduan nyaman dibaca di HP: tanpa gulir samping', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/panduan');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
