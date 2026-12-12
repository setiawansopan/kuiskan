// Membuat tangkapan layar untuk halaman /panduan dari aplikasi yang berjalan di emulator Firebase,
// dengan data contoh (nama dan email fiktif). Hasilnya ditulis ke public/img/panduan/*.webp.
// Jalankan: npm run panduan:gambar   (menyalakan emulator dan server Vite sendiri)
import { chromium } from '@playwright/test';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, unlinkSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const akar = join(dirname(fileURLToPath(import.meta.url)), '..');
const KELUAR = join(akar, 'public/img/panduan');
const TMP = process.env.PANDUAN_TMP || '/tmp/panduan-gambar';
const PORT = 5174, B = `http://127.0.0.1:${PORT}`;
const AUTH = 'http://127.0.0.1:9099/emulator/v1/projects/demo-kuis';
const DSF = 1.5;
mkdirSync(KELUAR, { recursive: true }); mkdirSync(TMP, { recursive: true });

const tunda = ms => new Promise(r => setTimeout(r, ms));

// PNG -> WebP lewat Pillow supaya berkas kecil.
function simpanWebp(pngBuf, nama) {
  const png = join(TMP, `${nama}.png`);
  writeFileSync(png, pngBuf);
  execFileSync('python3', ['-I', '-c',
    'import sys;from PIL import Image;im=Image.open(sys.argv[1]).convert("RGB");im.save(sys.argv[2],"WEBP",quality=82,method=6)',
    png, join(KELUAR, `${nama}.webp`)]);
  unlinkSync(png);
  console.log('  ✓', nama);
}
// Alamat lokal di tampilan diganti alamat situs sebenarnya (hanya teks di layar).
const samar = page => page.evaluate(() => {
  document.querySelectorAll('.net').forEach(e => e.remove());   // spanduk "Koneksi terputus" sesaat saat halaman baru dibuka
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeValue = n.nodeValue.replace(/https?:\/\/127\.0\.0\.1:\d+/g, 'https://kuiskan.netlify.app').replace(/127\.0\.0\.1:\d+/g, 'kuiskan.netlify.app');
});
const foto = async (page, nama, opsi = {}) => {
  await samar(page);
  const { elemen, ...o } = opsi;
  simpanWebp(await (elemen ? elemen.screenshot(o) : page.screenshot(o)), nama);
};

async function aktifkanEmail(email) {
  for (let i = 0; i < 60; i++) {
    const { oobCodes = [] } = await (await fetch(`${AUTH}/oobCodes`)).json();
    const k = oobCodes.filter(c => c.email === email && c.requestType === 'VERIFY_EMAIL').pop();
    if (k) { await fetch(k.oobLink); return; }
    await tunda(200);
  }
  throw new Error('email aktivasi tidak ditemukan');
}

async function tungguServer() {
  for (let i = 0; i < 100; i++) { try { if ((await fetch(B)).ok) return; } catch (e) { /* belum siap */ } await tunda(300); }
  throw new Error('server Vite tidak siap');
}

