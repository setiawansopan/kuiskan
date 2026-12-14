import { test, expect } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { daftarGuru, perangkat, pinDariUrl, tulisKuisExcel, imporKuis } from './helpers.js';
import { KAIH7 } from '../../src/templates/kaih7.js';
import { keJSON } from '../../src/lib/exchange.js';
import { normalKuis } from '../../src/lib/quiz.js';

test('kuis kompetisi: impor Excel, dua peserta bermain sampai peringkat, Excel hasil, dan riwayat', async ({ page, browser }, info) => {
  const berkas = info.outputPath('kuis.xlsx');
  await tulisKuisExcel(berkas);
  await daftarGuru(page);
  await imporKuis(page, berkas);
  await page.click('[data-a="main"]');
  await page.waitForURL('**/sesi/*');
  const pin = pinDariUrl(page);
  expect(pin).toMatch(/^[1-9]\d{5}$/);
  await expect(page.locator('.qr svg')).toBeVisible();

  const a = await perangkat(browser), b = await perangkat(browser);
  for (const [p, nama] of [[a.page, 'Andi'], [b.page, 'Budi']]) {
    await p.goto(`/join/${pin}`);
    await p.fill('#nama', nama);
    await p.click('button[type=submit]');
    await expect(p.locator('#jml')).toBeVisible();
  }
  await expect(page.locator('.chip')).toHaveCount(2);
  await expect(a.page.locator('#jml')).toContainText('2 peserta', { timeout: 8000 });   // hitungan di HP peserta berasal dari guru (tanpa mengunduh daftar pemain)
  await page.click('#mulai');

  // soal 1 (satu jawaban, kunci B): Andi benar, Budi salah. Soal ditutup otomatis saat semua menjawab.
  await a.page.click('.opsi[data-h="B"]');
  await b.page.click('.opsi[data-h="A"]');
  await expect(page.locator('#lanjut')).toBeVisible();
  await expect(a.page.locator('body')).toContainText('Benar!');
  await expect(b.page.locator('body')).toContainText('Kurang tepat');
  await page.click('#lanjut');

  // soal 2 (banyak jawaban, kunci A,C): Andi benar, Budi tidak menjawab; guru menutup manual.
  await a.page.locator('.opsi[data-h="A"]').click();
  await a.page.locator('.opsi[data-h="C"]').click();
  await a.page.click('#kirim');
  await expect(page.locator('#terjawab')).toContainText('1 dari 2');
  await page.click('#tutup');
  await expect(page.locator('#lanjut')).toBeVisible();
  await expect(b.page.locator('body')).toContainText('tidak menjawab');
  await page.click('#lanjut');

  // soal 3 (benar/salah, kunci A): Budi benar.
  await b.page.click('.opsi[data-h="A"]');
  await expect(page.locator('#terjawab')).toContainText('1 dari 2');
  await page.click('#tutup');
  await expect(page.locator('#lanjut')).toContainText('hasil akhir');
  await page.click('#lanjut');

  await expect(page.locator('#unduh')).toBeVisible();
  const papan = page.locator('.papan').first();
  await expect(papan.locator('li').first()).toContainText('Andi');
  await expect(a.page.locator('body')).toContainText('Peringkat 1 dari 2');
  await expect(a.page.locator('.papan li')).toHaveCount(2);                      // tiga teratas (di sini dua pemain) dari papan guru
  await expect(a.page.locator('.papan li').first()).toContainText('Andi');
  const [unduh] = await Promise.all([page.waitForEvent('download'), page.click('#unduh')]);
  expect(unduh.suggestedFilename()).toMatch(/\.xlsx$/);

  // peserta yang datang setelah sesi selesai ditolak
  const c = await perangkat(browser);
  await c.page.goto(`/join/${pin}`);
  await expect(c.page.locator('body')).toContainText('sudah selesai');

  page.once('dialog', d => d.accept());
  await page.click('#akhir');
  await page.waitForURL('**/dasbor');
  // HP peserta sudah melepas semua listener saat hasil akhir lengkap: layar hasil tetap tampil walau sesi ditutup pemandu
  await page.waitForTimeout(1500);
  await expect(a.page.locator('body')).toContainText('Peringkat 1 dari 2');
  await expect(a.page.locator('body')).not.toContainText('Sesi sudah ditutup');
  await page.goto('/riwayat');
  await expect(page.locator('#isi')).toContainText('Kompetisi');
  for (const x of [a, b, c]) await x.context.close();
});

