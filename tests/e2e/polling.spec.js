import { test, expect } from '@playwright/test';
import { daftarGuru, perangkat, pinDariUrl } from './helpers.js';

async function polling(page, jenis, tanya, isi = async () => {}) {
  await page.goto('/dasbor');
  await page.click('.tab[data-t=polling]');
  await page.click('#baruPoll');
  await page.waitForURL('**/polling/*/edit');
  await page.selectOption('#jenis', jenis);
  await page.fill('#jd', `Uji ${jenis}`);
  await page.fill('#tanya', tanya);
  await isi();
  await page.click('#main');
  await page.waitForURL('**/polling/*/sesi');
  await expect(page.locator('#hasil')).toBeAttached();
  return pinDariUrl(page);
}
const gabung = async (browser, pin, selektor) => {
  const x = await perangkat(browser);
  await x.page.goto(`/join/${pin}`);
  await expect(x.page.locator(selektor).first()).toBeVisible();
  return x;
};

test('polling pilihan ganda: hasil bergerak, ganti jawaban, tutup dan buka lagi, Excel', async ({ page, browser }) => {
  await daftarGuru(page);
  const pin = await polling(page, 'pilihan', 'Hewan favorit?', async () => {
    const o = page.locator('[data-f=o]');
    await o.nth(0).fill('Kucing'); await o.nth(1).fill('Anjing');
    await page.click('#tambah'); await page.locator('[data-f=o]').nth(2).fill('Ikan');
  });
  const [a, b, c] = [await gabung(browser, pin, '.opsi'), await gabung(browser, pin, '.opsi'), await gabung(browser, pin, '.opsi')];
  await a.page.click('.opsi[data-i="0"]'); await b.page.click('.opsi[data-i="1"]'); await c.page.click('.opsi[data-i="1"]');
  await expect(page.locator('#jml')).toHaveText('3 penjawab');
  await expect(page.locator('.baris').nth(1)).toContainText('2 · 67%');
  // ganti jawaban setelah yang pertama tercatat
  await expect(b.page.locator('#info')).toContainText('sudah terkirim');
  await b.page.click('.opsi[data-i="2"]');
  await expect(page.locator('.baris').nth(1)).toContainText('1 · 33%');
  await expect(page.locator('.baris').nth(2)).toContainText('1 · 33%');
  // muat ulang peserta: pilihan tetap tertandai
  await b.page.reload();
  await expect(b.page.locator('.opsi.dipilih')).toHaveAttribute('data-i', '2');
  // tutup: peserta tidak bisa menjawab; buka lagi: bisa
  await page.click('#tutup');
  await expect(a.page.locator('body')).toContainText('Polling ditutup');
  await expect(page.locator('#tutup')).toHaveText('Buka lagi');
  await page.click('#tutup');
  await expect(a.page.locator('.opsi').first()).toBeVisible();
  const [unduh] = await Promise.all([page.waitForEvent('download'), page.click('#unduh')]);
  expect(unduh.suggestedFilename()).toMatch(/\.xlsx$/);
  // hapus sesi: peserta diberi tahu
  page.once('dialog', d => d.accept());
  await page.click('#hapus');
  await page.waitForURL('**/dasbor');
  await expect(a.page.locator('body')).toContainText('ditutup');
  for (const x of [a, b, c]) await x.context.close();
});

test('awan kata: kata digabung, ukuran mengikuti jumlah, moderasi menghapus kata', async ({ page, browser }) => {
  await daftarGuru(page);
  const pin = await polling(page, 'awan', 'Satu kata tentang sekolah?');
  const w = [await gabung(browser, pin, '#fk'), await gabung(browser, pin, '#fk'), await gabung(browser, pin, '#fk')];
  const kirim = async (x, ...kata) => { for (let i = 0; i < kata.length; i++) await x.page.fill('#k' + i, kata[i]); await x.page.click('#kirim'); };
  await kirim(w[0], 'Seru', 'Bersih'); await kirim(w[1], 'seru!', 'Kasar'); await kirim(w[2], 'Seru');
  await expect(page.locator('.kata')).toHaveCount(3);
  await expect(page.locator('.kata[data-k="seru"]')).toContainText('3');
  const ukuran = async k => parseFloat(await page.locator(`.kata[data-k="${k}"]`).evaluate(e => e.style.fontSize));
  expect(await ukuran('seru')).toBeGreaterThan(await ukuran('kasar'));
  // moderasi: batal lalu setuju
  page.once('dialog', d => d.dismiss());
  await page.locator('.kata[data-k="kasar"]').click();
  await expect(page.locator('.kata')).toHaveCount(3);
  page.once('dialog', d => d.accept());
  await page.locator('.kata[data-k="kasar"]').click();
  await expect(page.locator('.kata')).toHaveCount(2);
  // isian kosong ditolak di sisi peserta
  await w[2].page.evaluate(() => document.querySelector('#k0').removeAttribute('required'));
  await w[2].page.fill('#k0', '   ');
  await w[2].page.click('#kirim');
  await expect(w[2].page.locator('#er')).toContainText('minimal satu kata');
  for (const x of w) await x.context.close();
});

test('skala: rata-rata dan sebaran', async ({ page, browser }) => {
  await daftarGuru(page);
  const pin = await polling(page, 'skala', 'Seberapa paham?', async () => {
    await page.selectOption('#maks', '5'); await page.fill('#lmin', 'Buruk'); await page.fill('#lmaks', 'Hebat');
  });
  const s = [await gabung(browser, pin, '.skala-tombol'), await gabung(browser, pin, '.skala-tombol')];
  await expect(s[0].page.locator('.skala-tombol')).toHaveCount(5);
  await s[0].page.click('.skala-tombol[data-n="5"]'); await s[1].page.click('.skala-tombol[data-n="4"]');
  await expect(page.locator('.skala-rata')).toContainText('4,5');
  await expect(page.locator('#jml')).toHaveText('2 penjawab');
  for (const x of s) await x.context.close();
});

test('dasbor: polling berjalan bisa dilanjutkan setelah pemandu memuat ulang', async ({ page, browser }) => {
  await daftarGuru(page);
  const pin = await polling(page, 'pilihan', 'Lanjut?', async () => {
    const o = page.locator('[data-f=o]'); await o.nth(0).fill('Ya'); await o.nth(1).fill('Tidak');
  });
  const p = await gabung(browser, pin, '.opsi');
  await p.page.click('.opsi[data-i="0"]');
  await page.reload();
  await expect(page.locator('#jml')).toHaveText('1 penjawab');
  await page.goto('/dasbor');
  await page.click('.tab[data-t=polling]');
  await expect(page.locator('#tabisi')).toContainText('Lanjutkan polling');
  await p.context.close();
});
