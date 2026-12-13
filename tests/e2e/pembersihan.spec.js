import { test, expect } from '@playwright/test';
import { daftarGuru, pinDariUrl, tulisKuisExcel, imporKuis, tulisDb, bacaDb } from './helpers.js';

test('pembersihan: sesi dan polling lebih dari 24 jam dihapus saat dasbor dibuka, yang baru tetap', async ({ page }, info) => {
  const berkas = info.outputPath('kuis.xlsx');
  await tulisKuisExcel(berkas);
  await daftarGuru(page);
  await imporKuis(page, berkas);
  await page.click('[data-a="main"]');
  await page.waitForURL('**/sesi/*');
  const lama = pinDariUrl(page);
  await page.goto('/dasbor');
  await page.click('[data-a="main"]');
  await page.waitForURL('**/sesi/*');
  const baru = pinDariUrl(page);
  // satu polling juga
  await page.goto('/dasbor');
  await page.click('.tab[data-t=polling]');
  await page.click('#baruPoll');
  await page.waitForURL('**/polling/*/edit');
  await page.click('#main');
  await page.waitForURL('**/polling/*/sesi');
  const pollLama = pinDariUrl(page);
  const uid = await bacaDb(`sessions/${lama}/host`);
  expect(uid).toBeTruthy();
  expect(await bacaDb(`sesiGuru/${uid}/${lama}/jenis`)).toBe('sesi');
  expect(await bacaDb(`sesiGuru/${uid}/${pollLama}/jenis`)).toBe('polling');

  // mundurkan dua sesi 2 hari, lalu buka dasbor
  const duaHari = Date.now() - 48 * 3600 * 1000;
  await tulisDb(`sesiGuru/${uid}/${lama}/dibuat`, duaHari);
  await tulisDb(`sesiGuru/${uid}/${pollLama}/dibuat`, duaHari);
  await page.goto('/dasbor');
  await expect.poll(() => bacaDb(`sessions/${lama}/host`)).toBeNull();
  await expect.poll(() => bacaDb(`polling/${pollLama}/host`)).toBeNull();
  expect(await bacaDb(`sesiGuru/${uid}/${lama}`)).toBeNull();
  expect(await bacaDb(`sesiGuru/${uid}/${pollLama}`)).toBeNull();
  expect(await bacaDb(`sessions/${baru}/host`)).toBe(uid);          // yang baru tidak disentuh
  expect(await bacaDb(`sesiGuru/${uid}/${baru}/jenis`)).toBe('sesi');
  await expect(page.locator('#tabisi')).toContainText(baru);          // banner sesi yang masih berjalan
});
