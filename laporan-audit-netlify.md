# Laporan Audit Netlify Kuiskan.com

Audit konfigurasi build dan pengiriman aset untuk paket gratis Netlify dengan skema kredit: 300 kredit per bulan, 20 kredit per 1 GB bandwidth, 2 kredit per 10.000 web request, 15 kredit per production deploy, dan 10 kredit per GB-hour Functions.

- **Tanggal:** 14 Desember 2026
- **Kode yang diaudit:** cabang `main`, commit `d293eba`
- **Cakupan:** `package.json`, `vite.config.js`, `netlify.toml`, `index.html`, `public/`, `src/`, dan `.github/workflows`
- **Status:** temuan di bagian 2, 4, dan 6 sudah diterapkan di cabang yang sama dengan laporan ini: `netlify.toml` (header cache, `ignore` build, 404 untuk `/assets/*`) dan pemisahan kode di `src/main.js`. Hasil pengukuran sesudahnya: berkas JS utama 329,0 KB (86,8 KB brotli), unduhan pertama siswa di `/join` 98,3 KB brotli, tetap 4 request. Bagian lain dari laporan menggambarkan kondisi sebelum perbaikan.

## Ringkasan

| # | Poin | Status |
|---|---|---|
| 1 | Ukuran bundle dan aset statis | **AMAN** (tidak ada aset berat di `/join`) |
| 2 | Cache browser (`netlify.toml` / `_headers`) | **PERLU PERBAIKAN** |
| 3 | Functions, Edge Functions, SSR | **AMAN** (konsumsi compute 0 kredit) |
| 4 | Halaman siswa `/join` | **PERLU PERBAIKAN** (kode halaman guru ikut terunduh) |
| 5 | Estimasi 100.000 kunjungan per bulan | **AMAN** pada asumsi 4 deploy, **KRITIS** bila pola deploy 6 hari terakhir berlanjut |

Temuan terpenting, berurutan:

1. **Frekuensi deploy.** Riwayat `main` menunjukkan 51 penggabungan dalam 6 hari (9 sampai 14 Desember). Kalau setiap penggabungan menjadi production deploy, itu 765 kredit, lebih dari dua kali jatah sebulan, walau tidak ada satu pun pengunjung. Ini perlu dicek di dasbor Netlify (bagian 5).
2. **Tidak ada header cache sama sekali.** Setiap kunjungan ulang mengirim 4 request konfirmasi ke Netlify, padahal cukup 1. Ini membuang sekitar 48 kredit per 100.000 kunjungan (bagian 2).
3. **Kode halaman guru ikut terunduh siswa.** Berkas JavaScript utama berisi semua halaman. Memisahkannya menurunkan unduhan pertama siswa sekitar 29% (bagian 4).

## Metode pengukuran

Angka di laporan ini diukur dari hasil `npm run build` (Vite 8.4.2) pada commit di atas:

- Ukuran mentah dari `dist/`. Ukuran gzip (level 9) dan brotli (bawaan Node) dihitung dengan `zlib`.
- Daftar request halaman `/` dan `/join/123456` diambil dengan Chromium (Playwright) terhadap `vite preview`, dicatat dari setiap respons.
- Percobaan pemisahan kode dibuat di salinan sementara di luar repo, dibangun dengan Vite, lalu ukurannya dihitung dengan cara yang sama. Salinan itu sudah dihapus.

Batasan: situs `kuiskan.com` tidak bisa diakses dari lingkungan ini, jadi header respons Netlify yang asli **tidak bisa saya periksa langsung**. Perilaku bawaan Netlify (`Cache-Control: public, max-age=0, must-revalidate` untuk semua berkas, kompresi gzip dan brotli otomatis untuk teks) saya anggap berlaku karena tidak ada aturan header di proyek. Cara memastikannya ada di bagian 2.

## 1. Ukuran bundle dan aset statis: AMAN

Hasil build (`dist/`, 37 berkas, total 2,0 MB mentah):