test('PIN yang tidak ada dan PIN bukan angka memberi pesan', async ({ browser }) => {
  const x = await perangkat(browser);
  await x.page.goto('/join/999999');
  await expect(x.page.locator('body')).toContainText('PIN tidak ditemukan');
  await x.page.goto('/join/abc');
  await expect(x.page.locator('body')).toContainText('PIN tidak valid');
  await x.context.close();
});

test('survei 7 KAIH: kesimpulan tampil dan sesi dilanjutkan setelah pemandu memuat ulang', async ({ page, browser }, info) => {
  const berkas = info.outputPath('kaih7.json');
  writeFileSync(berkas, keJSON(normalKuis(KAIH7)));   // template tidak lagi punya tombol; masuk lewat impor JSON
  await daftarGuru(page);
  await expect(page.locator('#tpl')).toHaveCount(0);
  await imporKuis(page, berkas);
  await page.click('[data-a="main"]');
  await page.waitForURL('**/sesi/*');
  const pin = pinDariUrl(page);
  const p = await perangkat(browser);
  await p.page.goto(`/join/${pin}`);
  await p.page.fill('#nama', 'Sinta');
  await p.page.click('button[type=submit]');
  await expect(page.locator('.chip')).toHaveCount(1);
  await page.click('#mulai');
  for (let i = 0; i < 10; i++) {
    await expect(page.locator('#tutup')).toBeVisible();
    if (i === 3) { await page.reload(); await expect(page.locator('body')).toContainText('Soal 4 dari'); }
    await expect(p.page.locator('.opsi:not([disabled])').first()).toBeVisible();
    const banyak = await p.page.locator('#kirim').count();
    await p.page.locator('.opsi').first().click();
    if (banyak) await p.page.click('#kirim');
    await expect(page.locator('#lanjut')).toBeVisible();
    await page.click('#lanjut');
  }
  await expect(page.locator('.kesimpulan')).toContainText('SUDAH SIAP');
  await p.context.close();
});

test('+ Buat kuis: draf baru tersimpan dan editor terbuka tanpa galat', async ({ page }) => {
  await daftarGuru(page);
  await page.click('#baru');
  await page.waitForURL('**/kuis/*/edit');
  await page.goto('/dasbor');
  await expect(page.locator('.err')).toHaveCount(0);
  await expect(page.locator('[data-a="main"]').first()).toBeVisible();   // kuisnya ada di daftar
});

test('dasbor: kuis terbaru di atas, urutan tidak berubah saat kuis lama disunting, tiap kuis satu baris penuh', async ({ page }) => {
  await daftarGuru(page);
  for (const judul of ['Kuis Pertama', 'Kuis Kedua']) {
    await page.click('#baru');
    await page.waitForURL('**/kuis/*/edit');
    await page.fill('#jd', judul);
    await page.click('#sv');
    await expect(page.locator('#status')).toHaveText('Tersimpan ✓');
    await page.goto('/dasbor');
  }
  const judul = () => page.locator('.daftar .item h3').allTextContents();
  await expect.poll(judul).toEqual(['Kuis Kedua', 'Kuis Pertama']);

  // Menyunting kuis lama memperbarui updatedAt, tetapi urutan mengikuti waktu dibuat.
  await page.locator('.daftar .item', { hasText: 'Kuis Pertama' }).locator('summary').click();
  await page.locator('.daftar .item', { hasText: 'Kuis Pertama' }).getByRole('menuitem', { name: 'Ubah soal' }).click();
  await page.waitForURL('**/kuis/*/edit');
  await page.fill('#jd', 'Kuis Pertama (revisi)');
  await page.click('#sv');
  await expect(page.locator('#status')).toHaveText('Tersimpan ✓');
  await page.goto('/dasbor');
  await expect.poll(judul).toEqual(['Kuis Kedua', 'Kuis Pertama (revisi)']);

  // Satu baris penuh: kartu selebar daftar, tombol aksi di sisi kanan judul.
  const kartu = page.locator('.daftar .item').first();
  const kb = await kartu.boundingBox(), dasar = await page.locator('.daftar').boundingBox();
  expect(kb.width).toBeGreaterThan(dasar.width - 2);
  const ji = await kartu.locator('h3').boundingBox(), ak = await kartu.locator('.aksi').boundingBox();
  expect(ak.x).toBeGreaterThan(ji.x + ji.width - 1);
  // Navbar tidak lagi memuat tulisan "Kuiskan".
  await expect(page.locator('.shell-top b')).toHaveCount(0);
});

