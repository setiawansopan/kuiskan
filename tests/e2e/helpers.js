import { expect } from '@playwright/test';
import writeExcelFile from 'write-excel-file/universal';
import { writeFileSync } from 'node:fs';

let nomor = 0;
export const unik = () => `${Date.now()}${++nomor}`;

// Mendaftarkan guru baru lewat formulir dan menunggu dasbor.
export async function daftarGuru(page, nama = 'Guru Uji') {
  await page.goto('/login');
  await page.click('#sw');
  await page.fill('#nama', nama);
  await page.fill('#email', `guru${unik()}@uji.id`);
  await page.fill('#pw', 'rahasia1');
  await page.click('form#f button[type=submit]');
  await page.waitForURL('**/dasbor');
}

// Konteks baru (seperti perangkat peserta lain) berukuran ponsel. Mengembalikan { context, page }.
export async function perangkat(browser, lebar = 390, tinggi = 780) {
  const context = await browser.newContext({ viewport: { width: lebar, height: tinggi } });
  return { context, page: await context.newPage() };
}

export const pinDariUrl = page => new URL(page.url()).pathname.split('/').filter(Boolean)[1];

// Berkas Excel kuis kecil (tiga soal) di jalur yang diberikan.
export async function tulisKuisExcel(jalur) {
  const H = ['Soal', 'Jenis', 'A', 'B', 'C', 'Kunci', 'Waktu', 'Poin'];
  const baris = [H,
    ['Ibu kota Indonesia?', 'satu', 'Bandung', 'Jakarta', 'Surabaya', 'B', 20, 'normal'],
    ['Mana bilangan prima?', 'banyak', '2', '4', '7', 'A,C', 30, 'ganda'],
    ['Matahari terbit dari timur.', 'benar-salah', '', '', '', 'A', 10, 'normal']];
  const blob = await writeExcelFile(baris).toArrayBuffer();
  writeFileSync(jalur, Buffer.from(blob));
}

// Mengimpor berkas Excel dari dasbor, lalu kembali ke dasbor (kuis ada di daftar).
export async function imporKuis(page, jalur) {
  await page.goto('/dasbor');
  await page.waitForSelector('#file', { state: 'attached' });
  await page.setInputFiles('#file', jalur);
  await page.waitForURL('**/kuis/*/edit');
  await page.goto('/dasbor');
  await expect(page.locator('[data-a="main"]').first()).toBeVisible();
}

// Mengubah data lewat REST emulator Database (hak admin), mis. untuk memundurkan waktu sesi.
export async function tulisDb(jalur, nilai) {
  const r = await fetch(`http://127.0.0.1:9000/${jalur}.json?ns=demo-kuis-default-rtdb`, {
    method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify(nilai)
  });
  if (!r.ok) throw new Error(`Gagal menulis ${jalur}: ${r.status}`);
}
export async function bacaDb(jalur) {
  const r = await fetch(`http://127.0.0.1:9000/${jalur}.json?ns=demo-kuis-default-rtdb`, { headers: { Authorization: 'Bearer owner' } });
  return r.json();
}
