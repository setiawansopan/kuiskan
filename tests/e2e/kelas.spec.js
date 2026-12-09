import { test, expect } from '@playwright/test';
import { daftarGuru, perangkat, pinDariUrl, tulisKuisExcel, imporKuis, tulisDb, bacaDb } from './helpers.js';

const masukKelas = async (x, pin, nama) => {
  x.page.on('dialog', d => d.accept());
  await x.page.goto(`/join/${pin}`);
  await x.page.click(`.kelas-nama:has-text("${nama}")`);
};

test('daftar kelas: peserta memilih nama, nama terpakai terkunci, guru bisa mengeluarkan, dan yang tidak ikut tercatat', async ({ page, browser }, info) => {
  const berkas = info.outputPath('kuis.xlsx');
  await tulisKuisExcel(berkas);
  await daftarGuru(page);

  // 1. daftar nama (Roda Putar) dipakai sebagai daftar kelas
  await page.click('.tab[data-t=roda]');
  await page.click('#baruRoda');
  await page.waitForURL('**/roda/*');
  await page.fill('#jd', 'Kelas 7A');
  await page.fill('#nm', 'Andi\nBudi\nCitra');
  await page.click('#sv');
  await expect(page.locator('#status')).toHaveText('Tersimpan ✓');

  await imporKuis(page, berkas);
  await page.selectOption('#kelasPilih', { label: 'memilih dari daftar: Kelas 7A (3 nama)' });
  await page.click('[data-a="main"]');
  await page.waitForURL('**/sesi/*');
  const pin = pinDariUrl(page);
  await expect(page.locator('#jml')).toHaveText('0 dari 3 siswa sudah masuk');
  await expect(page.locator('#belum')).toContainText('Belum masuk (3): Andi, Budi, Citra');

  // 2. peserta memilih dari daftar
  const a = await perangkat(browser), b = await perangkat(browser), c = await perangkat(browser);
  await masukKelas(a, pin, 'Andi');
  await expect(a.page.locator('.besar')).toHaveText('Andi');

  b.page.on('dialog', d => d.accept());
  await b.page.goto(`/join/${pin}`);
  await expect(b.page.locator('.kelas-nama:has-text("Andi")')).toBeDisabled();   // sudah dipakai
  await expect(b.page.locator('.kelas-nama:has-text("Andi")')).toContainText('sudah masuk');
  await b.page.fill('#cari', 'bu');
  await expect(b.page.locator('.kelas-nama')).toHaveCount(1);
  await b.page.click('.kelas-nama:has-text("Budi")');
  await expect(b.page.locator('.besar')).toHaveText('Budi');
  await expect(page.locator('#jml')).toHaveText('2 dari 3 siswa sudah masuk');
  await expect(page.locator('#belum')).toContainText('Belum masuk (1): Citra');

  // 3. Citra masuk lewat perangkat lain, lalu dikeluarkan guru: kembali ke daftar, namanya bebas lagi
  await masukKelas(c, pin, 'Citra');
  await expect(c.page.locator('.besar')).toHaveText('Citra');
  await page.click('.chip:has-text("Citra") .chip-x');
  await expect(c.page.locator('.kelas-nama:has-text("Citra")')).toBeEnabled();
  await expect(page.locator('#belum')).toContainText('Belum masuk (1): Citra');

  // 4. main sampai selesai tanpa Citra
  await page.click('#mulai');
  await a.page.click('.opsi[data-h="B"]');
  await page.click('#tutup');
  await page.click('#lanjut');
  await page.click('#tutup');
  await page.click('#lanjut');
  await page.click('#tutup');
  await page.click('#lanjut');
  await expect(page.locator('#unduh')).toBeVisible();
  await expect(page.locator('#belum')).toContainText('Tidak ikut (1): Citra');

  // Citra yang dikeluarkan tidak bisa bergabung setelah sesi selesai
  await expect(c.page.locator('body')).toContainText('sudah selesai');

  // 5. undi dari peserta (Roda Putar)
  await page.click('#roda');
  await page.waitForURL('**/roda/*');
  expect((await page.locator('#nm').inputValue()).split('\n').sort()).toEqual(['Andi', 'Budi']);

  // 6. riwayat memuat yang tidak ikut
  await page.goto('/riwayat');
  await page.click('[data-a="lihat"]');
  await expect(page.locator('#detail')).toContainText('Tidak ikut (1): Citra');
  for (const x of [a, b, c]) await x.context.close();
});

test('nama dari daftar yang sama tidak bisa dipakai dua peserta (balapan)', async ({ page, browser }, info) => {
  const berkas = info.outputPath('kuis.xlsx');
  await tulisKuisExcel(berkas);
  await daftarGuru(page);
  await page.click('.tab[data-t=roda]');
  await page.click('#baruRoda');
  await page.waitForURL('**/roda/*');
  await page.fill('#nm', 'Satu\nDua');
  await page.click('#sv');
  await expect(page.locator('#status')).toHaveText('Tersimpan ✓');
  await imporKuis(page, berkas);
  await page.selectOption('#kelasPilih', { index: 1 });
  await page.click('[data-a="main"]');
  await page.waitForURL('**/sesi/*');
  const pin = pinDariUrl(page);

  const a = await perangkat(browser), b = await perangkat(browser);
  for (const x of [a, b]) { x.page.on('dialog', d => d.accept()); await x.page.goto(`/join/${pin}`); await expect(x.page.locator('.kelas-nama').first()).toBeVisible(); }
  // keduanya mengklik "Satu" hampir bersamaan: hanya satu yang berhasil
  // Klik yang terlambat bisa mendapati tombolnya sudah terkunci ("sudah masuk"): itu perilaku yang benar, bukan kegagalan.
  const klik = x => x.page.click('.kelas-nama:has-text("Satu")', { timeout: 4000 }).catch(() => {});
  await Promise.all([klik(a), klik(b)]);
  await expect(page.locator('#jml')).toHaveText('1 dari 2 siswa sudah masuk');
  // tunggu sampai tepat satu peserta berhasil masuk (layar lobi), yang lain tetap di daftar
  const menang = async x => (await x.page.locator('.besar').count()) > 0;
  await expect.poll(async () => Number(await menang(a)) + Number(await menang(b))).toBe(1);
  const kalah = (await menang(a)) ? b : a;
  await expect(kalah.page.locator('.kelas-nama:has-text("Satu")')).toBeDisabled();
  // pesan galat hanya muncul bila klik yang kalah sempat terkirim dan ditolak server
  const galat = await kalah.page.locator('#er').textContent();
  if (galat) expect(galat).toContain('tidak bisa dipilih');
  await a.context.close(); await b.context.close();
});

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