| Berkas | Mentah | Gzip | Brotli | Dimuat saat |
|---|---|---|---|---|
| `index.html` | 1,1 KB | 0,6 KB | 0,4 KB | semua halaman |
| `assets/index-*.js` (aplikasi + Firebase) | 492,7 KB | 150,3 KB | 127,3 KB | semua halaman |
| `assets/index-*.css` | 54,8 KB | 12,1 KB | 10,8 KB | semua halaman |
| `assets/excel-*.js` (baca dan tulis xlsx) | 135,4 KB | 35,8 KB | 30,9 KB | hanya saat guru mengimpor atau mengunduh Excel |
| `assets/qris-*.webp` | 183,5 KB | (sudah terkompresi) | | hanya saat jendela "Dukung" dibuka |
| `img/panduan/*.webp` (29 gambar) | 1,2 MB | (sudah terkompresi) | | hanya di `/panduan`, dengan `loading="lazy"` |
| `favicon.svg` | 0,3 KB | | | semua halaman |

Halaman `/join/123456` (dan `/`) hanya memuat **4 request**: HTML, JS, CSS, dan `favicon.svg`. Hasil pengukuran:

| | Gzip | Brotli |
|---|---|---|
| Unduhan pertama siswa (4 request) | sekitar 163 KB | sekitar 139 KB |

Hal yang sudah benar:

- Library Excel (`read-excel-file`, `write-excel-file`) sudah dimuat dengan `import()` dinamis (`src/pages/kuisEditor.js:8`, `dasbor.js:21`, `sesiHost.js:17`, dan lainnya). Siswa tidak mengunduhnya.
- Gambar panduan (1,2 MB) dan kode QRIS (183 KB) tidak ikut terunduh di `/join`. QRIS hanya dibuat saat tombol Dukung ditekan (`src/lib/donasi.js`, fungsi `bukaDukung`).
- Tidak ada source map di produksi.
- Font memakai Google Fonts (`index.html`). Itu tidak masuk bandwidth Netlify. Menyalin font ke situs sendiri justru menambah bandwidth Netlify, jadi sebaiknya dibiarkan.

Catatan: berkas QRIS 183 KB cukup besar untuk gambar kode QR. Sesuai pesan Anda sebelumnya, gambar ini tidak saya ubah. Dampaknya kecil karena hanya terunduh oleh yang menekan tombol Dukung.

## 2. Cache browser: PERLU PERBAIKAN

`netlify.toml` hanya berisi perintah build, dua pengalihan domain lama, dan aturan SPA. **Tidak ada `[[headers]]` dan tidak ada `public/_headers`.**

Akibatnya (perilaku bawaan Netlify): semua berkas, termasuk JS dan CSS ber-hash, dikirim dengan `max-age=0, must-revalidate`. Browser siswa yang kembali tetap mengirim 4 request konfirmasi ke Netlify setiap kali membuka halaman. Jawabannya biasanya `304` tanpa isi, jadi bandwidth hampir tidak terbuang, tetapi **setiap request tetap dihitung 2 kredit per 10.000**.

Dengan header di bagian 6, kunjungan ulang hanya mengirim 1 request (HTML), karena JS, CSS, dan favicon diambil dari cache browser.

Cara memastikan kondisi sebenarnya di situs live (jalankan dari komputer Anda):

```bash
curl -sI https://kuiskan.com/assets/$(curl -s https://kuiskan.com/ | grep -o 'index-[A-Za-z0-9_-]*\.js' | head -1) | grep -i -E "cache-control|content-encoding"
```

Sebelum perbaikan, hasilnya diharapkan `cache-control: public,max-age=0,must-revalidate`.

Dua hal yang tidak boleh di-cache lama:

- `index.html` (dan halaman SPA lain seperti `/join/123456`). Kalau di-cache lama, siswa tidak melihat versi baru setelah deploy.
- Berkas tanpa hash, seperti gambar panduan (`/img/panduan/*.webp`) dan favicon. Cache satu hari cukup.

## 3. Functions, Edge Functions, SSR: AMAN

- Tidak ada folder `netlify/functions` atau `netlify/edge-functions`.
- `package.json` tidak memuat adapter SSR atau framework server. Aplikasinya Vite vanilla-JS murni (SPA statis) dengan hasil build di `dist/`.
- `netlify.toml` tidak punya blok `[functions]`.
- Semua logika server ada di Firebase (Auth dan Realtime Database), bukan di Netlify.

Konsumsi compute Netlify: **0 GB-hour, 0 kredit**.

## 4. Halaman siswa `/join`: PERLU PERBAIKAN

