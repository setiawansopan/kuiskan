import { test, expect } from '@playwright/test';

// Logo "K" harus sama di semua halaman: lingkaran kuning, huruf gelap (tidak ikut gaya tautan bilah atas).
for (const jalur of ['/panduan', '/privasi']) {
  test(`logo K di ${jalur} bulat kuning berhuruf gelap`, async ({ page }) => {
    await page.goto(jalur);
    const m = page.locator('.shell-top a.mark');
    await expect(m).toBeVisible();
    const gaya = await m.evaluate(e => { const c = getComputedStyle(e); return { bg: c.backgroundColor, warna: c.color, radius: c.borderRadius, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height }; });
    expect(gaya.bg).toBe('rgb(255, 194, 61)');         // --sun
    expect(gaya.warna).toBe('rgb(13, 49, 43)');        // --board-2
    expect(gaya.radius).toBe('50%');
    expect(Math.abs(gaya.w - gaya.h)).toBeLessThan(1);  // bulat, bukan persegi panjang
  });
}
