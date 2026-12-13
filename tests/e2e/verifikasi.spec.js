import { test, expect } from '@playwright/test';
import { daftarTanpaAktivasi, aktifkanEmail, jumlahEmailAktivasi } from './helpers.js';

test('pendaftar baru harus mengaktifkan email lewat tautan sebelum bisa masuk', async ({ page }) => {
  const email = await daftarTanpaAktivasi(page, 'Bu Verifikasi');
  await expect(page.locator('#verifikasi')).toContainText(email);
  await expect(page.locator('#verifikasi')).toContainText('Spam');
  expect(new URL(page.url()).pathname).toBe('/login');            // belum dianggap login
  expect(await jumlahEmailAktivasi(email)).toBeGreaterThanOrEqual(1);

  // halaman guru tertutup selama belum aktif
  await page.goto('/dasbor');
  await page.waitForURL('**/login');
  await expect(page.locator('#verifikasi')).toBeVisible();        // masih menunggu, juga setelah memuat ulang

  // belum klik tautan: lanjut ditolak dengan pesan
  await page.click('#lanjut');
  await expect(page.locator('#er')).toContainText('belum diaktifkan');
  expect(new URL(page.url()).pathname).toBe('/login');

  // kirim ulang email aktivasi
  const sebelum = await jumlahEmailAktivasi(email);
  await page.click('#kirim');
  await expect(page.locator('#ok')).toContainText('dikirim ulang');
  expect(await jumlahEmailAktivasi(email)).toBe(sebelum + 1);

  // klik tautan aktivasi, lalu lanjut
  await aktifkanEmail(email);
  await page.click('#lanjut');
  await page.waitForURL('**/dasbor');
  await expect(page.locator('header')).toContainText('Bu Verifikasi');
  await page.click('#selamatTidak');         // login pertama: sambutan menutupi header

  // sesudah aktif, login berikutnya langsung masuk
  await page.click('#out');
  await page.waitForURL('**/login');
  await page.fill('#email', email); await page.fill('#pw', 'rahasia1');
  await page.click('form#f button[type=submit]');
  await page.waitForURL('**/dasbor');
});

test('akun belum aktif yang mencoba masuk kembali tetap diminta mengaktifkan email', async ({ page }) => {
  const email = await daftarTanpaAktivasi(page, 'Pak Belum');
  await page.click('#kembali');                                    // keluar, kembali ke formulir masuk
  await expect(page.locator('#f')).toBeVisible();
  await page.fill('#email', email); await page.fill('#pw', 'rahasia1');
  await page.click('form#f button[type=submit]');
  await expect(page.locator('#verifikasi')).toContainText(email);
  expect(new URL(page.url()).pathname).toBe('/login');
});
