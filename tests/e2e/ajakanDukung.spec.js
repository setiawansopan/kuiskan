import { test, expect } from '@playwright/test';
import { daftarGuru, tulisDb, bacaDb, perangkat, pinDariUrl, tulisKuisExcel, imporKuis } from './helpers.js';

const WIB = 7 * 3600 * 1000;
const hariIni = () => { const d = new Date(Date.now() + WIB); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`; };
// Hitungan dukungan harian dipakai bersama semua tes, jadi yang diperiksa adalah selisihnya.
const dukungHariIni = async () => ({ ajakanTampil: 0, ajakanKlik: 0, ajakanNanti: 0, klikHeader: 0, klikFooter: 0, ...((await bacaDb(`analitik/hari/${hariIni()}/dukung`)) || {}) });
const tungguDukung = async (jenis, minimal) => { for (let i = 0; i < 50; i++) { const d = await dukungHariIni(); if (d[jenis] >= minimal) return d; await new Promise(r => setTimeout(r, 150)); } return dukungHariIni(); };

async function uidDari(nama) {
  const users = await bacaDb('users');
  return Object.keys(users).find(k => users[k].nama === nama);
}

// Menjalankan satu kuis (3 soal, satu peserta) sampai layar hasil akhir. `sebelumHasil` dipanggil saat sesi masih berjalan.
async function mainkanSampaiHasil(page, browser, info, sebelumHasil = async () => {}) {
  const berkas = info.outputPath('kuis.xlsx');
  await tulisKuisExcel(berkas);
  await imporKuis(page, berkas);
  await page.click('[data-a="main"]');
  await page.waitForURL('**/sesi/*');
  const pin = pinDariUrl(page);
  const a = await perangkat(browser);
  await a.page.goto(`/join/${pin}`);
  await a.page.fill('#nama', 'Andi');
  await a.page.click('button[type=submit]');
  await expect(a.page.locator('#jml')).toBeVisible();
  await expect(page.locator('.chip')).toHaveCount(1);
  await page.click('#mulai');
  await sebelumHasil();
  await a.page.click('.opsi[data-h="B"]');
  await expect(page.locator('#lanjut')).toBeVisible();
  await sebelumHasil();
  await page.click('#lanjut');
  await page.click('#tutup'); await expect(page.locator('#lanjut')).toBeVisible(); await page.click('#lanjut');
  await page.click('#tutup'); await expect(page.locator('#lanjut')).toContainText('hasil akhir'); await page.click('#lanjut');
  await expect(page.locator('#unduh')).toBeVisible();
  return pin;
}

test('ajakan dukungan: tidak muncul di dasbor atau saat sesi berjalan, muncul sekali setelah sesi ke-25 selesai', async ({ page, browser }, info) => {
  const nama = `Guru ${Date.now()}`;
  await daftarGuru(page, nama);
  const uid = await uidDari(nama);
  await tulisDb(`stat/${uid}/sesi`, 24);                                    // sesi berikutnya yang dibuka adalah yang ke-25
  const d0 = await dukungHariIni();
  await page.reload();
  await expect(page.locator('.tab[data-t=kuis]')).toBeVisible();
  await page.waitForTimeout(2500);
  await expect(page.locator('#ajakanDukung')).toHaveCount(0);               // dasbor (sebelum memulai): tidak ada ajakan

  const pin = await mainkanSampaiHasil(page, browser, info, async () => {
    expect(await bacaDb(`stat/${uid}/sesi`)).toBe(25);
    await expect(page.locator('#ajakanDukung')).toHaveCount(0);             // sesi berjalan: tidak ada ajakan
  });
  const kotak = page.locator('#ajakanDukung');
  await expect(kotak).toBeVisible({ timeout: 8000 });                       // setelah hasil akhir tampil
  await expect(kotak).toContainText('Sudah 25 sesi');
  await expect(kotak).toContainText('gratis');
  await expect(kotak.locator('#ajakanYa')).toHaveText(/Dukung Kuiskan/);
  await expect(kotak.locator('#ajakanTidak')).toHaveText('Nanti saja, lanjutkan');
  expect(await bacaDb(`stat/${uid}/dukung`)).toBe(25);                      // tercatat saat tampil

  const d1 = await tungguDukung('ajakanTampil', d0.ajakanTampil + 1);       // hitungan admin: ajakan ditampilkan, belum diklik
  expect(d1.ajakanTampil).toBe(d0.ajakanTampil + 1);
  expect(d1.ajakanKlik).toBe(d0.ajakanKlik);
  await page.click('#ajakanYa');                                            // membuka jendela QRIS dan menutup ajakan
  const d2 = await tungguDukung('ajakanKlik', d0.ajakanKlik + 1);
  expect(d2.ajakanKlik).toBe(d0.ajakanKlik + 1);
  expect(d2.klikHeader).toBe(d0.klikHeader);                                // tombol di ajakan bukan tombol header/footer
  expect(d2.klikFooter).toBe(d0.klikFooter);
  expect(JSON.stringify(await bacaDb('analitik/hari'))).not.toContain(uid);      // tanpa identitas guru
  await expect(page.locator('#dukungQris')).toBeVisible();
  await expect(page.locator('#ajakanDukung')).toHaveCount(0);
  await page.click('#dukungTutup');

  await page.reload();                                                      // memuat ulang halaman hasil sesi ke-25
  await expect(page.locator('#unduh')).toBeVisible();
  await page.waitForTimeout(3500);
  await expect(page.locator('#ajakanDukung')).toHaveCount(0);
  expect((await dukungHariIni()).ajakanTampil).toBe(d0.ajakanTampil + 1);   // tidak dihitung dua kali
  expect(new URL(page.url()).pathname).toBe(`/sesi/${pin}`);
});

test('ajakan dukungan: "Nanti saja, lanjutkan" menutup kotak; sesi ke-24 dan 26 tidak memicu', async ({ page, browser }, info) => {
  const nama = `Guru ${Date.now()}`;
  await daftarGuru(page, nama);
  const uid = await uidDari(nama);
  await tulisDb(`stat/${uid}/sesi`, 23);                                    // sesi ini menjadi ke-24
  await mainkanSampaiHasil(page, browser, info);
  await page.waitForTimeout(3500);
  await expect(page.locator('#ajakanDukung')).toHaveCount(0);               // 24 sesi: belum

  await tulisDb(`stat/${uid}/sesi`, 49);                                    // sesi berikutnya menjadi ke-50
  await tulisDb(`stat/${uid}/dukung`, 25);
  const dn0 = await dukungHariIni();
  await page.goto('/dasbor');
  await mainkanSampaiHasil(page, browser, info);
  const kotak = page.locator('#ajakanDukung');
  await expect(kotak).toContainText('Sudah 50 sesi', { timeout: 8000 });
  await kotak.locator('#ajakanTidak').click();
  const dn1 = await tungguDukung('ajakanNanti', dn0.ajakanNanti + 1);
  expect(dn1.ajakanNanti).toBe(dn0.ajakanNanti + 1);
  expect(dn1.ajakanTampil).toBe(dn0.ajakanTampil + 1);
  expect(dn1.ajakanKlik).toBe(dn0.ajakanKlik);
  await expect(kotak).toHaveCount(0);
  await expect(page.locator('#unduh')).toBeVisible();                       // tetap di layar hasil
  expect(await bacaDb(`stat/${uid}/dukung`)).toBe(50);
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

test('hitungan klik tombol Dukung di header dan di bawah halaman: sekali per kali halaman dimuat, tanpa identitas', async ({ page }) => {
  const nama = `Guru ${Date.now()}`;
  await daftarGuru(page, nama);
  const uid = await uidDari(nama);
  const d0 = await dukungHariIni();
  await expect(page.locator('.donasi-top')).toBeVisible();

  await page.click('.donasi-top');                                          // header
  await expect(page.locator('#dukungDlg')).toBeVisible();
  const d1 = await tungguDukung('klikHeader', d0.klikHeader + 1);
  expect(d1.klikHeader).toBe(d0.klikHeader + 1);
  await page.click('#dukungTutup');
  await page.click('.donasi-top');                                          // klik berulang di halaman yang sama tidak dihitung lagi
  await page.click('#dukungTutup');
  await page.click('.dukungan-foot .dukung');                               // bawah halaman
  const d2 = await tungguDukung('klikFooter', d0.klikFooter + 1);
  expect(d2.klikFooter).toBe(d0.klikFooter + 1);
  expect(d2.klikHeader).toBe(d0.klikHeader + 1);
  expect(d2.ajakanKlik).toBe(d0.ajakanKlik);
  await page.click('#dukungTutup');

  await page.reload();                                                      // halaman dimuat lagi: dihitung lagi
  await page.click('.donasi-top');
  const d3 = await tungguDukung('klikHeader', d0.klikHeader + 2);
  expect(d3.klikHeader).toBe(d0.klikHeader + 2);
  expect(JSON.stringify(await bacaDb('analitik/hari'))).not.toContain(uid);
});