Berkas JavaScript utama (493 KB, 127 KB brotli) berisi **semua halaman** karena `src/main.js` mengimpor semuanya secara statis (baris 4 sampai 32). Siswa yang hanya membuka `/join` ikut mengunduh kode dasbor, editor kuis, halaman admin, kelompok, roda, timer, panduan, dan generator QR.

Isi bundle utama, diukur dari source map:

| Bagian | Ukuran kode sumber | Dibutuhkan siswa? |
|---|---|---|
| `@firebase/database` | 538 KB | ya |
| `@firebase/auth` | 458 KB | ya (masuk anonim) |
| `src/pages` (semua halaman) | 224 KB | sebagian |
| `src/lib` | 131 KB | sebagian |
| `qrcode-generator` | 51 KB | tidak (hanya layar guru) |

Yang **tidak** bocor ke siswa: library Excel (sudah dipisah), gambar panduan, dan QRIS.

### Hasil percobaan pemisahan kode

Saya mengubah impor halaman guru di `src/main.js` menjadi `import()` dinamis (salinan sementara, tidak masuk repo) dan membangun ulang:

| | Sebelum | Sesudah |
|---|---|---|
| JS utama, mentah | 492,7 KB | 328,7 KB |
| JS utama, gzip | 150,3 KB | 100,2 KB |
| JS utama, brotli | 127,3 KB | 86,8 KB |
| **Unduhan pertama siswa, brotli** (HTML + JS + CSS + favicon) | **sekitar 139 KB** | **sekitar 98 KB** |
| Unduhan pertama siswa, gzip | sekitar 163 KB | sekitar 113 KB |

Penghematan sekitar **29%** per pengunjung baru. Sisa 329 KB hampir seluruhnya Firebase, yang memang dibutuhkan siswa.

Halaman siswa yang tetap di bundle utama: `landing`, `peserta`, `pesertaPolling`, `pesertaRoda`, `pesertaTanya`, `pesertaKelompok`. Halaman lain (dasbor, editor, admin, profil, riwayat, panduan, privasi, roda, kelompok, timer, stopwatch, host) dimuat saat dibuka. Chunk terbesarnya `dasbor` (27 KB, 8,9 KB brotli).

Cara menerapkannya di `src/main.js`, untuk setiap halaman selain keenam di atas:

```js
// sebelum
import { halamanDasbor } from './pages/dasbor.js';

// sesudah
const halamanDasbor = (...a) => import('./pages/dasbor.js').then(m => m.halamanDasbor(...a));
```

Impor yang menggabungkan beberapa nama dari satu berkas (misalnya `kelompok.js` dengan tiga halaman) dibuat satu baris per nama.

Satu risiko yang perlu ditangani bersamaan: setelah deploy baru, nama berkas ber-hash berubah. Tab yang masih terbuka dengan versi lama, lalu memuat chunk lama, akan gagal. Tambahkan di `src/main.js`:

```js
// muat ulang sekali bila berkas hasil build versi lama sudah tidak ada
window.addEventListener('vite:preloadError', () => {
  if (sessionStorage.getItem('kuiskan.muat-ulang')) return;
  sessionStorage.setItem('kuiskan.muat-ulang', '1');
  location.reload();
});
```

Aturan pengalihan di bagian 6 (`/assets/*` mengembalikan 404 untuk berkas yang tidak ada) melengkapinya.

## 5. Estimasi kredit untuk 100.000 kunjungan per bulan: AMAN (dengan satu syarat)

Asumsi dari permintaan: 80% kunjungan berulang (dari cache), 20% pengunjung baru, 4 production deploy per bulan. Satu kunjungan = satu kali membuka halaman. Satu pengunjung baru mengunduh semuanya (4 request). Satu GB dihitung 1.000.000 KB. Angka brotli dipakai karena Netlify mengompres teks dengan brotli.

