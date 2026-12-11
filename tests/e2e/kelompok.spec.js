import { test, expect } from '@playwright/test';
import { daftarGuru, perangkat, pinDariUrl, bacaDb } from './helpers.js';

async function masuk(browser, pin, nama) {
  const x = await perangkat(browser);
  await x.page.goto(`/join/${pin}`);
  await x.page.fill('#nm', nama);
  await x.page.click('form#f button[type=submit]');
  await expect(x.page.locator('.besar')).toHaveText(nama);
  x.nama = nama;
  return x;
}
async function bukaLive(page, topik = 'Diskusi Bab 3') {
  await page.click('.tab[data-t=kelompok]');
  await page.fill('#kelJudul', topik);
  await page.click('#kelBuka');
  await page.waitForURL('**/kelompok/*');
  await expect(page.locator('.pin')).toBeVisible();
  return pinDariUrl(page);
}

test('kelompok: ketik nama, daftar Roda Putar bisa dipakai, bagi rata, acak ulang, tema hewan, dan salin teks', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await daftarGuru(page);
  // daftar tersimpan di Roda Putar
  await page.click('.tab[data-t=roda]');
  await page.click('#baruRoda');
  await page.waitForURL('**/roda/*');
  await page.fill('#jd', 'Kelas 7A');
  await page.fill('#nm', ['Andi', 'Budi', 'Citra', 'Dewi', 'Eko', 'Fani', 'Gita'].join('\n'));
  await page.click('#sv');
  await expect(page.locator('#status')).toHaveText('Tersimpan ✓');
  await page.click('a:has-text("← Dasbor")');
  await page.waitForURL('**/dasbor');

  await page.click('.tab[data-t=kelompok]');
  await expect(page.locator('#kelBuka')).toBeVisible();                      // dua pilihan: ketik nama dan siswa masuk sendiri
  await page.click('#kelKetik');
  await page.waitForURL('**/kelompok');
  await expect(page.locator('h1')).toHaveText('Bagi kelompok');
  await page.selectOption('#kelDaftar', { label: 'Kelas 7A (7 nama)' });
  await expect(page.locator('#kelNama')).toHaveValue('Andi\nBudi\nCitra\nDewi\nEko\nFani\nGita');
  await expect(page.locator('#kelHitung')).toContainText('7 nama');

  await page.fill('#kelNilai', '3');
  await page.click('#kelBagi');
  const kartu = page.locator('.kel-kartu');
  await expect(kartu).toHaveCount(3);
  const ukuran = (await kartu.evaluateAll(k => k.map(e => e.querySelectorAll('li').length))).sort();
  expect(ukuran).toEqual([2, 2, 3]);
  const anggota = async () => (await page.locator('.kel-kartu li').allTextContents()).sort();
  const semua = ['Andi', 'Budi', 'Citra', 'Dewi', 'Eko', 'Fani', 'Gita'];
  expect(await anggota()).toEqual(semua);
  await expect(page.locator('.kel-kartu h3').first()).toContainText('Kelompok 1');
  await expect(page.locator('#kelBagi')).toHaveText('Acak ulang');
  const susunan = async () => (await kartu.evaluateAll(k => k.map(e => [...e.querySelectorAll('li')].map(l => l.textContent).join(',')))).join('|');
  const awal = await susunan();
  let berubah = false;
  for (let i = 0; i < 8 && !berubah; i++) { await page.click('#kelBagi'); berubah = (await susunan()) !== awal; }
  expect(berubah).toBe(true);
  expect(await anggota()).toEqual(semua);

  await page.selectOption('#kelMode', 'anggota');
  await expect(kartu).toHaveCount(0);                                        // ganti mode mengosongkan hasil lama
  await page.fill('#kelNilai', '2');
  await page.selectOption('#kelTema', 'hewan');
  await page.click('#kelBagi');
  await expect(kartu).toHaveCount(4);                                        // 7 nama, 2 per kelompok = 4 kelompok
  await expect(page.locator('.kel-kartu h3').first()).toContainText('Elang');
  await page.click('#kelSalin');
  await expect(page.locator('#kelSalin')).toHaveText('Tersalin ✓');
  const teks = await page.evaluate(() => navigator.clipboard.readText());
  expect(teks).toContain('*Elang*');
  for (const n of semua) expect(teks).toContain(`• ${n}`);

  // mengubah nama mengosongkan hasil lama; nama diingat setelah memuat ulang
  await page.fill('#kelNama', 'Andi\nBudi\nCitra');
  await expect(kartu).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#kelNama')).toHaveValue('Andi\nBudi\nCitra');
});

test('kelompok: masukan salah ditolak dengan pesan, Enter membagi', async ({ page }) => {
  await daftarGuru(page);
  await page.goto('/kelompok');
  await page.fill('#kelNama', 'Andi');
  await page.click('#kelBagi');
  await expect(page.locator('#kelEr')).toContainText('minimal dua nama');
  await page.fill('#kelNama', 'Andi\nBudi\nCitra');
  await page.fill('#kelNilai', '9');
  await page.click('#kelBagi');
  await expect(page.locator('#kelEr')).toContainText('paling banyak 3');
  await page.fill('#kelNilai', '0');
  await page.click('#kelBagi');
  await expect(page.locator('#kelEr')).toContainText('minimal 1');
  await expect(page.locator('.kel-kartu')).toHaveCount(0);
  await page.fill('#kelNilai', '1');
  await page.press('#kelNilai', 'Enter');
  await expect(page.locator('.kel-kartu')).toHaveCount(1);
  await expect(page.locator('.kel-kartu li')).toHaveCount(3);
  await expect(page.locator('#kelEr')).toHaveText('');
});

