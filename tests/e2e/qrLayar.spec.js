import { test, expect } from '@playwright/test';
import { daftarGuru, pinDariUrl, tulisKuisExcel, imporKuis } from './helpers.js';

// Tombol "Perbesar PIN dan QR" membuka tampilan sebesar layar untuk proyektor/TV.
async function periksaModal(page, pin) {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.click('#perbesar');
  const m = page.locator('#qrLayar');
  await expect(m).toBeVisible();
  await expect(m.locator('.qr-layar-pin')).toHaveText(`${pin.slice(0, 3)} ${pin.slice(3)}`);
  await expect(m.locator('.qr-layar-qr svg')).toBeVisible();
  const qr = await m.locator('.qr-layar-qr').boundingBox();
  expect(qr.width).toBeGreaterThanOrEqual(450);
  expect(Math.abs(qr.width - qr.height)).toBeLessThan(2);
  expect(qr.y).toBeGreaterThanOrEqual(0);
  expect(qr.y + qr.height).toBeLessThanOrEqual(720);
  const pinKotak = await m.locator('.qr-layar-pin').boundingBox();
  expect(pinKotak.height).toBeGreaterThan(100);          // PIN besar, bukan teks kecil di pojok
  await page.keyboard.press('Escape');
  await expect(m).toHaveCount(0);
  await page.click('#perbesar');                           // bisa dibuka lagi, dan ditutup dengan tombol
  await page.click('.qr-layar-tutup');
  await expect(page.locator('#qrLayar')).toHaveCount(0);
}

test('lobi kuis: tombol perbesar menampilkan PIN dan QR sebesar layar', async ({ page }, info) => {
  const berkas = info.outputPath('kuis.xlsx');
  await tulisKuisExcel(berkas);
  await daftarGuru(page);
  await imporKuis(page, berkas);
  await page.click('[data-a="main"]');
  await page.waitForURL('**/sesi/*');
  await expect(page.locator('.qr svg')).toBeVisible();
  await periksaModal(page, pinDariUrl(page));
});

test('polling: tombol perbesar menampilkan PIN dan QR sebesar layar', async ({ page }) => {
  await daftarGuru(page);
  await page.click('.tab[data-t=polling]');
  await page.click('#baruPoll');
  await page.waitForURL('**/polling/*/edit');
  await page.fill('#jd', 'Uji QR');
  await page.fill('#tanya', 'Pilih satu');
  const o = page.locator('[data-f=o]');
  await o.nth(0).fill('A'); await o.nth(1).fill('B');
  await page.click('#main');
  await page.waitForURL('**/polling/*/sesi');
  await expect(page.locator('#hasil')).toBeAttached();
  await periksaModal(page, pinDariUrl(page));
});

test('roda langsung: tombol perbesar menampilkan PIN dan QR sebesar layar', async ({ page }) => {
  await daftarGuru(page);
  await page.click('.tab[data-t=roda]');
  await page.click('#baruRoda');
  await page.waitForURL('**/roda/*');
  await page.click('#akLive > summary');
  await page.click('#buka');
  await expect(page.locator('.live-pin')).toBeVisible();
  const pin = (await page.locator('.live-pin').textContent()).replace(/\s/g, '');
  await periksaModal(page, pin);
});