let halamanAktif = null;
async function utama() {
  const vite = spawn('npx', ['vite', '--mode', 'emulator', '--port', String(PORT), '--host', '127.0.0.1', '--strictPort'], { cwd: akar, stdio: 'ignore', detached: true });
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  try {
    await tungguServer();
    const desk = await browser.newContext({ viewport: { width: 1100, height: 700 }, deviceScaleFactor: DSF, reducedMotion: 'reduce' });
    const page = await desk.newPage();
    halamanAktif = page;
    page.on('dialog', d => d.accept());
    page.on('pageerror', e => console.log('PAGEERROR', e.message)); page.on('console', m => { if (m.type()==='error') console.log('CONSOLE', m.text()); });
    const hp = async (nama) => {
      const c = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
      const p = await c.newPage(); p.on('dialog', d => d.accept());
      return { c, p, nama };
    };

    console.log('Pendaftaran');
    const email = 'bu.sari@contoh.id';
    await page.goto(`${B}/`);
    await page.waitForSelector('#pin');
    await tunda(300);
    await foto(page, '01-halaman-awal', { clip: { x: 0, y: 0, width: 1100, height: 640 } });
    await page.goto(`${B}/login`);
    await page.click('#sw');
    await page.fill('#nama', 'Bu Sari'); await page.fill('#email', email); await page.fill('#pw', 'rahasia123');
    await foto(page, '02-daftar', { elemen: page.locator('.card') });
    await page.click('form#f button[type=submit]');
    await page.waitForSelector('#verifikasi');
    await tunda(400);
    await foto(page, '03-cek-email', { elemen: page.locator('.card') });
    await aktifkanEmail(email);
    await page.click('#lanjut');
    await page.waitForURL('**/dasbor');
    await page.waitForSelector('.empty');
    await tunda(300);
    await foto(page, '04-dasbor-kosong', { clip: { x: 0, y: 0, width: 1100, height: 520 } });

    console.log('Kuis');
    await page.click('#baru');
    await page.waitForURL('**/kuis/*/edit');
    await page.waitForSelector('#daftar .qcard');
    await page.fill('#jd', 'Kuis Pengetahuan Umum');
    await page.fill('#ds', 'Latihan singkat untuk kelas 7A');
    await page.selectOption('#md', 'kompetisi');
    const soal1 = page.locator('#daftar .qcard').first();
    await soal1.locator('textarea[data-f=t]').fill('Apa ibu kota Indonesia?');
    await page.click('[data-act="addo"]'); await page.click('[data-act="addo"]');
    const isi = ['Bandung', 'Jakarta', 'Surabaya', 'Medan'];
    for (let i = 0; i < 4; i++) await soal1.locator('input[data-f=o]').nth(i).fill(isi[i]);
    await soal1.locator('input[data-f=key]').nth(1).check();
    await tunda(400);                                   // editor menggambar ulang setelah pilihan "benar" diubah
    for (let i = 0; i < 5; i++) {
      await page.locator('#tambah').evaluate(el => el.click());
      if (await page.waitForFunction(() => document.querySelectorAll('#daftar .qcard').length === 2, null, { timeout: 2000 }).then(() => true, () => false)) break;
    }
    const soal2 = page.locator('#daftar .qcard').nth(1);
    await soal2.locator('textarea[data-f=t]').fill('Berapa hasil 7 × 8?');   // soal baru sudah punya 4 opsi
    const isi2 = ['54', '56', '58', '64'];
    for (let i = 0; i < 4; i++) await soal2.locator('input[data-f=o]').nth(i).fill(isi2[i]);
    await soal2.locator('input[data-f=key]').nth(1).check();
    await page.click('#sv');
    await page.waitForFunction(() => document.querySelector('#status')?.textContent.includes('Tersimpan'));
    await page.evaluate(() => window.scrollTo(0, 0));
    await foto(page, '05-editor-atas', { clip: { x: 0, y: 0, width: 1100, height: 560 } });
    await soal1.scrollIntoViewIfNeeded();
    await foto(page, '06-editor-soal', { elemen: soal1 });
    await page.goto(`${B}/dasbor`);
    await page.waitForSelector('[data-a="main"]');
    await tunda(300);
    await foto(page, '07-dasbor-kuis', { clip: { x: 0, y: 0, width: 1100, height: 520 } });

    console.log('Memainkan kuis');
    await page.click('[data-a="main"]');
    await page.waitForURL('**/sesi/*');
    await page.waitForSelector('.qr svg');
    const pin = new URL(page.url()).pathname.split('/').filter(Boolean)[1];
    const peserta = [await hp('Andi'), await hp('Budi'), await hp('Citra')];
    await peserta[0].p.goto(`${B}/join/${pin}`);
    await peserta[0].p.waitForSelector('#nama');
    await foto(peserta[0].p, '08-hp-gabung');
    for (const x of peserta) {
      if (x !== peserta[0]) await x.p.goto(`${B}/join/${pin}`);
      await x.p.fill('#nama', x.nama); await x.p.click('button[type=submit]');
      await x.p.waitForSelector('#jml');
    }
    await page.waitForFunction(() => document.querySelectorAll('.chip').length === 3);
    await tunda(400);
    await foto(page, '09-lobi', { clip: { x: 0, y: 0, width: 1100, height: 700 } });
    await foto(peserta[0].p, '10-hp-menunggu');
    await page.click('#mulai');
    await peserta[0].p.waitForSelector('.opsi[data-h="B"]');
    await tunda(500);
    await foto(page, '11-host-soal', { clip: { x: 0, y: 0, width: 1100, height: 700 } });
    await foto(peserta[0].p, '12-hp-soal');
    await peserta[0].p.click('.opsi[data-h="B"]');
    await peserta[1].p.click('.opsi[data-h="A"]');
    await peserta[2].p.click('.opsi[data-h="B"]');
    await page.waitForSelector('#lanjut');
    await tunda(500);
    await foto(page, '13-host-hasil-soal', { clip: { x: 0, y: 0, width: 1100, height: 700 } });
    await foto(peserta[0].p, '14-hp-benar');
    await page.click('#lanjut');
    await peserta[0].p.waitForSelector('.opsi[data-h="B"]');
    await peserta[0].p.click('.opsi[data-h="B"]');
    await peserta[1].p.click('.opsi[data-h="B"]');
    await peserta[2].p.click('.opsi[data-h="A"]');
    await page.waitForSelector('#lanjut');
    await page.click('#lanjut');
    await page.waitForSelector('#unduh');
    await tunda(600);
    await foto(page, '15-peringkat', { clip: { x: 0, y: 0, width: 1100, height: 760 } });
    await page.click('#akhir');
    await page.waitForURL('**/dasbor');
    for (const x of peserta) await x.c.close();

    console.log('Polling');
    await page.click('.tab[data-t=polling]');
    await page.click('#baruPoll');
    await page.waitForURL('**/polling/*/edit');
    await page.selectOption('#jenis', 'pilihan');
    await page.fill('#jd', 'Hewan Peliharaan Favorit');
    await page.fill('#tanya', 'Hewan apa yang paling kamu sukai?');
    const o = page.locator('[data-f=o]');
    await o.nth(0).fill('Kucing'); await o.nth(1).fill('Anjing');
    await page.click('#tambah'); await page.locator('[data-f=o]').nth(2).fill('Ikan');
    await tunda(300);
    await foto(page, '16-polling-editor', { clip: { x: 0, y: 0, width: 1100, height: 760 } });
    await page.click('#main');
    await page.waitForURL('**/polling/*/sesi');
    await page.waitForSelector('#hasil');
    const pinP = new URL(page.url()).pathname.split('/').filter(Boolean)[1];
    const pp = [await hp('p1'), await hp('p2'), await hp('p3'), await hp('p4')];
    for (const x of pp) { await x.p.goto(`${B}/join/${pinP}`); await x.p.waitForSelector('.opsi'); }
    await foto(pp[0].p, '17-hp-polling');
    const pilih = [0, 0, 1, 2];
    for (let i = 0; i < pp.length; i++) await pp[i].p.click(`.opsi[data-i="${pilih[i]}"]`);
    await page.waitForFunction(() => document.querySelector('#jml')?.textContent.startsWith('4'));
    await tunda(700);
    await foto(page, '18-polling-hasil', { clip: { x: 0, y: 0, width: 1100, height: 700 } });
    await page.click('#hapus');
    await page.waitForURL('**/dasbor');
    for (const x of pp) await x.c.close();

    console.log('Roda putar');
    await page.click('.tab[data-t=roda]');
    await page.click('#baruRoda');
    await page.waitForURL('**/roda/*');
    await page.fill('#jd', 'Kelas 7A');
    await page.fill('#nm', ['Andi', 'Budi', 'Citra', 'Dewi', 'Eko', 'Fani', 'Gita', 'Hana'].join('\n'));
    await tunda(500);
    await page.evaluate(() => window.scrollTo(0, 0)); await tunda(200);
    await foto(page, '19-roda', { clip: { x: 0, y: 0, width: 1100, height: 700 } });
    await page.click('#putar');
    await page.waitForFunction(() => document.querySelector('#hasil b'));
    await tunda(500);
    await page.evaluate(() => window.scrollTo(0, 0)); await tunda(200);
    await foto(page, '20-roda-hasil', { fullPage: true, clip: { x: 0, y: 0, width: 1100, height: 1000 } });

    console.log('Roda langsung');
    await page.click('#reset').catch(() => {});
    await page.click('#akLive > summary');
    await page.click('#buka');
    await page.waitForSelector('.live-pin');
    const pinR = (await page.locator('.live-pin').textContent()).replace(/\s/g, '');
    const pr = [await hp('Andi'), await hp('Budi'), await hp('Citra')];
    for (const x of pr) {
      await x.p.goto(`${B}/join/${pinR}`); await x.p.fill('#nm', x.nama);
      await x.p.click('form#f button[type=submit]'); await x.p.waitForSelector('.besar');
    }
    await page.waitForFunction(() => document.querySelector('#livePeserta')?.textContent.includes('3 peserta'));
    await tunda(500);
    await page.evaluate(() => window.scrollTo(0, 0)); await tunda(200);
    await foto(page, '21-roda-langsung', { fullPage: true, clip: { x: 0, y: 0, width: 1100, height: 1300 } });
    await foto(pr[0].p, '22-hp-roda-menunggu');
    await page.click('#putar');
    await page.waitForFunction(() => document.querySelector('#hasil b'));
    const menang = (await page.locator('#hasil b').textContent()).trim();
    const juara = pr.find(x => x.nama === menang);
    await juara.p.waitForSelector('.terpilih-isi');
    await tunda(250);
    await foto(juara.p, '23-hp-terpilih');
    for (const x of pr) await x.c.close();

    console.log('Kelompok');
    await page.goto(`${B}/dasbor`);
    await page.click('.tab[data-t=kelompok]');
    await page.fill('#kelJudul', 'Diskusi Pecahan');
    await page.click('#kelBuka');
    await page.waitForURL('**/kelompok/*');
    await page.waitForSelector('.qr svg');
    const pinK = new URL(page.url()).pathname.split('/').filter(Boolean)[1];
    const pk = [await hp('Andi'), await hp('Budi'), await hp('Citra'), await hp('Dewi'), await hp('Eko'), await hp('Fani')];
    for (const x of pk) {
      await x.p.goto(`${B}/join/${pinK}`); await x.p.fill('#nm', x.nama);
      await x.p.click('form#f button[type=submit]'); await x.p.waitForSelector('.besar');
    }
    await page.waitForFunction(() => document.querySelector('#jml')?.textContent.includes('6 peserta'));
    await page.fill('#kelNilai', '2');
    await page.click('#kelBagi');
    await page.waitForFunction(() => document.querySelectorAll('.kel-kartu').length === 2);
    await pk[0].p.waitForSelector('.kel-nama');
    await tunda(500);
    await page.evaluate(() => window.scrollTo(0, 0)); await tunda(200);
    await foto(page, '28-kelompok-guru', { fullPage: true, clip: { x: 0, y: 0, width: 1100, height: 1300 } });
    await foto(pk[0].p, '29-hp-kelompok');
    await page.click('#tutup');                    // dialog konfirmasi diterima otomatis
    await page.waitForURL('**/dasbor');
    for (const x of pk) await x.c.close();

    console.log('Tanya jawab');
    await page.goto(`${B}/dasbor`);
    await page.click('.tab[data-t=tanya]');
    await page.fill('#tjJudul', 'Pecahan Kelas 7A');
    await page.click('#mulaiTanya');
    await page.waitForURL('**/tanya/*');
    await page.waitForSelector('.qr svg');
    const pinT = new URL(page.url()).pathname.split('/').filter(Boolean)[1];
    const pt = [await hp('t1'), await hp('t2'), await hp('t3')];
    for (const x of pt) { await x.p.goto(`${B}/join/${pinT}`); await x.p.waitForSelector('#tt'); }
    const tanyaKirim = async (x, teks) => { await x.p.fill('#tt', teks); await x.p.click('#kirim'); await x.p.waitForFunction(t => document.querySelector('#daftar')?.textContent.includes(t), teks); };
    const t1 = 'Kenapa penyebut harus sama saat menjumlahkan pecahan?', t2 = 'Boleh diulang cara mengubah ke pecahan campuran?', t3 = 'Apakah materi ini keluar di ulangan?';
    await tanyaKirim(pt[0], t1); await tanyaKirim(pt[1], t2); await tanyaKirim(pt[2], t3);
    await foto(pt[2].p, '25-hp-tanya-kirim');
    for (const [x, teks] of [[pt[1], t1], [pt[2], t1], [pt[0], t3], [pt[1], t3]]) await x.p.locator('.tj-p', { hasText: teks }).locator('.tj-vote').click();
    await page.waitForFunction(() => document.querySelectorAll('.tj-kartu').length === 3 && document.querySelector('.tj-kartu .tj-suara b')?.textContent === '2');
    await tunda(500);
    await page.evaluate(() => window.scrollTo(0, 0)); await tunda(200);
    await foto(page, '24-tanya-guru', { fullPage: true, clip: { x: 0, y: 0, width: 1100, height: 1100 } });
    await page.click('#hapus');
    await page.waitForURL('**/dasbor');
    for (const x of pt) await x.c.close();

    console.log('Timer');
    await page.click('.tab[data-t=timer]');
    await page.waitForSelector('#mulaiTimer');
    await page.click('[data-m="5"]');
    await page.evaluate(() => window.scrollTo(0, 0)); await tunda(300);
    await foto(page, '26-timer', { fullPage: true, clip: { x: 0, y: 0, width: 1100, height: 1000 } });
    await page.goto(new URL('/timer', page.url()).href);   // dibuka langsung: menunggu dimulai, angkanya tetap 05:00
    await page.waitForSelector('#angka');
    await tunda(500);
    await foto(page, '27-timer-layar');
    await page.click('#keluar');
    await page.waitForSelector('.tab[data-t=timer]');
    await desk.close();
    console.log('Selesai:', KELUAR);
  } catch (e) {
    if (halamanAktif) { try { await halamanAktif.screenshot({ path: join(TMP, 'galat.png'), fullPage: true }); console.error('tangkapan galat:', join(TMP, 'galat.png')); } catch (x) { /* abaikan */ } }
    throw e;
  } finally {
    await browser.close();
    try { process.kill(-vite.pid); } catch (e) { /* sudah berhenti */ }
  }
}
utama().catch(async e => {
  console.error(e);
  if (halamanAktif) { try { await halamanAktif.screenshot({ path: join(TMP, 'galat.png'), fullPage: true }); console.error('tangkapan galat:', join(TMP, 'galat.png')); } catch (x) { /* abaikan */ } }
  process.exit(1);
});

