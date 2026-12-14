import { test, expect } from '@playwright/test';
import { daftarGuru, daftarTanpaAktivasi, aktifkanEmail, bacaDb, tulisDb } from './helpers.js';

// Gambar PNG 300x200 (bukan persegi) dibuat di browser agar tes tidak butuh berkas.
const buatPng = page => page.evaluate(() => {
  const c = document.createElement('canvas'); c.width = 300; c.height = 200;
  const g = c.getContext('2d');
  g.fillStyle = '#c0392b'; g.fillRect(0, 0, 300, 200);
  g.fillStyle = '#2980b9'; g.fillRect(100, 50, 100, 100);
  return c.toDataURL('image/png').split(',')[1];
}).then(b => Buffer.from(b, 'base64'));

const uidDari = async nama => { const u = await bacaDb('users'); return Object.keys(u).find(k => u[k].nama === nama); };

test('foto profil: awalnya huruf awal nama, unggah gambar diperkecil, tetap ada setelah muat ulang, lalu dihapus', async ({ page }) => {
  await daftarGuru(page, 'Bu Sari Dewi');
  const kecil = page.locator('.shell-top .avatar');
  await expect(kecil).toHaveAttribute('data-i', 'BD');                       // huruf awal: Bu ... Dewi
  await expect(page.locator('.shell-top .avatar img')).toHaveCount(0);
  await expect(page.locator('.shell-top .who')).toHaveText('Bu Sari Dewi');  // huruf awal bukan teks halaman

  await page.click('.shell-top .who');
  await page.waitForURL('**/profil');
  await expect(page.locator('#pFotoBox .avatar-besar')).toHaveAttribute('data-i', 'BD');
  await expect(page.locator('#pGanti')).toHaveText('Unggah foto');
  await expect(page.locator('#pHapusFoto')).toBeHidden();                    // belum ada foto untuk dihapus
  await expect(page.locator('#pFotoInfo')).toContainText('tidak wajib');

  // unggah gambar 300x200: diperkecil dan dipotong persegi 128x128, disimpan sebagai JPEG kecil
  await page.setInputFiles('#pBerkas', { name: 'foto.png', mimeType: 'image/png', buffer: await buatPng(page) });
  await expect(page.locator('#pFotoInfo')).toHaveText('Foto tersimpan ✓');
  await expect(page.locator('#pFotoBox .avatar img')).toHaveCount(1);
  await expect(page.locator('.shell-top .avatar img')).toHaveCount(1);       // header ikut berubah
  await expect(page.locator('#pHapusFoto')).toBeVisible();
  await expect(page.locator('#pGanti')).toHaveText('Ganti foto');

  const uid = await uidDari('Bu Sari Dewi');
  const tersimpan = await bacaDb(`fotoProfil/${uid}`);
  expect(tersimpan).toMatch(/^data:image\/jpeg;base64,/);
  expect(tersimpan.length).toBeLessThanOrEqual(16000);
  const ukuran = await page.evaluate(src => new Promise(ok => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.src = src; }), tersimpan);
  expect(ukuran).toEqual([128, 128]);
  expect(Object.keys((await bacaDb('users'))[uid])).not.toContain('foto');   // tidak mengendap di users (admin membaca semuanya)

  // tetap ada setelah muat ulang halaman (dibaca dari database saat masuk)
  await page.reload();
  await expect(page.locator('.shell-top .avatar img')).toHaveCount(1);
  await expect(page.locator('#pFotoBox .avatar img')).toHaveCount(1);
  expect(await page.locator('.shell-top .avatar img').evaluate(i => i.naturalWidth > 0)).toBe(true);

  // hapus: kembali ke huruf awal dan datanya hilang dari database
  await page.click('#pHapusFoto');
  await expect(page.locator('#pFotoInfo')).toContainText('dihapus');
  await expect(page.locator('.shell-top .avatar img')).toHaveCount(0);
  await expect(page.locator('#pFotoBox .avatar img')).toHaveCount(0);
  await expect(page.locator('#pHapusFoto')).toBeHidden();
  expect(await bacaDb(`fotoProfil/${uid}`)).toBeNull();
});

