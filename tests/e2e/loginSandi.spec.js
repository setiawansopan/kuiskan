import { test, expect } from '@playwright/test';

test('login: ikon mata menampilkan dan menyembunyikan kata sandi', async ({ page }) => {
  await page.goto('/login');
  const pw = page.locator('#pw'), mata = page.locator('#pwMata');
  await pw.fill('rahasia1');
  await expect(pw).toHaveAttribute('type', 'password');
  await expect(mata).toHaveAttribute('aria-label', 'Tampilkan kata sandi');
  await expect(mata).toBeVisible();
  // tombol berada di dalam kolom, di sisi kanan
  const kp = await pw.boundingBox(), km = await mata.boundingBox();
  expect(km.x).toBeGreaterThan(kp.x + kp.width / 2);
  expect(km.x + km.width).toBeLessThanOrEqual(kp.x + kp.width);
  expect(km.y).toBeGreaterThanOrEqual(kp.y);
  expect(km.y + km.height).toBeLessThanOrEqual(kp.y + kp.height);

  await mata.click();
  await expect(pw).toHaveAttribute('type', 'text');
  await expect(pw).toHaveValue('rahasia1');                 // isi tetap, hanya terlihat
  await expect(mata).toHaveAttribute('aria-label', 'Sembunyikan kata sandi');
  await expect(mata).toHaveAttribute('aria-pressed', 'true');
  await mata.click();
  await expect(pw).toHaveAttribute('type', 'password');
  await expect(mata).toHaveAttribute('aria-pressed', 'false');
});

test('daftar: kolom kata sandi juga punya ikon mata, dan tombol itu tidak mengirim formulir', async ({ page }) => {
  await page.goto('/login');
  await page.click('#sw');
  await page.fill('#pw', 'abc12345');
  await page.click('#pwMata');
  await expect(page.locator('#pw')).toHaveAttribute('type', 'text');
  await expect(page.locator('#er')).toHaveText('');          // belum ada percobaan kirim
  expect(new URL(page.url()).pathname).toBe('/login');
});
