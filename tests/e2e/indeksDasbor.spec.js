import { test, expect } from '@playwright/test';
import { daftarGuru, tulisDb, bacaDb, tulisKuisExcel, imporKuis } from './helpers.js';
import { dataSesi } from '../../src/lib/sesi.js';
import { normalKuis, pisahKunci } from '../../src/lib/quiz.js';

const uidDari = async nama => { const u = await bacaDb('users'); return Object.keys(u).find(k => u[k].nama === nama); };
const kuis = (judul, n = 10) => normalKuis({ judul, mode: 'kompetisi', questions: Array.from({ length: n }, (_, i) => ({
  t: `Soal nomor ${i + 1}: Manakah pernyataan yang paling tepat mengenai proses fotosintesis pada tumbuhan hijau?`,
  o: ['Menghasilkan oksigen dan glukosa', 'Menyerap oksigen dan melepas karbon dioksida', 'Terjadi di akar tanaman', 'Hanya terjadi pada malam hari'],
  type: 'single', time: 20, points: 'normal', key: ['A'] })) });

// Menghitung byte yang diterima lewat WebSocket Firebase saat membuka dasbor.
async function unduhanDasbor(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  let rx = 0;
  cdp.on('Network.webSocketFrameReceived', e => { rx += e.response.payloadData.length; });
  await page.goto('/dasbor');
  await expect(page.locator('.tab[data-t=kuis]')).toBeVisible();
  await page.waitForTimeout(2000);
  return rx;
}

test('akun lama tanpa indeks: dasbor mengisi indeks sekali, daftar tetap utuh, dan unduhan dasbor kecil', async ({ page }) => {
  await daftarGuru(page, 'Guru Lama');
  const uid = await uidDari('Guru Lama');
  // data "lama": ditulis langsung tanpa indeks
  const q = {};
  for (let i = 0; i < 30; i++) q[`q${i}`] = { ...pisahKunci(kuis(`Kuis lama ${i}`)).pub, createdAt: 1700000000000 + i, updatedAt: 1700000000000 + i };
  await tulisDb(`quizzes/${uid}`, q);
  await tulisDb(`roda/${uid}`, { r1: { judul: 'Daftar Lama', nama: ['Andi', 'Budi', 'Citra'], createdAt: 1700000000000, updatedAt: 1700000000000 } });
  await tulisDb(`kelompokSimpan/${uid}`, { k1: { judul: 'Kelompok Lama', kelompok: [{ nama: 'A', anggota: ['x', 'y'] }, { nama: 'B', anggota: ['z'] }], createdAt: 1700000000000, updatedAt: 1700000000000 } });
  await tulisDb(`indeksSiap/${uid}`, null);
  await page.evaluate(u => localStorage.removeItem(`kuiskan.indeks1.${u}`), uid);
  expect(await bacaDb(`kuisIndeks/${uid}`)).toBeNull();

  const pertama = await unduhanDasbor(page);                                    // mengisi indeks (sekali, membaca data lengkap)
  await expect(page.locator('[data-a="main"]')).toHaveCount(30);
  await expect(page.locator('.item', { hasText: 'Kuis lama 29' })).toHaveCount(1);
  await page.click('.tab[data-t=roda]');
  await expect(page.locator('#tabisi')).toContainText('Daftar Lama');
  await expect(page.locator('#tabisi')).toContainText('3 nama');
  await page.click('.tab[data-t=kelompok]');
  await expect(page.locator('#kelTersimpan .item', { hasText: 'Kelompok Lama' })).toContainText('2 kelompok, 3 nama');
  expect(await bacaDb(`indeksSiap/${uid}`)).toBe(true);
  expect(Object.keys(await bacaDb(`kuisIndeks/${uid}`))).toHaveLength(30);
  expect(await bacaDb(`rodaIndeks/${uid}/r1`)).toMatchObject({ judul: 'Daftar Lama', jumlah: 3 });
  expect(await bacaDb(`kelompokIndeks/${uid}/k1`)).toMatchObject({ judul: 'Kelompok Lama', jumlahKelompok: 2, jumlahNama: 3 });

  const kedua = await unduhanDasbor(page);                                      // kunjungan berikutnya: hanya indeks
  await expect(page.locator('[data-a="main"]')).toHaveCount(30);
  expect(kedua).toBeLessThan(15 * 1024);                                       // sebelumnya sekitar 50 KB untuk 30 kuis
  expect(kedua).toBeLessThan(pertama / 2);
});

test('kuis dan roda yang dibuat, diubah, dan dihapus menjaga indeks tetap cocok', async ({ page }, info) => {
  await daftarGuru(page, 'Guru Indeks');
  const uid = await uidDari('Guru Indeks');
  const berkas = info.outputPath('kuis.xlsx');
  await tulisKuisExcel(berkas);
  await imporKuis(page, berkas);                                                // simpanKuis lewat impor
  const idx = await bacaDb(`kuisIndeks/${uid}`);
  const [id] = Object.keys(idx);
  expect(idx[id]).toMatchObject({ mode: 'kompetisi', jumlah: 3 });
  expect(Object.keys(await bacaDb(`quizzes/${uid}`))).toEqual([id]);
  expect(idx[id].judul).toBe((await bacaDb(`quizzes/${uid}/${id}`)).judul);

  await page.click('.tab[data-t=roda]');
  await page.click('#baruRoda');
  await page.waitForURL('**/roda/*');
  const rid = new URL(page.url()).pathname.split('/').pop();
  expect(await bacaDb(`rodaIndeks/${uid}/${rid}`)).toMatchObject({ jumlah: (await bacaDb(`roda/${uid}/${rid}`)).nama.length });

  await page.goto('/dasbor');
  await page.click('.tab[data-t=roda]');
  const baris = page.locator('#tabisi .item').first();
  await baris.locator('summary').click();
  page.once('dialog', d => d.accept());
  await baris.getByRole('menuitem', { name: 'Hapus' }).click();
  await expect.poll(async () => await bacaDb(`rodaIndeks/${uid}/${rid}`)).toBeNull();
  expect(await bacaDb(`roda/${uid}/${rid}`)).toBeNull();

  await page.click('.tab[data-t=kuis]');                                        // hapus kuis
  const kb = page.locator('.item', { hasText: idx[id].judul });
  await kb.locator('summary').click();
  page.once('dialog', d => d.accept());
  await kb.getByRole('menuitem', { name: 'Hapus' }).click();
  await expect.poll(async () => await bacaDb(`kuisIndeks/${uid}/${id}`)).toBeNull();
  expect(await bacaDb(`quizzes/${uid}/${id}`)).toBeNull();
  expect(await bacaDb(`quizKeys/${uid}/${id}`)).toBeNull();
});