test('kelompok: siswa masuk lewat PIN, guru membagi, dan kelompok tampil di HP tiap siswa', async ({ page, browser }) => {
  await daftarGuru(page);
  const pin = await bukaLive(page);
  await expect(page.locator('#judul')).toHaveText('Diskusi Bab 3');
  await expect(page.locator('#jml')).toHaveText('0 peserta');
  await page.click('#kelBagi');
  await expect(page.locator('#er')).toContainText('minimal dua nama');       // belum ada peserta

  const a = await masuk(browser, pin, 'Andi'), b = await masuk(browser, pin, 'Budi'), c = await masuk(browser, pin, 'Citra');
  await expect(page.locator('#jml')).toHaveText('3 peserta');
  await expect(page.locator('#chip')).toContainText('Citra');
  await expect(a.page.locator('.muted')).toContainText('Menunggu guru membagi kelompok');

  await page.fill('#kelNilai', '2');
  await page.click('#kelBagi');
  await expect(page.locator('.kel-kartu')).toHaveCount(2);
  expect((await page.locator('.kel-kartu li').allTextContents()).sort()).toEqual(['Andi', 'Budi', 'Citra']);
  await expect(page.locator('#kelInfo')).toHaveText('Kelompok juga tampil di HP tiap peserta.');

  // tiap HP menampilkan kelompoknya sendiri dan teman sekelompok yang sama dengan layar guru
  const peta = {};
  for (const g of await page.locator('.kel-kartu').all()) {
    const namaGrup = (await g.locator('h3').textContent()).replace(/\s*\d+ orang$/, '').trim();
    peta[namaGrup] = (await g.locator('li').allTextContents()).sort();
  }
  for (const x of [a, b, c]) {
    await expect(x.page.locator('.kel-nama')).toBeVisible();
    const namaGrup = (await x.page.locator('.kel-nama').textContent()).trim();
    const teman = (await x.page.locator('.kel-teman li').allTextContents()).sort();
    const harus = peta[namaGrup].filter(n => n !== x.nama).sort();
    expect(teman, `teman ${x.nama}`).toEqual(harus);
    expect(peta[namaGrup]).toContain(x.nama);
  }

  // peserta yang masuk sesudah pembagian belum tercantum, sampai guru mengacak ulang
  const d = await masuk(browser, pin, 'Dewi');
  await expect(d.page.locator('h1')).toHaveText('Guru sudah membagi kelompok');
  await expect(page.locator('#kelInfo')).toContainText('1 peserta belum masuk kelompok');
  await page.click('#kelBagi');
  await expect(page.locator('.kel-kartu li')).toHaveCount(4);
  await expect(d.page.locator('.kel-nama')).toBeVisible();
  await expect(page.locator('#kelInfo')).toHaveText('Kelompok juga tampil di HP tiap peserta.');
  const dbHasil = await bacaDb(`kelompok/${pin}/hasil`);
  expect(dbHasil.no).toBe(2);                                                // nomor pembagian naik

  // guru mengeluarkan peserta: HP-nya kembali ke formulir nama
  await page.locator('.chip-x[aria-label="Keluarkan Dewi"]').click();
  await expect(d.page.locator('h1')).toHaveText('Masuk ke kelompok');
  await expect(page.locator('#jml')).toHaveText('3 peserta');

  // memuat ulang halaman guru: sesi dan hasil tetap ada; lanjutkan dari dasbor
  await page.reload();
  await expect(page.locator('.kel-kartu')).toHaveCount(2);
  await page.click('a:has-text("← Dasbor")');
  await page.waitForURL('**/dasbor');
  await page.click('.tab[data-t=kelompok]');
  await expect(page.locator('.sesi-aktif')).toContainText(pin);

  // tutup sesi: peserta diberi tahu
  await page.click('.sesi-aktif a');
  page.once('dialog', dl => dl.accept());
  await page.click('#tutup');
  await page.waitForURL('**/dasbor');
  await expect(a.page.locator('h1')).toHaveText('Sesi ditutup');
  expect(await bacaDb(`kelompok/${pin}`)).toBeNull();
  for (const x of [a, b, c, d]) await x.context.close();
});

test('kelompok: PIN salah dan huruf khusus pada nama tidak merusak halaman', async ({ page, browser }) => {
  await daftarGuru(page);
  const pin = await bukaLive(page, '<b>Topik</b>');
  await expect(page.locator('#judul')).toHaveText('<b>Topik</b>');
  const a = await masuk(browser, pin, '<img src=x onerror=alert(1)>');
  await expect(page.locator('#chip')).toContainText('<img src=x onerror=alert(1)>');
  await expect(page.locator('#chip img')).toHaveCount(0);
  const x = await perangkat(browser);
  await x.page.goto('/join/999999');
  await expect(x.page.locator('h1')).toHaveText('PIN tidak ditemukan');
  await x.context.close(); await a.context.close();
});
