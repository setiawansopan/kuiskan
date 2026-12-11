import { test, expect } from '@playwright/test';
import { daftarGuru } from './helpers.js';

// AudioContext tiruan: mencatat osilator yang dijadwalkan agar bunyi alarm bisa diperiksa tanpa suara sungguhan.
const TIRUAN = () => {
  window.__bunyi = { osilator: 0, konteks: 0, frek: [] };
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  window.AudioContext = class {
    constructor() { window.__bunyi.konteks++; this.currentTime = 0; this.state = 'running'; this.destination = {}; }
    resume() { return Promise.resolve(); }
    createGain() { return { gain: param(), connect() {}, disconnect() {} }; }
    createOscillator() { window.__bunyi.osilator++; const o = { type: '', frequency: { value: 0 }, connect() {}, disconnect() {}, start() { window.__bunyi.frek.push(o.frequency.value); }, stop() {} }; return o; }
  };
};

test('timer: preset, hitung mundur, jeda, lanjut, atur ulang, dan alarm berbunyi saat habis', async ({ page }) => {
  await page.addInitScript(TIRUAN);
  await page.clock.install();
  await daftarGuru(page);
  await page.click('nav a[href="/timer"]');
  await page.waitForURL('**/timer');
  await expect(page.locator('h1')).toHaveText('Timer kelas');
  await expect(page.locator('#angka')).toHaveText('05:00');                  // bawaan 5 menit
  await expect(page.locator('#mulai')).toHaveText('Mulai');
  await expect(page.locator('#atur')).toBeDisabled();

  await page.click('[data-m="1"]');
  await expect(page.locator('#angka')).toHaveText('01:00');
  await expect(page.locator('[data-m="1"]')).toHaveAttribute('aria-pressed', 'true');

  await page.click('#mulai');
  await expect(page.locator('#mulai')).toHaveText('Jeda');
  await page.clock.runFor(5_000);
  await expect(page.locator('#angka')).toHaveText('00:55');
  await page.click('#mulai');                                                // jeda
  await expect(page.locator('#mulai')).toHaveText('Lanjutkan');
  await page.clock.runFor(20_000);
  await expect(page.locator('#angka')).toHaveText('00:55');                  // waktu berhenti selama jeda
  await page.click('#mulai');                                                // lanjut
  await page.clock.runFor(46_000);
  await expect(page.locator('#angka')).toHaveText('Waktu habis!');
  await expect(page.locator('#layar')).toHaveClass(/tm-habis/);
  await expect(page.locator('#mulai')).toHaveText('Matikan alarm');
  expect(await page.evaluate(() => window.__bunyi.osilator)).toBeGreaterThan(5);   // alarm berbunyi
  await page.click('#mulai');                                                // matikan: kembali ke waktu semula
  await expect(page.locator('#angka')).toHaveText('01:00');
  await expect(page.locator('#mulai')).toHaveText('Mulai');
});

test('timer: waktu khusus, validasi, pilihan suara tersimpan, bunyi berulang, dan tanpa suara', async ({ page }) => {
  await page.addInitScript(TIRUAN);
  await page.clock.install();
  await daftarGuru(page);
  await page.goto('/timer');
  await page.fill('#kMenit', '2'); await page.fill('#kDetik', '30');
  await page.click('#khusus button');
  await expect(page.locator('#angka')).toHaveText('02:30');
  for (const [m, d] of [['0', '0'], ['181', '0'], ['1.5', '0'], ['-1', '0']]) {
    await page.fill('#kMenit', m); await page.fill('#kDetik', d);
    await page.click('#khusus button');
    await expect(page.locator('#er')).toContainText('angka bulat');
    await expect(page.locator('#angka')).toHaveText('02:30');                // tidak berubah bila isian salah
  }
  // pilihan suara dan volume tersimpan setelah memuat ulang
  await page.selectOption('#suara', 'lonceng');
  await page.fill('#volume', '0.3');
  await page.check('#ulang');
  await page.reload();
  await expect(page.locator('#suara')).toHaveValue('lonceng');
  await expect(page.locator('#volume')).toHaveValue('0.3');
  await expect(page.locator('#ulang')).toBeChecked();
  await expect(page.locator('#angka')).toHaveText('02:30');                  // lama waktu terakhir ikut diingat
  // "Coba suara" membunyikan alarm yang dipilih (lonceng: 3 not x 2 osilator)
  await page.click('#coba');
  expect(await page.evaluate(() => window.__bunyi.osilator)).toBe(6);
  // bunyi berulang: setelah habis, alarm terus diputar ulang sampai dimatikan
  await page.click('[data-m="1"]');
  await page.click('#mulai');
  await page.clock.runFor(61_000);
  await expect(page.locator('#angka')).toHaveText('Waktu habis!');
  const awal = await page.evaluate(() => window.__bunyi.osilator);
  await page.clock.runFor(6_000);
  expect(await page.evaluate(() => window.__bunyi.osilator)).toBeGreaterThan(awal);
  await page.click('#mulai');
  const setelah = await page.evaluate(() => window.__bunyi.osilator);
  await page.clock.runFor(10_000);
  expect(await page.evaluate(() => window.__bunyi.osilator)).toBe(setelah);   // dimatikan: tidak berbunyi lagi
  // tanpa suara: layar tetap menandai habis, tetapi tidak ada bunyi
  await page.selectOption('#suara', 'senyap');
  const sebelum = await page.evaluate(() => window.__bunyi.osilator);
  await page.click('#mulai');
  await page.clock.runFor(61_000);
  await expect(page.locator('#angka')).toHaveText('Waktu habis!');
  expect(await page.evaluate(() => window.__bunyi.osilator)).toBe(sebelum);
});

test('timer: tautan di menu, dan halaman bisa dipakai di HP tanpa gulir samping', async ({ page }) => {
  await daftarGuru(page);
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('/timer');
  await expect(page.locator('#angka')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.locator('nav a[aria-current=page]')).toHaveText('Timer');
});