| Komponen | Kondisi sekarang | Setelah header cache (bagian 6) | Setelah header cache + pemisahan kode |
|---|---|---|---|
| Pengunjung baru: 20.000 × unduhan penuh | 2,78 GB (139 KB) | 2,78 GB | 1,97 GB (98 KB) |
| Pengunjung berulang: 80.000 × konfirmasi `304` | sekitar 0,10 GB | sekitar 0,03 GB | sekitar 0,03 GB |
| **Bandwidth** | 2,88 GB = **58 kredit** | 2,81 GB = **56 kredit** | 2,00 GB = **40 kredit** |
| Request: baru 4 + berulang (4 → 1 → 1) per kunjungan | 400.000 = **80 kredit** | 160.000 = **32 kredit** | 160.000 = **32 kredit** |
| Production deploy: 4 × 15 | **60 kredit** | **60 kredit** | **60 kredit** |
| Functions | 0 | 0 | 0 |
| **Total** | **sekitar 198** (66% dari jatah) | **sekitar 148** (49%) | **sekitar 132** (44%) |

Dengan ukuran gzip (bila Netlify memakai gzip), bandwidth kondisi sekarang naik menjadi sekitar 67 kredit dan totalnya sekitar 207. Tetap di bawah 300.

Jadi untuk 100.000 kunjungan, **totalnya aman di bawah 300 kredit, bahkan tanpa perbaikan apa pun**. Perbaikan header cache dan pemisahan kode menambah ruang sekitar 66 kredit.

### Syarat: jumlah deploy

Asumsi 4 deploy per bulan tidak sesuai dengan pola kerja beberapa hari terakhir. Riwayat `main` (hanya penggabungan, `git log --first-parent`):

| Tanggal | Penggabungan ke `main` |
|---|---|
| 9 Des | 5 |
| 10 Des | 17 |
| 11 Des | 7 |
| 12 Des | 8 |
| 13 Des | 10 |
| 14 Des | 4 |
| **Total** | **51 dalam 6 hari** |

Kalau tiap penggabungan menjadi production deploy, itu 51 × 15 = **765 kredit**. Batas deploy per bulan sebelum jatah habis, dengan lalu lintas 100.000 kunjungan:

| Kondisi | Sisa kredit untuk deploy | Maksimal deploy per bulan |
|---|---|---|
| Sekarang | sekitar 162 | 10 |
| Setelah header cache | sekitar 212 | 14 |
| Setelah header cache + pemisahan kode | sekitar 228 | 15 |

Catatan: angka di tabel ini dihitung dari 300 − total tiap kolom tanpa komponen deploy (138, 88, 72 kredit), dibagi 15.

Saya tidak bisa membuka dasbor Netlify dari sini, jadi **perlu Anda cek di Netlify > Deploys**: berapa deploy berlabel "Production" dalam bulan ini, dan apakah deploy dari cabang atau pull request (Deploy Preview) ikut dihitung di tagihan kredit Anda. Menurut skema yang Anda tulis, hanya production deploy yang dihitung 15 kredit.

Cara menurunkan jumlah deploy tanpa mengubah cara kerja:

1. **Lewati build bila tidak ada perubahan aplikasi.** Perubahan yang hanya menyentuh `tests/`, `.github/`, laporan `.md`, atau `database.rules.json` tidak mengubah situs. Perintah `ignore` di bagian 6 melewatinya, dan build yang dilewati tidak menghasilkan deploy.
2. **Gabungkan beberapa perubahan sebelum merge.** Beberapa PR kecil yang digabung berurutan dalam satu hari menjadi beberapa deploy. Satu PR berisi beberapa perubahan menjadi satu deploy.
3. **Matikan publikasi otomatis** (Netlify > Deploys > Stop auto publishing), lalu publikasikan manual satu kali sehari atau setelah satu paket perubahan selesai. Deploy tetap dibangun, tapi hanya yang Anda publikasikan yang menjadi production.

## 6. Rekomendasi dan perbaikan langsung

### Prioritas

| # | Perbaikan | Hemat per bulan (100.000 kunjungan) | Usaha |
|---|---|---|---|
| 1 | Header cache + `ignore` build di `netlify.toml` | sekitar 48 kredit request, plus deploy yang tidak perlu | satu berkas |
| 2 | Cek jumlah production deploy di dasbor Netlify, dan kurangi lewat `ignore` atau penggabungan perubahan | sampai 15 kredit per deploy | pengaturan |
| 3 | Pisahkan kode halaman guru dari bundle siswa | sekitar 16 kredit bandwidth, unduhan siswa baru turun sekitar 29% | `src/main.js` |
| 4 | Tangani chunk lama setelah deploy (`vite:preloadError` dan aturan 404 `/assets/*`) | mencegah halaman macet setelah deploy | beberapa baris |

