import { test, expect } from '@playwright/test';
import { daftarGuru, tulisKuisExcel, imporKuis } from './helpers.js';

test('kuis: peserta selalu masuk dengan HP sendiri, tanpa pilihan daftar manual', async ({ page }, info) => {
  const berkas = info.outputPath('kuis.xlsx');
  await tulisKuisExcel(berkas);
  await daftarGuru(page);
  await imporKuis(page, berkas);
  await expect(page.locator('#kelasPilih')).toHaveCount(0);
  await expect(page.locator('.kelas-pilih')).toHaveCount(0);
});
