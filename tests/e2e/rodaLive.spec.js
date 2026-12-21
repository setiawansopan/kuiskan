import { test, expect } from '@playwright/test';
import { daftarGuru, perangkat, bacaDb, tulisDb } from './helpers.js';

async function masuk(browser, pin, nama) {
  const x = await perangkat(browser);
  await x.page.goto(`/join/${pin}`);
  await x.page.fill('#nm', nama);
  await x.page.click('form#f button[type=submit]');
  await expect(x.page.locator('.besar')).toHaveText(nama);
  return x;
}

// Memutar roda dan memastikan HP pemenang berkedip sementara HP lain hanya diberi tahu siapa yang terpilih.
async function putarDanPeriksa(page, perangkatAda) {
  await page.click('#putar');
  await expect(page.locator('#hasil b')).toBeVisible({ timeout: 15_000 });
  const menang = (await page.locator('#hasil b').textContent()).trim();
  const pemenang = perangkatAda.find(x => x.nama === menang);
  expect(pemenang, `pemenang ${menang} harus salah satu peserta`).toBeTruthy();
  await expect(pemenang.page.locator('.terpilih-isi')).toContainText('Kamu terpilih!');
  await expect(pemenang.page.locator('.terpilih-isi')).toContainText(menang);
  for (const x of perangkatAda.filter(y => y !== pemenang)) {
    await expect(x.page.locator('#terakhir')).toHaveText(`Terpilih terakhir: ${menang}`);
    await expect(x.page.locator('.terpilih-isi')).toHaveCount(0);
  }
  await page.click('#menangTutup');
  return pemenang;
}

test('roda langsung: peserta masuk lewat PIN, HP yang terpilih diberi tanda, keluarkan, lanjutkan, akhiri', async ({ page, browser }) => {
  page.on('dialog', d => d.accept());
  await daftarGuru(page);
  await page.click('.tab[data-t=roda]');
  await page.click('#baruRoda');
  await page.waitForURL('**/roda/*');
  await page.click('#akLive > summary');
  await page.click('#buka');
  await expect(page.locator('.live-pin')).toBeVisible();
  const pin = (await page.locator('.live-pin').textContent()).replace(/\s/g, '');
  expect(pin).toMatch(/^\d{6}$/);
  await expect(page.locator('.live-qr svg')).toBeVisible();
  await expect(page.locator('#nm')).toBeDisabled();                       // nama kini dari peserta

  const a = { ...(await masuk(browser, pin, 'Andi')), nama: 'Andi' };
  const b = { ...(await masuk(browser, pin, 'Budi')), nama: 'Budi' };
  await expect(page.locator('#livePeserta')).toContainText('2 peserta sudah masuk');
  await expect(page.locator('#hitung')).toContainText('2 peserta');

  // undian pertama
  const menang1 = await putarDanPeriksa(page, [a, b]);
  await menang1.page.click('#oke');
  await expect(menang1.page.locator('#keluar')).toBeVisible();            // kembali ke layar menunggu

  // peserta yang masuk belakangan tidak dikejutkan undian lama, tetapi ikut undian berikutnya
  const c = { ...(await masuk(browser, pin, 'Citra')), nama: 'Citra' };
  await expect(c.page.locator('.terpilih-isi')).toHaveCount(0);
  await expect(page.locator('#livePeserta')).toContainText('3 peserta sudah masuk');
  await expect(page.locator('#hitung')).toContainText('2 masih di roda');
  const tersisa = [a, b, c].filter(x => x !== menang1);
  const menang2 = await putarDanPeriksa(page, [a, b, c]);
  expect(tersisa).toContain(menang2);                                      // nama yang sudah terpilih tidak diundi lagi

  // guru mengeluarkan seorang peserta: HP-nya kembali ke formulir nama
  await page.locator(`.chip-x[aria-label="Keluarkan Citra"]`).click();
  await expect(c.page.locator('h1')).toHaveText('Masuk ke roda');
  await expect(page.locator('#livePeserta')).toContainText('2 peserta sudah masuk');

  // memuat ulang halaman guru melanjutkan roda yang sama
  await page.reload();
  await expect(page.locator('.live-pin')).toBeVisible();
  expect((await page.locator('.live-pin').textContent()).replace(/\s/g, '')).toBe(pin);
  await expect(page.locator('#livePeserta')).toContainText('2 peserta sudah masuk');

  // akhiri: peserta diberi tahu, guru kembali ke roda biasa
  await page.click('#akhiri');
  await expect(page.locator('#buka')).toBeVisible();
  await expect(a.page.locator('h1')).toHaveText('Roda sudah ditutup');
  await expect(page.locator('#nm')).toBeEnabled();
  for (const x of [a, b, c]) await x.context.close();
});