### Isi `netlify.toml` yang disarankan

```toml
[build]
  command = "npm run build"
  publish = "dist"
  # Lewati build dan deploy bila tidak ada berkas yang memengaruhi situs yang berubah (tes, dokumen, workflow, aturan database).
  # Keluar dengan kode 0 berarti build dilewati; kode 1 berarti build jalan.
  ignore = "git diff --quiet $CACHED_COMMIT_REF $COMMIT_REF -- src public index.html package.json package-lock.json vite.config.js netlify.toml"

[build.environment]
  NODE_VERSION = "22"

# Alamat lama kuiskan.netlify.app dialihkan (301) ke domain utama, lengkap dengan jalur dan query (mis. /join/123456).
# Harus di atas aturan SPA di bawah karena aturan yang cocok pertama yang dipakai. Deploy preview memakai alamat lain, jadi tidak terkena.
[[redirects]]
  from = "https://kuiskan.netlify.app/*"
  to = "https://kuiskan.com/:splat"
  status = 301
  force = true

[[redirects]]
  from = "http://kuiskan.netlify.app/*"
  to = "https://kuiskan.com/:splat"
  status = 301
  force = true

# Berkas hasil build yang sudah tidak ada (hash lama setelah deploy) mengembalikan 404 sungguhan,
# bukan index.html berstatus 200 yang bisa tersimpan di cache sebagai JavaScript.
# Berkas yang ada tetap dilayani lebih dulu.
[[redirects]]
  from = "/assets/*"
  to = "/index.html"
  status = 404

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

# Berkas di /assets/ namanya memuat hash isi, jadi aman disimpan selama setahun.
[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

# Tanpa hash di namanya: simpan sehari saja supaya gambar yang diganti tetap sampai ke pengguna.
[[headers]]
  for = "/img/*"
  [headers.values]
    Cache-Control = "public, max-age=86400"

[[headers]]
  for = "/favicon.svg"
  [headers.values]
    Cache-Control = "public, max-age=86400"

[[headers]]
  for = "/favicon.ico"
  [headers.values]
    Cache-Control = "public, max-age=86400"

[[headers]]
  for = "/apple-touch-icon.png"
  [headers.values]
    Cache-Control = "public, max-age=86400"
```

Penjelasan singkat:

- `index.html` dan halaman SPA (`/join/...`, `/dasbor`, dan lainnya) **sengaja tidak diberi aturan header**, jadi tetap memakai bawaan Netlify (`max-age=0, must-revalidate`). Itu yang menjamin siswa selalu mendapat versi terbaru setelah deploy, dengan biaya satu request ringan per kunjungan.
- Perintah `ignore` membandingkan commit saat ini dengan commit terakhir yang berhasil dibangun. Perubahan di `tests/`, `.github/`, `*.md`, `database.rules.json`, dan `firebase.json` tidak memicu build. Kalau Anda menambah folder baru yang memengaruhi situs (misalnya `scripts/` yang dipakai saat build), tambahkan ke daftar jalur.
- Aturan 404 untuk `/assets/*` ditaruh di atas aturan SPA. Berkas yang ada tetap dilayani lebih dulu (aturan tanpa `force`).

### Setelah perubahan diterapkan, cek ulang

```bash
curl -sI https://kuiskan.com/ | grep -i cache-control        # harus tetap: max-age=0, must-revalidate
curl -sI https://kuiskan.com/assets/<nama-berkas>.js | grep -i cache-control   # harus: max-age=31536000, immutable
```

Satu hal yang perlu dikonfirmasi saat peluncuran: pastikan `ignore` tidak melewati deploy yang seharusnya jalan. Uji dengan satu PR yang hanya mengubah `tests/` (harus dilewati) dan satu PR yang mengubah `src/` (harus dibangun).

## Yang tidak dicakup

- Header dan kompresi di situs live tidak bisa diperiksa langsung dari lingkungan audit ini (lihat batasan di bagian Metode).
- Jumlah deploy dan kunjungan nyata perlu dicek di dasbor Netlify dan Cloudflare Web Analytics.
- Bandwidth Firebase (Realtime Database) dibahas di laporan terpisah, `laporan-audit-firebase.md`.
