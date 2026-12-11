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
const putar = async page => { await page.click('#putar'); await expect(page.locator('#putar')).not.toHaveText('Memutar…'); };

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
  });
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

test('bagi kelompok: nama dibagi rata, tiap nama sekali, acak ulang, tema hewan, dan teks bisa disalin', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await daftarGuru(page);
  const semua = ['Andi', 'Budi', 'Citra', 'Dewi', 'Eko', 'Fani', 'Gita'];
  await roda(page, semua);
  await page.click('#bagi');
  await expect(page.locator('#kelDlg')).toBeVisible();
  await page.fill('#kelNilai', '3');
  await page.click('#kelBagi');
  const kartu = page.locator('.kel-kartu');
  await expect(kartu).toHaveCount(3);
  await expect(page.locator('#kelInfo')).toHaveText('7 nama dibagi menjadi 3 kelompok.');
  const ukuran = (await kartu.evaluateAll(k => k.map(e => e.querySelectorAll('li').length))).sort();
  expect(ukuran).toEqual([2, 2, 3]);
  const anggota = async () => (await page.locator('.kel-kartu li').allTextContents()).sort();
  expect(await anggota()).toEqual(semua.slice().sort());
  await expect(page.locator('.kel-kartu h3').first()).toContainText('Kelompok 1');
  await expect(page.locator('#kelBagi')).toHaveText('Acak ulang');
  // acak ulang: tetap lengkap, dan susunannya berubah pada salah satu dari beberapa percobaan
  const susunan = async () => (await kartu.evaluateAll(k => k.map(e => [...e.querySelectorAll('li')].map(l => l.textContent).join(',')))).join('|');
  const awal = await susunan();
  let berubah = false;
  for (let i = 0; i < 8 && !berubah; i++) { await page.click('#kelBagi'); berubah = (await susunan()) !== awal; }
  expect(berubah).toBe(true);
  expect(await anggota()).toEqual(semua.slice().sort());
  // mode anggota per kelompok dan tema hewan
  await page.selectOption('#kelMode', 'anggota');
  await expect(kartu).toHaveCount(0);                       // ganti mode mengosongkan hasil lama
  await page.fill('#kelNilai', '2');
  await page.selectOption('#kelTema', 'hewan');
  await page.click('#kelBagi');
  await expect(kartu).toHaveCount(4);                       // 7 nama, 2 per kelompok = 4 kelompok
  await expect(page.locator('.kel-kartu h3').first()).toContainText('Elang');
  // salin sebagai teks
  await page.click('#kelSalin');
  await expect(page.locator('#kelSalin')).toHaveText('Tersalin ✓');
  const teks = await page.evaluate(() => navigator.clipboard.readText());
  expect(teks).toContain('*Kelas 7A*');
  expect(teks).toContain('*Elang*');
  for (const n of semua) expect(teks).toContain(`• ${n}`);
  await page.keyboard.press('Escape');
  await expect(page.locator('#kelDlg')).toBeHidden();
});

test('bagi kelompok: masukan salah ditolak dengan pesan, dan tombol nonaktif bila nama kurang dari dua', async ({ page }) => {
  await daftarGuru(page);
  await roda(page, ['Andi']);
  await expect(page.locator('#bagi')).toBeDisabled();
  await page.fill('#nm', 'Andi\nBudi\nCitra');
  await expect(page.locator('#bagi')).toBeEnabled();
  await page.click('#bagi');
  await page.fill('#kelNilai', '9');
  await page.click('#kelBagi');
  await expect(page.locator('#kelEr')).toContainText('paling banyak 3');
  await page.fill('#kelNilai', '0');
  await page.click('#kelBagi');
  await expect(page.locator('#kelEr')).toContainText('minimal 1');
  await expect(page.locator('.kel-kartu')).toHaveCount(0);
  await page.fill('#kelNilai', '1');
  await page.press('#kelNilai', 'Enter');                    // Enter di kolom angka sama dengan menekan tombol
  await expect(page.locator('.kel-kartu')).toHaveCount(1);
  await expect(page.locator('.kel-kartu li')).toHaveCount(3);
});