test('PIN roda yang tidak ada memberi pesan', async ({ page, browser }) => {
  await daftarGuru(page);
  const x = await perangkat(browser);
  await x.page.goto('/join/654321');
  await expect(x.page.locator('h1')).toHaveText('PIN tidak ditemukan');
  await x.context.close();
});

test('pembersihan: roda langsung lebih dari 24 jam dihapus saat dasbor dibuka', async ({ page }) => {
  await daftarGuru(page);
  await page.click('.tab[data-t=roda]');
  await page.click('#baruRoda');
  await page.waitForURL('**/roda/*');
  await page.click('#akLive > summary');
  await page.click('#buka');
  await expect(page.locator('.live-pin')).toBeVisible();
  const pin = (await page.locator('.live-pin').textContent()).replace(/\s/g, '');
  const uid = await bacaDb(`rodaLive/${pin}/host`);
  expect(uid).toBeTruthy();
  expect(await bacaDb(`sesiGuru/${uid}/${pin}/jenis`)).toBe('roda');
  await tulisDb(`sesiGuru/${uid}/${pin}/dibuat`, Date.now() - 48 * 3600 * 1000);
  await page.goto('/dasbor');
  await expect.poll(() => bacaDb(`rodaLive/${pin}/host`)).toBeNull();
  expect(await bacaDb(`sesiGuru/${uid}/${pin}`)).toBeNull();
});

test('roda: panel kiri berupa akordion, mandiri di atas manual, hanya satu terbuka', async ({ page }) => {
  await daftarGuru(page);
  await page.click('.tab[data-t=roda]');
  await page.click('#baruRoda');
  await page.waitForURL('**/roda/*');
  await expect(page.locator('.roda-kiri details.akor')).toHaveCount(2);
  const urutan = await page.locator('.roda-kiri details.akor').evaluateAll(l => l.map(d => d.id));
  expect(urutan).toEqual(['akLive', 'akManual']);                           // mandiri di atas, manual di bawah
  await expect(page.locator('#akManual')).toHaveJSProperty('open', true);   // daftar manual terbuka saat halaman dimuat
  await expect(page.locator('#akLive')).toHaveJSProperty('open', false);
  await expect(page.locator('#buka')).toBeHidden();
  await page.click('#akLive > summary');                                     // membuka mandiri menutup manual
  await expect(page.locator('#akLive')).toHaveJSProperty('open', true);
  await expect(page.locator('#akManual')).toHaveJSProperty('open', false);
  await expect(page.locator('#nm')).toBeHidden();
  await page.click('#buka');                                                 // roda langsung berjalan: tetap mandiri yang terbuka
  await expect(page.locator('.live-pin')).toBeVisible();
  await page.click('#akManual > summary');
  await expect(page.locator('#akLive')).toHaveJSProperty('open', false);
  await expect(page.locator('.live-pin')).toBeHidden();
  await page.reload();                                                       // roda langsung yang masih berjalan dipulihkan dan membuka mandiri
  await expect(page.locator('.live-pin')).toBeVisible();
  await expect(page.locator('#akManual')).toHaveJSProperty('open', false);
});
