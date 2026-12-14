import { test, expect } from '@playwright/test';
import { daftarGuru, perangkat, pinDariUrl, tulisDb, bacaDb } from './helpers.js';

const WIB = 7 * 3600 * 1000;
const kunci = ms => { const d = new Date(ms + WIB); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`; };
const hariIni = () => kunci(Date.now());
const lalu = n => kunci(Date.now() - n * 86400000);

async function uidDari(nama) {
  const users = await bacaDb('users');
  return Object.keys(users).find(k => users[k].nama === nama);
}
const tunggu = async (jalur, cek) => { for (let i = 0; i < 50; i++) { const v = await bacaDb(jalur); if (cek(v)) return v; await new Promise(r => setTimeout(r, 150)); } return bacaDb(jalur); };

test('analisis: guru aktif dan sesi dicatat sebagai angka harian tanpa data pribadi', async ({ page, browser }) => {
  const nama = `Guru ${Date.now()}`;
  await daftarGuru(page, nama);
  const uid = await uidDari(nama);
  const guruAktif = await tunggu(`analitik/guru/${hariIni()}`, v => v && v[uid]);
  expect(guruAktif[uid]).toBe(true);

  // membuka sesi tanya jawab mencatat satu sesi; peserta yang bertanya dihitung sekali.
  // Penghitung harian dipakai bersama semua tes, jadi yang diperiksa adalah selisihnya.
  const awal = (await bacaDb(`analitik/hari/${hariIni()}`)) || {};
  const sesi0 = (awal.sesi && awal.sesi.tanya) || 0, peserta0 = (awal.peserta && awal.peserta.tanya) || 0;
  await page.click('.tab[data-t=tanya]');
  await page.fill('#tjJudul', 'Pecahan');
  await page.click('#mulaiTanya');
  await page.waitForURL('**/tanya/*');
  const pin = pinDariUrl(page);
  const hari = await tunggu(`analitik/hari/${hariIni()}`, v => v && v.sesi && v.sesi.tanya > sesi0);
  expect(hari.sesi.tanya).toBe(sesi0 + 1);

  const x = await perangkat(browser);
  await x.page.goto(`/join/${pin}`);
  await x.page.fill('#tt', 'Kenapa?'); await x.page.click('#kirim');
  await expect(page.locator('.tj-kartu')).toHaveCount(1);
  const h2 = await tunggu(`analitik/hari/${hariIni()}`, v => v && v.peserta && v.peserta.tanya > peserta0);
  expect(h2.peserta.tanya).toBe(peserta0 + 1);
  // tidak ada nama, teks pertanyaan, atau uid peserta di cabang analitik
  const semua = JSON.stringify(await bacaDb('analitik'));
  expect(semua).not.toContain('Kenapa');
  expect(semua).not.toContain('Pecahan');
  await x.context.close();
});

test('analisis: pemakaian timer dicatat', async ({ page }) => {
  await daftarGuru(page);
  const t0 = ((await bacaDb(`analitik/hari/${hariIni()}/alat`)) || {}).timer || 0;
  await page.click('.tab[data-t=timer]');
  await page.click('#mulaiTimer');
  await page.waitForURL('**/timer');
  const h = await tunggu(`analitik/hari/${hariIni()}/alat`, v => v && v.timer > t0);
  expect(h.timer).toBe(t0 + 1);
});

test('analisis: tab admin menampilkan angka, grafik, tabel, dan unduhan; guru biasa ditolak', async ({ page, browser }) => {
  const nama = `Admin ${Date.now()}`;
  await daftarGuru(page, nama);
  // guru biasa tidak melihat tab Analisis dan dialihkan dari alamatnya
  await expect(page.locator('nav a[href="/admin"]')).toHaveCount(0);
  await page.goto('/admin/analisis');
  await page.waitForURL('**/dasbor');

  const uid = await uidDari(nama);
  await tulisDb(`admins/${uid}`, true);
  await tulisDb('analitik', {
    hari: {
      [lalu(1)]: { sesi: { kuis: 2, polling: 1 }, peserta: { kuis: 40, polling: 20 }, menit: 30, menitPeserta: 600, alat: { timer: 3 }, dukung: { ajakanTampil: 4, ajakanKlik: 1, ajakanNanti: 2, klikHeader: 3 } },
      [lalu(2)]: { sesi: { kuis: 1, tanya: 1 }, peserta: { kuis: 10, tanya: 5 }, menit: 10, menitPeserta: 120, dukung: { ajakanTampil: 6, ajakanKlik: 1, klikFooter: 2 } },
      [hariIni()]: { dukung: { ajakanTampil: 2, ajakanKlik: 1, klikHeader: 1 } },
      [lalu(60)]: { sesi: { kuis: 50 }, peserta: { kuis: 500 }, menit: 100, menitPeserta: 5000 }
    },
    guru: { [lalu(1)]: { a1: true, a2: true }, [lalu(2)]: { a1: true, a3: true } }
  });
  await page.goto('/admin');
  await expect(page.locator('h1')).toHaveText('Pengguna');                    // halaman Pengguna tetap seperti semula
  await expect(page.locator('.tabs-admin a[aria-current=page]')).toHaveText('Pengguna');
  await page.click('.tabs-admin a[href="/admin/analisis"]');
  await page.waitForURL('**/admin/analisis');
  await expect(page.locator('h1')).toHaveText('Analisis pemakaian');
  await expect(page.locator('.tabs-admin a[aria-current=page]')).toHaveText('Analisis');

  // 30 hari terakhir: data 60 hari lalu tidak ikut
  await expect(page.locator('[data-k=sesi] .ubin-nilai')).toHaveText('5');
  await expect(page.locator('[data-k=peserta] .ubin-nilai')).toHaveText('75');
  await expect(page.locator('[data-k=guru] .ubin-nilai')).toHaveText('3');
  await expect(page.locator('[data-k=jam] .ubin-nilai')).toHaveText('12 jam');
  await expect(page.locator('[data-k=rata] .ubin-nilai')).toHaveText('15');
  // 90 hari: ikut
  await page.selectOption('#periode', '90');
  await expect(page.locator('[data-k=sesi] .ubin-nilai')).toHaveText('55');
  await page.selectOption('#periode', '7');
  await expect(page.locator('[data-k=sesi] .ubin-nilai')).toHaveText('5');
  await expect(page.locator('[data-k=hi-tampil] .ubin-nilai')).toHaveText('2');                  // angka hari ini tidak ikut berubah menurut periode

  await expect(page.locator('#gfSesi .gf-batang')).toHaveCount(2);
  await expect(page.locator('#tabJenis')).toContainText('Tanya jawab');
  await expect(page.locator('.gf-tabel')).toContainText('Lihat tabel harian');
  await expect(page.locator('#tabHarian tbody tr')).toHaveCount(7);
  // dukungan sukarela: hitungan klik (angka saja)
  await expect(page.locator('#ubinDukung')).toBeVisible();
  // angka hari ini (hanya catatan hari ini)
  await expect(page.locator('#ubinDukungHariIni')).toBeVisible();
  await expect(page.locator('[data-k=hi-tampil] .ubin-nilai')).toHaveText('2');
  await expect(page.locator('[data-k=hi-klik] .ubin-nilai')).toHaveText('1');
  await expect(page.locator('[data-k=hi-tingkat] .ubin-nilai')).toHaveText('50%');
  await expect(page.locator('[data-k=hi-nanti] .ubin-nilai')).toHaveText('0');
  await expect(page.locator('[data-k=hi-header] .ubin-nilai')).toHaveText('1');
  await expect(page.locator('[data-k=hi-footer] .ubin-nilai')).toHaveText('0');
  // 30 hari terakhir termasuk hari ini
  await expect(page.locator('[data-k=dk-tampil] .ubin-nilai')).toHaveText('12');
  await expect(page.locator('[data-k=dk-klik] .ubin-nilai')).toHaveText('3');
  await expect(page.locator('[data-k=dk-tingkat] .ubin-nilai')).toHaveText('25%');
  await expect(page.locator('[data-k=dk-nanti] .ubin-nilai')).toHaveText('2');
  await expect(page.locator('[data-k=dk-header] .ubin-nilai')).toHaveText('4');
  await expect(page.locator('[data-k=dk-footer] .ubin-nilai')).toHaveText('2');
  await expect(page.locator('#isiAnalisis')).toContainText('bukan pembayaran');
  await expect(page.locator('#kartuCf')).toContainText('belum aktif');
  await expect(page.locator('#isiAnalisis')).not.toContainText('Andi');

  // tooltip saat grafik disorot
  const kotak = page.locator('#gfSesi .gf-kotak');
  const b = await kotak.boundingBox();
  await page.mouse.move(b.x + b.width - 40, b.y + b.height / 2);
  await expect(page.locator('#gfSesi .gf-tip')).toBeVisible();
  await expect(page.locator('#gfSesi .gf-tip')).toContainText('sesi');

  const [unduhan] = await Promise.all([page.waitForEvent('download'), page.click('#unduhAnalisis')]);
  expect(unduhan.suggestedFilename()).toMatch(/^analisis-kuiskan-\d{8}-\d{8}\.xlsx$/);
});

test('privasi: halaman publik dapat dibuka tanpa login dan ditautkan dari halaman awal', async ({ page }) => {
  await page.goto('/');
  await page.click('.ld-kaki a[href="/privasi"]');
  await page.waitForURL('**/privasi');
  await expect(page.locator('h1')).toHaveText('Kebijakan privasi');
  await expect(page.locator('main')).toContainText('dihapus otomatis dalam 24 jam');
  await expect(page.locator('main')).not.toContainText('@');                  // tidak ada alamat email pribadi di halaman publik
});