test('editor kuis: opsi jawaban tersusun ke bawah, satu opsi per baris, dan teksnya terbaca', async ({ page }) => {
  await daftarGuru(page);
  await page.click('#baru');
  await page.waitForURL('**/kuis/*/edit');
  await page.selectOption('#md', 'kompetisi');              // mode kompetisi menampilkan pilihan "benar" di tiap opsi
  for (let i = 0; i < 3; i++) await page.click('[data-act="addo"]');   // dari 2 menjadi 5 opsi
  const baris = page.locator('.opsi-edit .orow');
  const n = await baris.count();
  expect(n).toBeGreaterThanOrEqual(5);
  const kotak = [];
  for (let i = 0; i < n; i++) kotak.push(await baris.nth(i).boundingBox());
  for (let i = 1; i < n; i++) {
    expect(kotak[i].y).toBeGreaterThan(kotak[i - 1].y + kotak[i - 1].height - 1);   // tiap opsi di bawah yang sebelumnya
    expect(Math.abs(kotak[i].x - kotak[0].x)).toBeLessThan(2);                      // sejajar di sisi kiri
  }
  expect(kotak[0].width).toBeGreaterThan(300);                                      // kolom isian lebar, bukan kotak kecil
  const input = await baris.first().locator('input[data-f=o]').boundingBox();
  expect(input.width).toBeGreaterThan(200);
  // gaya tombol jawaban peserta (.opsi, teks putih) tidak boleh bocor ke editor
  await expect(page.locator('.opsi-edit')).toHaveCSS('display', 'grid');
  await expect(page.locator('.opsi-edit label.kunci').first()).not.toHaveCSS('color', 'rgb(255, 255, 255)');
});

test('editor kuis: mengisi opsi lalu menambah soal tidak merusak daftar opsi', async ({ page }) => {
  await daftarGuru(page);
  await page.click('#baru');
  await page.waitForURL('**/kuis/*/edit');
  const galat = [];
  page.on('pageerror', e => galat.push(e.message));
  const soal1 = page.locator('#daftar .qcard').first();
  await soal1.locator('textarea[data-f=t]').fill('Apa ibu kota Indonesia?');
  await soal1.locator('input[data-f=o]').nth(0).fill('Bandung');
  await soal1.locator('input[data-f=o]').nth(1).fill('Jakarta');   // fill lalu pindah fokus memicu peristiwa change
  await page.click('#tambah');
  await expect(page.locator('#daftar .qcard')).toHaveCount(2);
  await expect(soal1.locator('input[data-f=o]').nth(1)).toHaveValue('Jakarta');
  expect(galat).toEqual([]);
});

test('kode QR di layar lobi besar supaya terbaca dari jauh, dan tetap muat di layar kecil', async ({ page }, info) => {
  const berkas = info.outputPath('kuis.xlsx');
  await tulisKuisExcel(berkas);
  await daftarGuru(page);
  await imporKuis(page, berkas);
  await page.setViewportSize({ width: 1100, height: 700 });
  await page.click('[data-a="main"]');
  await page.waitForURL('**/sesi/*');
  const qr = page.locator('.qr');
  await expect(qr.locator('svg')).toBeVisible();
  const besar = await qr.boundingBox();
  expect(besar.width).toBeGreaterThanOrEqual(340);          // sebelumnya paling besar 240 px
  expect(Math.abs(besar.width - besar.height)).toBeLessThan(2);   // tetap persegi
  await page.setViewportSize({ width: 360, height: 700 });
  const kecil = await qr.boundingBox();
  expect(kecil.x).toBeGreaterThanOrEqual(0);
  expect(kecil.x + kecil.width).toBeLessThanOrEqual(360);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
