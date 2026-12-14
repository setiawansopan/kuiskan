import { test, expect } from '@playwright/test';
import { daftarGuru, perangkat, bacaDb } from './helpers.js';

// Entri indeks kelompok tersimpan (di akun mana pun) dengan judul itu, atau undefined.
async function indeksKelompok(judul) {
  const semua = (await bacaDb('kelompokIndeks')) || {};
  return Object.values(semua).flatMap(o => Object.values(o)).find(x => x.judul === judul);
}

const NAMA = ['Andi', 'Budi', 'Citra', 'Dewi', 'Eko', 'Fani'];

async function bagiKetik(page) {
  await page.click('.tab[data-t=kelompok]');
  await page.click('#kelKetik');
  await page.waitForURL('**/kelompok');
  await page.fill('#kelNama', NAMA.join('\n'));
  await page.fill('#kelNilai', '2');
  await page.click('#kelBagi');
  await expect(page.locator('.kel-kartu')).toHaveCount(2);
}

test('kelompok tersimpan: simpan hasil pembagian, buka lagi di pertemuan berikutnya, cari nama, ubah judul, hapus', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await daftarGuru(page);
  await bagiKetik(page);
  // kotak simpan baru muncul setelah ada hasil, dan tidak menyimpan apa pun sebelum ditekan
  await expect(page.locator('#kelSimpanBox')).toBeVisible();
  await page.fill('#kelSimpanJudul', 'Proyek IPA 7A');
  await page.click('#kelSimpan');
  await expect(page.locator('#kelSimpanInfo')).toContainText('Tersimpan');
  expect(await indeksKelompok('Proyek IPA 7A')).toMatchObject({ jumlahKelompok: 2, jumlahNama: 6 });   // indeks dasbor ikut tertulis
  // acak ulang: pesan "Tersimpan" hilang karena hasilnya baru
  await page.click('#kelBagi');
  await expect(page.locator('#kelSimpanInfo')).toHaveText('');

  // pertemuan berikutnya: muat ulang seluruh aplikasi, daftar masih ada di tab Kelompok
  await page.goto('/dasbor');
  await page.click('.tab[data-t=kelompok]');
  const baris = page.locator('#kelTersimpan .item', { hasText: 'Proyek IPA 7A' });
  await expect(baris).toHaveCount(1);
  await expect(baris).toContainText('2 kelompok, 6 nama');
  await baris.getByText('Buka').click();
  await page.waitForURL('**/kelompok-tersimpan/*');
  await expect(page.locator('#ksJudul')).toHaveText('Proyek IPA 7A');
  await expect(page.locator('.kel-kartu')).toHaveCount(2);
  for (const n of NAMA) await expect(page.locator('.kel-kartu li', { hasText: n })).toHaveCount(1);

  // pengingat: cari nama siswa yang lupa kelompoknya
  await page.fill('#ksCari', 'dew');
  await expect(page.locator('#ksHasilCari')).toContainText('Dewi: Kelompok');
  await expect(page.locator('.kel-sorot')).toHaveCount(1);
  await expect(page.locator('.kel-sorot')).toHaveText('Dewi');
  await expect(page.locator('.kel-kena')).toHaveCount(1);
  await page.fill('#ksCari', 'zzz');
  await expect(page.locator('#ksHasilCari')).toContainText('tidak ada');
  await page.fill('#ksCari', '');
  await expect(page.locator('.kel-sorot')).toHaveCount(0);

  // salin teks memuat judul dan semua nama
  await page.click('#ksSalin');
  await expect(page.locator('#ksSalin')).toHaveText('Tersalin ✓');
  const teks = await page.evaluate(() => navigator.clipboard.readText());
  expect(teks).toContain('Proyek IPA 7A');
  for (const n of NAMA) expect(teks).toContain(n);

  // ubah judul
  page.once('dialog', d => d.accept('Proyek Baru'));
  await page.click('#ksUbah');
  await expect(page.locator('#ksJudul')).toHaveText('Proyek Baru');
  expect(await indeksKelompok('Proyek IPA 7A')).toBeUndefined();
  expect(await indeksKelompok('Proyek Baru')).toMatchObject({ jumlahKelompok: 2, jumlahNama: 6 });   // judul di indeks ikut berubah

  // tetap ada setelah muat ulang halaman
  await page.reload();
  await expect(page.locator('#ksJudul')).toHaveText('Proyek Baru');
  await expect(page.locator('.kel-kartu')).toHaveCount(2);

  // hapus: kembali ke tab Kelompok dan daftarnya kosong
  page.once('dialog', d => d.accept());
  await page.click('#ksHapus');
  await page.waitForURL('**/dasbor');
  await expect(page.locator('.tab[data-t=kelompok]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#tabisi .empty')).toContainText('Belum ada kelompok tersimpan');   // kotak putih, sama seperti tab lain yang masih kosong
  await expect(page.locator('#kelTersimpan')).toHaveCount(0);
  expect(await indeksKelompok('Proyek Baru')).toBeUndefined();                                      // indeks ikut terhapus
});

test('kelompok tersimpan: hasil dari peserta yang masuk sendiri juga bisa disimpan, dan tidak terlihat akun lain', async ({ page, browser }) => {
  await daftarGuru(page, 'Bu Pemilik');
  await page.click('.tab[data-t=kelompok]');
  await page.fill('#kelJudul', 'Diskusi Bab 3');
  await page.click('#kelBuka');
  await page.waitForURL('**/kelompok/*');
  const pin = page.url().split('/').pop();
  const peserta = [];
  for (const nama of ['Rani', 'Sinta', 'Tono', 'Umar']) {
    const x = await perangkat(browser);
    await x.page.goto(`/join/${pin}`);
    await x.page.fill('#nm', nama);
    await x.page.click('form#f button[type=submit]');
    await expect(x.page.locator('.besar')).toHaveText(nama);
    peserta.push(x);
  }
  await expect(page.locator('#jml')).toHaveText('4 peserta');
  await expect(page.locator('#kelSimpanBox')).toBeHidden();         // belum dibagi: belum ada yang disimpan
  await page.fill('#kelNilai', '2');
  await page.click('#kelBagi');
  await expect(page.locator('.kel-kartu')).toHaveCount(2);
  await expect(page.locator('#kelSimpanJudul')).toHaveValue('Diskusi Bab 3');   // judul topik jadi usulan
  await page.click('#kelSimpan');
  await expect(page.locator('#kelSimpanInfo')).toContainText('Tersimpan');

  // data di database berisi nama saja (tanpa uid peserta)
  const sem = JSON.stringify(await bacaDb('kelompokSimpan'));
  expect(sem).toContain('Rani');
  expect(sem).not.toContain('"uid"');

  await page.goto('/dasbor');
  await page.click('.tab[data-t=kelompok]');
  await expect(page.locator('#kelTersimpan')).toContainText('Diskusi Bab 3');
  await expect(page.locator('#kelTersimpan')).toContainText('2 kelompok, 4 nama');

  // guru lain tidak melihatnya
  const lain = await browser.newContext(); const g = await lain.newPage();
  await daftarGuru(g, 'Bu Lain');
  await g.click('.tab[data-t=kelompok]');
  await expect(g.locator('#kelTersimpan')).toHaveCount(0);
  await expect(g.locator('#tabisi .empty')).toContainText('Belum ada kelompok tersimpan');
  await lain.close();
  for (const x of peserta) await x.context.close();
});