test('foto profil: berkas yang bukan gambar ditolak dengan pesan, dan huruf awal ikut nama baru', async ({ page }) => {
  await daftarGuru(page, 'Pak Budi');
  await page.click('.shell-top .who');
  await page.setInputFiles('#pBerkas', { name: 'catatan.txt', mimeType: 'text/plain', buffer: Buffer.from('bukan gambar') });
  await expect(page.locator('#pFotoEr')).toContainText('Pilih berkas gambar');
  await expect(page.locator('#pFotoBox .avatar img')).toHaveCount(0);
  const uid = await uidDari('Pak Budi');
  expect(await bacaDb(`fotoProfil/${uid}`)).toBeNull();

  // gambar rusak (berekstensi gambar tetapi isinya bukan gambar)
  await page.setInputFiles('#pBerkas', { name: 'rusak.png', mimeType: 'image/png', buffer: Buffer.from('bukan png sungguhan') });
  await expect(page.locator('#pFotoEr')).toContainText('tidak bisa dibuka');
  expect(await bacaDb(`fotoProfil/${uid}`)).toBeNull();

  // ganti nama: huruf awal di header dan profil ikut berubah
  await expect(page.locator('.shell-top .avatar')).toHaveAttribute('data-i', 'PB');
  await page.fill('#pNama', 'Ibu Ratna Wulan');
  await page.click('#pSimpan');
  await expect(page.locator('#pInfo')).toHaveText('Tersimpan ✓');
  await expect(page.locator('.shell-top .avatar')).toHaveAttribute('data-i', 'IW');
  await expect(page.locator('#pFotoBox .avatar')).toHaveAttribute('data-i', 'IW');
  await expect(page.locator('.shell-top .who')).toHaveText('Ibu Ratna Wulan');
});

// Memberi akun di emulator Auth sebuah photoUrl, seperti akun yang masuk dengan Google.
async function setFotoAkun(email, photoUrl) {
  const api = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
  const post = async (jalur, badan) => (await fetch(`${api}/${jalur}?key=fake-api-key`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(badan) })).json();
  const masuk = await post('accounts:signInWithPassword', { email, password: 'rahasia1', returnSecureToken: true });
  await post('accounts:update', { idToken: masuk.idToken, photoUrl });
}

test('foto profil: foto akun Google dipakai bila ada, unggahan sendiri menggantikannya, dan menghapusnya mengembalikan foto Google', async ({ page }) => {
  const png = await buatPng(page);
  await page.route('https://foto.example.test/**', r => r.fulfill({ contentType: 'image/png', body: png }));
  const email = await daftarTanpaAktivasi(page, 'Bu Google');
  await setFotoAkun(email, 'https://foto.example.test/bu-google.png');
  await aktifkanEmail(email);
  await page.click('#lanjut');
  await page.waitForURL('**/dasbor');
  await page.locator('#selamatTidak').click();

  await expect(page.locator('.shell-top .avatar img')).toHaveAttribute('src', 'https://foto.example.test/bu-google.png');
  await page.click('.shell-top .who');
  await expect(page.locator('#pFotoBox .avatar img')).toHaveAttribute('src', 'https://foto.example.test/bu-google.png');
  await expect(page.locator('#pFotoInfo')).toContainText('foto akun Google');
  await expect(page.locator('#pHapusFoto')).toBeHidden();                    // tidak ada unggahan sendiri untuk dihapus
  await expect(page.locator('#pGanti')).toHaveText('Ganti foto');

  // unggahan sendiri didahulukan dari foto Google
  await page.setInputFiles('#pBerkas', { name: 'foto.png', mimeType: 'image/png', buffer: png });
  await expect(page.locator('#pFotoInfo')).toHaveText('Foto tersimpan ✓');
  await expect(page.locator('.shell-top .avatar img')).toHaveAttribute('src', /^data:image\/jpeg;base64,/);

  // hapus unggahan: kembali ke foto Google
  await page.click('#pHapusFoto');
  await expect(page.locator('#pFotoInfo')).toContainText('foto akun Google');
  await expect(page.locator('.shell-top .avatar img')).toHaveAttribute('src', 'https://foto.example.test/bu-google.png');

  // foto Google yang gagal dimuat tidak merusak tampilan: kembali ke huruf awal
  await page.unroute('https://foto.example.test/**');
  await page.route('https://foto.example.test/**', r => r.abort());
  await page.reload();
  await expect(page.locator('.shell-top .avatar')).toHaveAttribute('data-i', 'BG');
  await expect(page.locator('.shell-top .avatar img')).toHaveCount(0);
});

