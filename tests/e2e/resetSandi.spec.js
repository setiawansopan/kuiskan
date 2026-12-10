import { test, expect } from '@playwright/test';

// Email atur ulang kata sandi diminta dalam bahasa Indonesia (header X-Firebase-Locale), baik dari
// halaman login maupun dari tombol "Reset sandi" admin (instans auth sekunder).
test('permintaan email atur ulang kata sandi memakai bahasa Indonesia', async ({ page }) => {
  await page.goto('/login');
  const diminta = page.waitForRequest(r => r.url().includes('accounts:sendOobCode'));
  await page.fill('#email', 'lupa@uji.id');
  await page.click('#rs');
  const req = await diminta;
  expect(req.headers()['x-firebase-locale']).toBe('id');
});
