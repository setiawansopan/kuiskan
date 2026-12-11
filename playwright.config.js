import { defineConfig } from '@playwright/test';

// Tes e2e berjalan terhadap emulator Firebase (Auth + Database) dan Vite mode emulator.
// Jalankan lewat `npm run test:e2e`, yang menyalakan emulator dan mematikannya lagi.
// PW_CHROMIUM (opsional): jalur peramban Chromium bila browser bawaan Playwright tidak terpasang.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:5173',
    trace: 'off',
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}
  },
  webServer: {
    command: 'npx vite --mode emulator --port 5173 --host 127.0.0.1',
    url: 'http://127.0.0.1:5173',
    env: { VITE_QRIS_URL: '/img/panduan/09-lobi.webp' },   // gambar pengganti agar tombol Dukung tampil di tes
    reuseExistingServer: !process.env.CI,
    timeout: 60_000
  }
});
