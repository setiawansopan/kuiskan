import { test, expect } from '@playwright/test';
import { daftarGuru } from './helpers.js';

test('spanduk koneksi tidak muncul saat memuat ulang, dan muncul hanya setelah 10 detik terputus', async ({ page, context }) => {
  await daftarGuru(page);
  await expect(page.locator('#net')).toBeHidden();
  await page.reload();                                                    // muat ulang: spanduk tidak berkedip
  await expect(page.locator('#net')).toBeHidden();
  await page.waitForTimeout(1500);
  await expect(page.locator('#net')).toBeHidden();

  await context.setOffline(true);                                         // putus koneksi
  await page.waitForTimeout(4000);
  await expect(page.locator('#net')).toBeHidden();                        // belum 10 detik: belum tampil
  await expect(page.locator('#net')).toBeVisible({ timeout: 10000 });     // sudah lewat 10 detik
  await expect(page.locator('#net')).toContainText('Mencoba menyambung kembali');

  await context.setOffline(false);                                        // tersambung lagi
  await expect(page.locator('#net')).toBeHidden({ timeout: 15000 });
});
