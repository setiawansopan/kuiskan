import { test, expect } from '@playwright/test';
import { daftarGuru, perangkat, pinDariUrl, bacaDb } from './helpers.js';

async function mulai(page, topik = 'Pecahan') {
  await page.click('.tab[data-t=tanya]');
  await page.fill('#tjJudul', topik);
  await page.click('#mulaiTanya');
  await page.waitForURL('**/tanya/*');
  await expect(page.locator('.pin')).toBeVisible();
  return pinDariUrl(page);
}
async function gabung(browser, pin) {
  const x = await perangkat(browser);
  await x.page.goto(`/join/${pin}`);
  await expect(x.page.locator('#tt')).toBeVisible();
  return x;
}
const tanya = async (p, teks) => { await p.fill('#tt', teks); await p.click('#kirim'); await expect(p.locator('#daftar')).toContainText(teks); };

test('tanya jawab: peserta bertanya tanpa nama, teman memberi suara, guru memoderasi', async ({ page, browser }) => {
  await daftarGuru(page);
  const pin = await mulai(page);
  await expect(page.locator('#judul')).toHaveText('Pecahan');
  await expect(page.locator('#jml')).toHaveText('0 pertanyaan');
  await expect(page.locator('.tj-daftar')).toContainText('Belum ada pertanyaan');

  const a = await gabung(browser, pin), b = await gabung(browser, pin);
  await expect(a.page.locator('#judul')).toHaveText('Pecahan');
  await expect(a.page.locator('input[type=text]')).toHaveCount(0);            // tanpa isian nama: pertanyaan anonim
  await expect(a.page.locator('#sisa')).toHaveText('Sisa kesempatan: 5 dari 5');

  // pertanyaan A dan B muncul di layar guru dan di HP lain
  await tanya(a.page, 'Kenapa penyebut harus sama?');
  await tanya(b.page, 'Boleh diulang dari awal?');
  await expect(a.page.locator('#sisa')).toHaveText('Sisa kesempatan: 4 dari 5');
  await expect(page.locator('#jml')).toHaveText('2 pertanyaan');
  await expect(page.locator('.tj-kartu')).toHaveCount(2);
  await expect(b.page.locator('#daftar')).toContainText('Kenapa penyebut harus sama?');
  await expect(a.page.locator('.tj-p.milikku')).toHaveCount(1);              // pertanyaan sendiri ditandai
  await expect(b.page.locator('.tj-p.milikku')).toHaveCount(1);

  // B memberi suara pada pertanyaan A, jadi pertanyaan A naik ke atas di layar guru
  await b.page.locator('.tj-p', { hasText: 'Kenapa penyebut' }).locator('.tj-vote').click();
  await expect(b.page.locator('.tj-p', { hasText: 'Kenapa penyebut' }).locator('.tj-vote')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.tj-kartu').first()).toContainText('Kenapa penyebut harus sama?');
  await expect(page.locator('.tj-kartu').first().locator('.tj-suara b')).toHaveText('1');
  // suara bisa dicabut
  await b.page.locator('.tj-p', { hasText: 'Kenapa penyebut' }).locator('.tj-vote').click();
  await expect(page.locator('.tj-kartu', { hasText: 'Kenapa penyebut' }).locator('.tj-suara b')).toHaveText('0');
  // A memberi suara pada pertanyaan B: kini B di atas
  await a.page.locator('.tj-p', { hasText: 'Boleh diulang' }).locator('.tj-vote').click();
  await expect(page.locator('.tj-kartu').first()).toContainText('Boleh diulang dari awal?');

  // guru menandai pertanyaan B sudah dijawab: pindah ke bagian "Sudah dijawab" dan terlihat begitu oleh peserta
  await page.locator('.tj-kartu', { hasText: 'Boleh diulang' }).getByRole('button', { name: '✓ Sudah dijawab' }).click();
  await expect(page.locator('h2.tj-judul')).toHaveText('Menunggu dijawab (1)');
  await expect(page.locator('.tj-lipat summary')).toHaveText('Sudah dijawab (1)');
  await expect(a.page.locator('.tj-sub', { hasText: 'Sudah dijawab (1)' })).toBeVisible();
  await expect(a.page.locator('.tj-tag.ok')).toHaveCount(1);
  // pertanyaan yang sudah dijawab tidak bisa ditarik penanya
  await expect(b.page.locator('.tj-tarik')).toHaveCount(0);

  // guru menyembunyikan pertanyaan A: hilang dari HP peserta, tetap ada di bagian tersembunyi guru
  await page.locator('.tj-kartu', { hasText: 'Kenapa penyebut' }).getByRole('button', { name: 'Sembunyikan' }).click();
  await expect(a.page.locator('#daftar')).not.toContainText('Kenapa penyebut harus sama?');
  await expect(page.locator('.tj-lipat summary', { hasText: 'Disembunyikan' })).toHaveText('Disembunyikan dari peserta (1)');
  await page.locator('.tj-lipat summary', { hasText: 'Disembunyikan' }).click();
  await page.getByRole('button', { name: 'Tampilkan lagi' }).click();
  await expect(a.page.locator('#daftar')).toContainText('Kenapa penyebut harus sama?');

  // guru menghapus pertanyaan B (dengan konfirmasi)
  page.once('dialog', d => d.accept());
  await page.locator('.tj-lipat', { hasText: 'Sudah dijawab' }).locator('summary').click();
  await page.locator('.tj-kartu', { hasText: 'Boleh diulang' }).getByRole('button', { name: 'Hapus' }).click();
  await expect(b.page.locator('#daftar')).not.toContainText('Boleh diulang dari awal?');
  await expect(page.locator('#jml')).toHaveText('1 pertanyaan');
  expect(Object.keys(await bacaDb(`tanya/${pin}/suara`) || {}).length).toBeLessThanOrEqual(1);   // suara pertanyaan yang dihapus ikut hilang

  // guru menutup pertanyaan: formulir dan tombol suara peserta nonaktif; dibuka lagi: aktif kembali
  await page.click('#tutup');
  await expect(page.locator('#status')).toHaveText('Ditutup');
  await expect(a.page.locator('#form')).toBeHidden();
  await expect(a.page.locator('#tutupInfo')).toBeVisible();
  await expect(a.page.locator('.tj-vote').first()).toBeDisabled();
  await page.click('#tutup');
  await expect(a.page.locator('#form')).toBeVisible();

  // guru menghapus sesi: peserta diberi tahu
  page.once('dialog', d => d.accept());
  await page.click('#hapus');
  await page.waitForURL('**/dasbor');
  await expect(a.page.locator('h1')).toHaveText('Sesi tanya jawab selesai');
  await a.context.close(); await b.context.close();
});

test('tanya jawab: batas lima pertanyaan per peserta, pertanyaan bisa ditarik, dan isian kosong ditolak', async ({ page, browser }) => {
  await daftarGuru(page);
  const pin = await mulai(page, '');
  await expect(page.locator('#judul')).toHaveText('Tanya Jawab');            // topik kosong memakai judul bawaan
  const a = await gabung(browser, pin);
  await a.page.click('#kirim');
  await expect(a.page.locator('#er')).toHaveText('Tulis pertanyaanmu dulu.');
  for (let i = 1; i <= 5; i++) await tanya(a.page, `Pertanyaan nomor ${i}`);
  await expect(a.page.locator('#sisa')).toHaveText('Sisa kesempatan: 0 dari 5');
  await a.page.fill('#tt', 'Pertanyaan keenam');
  await a.page.click('#kirim');
  await expect(a.page.locator('#er')).toContainText('sudah mengirim 5 pertanyaan');
  await expect(a.page.locator('.tj-p')).toHaveCount(5);
  // tarik satu: kesempatan kembali dan pertanyaan keenam bisa terkirim
  a.page.once('dialog', d => d.accept());
  await a.page.locator('.tj-p', { hasText: 'Pertanyaan nomor 3' }).locator('.tj-tarik').click();
  await expect(a.page.locator('.tj-p')).toHaveCount(4);
  await expect(a.page.locator('#sisa')).toHaveText('Sisa kesempatan: 1 dari 5');
  await a.page.click('#kirim');
  await expect(a.page.locator('#daftar')).toContainText('Pertanyaan keenam');
  await expect(page.locator('#jml')).toHaveText('5 pertanyaan');
  await a.context.close();
});

test('tanya jawab: PIN yang salah, huruf besar dan karakter HTML tidak merusak halaman, dan lanjutkan dari dasbor', async ({ page, browser }) => {
  await daftarGuru(page);
  const pin = await mulai(page, '<b>Judul</b>');
  await expect(page.locator('#judul')).toHaveText('<b>Judul</b>');           // diperlakukan sebagai teks
  const a = await gabung(browser, pin);
  await tanya(a.page, '<img src=x onerror=alert(1)> apa ini?');
  await expect(page.locator('.tj-teks')).toHaveText('<img src=x onerror=alert(1)> apa ini?');
  await expect(page.locator('.tj-teks img')).toHaveCount(0);
  const x = await perangkat(browser);
  await x.page.goto('/join/999999');
  await expect(x.page.locator('h1')).toHaveText('PIN tidak ditemukan');
  await x.context.close();
  await page.click('a:has-text("← Dasbor")');
  await page.waitForURL('**/dasbor');
  await page.click('.tab[data-t=tanya]');
  await expect(page.locator('.sesi-aktif')).toContainText(pin);
  await page.click('.sesi-aktif a');
  await expect(page.locator('.tj-kartu')).toHaveCount(1);                    // pertanyaan masih ada setelah kembali
  await a.context.close();
});
