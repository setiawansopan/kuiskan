import { test, expect } from '@playwright/test';
import { daftarGuru, bacaDb, tulisDb } from './helpers.js';

test('profil: ganti nama, isi dan kosongkan sekolah dan asal daerah (tidak wajib)', async ({ page }) => {
  await daftarGuru(page, 'Bu Sari');
  await expect(page.locator('.shell-top .who')).toHaveText('Bu Sari');
  await page.click('.shell-top .who');                               // nama di bilah atas membuka profil
  await page.waitForURL('**/profil');
  await expect(page.locator('h1')).toHaveText('Profil');
  await expect(page.locator('#pNama')).toHaveValue('Bu Sari');
  await expect(page.locator('#pSekolah')).toHaveValue('');           // opsional: awalnya kosong
  await expect(page.locator('.profil-akun')).toContainText('@uji.id');

  // simpan hanya nama baru: sekolah dan daerah tidak diwajibkan
  await page.fill('#pNama', '  Bu   Sari Dewi ');
  await page.click('#pSimpan');
  await expect(page.locator('#pInfo')).toHaveText('Tersimpan ✓');
  await expect(page.locator('#pNama')).toHaveValue('Bu Sari Dewi');  // dirapikan
  await expect(page.locator('.shell-top .who')).toHaveText('Bu Sari Dewi');

  // isi sekolah dan daerah
  await page.fill('#pSekolah', 'SMPN 1 Contoh');
  await page.fill('#pDaerah', 'Bandung');
  await page.click('#pSimpan');
  await expect(page.locator('#pInfo')).toHaveText('Tersimpan ✓');

  // tetap ada setelah muat ulang, dan nama baru tampil di sapaan dasbor
  await page.reload();
  await expect(page.locator('#pNama')).toHaveValue('Bu Sari Dewi');
  await expect(page.locator('#pSekolah')).toHaveValue('SMPN 1 Contoh');
  await expect(page.locator('#pDaerah')).toHaveValue('Bandung');
  await page.click('a:has-text("← Dasbor")');
  await expect(page.locator('h1')).toContainText('Halo, Bu Sari Dewi');

  // dikosongkan lagi: kuncinya dihapus dari database, bukan disimpan sebagai teks kosong
  await page.click('.shell-top .who');
  await page.fill('#pSekolah', '');
  await page.fill('#pDaerah', '   ');
  await page.click('#pSimpan');
  await expect(page.locator('#pInfo')).toHaveText('Tersimpan ✓');
  const users = await bacaDb('users');
  const saya = Object.values(users).find(u => u.nama === 'Bu Sari Dewi');
  expect(saya).toBeTruthy();
  expect(saya).not.toHaveProperty('sekolah');
  expect(saya).not.toHaveProperty('daerah');
});

test('profil: nama wajib diisi, dan sekolah tampil di tabel admin', async ({ page }) => {
  await daftarGuru(page, 'Admin Profil');
  await page.click('.shell-top .who');
  await page.fill('#pNama', '   ');
  await page.click('#pSimpan');
  await expect(page.locator('#pEr')).toHaveText('Nama tidak boleh kosong.');
  await expect(page.locator('#pInfo')).toHaveText('');
  await expect(page.locator('.shell-top .who')).toHaveText('Admin Profil');   // tidak berubah

  await page.fill('#pNama', 'Admin Profil');
  await page.fill('#pSekolah', 'SMAN 9 Contoh');
  await page.fill('#pDaerah', 'Surabaya');
  await page.click('#pSimpan');
  await expect(page.locator('#pInfo')).toHaveText('Tersimpan ✓');

  const users = await bacaDb('users');
  const uid = Object.keys(users).find(k => users[k].nama === 'Admin Profil');
  await tulisDb(`admins/${uid}`, true);
  await page.goto('/admin');
  const baris = page.locator('#daftar tr', { hasText: 'Admin Profil' });
  await expect(baris).toContainText('SMAN 9 Contoh · Surabaya');
});
