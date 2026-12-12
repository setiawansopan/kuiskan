import { test, expect } from '@playwright/test';
import { daftarGuru, tulisDb, bacaDb } from './helpers.js';

async function uidDari(nama) {
  const users = await bacaDb('users');
  return Object.keys(users).find(k => users[k].nama === nama);
}

test('ajakan dukungan: muncul sekali tiap kelipatan 25 sesi, tidak mengganggu, dan membuka QRIS', async ({ page }) => {
  const nama = `Guru ${Date.now()}`;
  await daftarGuru(page, nama);
  const uid = await uidDari(nama);
  await expect(page.locator('#ajakanDukung')).toHaveCount(0);               // belum ada sesi: tidak ada ajakan

  await tulisDb(`stat/${uid}/sesi`, 24);
  await page.reload();
  await expect(page.locator('.tab[data-t=kuis]')).toBeVisible();
  await page.waitForTimeout(3500);
  await expect(page.locator('#ajakanDukung')).toHaveCount(0);               // 24 sesi: belum

  await tulisDb(`stat/${uid}/sesi`, 25);
  await page.reload();
  const kartu = page.locator('#ajakanDukung');
  await expect(kartu).toBeVisible({ timeout: 8000 });
  await expect(kartu).toContainText('Sudah 25 sesi');
  await expect(kartu.locator('#ajakanYa')).toBeVisible();
  await expect(kartu.locator('#ajakanTidak')).toContainText('Tidak, terima kasih');
  await expect(page.locator('#dukungDlg')).toHaveCount(0);                  // tidak menutup layar dan tidak membuka modal sendiri
  await page.click('.tab[data-t=roda]');                                    // dasbor tetap bisa dipakai
  await expect(page.locator('#baruRoda')).toBeVisible();
  expect(await bacaDb(`stat/${uid}/dukung`)).toBe(25);                      // tercatat saat tampil

  await kartu.locator('#ajakanTidak').click();                              // tutup
  await expect(kartu).toHaveCount(0);
  await page.reload();
  await page.waitForTimeout(3500);
  await expect(page.locator('#ajakanDukung')).toHaveCount(0);               // tidak muncul lagi untuk kelipatan yang sama

  await tulisDb(`stat/${uid}/sesi`, 50);                                    // kelipatan berikutnya
  await page.reload();
  await expect(page.locator('#ajakanDukung')).toContainText('Sudah 50 sesi', { timeout: 8000 });
  await page.keyboard.press('Escape');                                      // Esc menutup
  await expect(page.locator('#ajakanDukung')).toHaveCount(0);

  await tulisDb(`stat/${uid}/sesi`, 75);
  await page.reload();
  await expect(page.locator('#ajakanDukung')).toBeVisible({ timeout: 8000 });
  await page.click('#ajakanYa');                                            // membuka modal QRIS dan menutup kartu
  await expect(page.locator('#dukungDlg')).toBeVisible();
  await expect(page.locator('#dukungQris')).toBeVisible();
  await expect(page.locator('#ajakanDukung')).toHaveCount(0);
});

test('hitungan sesi guru naik saat sesi dibuka', async ({ page }) => {
  const nama = `Guru ${Date.now()}`;
  await daftarGuru(page, nama);
  const uid = await uidDari(nama);
  await page.click('.tab[data-t=tanya]');
  await page.fill('#tjJudul', 'Uji');
  await page.click('#mulaiTanya');
  await page.waitForURL('**/tanya/*');
  let v = null;
  for (let i = 0; i < 40 && !v; i++) { v = (await bacaDb(`stat/${uid}/sesi`)); if (!v) await new Promise(r => setTimeout(r, 150)); }
  expect(v).toBe(1);
});
