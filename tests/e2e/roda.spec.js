import { test, expect } from '@playwright/test';
import { daftarGuru } from './helpers.js';

test.use({ reducedMotion: 'reduce' }); // roda langsung berhenti; animasi diuji terpisah

async function roda(page, nama) {
  await page.goto('/dasbor');
  await page.click('.tab[data-t=roda]');
  await page.click('#baruRoda');
  await page.waitForURL('**/roda/*');
  await page.fill('#jd', 'Kelas 7A');
  await page.fill('#nm', nama.join('\n'));
}
const putar = async page => {
  await page.click('#putar');
  await expect(page.locator('#menang')).toBeVisible();   // modal pemenang muncul setelah roda berhenti
  await page.click('#menangTutup');
  await expect(page.locator('#menang')).toBeHidden();
};

test('roda: nama dikeluarkan setelah terpilih, dikembalikan, disimpan, dan dimuat ulang', async ({ page }) => {
  await daftarGuru(page);
  await roda(page, ['Andi', 'Budi', '', '  Citra  ', 'Dewi', 'Eko', 'Fani']);
  await expect(page.locator('#hitung')).toHaveText('6 nama di daftar');
  const menang = [];
  for (let i = 0; i < 5; i++) { await putar(page); menang.push(await page.locator('#hasil b').textContent()); }
  expect(new Set(menang).size).toBe(5);              // nama dikeluarkan, jadi tak ada yang berulang
  await expect(page.locator('#hitung')).toContainText('1 masih di roda');
  await expect(page.locator('#putar')).toBeDisabled();
  await page.click('#reset');
  await expect(page.locator('#hitung')).toHaveText('6 nama di daftar');
  await expect(page.locator('#putar')).toBeEnabled();
  await page.click('#sv');
  await expect(page.locator('#status')).toHaveText('Tersimpan ✓');
  await page.reload();
  await expect(page.locator('#jd')).toHaveValue('Kelas 7A');
  expect((await page.locator('#nm').inputValue()).split('\n')).toEqual(['Andi', 'Budi', 'Citra', 'Dewi', 'Eko', 'Fani']);
});

test('roda: tanpa mengeluarkan nama, pemenang selalu dari daftar', async ({ page }) => {
  await daftarGuru(page);
  const nama = ['A', 'B', 'C', 'D'];
  await roda(page, nama);
  await page.uncheck('#buang');
  for (let i = 0; i < 10; i++) { await putar(page); expect(nama).toContain(await page.locator('#hasil b').textContent()); }
  await expect(page.locator('#hitung')).toHaveText('4 nama di daftar');
});

test('roda: warna irisan di penunjuk cocok dengan pemenang', async ({ page }) => {
  await daftarGuru(page);
  const nama = ['N0', 'N1', 'N2', 'N3', 'N4']; // 5 irisan, warna berbeda semua
  await roda(page, nama);
  await page.uncheck('#buang');
  for (let k = 0; k < 8; k++) {
    await putar(page);
    const idx = nama.indexOf(await page.locator('#hasil b').textContent());
    const cocok = await page.evaluate(i => {
      const c = document.querySelector('#kanvas'), W = c.width;
      const px = c.getContext('2d').getImageData(Math.round(W / 2), Math.round(W * 0.06), 1, 1).data;
      const css = getComputedStyle(document.documentElement);
      const dist = j => { const h = css.getPropertyValue('--c' + j).trim(); return [1, 3, 5].reduce((a, o, t) => a + Math.abs(px[t] - parseInt(h.slice(o, o + 2), 16)), 0); };
      const terdekat = [0, 1, 2, 3, 4, 5].reduce((m, j) => (dist(j) < dist(m) ? j : m), 0);
      return terdekat === i;
    }, idx);
    expect(cocok).toBe(true);
  }
});

test('roda: validasi simpan, batas 200 nama, satu nama tidak bisa diputar, penjaga navigasi', async ({ page }) => {
  await daftarGuru(page);
  await roda(page, ['X', 'Y']);
  const urlRoda = page.url();
  await page.fill('#nm', '');
  await page.click('#sv');
  await expect(page.locator('#er')).toContainText('minimal satu nama');
  await page.fill('#nm', Array.from({ length: 205 }, (_, i) => 'N' + i).join('\n'));
  await expect(page.locator('#er')).toContainText('Maksimal 200');
  await expect(page.locator('#hitung')).toContainText('200 nama di daftar');
  await page.fill('#nm', 'Sendiri');
  await expect(page.locator('#putar')).toBeDisabled();
  // ada perubahan belum disimpan: pindah halaman minta konfirmasi, batal -> tetap
  const pesan = [];
  page.once('dialog', async d => { pesan.push(d.message()); await d.dismiss(); });
  await page.click('a:has-text("← Dasbor")');
  await expect.poll(() => pesan.length).toBe(1);
  expect(page.url()).toBe(urlRoda);
});

