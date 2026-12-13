import { expect } from '@playwright/test';
import writeExcelFile from 'write-excel-file/universal';
import { writeFileSync } from 'node:fs';

let nomor = 0;
export const unik = () => `${Date.now()}${++nomor}`;

const EMULATOR_AUTH = 'http://127.0.0.1:9099/emulator/v1/projects/demo-kuis';

// Membuka tautan aktivasi email terbaru untuk `email` (di emulator Auth tersedia lewat daftar oobCodes).
export async function aktifkanEmail(email) {
  for (let i = 0; i < 40; i++) {
    const { oobCodes = [] } = await (await fetch(`${EMULATOR_AUTH}/oobCodes`)).json();
    const kode = oobCodes.filter(c => c.email === email && c.requestType === 'VERIFY_EMAIL').pop();
    if (kode) { await fetch(kode.oobLink); return; }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Email aktivasi untuk ${email} tidak ditemukan`);
}

// Jumlah email aktivasi yang sudah dikirim ke `email`.
export async function jumlahEmailAktivasi(email) {
  const { oobCodes = [] } = await (await fetch(`${EMULATOR_AUTH}/oobCodes`)).json();
  return oobCodes.filter(c => c.email === email && c.requestType === 'VERIFY_EMAIL').length;
}

// Mengisi formulir Daftar lalu menunggu layar "Cek email Anda". Mengembalikan email yang dipakai.
export async function daftarTanpaAktivasi(page, nama = 'Guru Uji', email = `guru${unik()}@uji.id`) {
  await page.goto('/login');
  await page.click('#sw');
  await page.fill('#nama', nama);
  await page.fill('#email', email);
  await page.fill('#pw', 'rahasia1');
  await page.click('form#f button[type=submit]');
  await page.waitForSelector('#verifikasi');
  return email;
}

// Mendaftarkan guru baru lewat formulir, mengaktifkan emailnya lewat tautan aktivasi, dan menunggu dasbor.
// `sambutan: true` membiarkan sambutan login pertama tampil (untuk tes sambutan itu sendiri); selain itu sambutan ditutup.
export async function daftarGuru(page, nama = 'Guru Uji', { sambutan = false } = {}) {
  const email = await daftarTanpaAktivasi(page, nama);
  await aktifkanEmail(email);
  await page.click('#lanjut');
  await page.waitForURL('**/dasbor');
  if (sambutan) return email;
  // Guru yang baru pertama kali masuk melihat sambutan (modal) yang menutupi dasbor; tes menutupnya seperti guru sungguhan.
  await page.locator('#selamatDlg').waitFor({ state: 'visible', timeout: 8000 });
  await page.click('#selamatTidak');
  await page.locator('#selamatDlg').waitFor({ state: 'detached', timeout: 3000 }).catch(() => {});
  return email;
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