test('foto profil: salinan di perangkat dipakai selama nomor versinya sama, dan diunduh lagi bila berganti, lalu dihapus saat keluar', async ({ page }) => {
  await daftarGuru(page, 'Bu Cache Foto');
  const uid = await uidDari('Bu Cache Foto');
  const dikirim = [];
  page.on('websocket', ws => ws.on('framesent', f => { if (typeof f.payload === 'string' && f.payload.includes('fotoProfil')) dikirim.push(f.payload); }));
  const kunci = `kuiskan.foto.${uid}`;
  const dariCache = () => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), kunci);

  await page.click('.shell-top .who');
  await page.waitForURL('**/profil');
  await page.setInputFiles('#pBerkas', { name: 'foto.png', mimeType: 'image/png', buffer: await buatPng(page) });
  await expect(page.locator('#pFotoInfo')).toHaveText('Foto tersimpan ✓');

  // menyimpan foto menulis nomor versinya di users/<uid>/fotoV dan menyalin foto ke perangkat
  const fotoV = (await bacaDb(`users/${uid}/fotoV`));
  expect(typeof fotoV).toBe('number');
  const c1 = await dariCache();
  expect(c1.v).toBe(fotoV);
  expect(c1.d).toBe(await bacaDb(`fotoProfil/${uid}`));

  // muat ulang: nomor versi cocok, foto ditampilkan dari cache dan tidak diminta ke database
  dikirim.length = 0;
  await page.reload();
  await expect(page.locator('.shell-top .avatar img')).toHaveCount(1);
  await page.waitForTimeout(500);
  expect(dikirim).toHaveLength(0);

  // foto diganti dari perangkat lain (nomor versi baru, foto berbeda): foto baru diunduh dan cache diperbarui
  const baru = (await bacaDb(`fotoProfil/${uid}`)).replace(/.$/, c => (c === 'A' ? 'B' : 'A'));
  await tulisDb(`fotoProfil/${uid}`, baru);
  await tulisDb(`users/${uid}/fotoV`, fotoV + 1000);
  dikirim.length = 0;
  await page.reload();
  await expect(page.locator('.shell-top .avatar img')).toHaveCount(1);
  expect(dikirim.length).toBeGreaterThan(0);
  expect((await dariCache()).v).toBe(fotoV + 1000);

  // akun lama (punya foto, belum punya fotoV): foto diunduh sekali, lalu diberi nomor versi supaya muat ulang berikutnya memakai cache
  await tulisDb(`users/${uid}/fotoV`, null);
  await page.evaluate(k => localStorage.removeItem(k), kunci);
  dikirim.length = 0;
  await page.reload();
  await expect(page.locator('.shell-top .avatar img')).toHaveCount(1);
  expect(dikirim.length).toBeGreaterThan(0);
  await expect.poll(() => bacaDb(`users/${uid}/fotoV`)).toEqual(expect.any(Number));
  dikirim.length = 0;
  await page.reload();
  await expect(page.locator('.shell-top .avatar img')).toHaveCount(1);
  await page.waitForTimeout(500);
  expect(dikirim).toHaveLength(0);

  // keluar menghapus salinan foto dari perangkat (komputer bersama)
  await page.click('#out');
  await page.waitForURL(u => !u.pathname.startsWith('/dasbor'));
  expect(await dariCache()).toBeNull();
});