test.describe('animasi', () => {
  test.use({ reducedMotion: 'no-preference' });
  test('roda berputar beberapa detik, nama terkunci selama berputar, lalu pemenang tampil', async ({ page }) => {
    await daftarGuru(page);
    await roda(page, ['A', 'B', 'C', 'D', 'E']);
    const t0 = Date.now();
    await page.click('#putar');
    await expect(page.locator('#putar')).toHaveText('Memutar…');
    await expect(page.locator('#nm')).toBeDisabled();
    await expect(page.locator('#hasil b')).toBeVisible({ timeout: 12_000 });
    expect(Date.now() - t0).toBeGreaterThan(3500);
    // modal pemenang muncul dengan pita (kanvas di dalam modal terisi piksel berwarna)
    await expect(page.locator('#menang')).toBeVisible();
    const menang = (await page.locator('#hasil b').textContent()).trim();
    await expect(page.locator('#menangNama')).toHaveText(menang);
    await expect.poll(() => page.evaluate(() => {
      const k = document.getElementById('pita'), d = k.getContext('2d').getImageData(0, 0, k.width, k.height).data;
      for (let i = 3; i < d.length; i += 4) if (d[i]) return true;
      return false;
    }), { timeout: 3000 }).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator('#menang')).toBeHidden();
  });
});

test('roda: modal pemenang bisa ditutup, memutar lagi, dan daftar terpilih tampil sebagai kartu bernomor', async ({ page }) => {
  const galat = [];
  page.on('console', m => { if (m.type() === 'error') galat.push(m.text()); });
  page.on('pageerror', e => galat.push(String(e)));
  await daftarGuru(page);
  await roda(page, ['Andi', 'Budi', 'Citra', 'Dewi']);
  await page.click('#putar');
  await expect(page.locator('#menang')).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Terpilih!' })).toBeVisible();
  const satu = (await page.locator('#menangNama').textContent()).trim();
  expect(['Andi', 'Budi', 'Citra', 'Dewi']).toContain(satu);
  await expect(page.locator('#menangSisa')).toHaveText('3 nama masih di roda');
  await expect(page.locator('#menangTutup')).toBeFocused();
  // "Putar lagi" menutup modal lalu langsung memutar; modal terbuka lagi dengan nama berbeda
  await page.click('#menangLagi');
  await expect(page.locator('#menang')).toBeVisible();
  const dua = (await page.locator('#menangNama').textContent()).trim();
  expect(dua).not.toBe(satu);
  await page.mouse.click(5, 5);                                // klik di luar kartu menutup
  await expect(page.locator('#menang')).toBeHidden();
  await expect(page.locator('#putar')).toBeFocused();
  // kartu: terbaru di atas dengan nomor urut terpilih
  const kartu = page.locator('#riwayat .terpilih-kartu');
  await expect(kartu).toHaveCount(2);
  await expect(kartu.nth(0).locator('.terpilih-nama')).toHaveText(dua);
  await expect(kartu.nth(0).locator('.terpilih-no')).toHaveText('2');
  await expect(kartu.nth(0)).toContainText('Terbaru');
  await expect(kartu.nth(1).locator('.terpilih-nama')).toHaveText(satu);
  await expect(kartu.nth(1).locator('.terpilih-no')).toHaveText('1');
  await expect(page.locator('#riwayat .terpilih-jml')).toHaveText('2');
  // tinggal satu nama di roda: modal tidak lagi menawarkan "Putar lagi"
  await page.click('#putar');
  await expect(page.locator('#menang')).toBeVisible();
  await expect(page.locator('#menangSisa')).toHaveText('1 nama masih di roda');
  await expect(page.locator('#menangLagi')).toBeHidden();
  await page.click('#menangTutup');
  expect(galat).toEqual([]);
});

test('dasbor: daftar roda bisa diduplikasi dan dihapus', async ({ page }) => {
  await daftarGuru(page);
  await roda(page, ['A', 'B']);
  await page.click('#sv');
  await expect(page.locator('#status')).toHaveText('Tersimpan ✓');
  await page.click('a:has-text("← Dasbor")');
  await page.click('.tab[data-t=roda]');
  await expect(page.locator('#tabisi')).toContainText('2 nama');
  await page.click('.item summary');
  await page.click('[data-r=dup]');
  await expect(page.locator('[data-r=del]')).toHaveCount(2);
  page.once('dialog', d => d.accept());
  await page.locator('.item summary').first().click();
  await page.locator('[data-r=del]').first().click();
  await expect(page.locator('[data-r=del]')).toHaveCount(1);
});

test('halaman roda tidak lagi memuat bagi kelompok (pindah ke tab Kelompok di dasbor)', async ({ page }) => {
  await daftarGuru(page);
  await roda(page, ['Andi', 'Budi', 'Citra']);
  await expect(page.locator('#bagi')).toHaveCount(0);
  await expect(page.locator('#kelDlg')).toHaveCount(0);
});
