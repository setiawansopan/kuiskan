# Kuiskan

Aplikasi web kuis interaktif untuk guru, berbahasa Indonesia. Guru membuat kuis atau survei, lalu
(rencananya) memainkannya bersama peserta lewat PIN 6 angka.

Dibangun dengan JavaScript biasa + [Vite](https://vite.dev), [Firebase Authentication](https://firebase.google.com/docs/auth)
dan [Firebase Realtime Database](https://firebase.google.com/docs/database). Tidak memakai framework UI.

## Status

| Tahap | Isi | Status |
|---|---|---|
| 1 | Fondasi: Vite, login guru (Google dan email), dasbor, rules awal, halaman admin | Selesai |
| 2 | Pembuat kuis, template 7 KAIH, impor/ekspor JSON dan Excel | Selesai |
| 3 | Sesi langsung: halaman peserta (`/join/:pin`), PIN, skor, tombol "Mainkan" | Belum ada |
| – | Riwayat sesi (`/riwayat`), tab Polling dan Roda Putar di dasbor | Masih placeholder |

Selama Tahap 3 belum ada, kuis hanya bisa dibuat dan diedit. Belum ada cara memainkannya.

## Fitur saat ini

- Login guru dengan Google atau email dan kata sandi, termasuk reset kata sandi.
- Dasbor kuis: buat, ubah, duplikasi, hapus, impor, dan ekspor.
- Editor kuis:
  - Tiga jenis soal: pilihan ganda satu jawaban (`single`), pilihan ganda banyak jawaban (`multi`), dan benar/salah (`tf`).
  - Dua mode: **survei** (tanpa jawaban benar) dan **kompetisi** (kunci jawaban, poin, bonus beruntun).
  - 2 sampai 6 opsi per soal, waktu 10/20/30/60/90 detik, poin normal/ganda/tanpa poin, gambar `https` opsional.
  - Urutkan soal dengan tombol atau seret-lepas; peringatan bila meninggalkan halaman dengan perubahan yang belum disimpan (tutup tab, muat ulang, klik tautan, atau tombol kembali).
  - Kesimpulan akhir ikut menyesuaikan saat soal dipindah, diduplikasi, atau dihapus; bila soal penilaiannya dihapus, kesimpulan dinonaktifkan.
- Template survei **7 Kebiasaan Anak Indonesia Hebat (KAIH)** beserta logika kesimpulan akhir.
- Impor dan ekspor: Excel (`.xlsx`, lihat [Format Excel](#format-excel)) dan JSON (lengkap).
- Halaman admin: daftar pengguna dan tombol nonaktifkan atau aktifkan akun.

## Format Excel

Impor dan ekspor memakai berkas Excel `.xlsx` (sheet pertama; format `.xls` dan `.csv` tidak didukung). Cara mudah:
klik **Unduh contoh Excel** di dasbor, isi, lalu **Impor (Excel / JSON)**. Baris pertama berisi judul kolom, urutan
kolom bebas dan huruf besar/kecil tidak berpengaruh:

| Kolom | Isi |
|---|---|
| `Soal` | Teks soal (wajib) |
| `Jenis` | `satu`, `banyak`, atau `benar-salah` (kosong = `satu`) |
| `A` sampai `F` | Opsi jawaban, 2 sampai 6. Untuk `benar-salah`, opsi diabaikan (A = Benar, B = Salah) |
| `Kunci` | Huruf jawaban benar, mis. `B` atau `A,C,E` |
| `Waktu` | 10, 20, 30, 60, atau 90 detik (kosong = 30) |
| `Poin` | `normal`, `ganda`, atau `tanpa` (kosong = `normal`) |

- **Mode** ditentukan dari isinya: bila ada satu saja sel `Kunci` yang terisi, kuis menjadi **kompetisi**; bila kolom
  `Kunci` kosong semua atau tidak ada, kuis menjadi **survei**.
- Judul kuis diambil dari nama file. Baris yang kosong sama sekali dilewati.
- File yang isinya belum lengkap (teks soal atau opsi kosong, kunci belum diisi pada kuis kompetisi) ditolak dengan
  pesan yang menyebut nomor soalnya, karena kuis seperti itu juga akan ditolak database saat disimpan.

## Menjalankan di komputer sendiri

Butuh Node.js 22. Untuk tes rules juga butuh Java (CI memakai Java 21).

```bash
npm install
```

### Dengan emulator Firebase (disarankan, tanpa proyek Firebase sungguhan)

Jalankan dua terminal.

```bash
npm run emulators
```

```bash
npm run dev:emu
```

Perintah pertama menjalankan emulator Auth (port 9099) dan Database (port 9000), dengan antarmuka di
http://localhost:4000. Perintah kedua menjalankan Vite dengan konfigurasi `.env.emulator`.
Data emulator hilang setiap kali emulator dimatikan.

### Dengan proyek Firebase sungguhan

1. Salin `.env.example` menjadi `.env`, lalu isi nilainya dari Firebase Console, *Project settings*, *Your apps (Web)*.
   Yang wajib diisi adalah `VITE_FIREBASE_API_KEY` dan `VITE_FIREBASE_APP_ID`.
2. Di Firebase Console, aktifkan metode masuk **Google** dan **Email/Password** pada *Authentication*.
3. Pasang aturan database (lihat bagian [Aturan keamanan](#aturan-keamanan)).
4. Jalankan:

```bash
npm run dev
```

Kunci API web Firebase memang tidak rahasia. Keamanan data ditentukan oleh `database.rules.json`, bukan oleh kunci itu.

## Menjadikan akun sebagai admin

Admin ditentukan oleh node `admins/<uid>` di Realtime Database. Aturan database **tidak mengizinkan** aplikasi
menulis ke node ini, jadi admin pertama harus ditambahkan secara manual:

1. Masuk ke aplikasi sekali dengan akun yang akan dijadikan admin, supaya akunnya terdaftar.
2. Buka Firebase Console, *Authentication*, *Users*, lalu salin **User UID** akun itu.
3. Buka *Realtime Database*, tambahkan node `admins` dengan anak berkunci UID tadi dan bernilai `true`:

```json
{
  "admins": {
    "UID_AKUN_ADMIN": true
  }
}
```

4. Muat ulang aplikasi. Menu **Admin** akan muncul.

Dengan emulator, caranya sama lewat tab *Realtime Database* di http://localhost:4000 (UID ada di tab *Authentication*).

Admin bisa membaca daftar pengguna dan menonaktifkan akun. Akun nonaktif langsung dikeluarkan saat masuk dan tidak bisa
menulis data.

## Pengujian

| Perintah | Isi |
|---|---|
| `npm run test:unit` | Tes unit untuk logika kuis, impor/ekspor, dan template |
| `npm run test:rules` | Tes aturan database, berjalan di emulator Database (butuh Java) |
| `npm run test:e2e` | Playwright. **Belum ada tes e2e dan belum ada konfigurasinya**, jadi perintah ini belum berguna |
| `npm run build` | Build produksi ke `dist/` |

`test:rules` memakai `--no-file-parallelism` dengan sengaja. Semua file tes rules berbagi satu emulator dan memanggil
`clearDatabase()`; bila berjalan paralel, data satu file terhapus oleh file lain dan muncul `permission_denied` acak.

CI (`.github/workflows/ci.yml`) menjalankan build, `test:unit`, dan `test:rules` pada setiap push dan pull request.

## Struktur proyek

```
src/
  main.js              titik masuk: daftar rute dan penjaga login
  router.js            router kecil berbasis History API
  firebase.js          inisialisasi Firebase (dan sambungan emulator)
  lib/
    quiz.js            model kuis: normalisasi, validasi, pemisahan kunci jawaban
    quizStore.js       baca dan tulis kuis di Realtime Database
    exchange.js        impor dan ekspor JSON, serta ubah baris sheet Excel <-> kuis
    excel.js           baca dan tulis berkas .xlsx (dimuat saat dipakai saja)
    session.js         status login, profil, admin, akun nonaktif, banner koneksi
    file.js, dom.js    pembantu unduh/baca berkas dan DOM
  pages/               masuk (PIN), login, dasbor, editor kuis, admin, placeholder
  templates/kaih7.js   template survei 7 KAIH
  styles/              token tema dan gaya aplikasi
tests/
  unit/                tes unit (Vitest)
  rules/               tes aturan database (emulator)
database.rules.json    aturan keamanan Realtime Database
```

## Model data

Kunci jawaban sengaja dipisah dari data kuis agar kelak peserta bisa membaca soal tanpa melihat kuncinya.

```
users/<uid>              profil guru: nama, email, role ("guru"), createdAt, disabled?
admins/<uid>             true bila admin (hanya bisa ditulis lewat Console)
quizzes/<uid>/<id>       judul, deskripsi, mode, tampilNama, streak, questions, kesimpulan?, createdAt, updatedAt
quizKeys/<uid>/<id>      daftar kunci per soal, mis. ["B", "A,C"] (hanya untuk mode kompetisi)
```

Kuis dan kuncinya selalu disimpan dalam satu operasi `update` (semua berhasil atau tidak sama sekali).

## Aturan keamanan

`database.rules.json` menetapkan:

- Setiap guru hanya bisa membaca dan menulis `quizzes` dan `quizKeys` miliknya sendiri.
- Akun anonim dan akun yang dinonaktifkan tidak bisa menulis.
- Bentuk data divalidasi ketat: jenis soal, waktu, poin, panjang teks, maksimal 6 opsi, gambar harus `https`,
  dan field yang tidak dikenal ditolak. Isi `kesimpulan` juga dibatasi (tipe, rentang angka, panjang teks, jumlah kartu).
  Batas ini harus sama dengan `normalKesimpulan` di `src/lib/quiz.js`; ubah keduanya bersamaan.
- Kunci jawaban tidak boleh ikut tersimpan di data publik kuis.
- Kunci jawaban harus cocok dengan soal: kuis mode kompetisi wajib punya kunci untuk setiap soal, dan kunci tidak boleh
  menunjuk soal yang tidak ada. Karena itu kuis dan kuncinya harus ditulis dalam satu `update` (seperti `simpanKuis`);
  menulis kuis kompetisi tanpa kuncinya, atau sebaliknya, akan ditolak.
  Batasan: pemeriksaan ini hanya berjalan pada node yang ditulis. Menghapus satu soal atau satu kunci secara langsung,
  atau mengubah `mode` saja, tidak memicunya. Aplikasi tidak pernah menulis seperti itu (selalu seluruh node), dan
  dampaknya hanya pada kuis milik penulisnya sendiri.

Memasang aturan ke proyek Firebase sungguhan (butuh `firebase login` lebih dulu):

```bash
npx firebase deploy --only database
```

Saat Tahap 3 dibuat, aturan ini perlu diperluas agar peserta bisa membaca kuis yang sedang dimainkan.

## Deploy

Situs dibangun dengan `npm run build` dan dipublikasikan dari `dist/`. Konfigurasi Netlify ada di `netlify.toml`
(Node 22, semua rute dialihkan ke `index.html` agar router bekerja). Isi variabel `VITE_FIREBASE_*` pada pengaturan
lingkungan Netlify, dan tambahkan domain situs ke *Authentication*, *Settings*, *Authorized domains* di Firebase Console
supaya login Google berfungsi.

## Hal yang belum ada

- Sesi langsung dan halaman peserta (Tahap 3), riwayat sesi, Polling, Roda Putar.
- Tes e2e. `qrcode-generator` sudah terpasang tetapi belum dipakai.
- `npm audit` melaporkan kerentanan pada dependensi `firebase` yang belum dinilai dampaknya.
