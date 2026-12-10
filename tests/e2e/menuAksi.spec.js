import { test, expect } from '@playwright/test';
import { daftarGuru, perangkat, pinDariUrl, tulisKuisExcel, imporKuis } from './helpers.js';
import { readFileSync } from 'node:fs';

test('baris kuis hanya menampilkan Mainkan dan Kelola; tindakan lain ada di menu', async ({ page }, info) => {
  await tulisKuisExcel(info.outputPath('kuis.xlsx'));
  await daftarGuru(page);
  await imporKuis(page, info.outputPath('kuis.xlsx'));
  const baris = page.locator('.daftar .item').first();
  await expect(baris.locator('.aksi > .btn, .aksi > details > summary')).toHaveCount(2);
  await expect(baris.getByRole('button', { name: 'Mainkan' })).toBeVisible();
  await expect(baris.locator('summary')).toContainText('Kelola');
  await expect(baris.getByRole('menuitem', { name: 'Duplikasi' })).toBeHidden();

  await baris.locator('summary').click();
  for (const nama of ['Ubah soal', 'Duplikasi', 'Ekspor kuis (JSON)', 'Unduh hasil (Excel)', 'Hapus']) await expect(baris.getByRole('menuitem', { name: nama })).toBeVisible();
  // menu tidak terpotong kartu dan tertutup saat mengetuk di luar atau menekan Esc
  const menu = await baris.locator('.menu-isi').boundingBox();
  expect(menu.x).toBeGreaterThanOrEqual(0);
  await page.keyboard.press('Escape');
  await expect(baris.getByRole('menuitem', { name: 'Duplikasi' })).toBeHidden();
  await baris.locator('summary').click();
  await page.locator('h1').click();
  await expect(baris.getByRole('menuitem', { name: 'Duplikasi' })).toBeHidden();

  // Ekspor mengunduh JSON, Duplikasi menambah satu kuis dan menutup menu
  await baris.locator('summary').click();
  const [unduhan] = await Promise.all([page.waitForEvent('download'), baris.getByRole('menuitem', { name: 'Ekspor kuis (JSON)' }).click()]);
  expect(unduhan.suggestedFilename()).toMatch(/\.json$/);
  await expect(baris.getByRole('menuitem', { name: 'Duplikasi' })).toBeHidden();
  await baris.locator('summary').click();
  await baris.getByRole('menuitem', { name: 'Duplikasi' }).click();
  await expect(page.locator('.daftar .item')).toHaveCount(2);
});

test('Unduh hasil (Excel): pesan jelas bila belum ada sesi selesai, lalu berkas hasil sesi terakhir', async ({ page, browser }, info) => {
  await tulisKuisExcel(info.outputPath('kuis.xlsx'));
  await daftarGuru(page);
  await imporKuis(page, info.outputPath('kuis.xlsx'));
  const baris = page.locator('.daftar .item').first();
  await baris.locator('summary').click();
  await baris.getByRole('menuitem', { name: 'Unduh hasil (Excel)' }).click();
  await expect(page.locator('#tabisi .err')).toContainText('belum ada sesi yang selesai');

  // mainkan satu sesi sampai selesai (satu peserta), lalu unduh hasilnya dari dasbor
  await page.locator('[data-a="main"]').first().click();
  await page.waitForURL('**/sesi/*');
  const pin = pinDariUrl(page);
  const a = await perangkat(browser);
  await a.page.goto(`/join/${pin}`);
  await a.page.fill('#nama', 'Andi');
  await a.page.click('button[type=submit]');
  await expect(page.locator('.chip')).toHaveCount(1);
  await page.click('#mulai');
  await a.page.click('.opsi[data-h="B"]');             // soal 1 dijawab; soal berikutnya ditutup guru tanpa jawaban
  for (let i = 0; i < 3; i++) {
    if (await page.locator('#tutup').isVisible()) await page.click('#tutup');
    await expect(page.locator('#lanjut')).toBeVisible();
    await page.click('#lanjut');
  }
  await expect(page.locator('#unduh')).toBeVisible();     // hasil akhir tampil: sesi sudah masuk riwayat
  await page.goto('/dasbor');
  const b2 = page.locator('.daftar .item').first();
  await b2.locator('summary').click();
  const [unduhan] = await Promise.all([page.waitForEvent('download'), b2.getByRole('menuitem', { name: 'Unduh hasil (Excel)' }).click()]);
  expect(unduhan.suggestedFilename()).toMatch(/^hasil-.*\.xlsx$/);
  expect(readFileSync(await unduhan.path()).length).toBeGreaterThan(1000);
});

test('polling dan roda juga memakai tombol Mainkan/Buka dan menu Kelola', async ({ page }) => {
  await daftarGuru(page);
  await page.click('.tab[data-t=polling]');
  await page.click('#baruPoll');
  await page.waitForURL('**/polling/*/edit');
  await page.fill('#jd', 'Poll uji');
  await page.click('#sv');
  await page.goto('/dasbor');
  await page.click('.tab[data-t=polling]');
  const p = page.locator('.daftar .item').first();
  await expect(p.getByRole('button', { name: 'Mainkan' })).toBeVisible();
  await p.locator('summary').click();
  for (const nama of ['Ubah polling', 'Duplikasi', 'Hapus']) await expect(p.getByRole('menuitem', { name: nama })).toBeVisible();
  await page.click('.tab[data-t=roda]');
  await page.click('#baruRoda');
  await page.waitForURL('**/roda/*');
  await page.goto('/dasbor');
  await page.click('.tab[data-t=roda]');
  const r = page.locator('.daftar .item').first();
  await expect(r.getByRole('link', { name: 'Buka roda' })).toBeVisible();
  await r.locator('summary').click();
  for (const nama of ['Duplikasi', 'Hapus']) await expect(r.getByRole('menuitem', { name: nama })).toBeVisible();
});
