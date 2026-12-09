# Kuiskan

Aplikasi web kuis interaktif untuk guru, berbahasa Indonesia. Guru membuat kuis atau survei, lalu
memainkannya langsung bersama peserta lewat PIN 6 angka atau kode QR.

Dibangun dengan JavaScript biasa + [Vite](https://vite.dev), [Firebase Authentication](https://firebase.google.com/docs/auth)
dan [Firebase Realtime Database](https://firebase.google.com/docs/database). Tidak memakai framework UI.

## Status

| Tahap | Isi | Status |
|---|---|---|
| 1 | Fondasi: Vite, login guru (Google dan email), dasbor, rules awal, halaman admin | Selesai |
| 2 | Pembuat kuis, template 7 KAIH, impor/ekspor JSON dan Excel | Selesai |
| 3 | Sesi langsung: layar pemandu (`/sesi/:pin`), halaman peserta (`/join/:pin`), skor, tombol "Mainkan", riwayat sesi (`/riwayat`) | Selesai |
| – | Tab Polling dan Roda Putar di dasbor | Belum ada |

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
- **Sesi langsung** (Tahap 3), lihat [Memainkan kuis](#memainkan-kuis).
- Halaman admin: daftar pengguna dan tombol nonaktifkan atau aktifkan akun.

## Memainkan kuis

1. Di dasbor, klik **Mainkan** pada sebuah kuis. Layar pemandu menampilkan PIN 6 angka dan kode QR.
2. Peserta membuka alamat situs lalu memasukkan PIN, atau memindai QR (`/join/<PIN>`), mengisi nama, dan menunggu di lobi.
   Peserta tidak perlu membuat akun (masuk anonim).
3. Pemandu menekan **Mulai permainan**. Tiap soal berjalan dengan hitung mundur; soal ditutup otomatis saat waktu habis
   atau saat semua peserta sudah menjawab, atau manual lewat **Tutup soal**.
4. Setelah soal ditutup tampil kunci jawaban (mode kompetisi), sebaran jawaban, dan peringkat sementara. Pemandu menekan
   **Soal berikutnya**.
5. Di akhir tampil papan peringkat dan, bila kuis punya kesimpulan (mis. 7 KAIH), kesimpulannya. Hasil lengkap bisa
   diunduh sebagai Excel dan otomatis tersimpan di **Riwayat**.

Bila halaman pemandu dimuat ulang, sesi dilanjutkan dari posisi terakhir. Bila tab tertutup, buka dasbor dan klik **Lanjutkan sesi**.

**Penilaian** (mode kompetisi): soal benar bernilai 1000 poin bila dijawab seketika, turun linear sampai 500 di batas waktu.
Poin ganda mengalikan 2, tanpa poin bernilai 0. Bonus beruntun 100 poin per jawaban benar berturut-turut setelah yang pertama,
maksimal 500. Soal pilihan ganda banyak jawaban hanya benar bila himpunan jawabannya persis sama dengan kunci.
Jawaban dihitung dengan waktu server, bukan jam perangkat peserta.

**Penting:** aktifkan metode masuk **Anonymous** di Firebase Console, *Authentication*, *Sign-in method*, supaya peserta
bisa bergabung. Di emulator sudah aktif otomatis.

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
| `npm run test:unit` | Tes unit untuk logika kuis, impor/ekspor, template, penilaian, dan ringkasan sesi |
| `npm run test:rules` | Tes aturan database, berjalan di emulator Database (butuh Java) |
| `npm run test:e2e` | Playwright. **Belum ada tes e2e dan belum ada konfigurasinya**, jadi perintah ini belum berguna. Alur sesi langsung sudah diuji manual dengan Playwright terhadap emulator, tetapi skripnya belum masuk repo |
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
    skor.js            penilaian, peringkat, dan kesimpulan dari jawaban mentah
    sesi.js            model sesi, PIN, ringkasan riwayat, dan isi sheet hasil
    sesiStore.js       baca/tulis sesi langsung dan riwayat, sinkron waktu server
    session.js         status login, profil, admin, akun nonaktif, banner koneksi
    file.js, dom.js    pembantu unduh/baca berkas dan DOM
  pages/               masuk (PIN), login, dasbor, editor kuis, admin, layar pemandu (sesiHost), peserta, riwayat
  templates/kaih7.js   template survei 7 KAIH
  styles/              token tema dan gaya aplikasi
tests/
  unit/                tes unit (Vitest)
  rules/               tes aturan database (emulator)
database.rules.json    aturan keamanan Realtime Database
```

## Model data

Kunci jawaban sengaja dipisah dari data kuis agar peserta bisa membaca soal tanpa melihat kuncinya.

```
users/<uid>              profil guru: nama, email, role ("guru"), createdAt, disabled?
admins/<uid>             true bila admin (hanya bisa ditulis lewat Console)
quizzes/<uid>/<id>       judul, deskripsi, mode, tampilNama, streak, questions, kesimpulan?, createdAt, updatedAt
quizKeys/<uid>/<id>      daftar kunci per soal, mis. ["B", "A,C"] (hanya untuk mode kompetisi)
```

Kuis dan kuncinya selalu disimpan dalam satu operasi `update` (semua berhasil atau tidak sama sekali).

Sesi langsung (kunci cabang adalah PIN):

```
sessions/<pin>/host        uid pemandu
sessions/<pin>/quiz        salinan publik kuis (tanpa kunci), dibaca peserta
sessions/<pin>/kunci       kunci jawaban (hanya pemandu yang bisa membaca)
sessions/<pin>/state       status (lobi | soal | kunci | selesai) dan nomor soal
sessions/<pin>/jadwal/<i>  mulai, batas, aktif: waktu server saat soal dibuka dan ditutup
sessions/<pin>/reveal/<i>  kunci dan sebaran jawaban, diisi saat soal ditutup
sessions/<pin>/players/<uid>  nama (ditulis peserta); skor, benar, terakhir (ditulis pemandu)
sessions/<pin>/answers/<i>/<uid>  jawaban mentah {p, t}; hanya pemandu yang bisa membaca
riwayat/<uid>/<pin>        ringkasan sesi selesai; riwayatRinci/<uid>/<pin> berisi peserta, soal, kesimpulan
```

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

Aturan sesi langsung (`sessions`):

- Hanya guru (bukan anonim, tidak dinonaktifkan) yang bisa membuat sesi, dan hanya atas namanya sendiri.
- Peserta hanya bisa menulis namanya sendiri sekali, dan satu jawaban per soal: harus berformat `A`..`F` (dipisah koma),
  soal harus sedang `aktif`, belum lewat `batas` + 1,5 detik, dan waktu jawaban harus waktu server.
  Jawaban tidak bisa diubah atau dihapus. Peserta tidak bisa membaca kunci maupun jawaban orang lain.
- Skor, jumlah benar, dan hasil terakhir hanya bisa ditulis pemandu.
- Bentuk salinan kuis di `sessions/<pin>/quiz` divalidasi sama dengan `quizzes`; `tests/unit/rules.test.js` menjaga
  agar keduanya tidak menyimpang.

## Deploy

Situs dibangun dengan `npm run build` dan dipublikasikan dari `dist/`. Konfigurasi Netlify ada di `netlify.toml`
(Node 22, semua rute dialihkan ke `index.html` agar router bekerja). Isi variabel `VITE_FIREBASE_*` pada pengaturan
lingkungan Netlify, dan tambahkan domain situs ke *Authentication*, *Settings*, *Authorized domains* di Firebase Console
supaya login Google berfungsi.

## Hal yang belum ada

- Polling dan Roda Putar.
- Tes e2e di repo (Playwright belum dikonfigurasi).
- Pembersihan sesi lama: data `sessions/<pin>` tidak dihapus otomatis (tidak ada Cloud Functions). Pemandu menghapusnya
  saat menekan **Tutup sesi**; sesi yang ditinggalkan begitu saja tetap tersimpan.
- Tidak ada batas jumlah peserta per sesi.
- Penilaian dihitung di browser pemandu, jadi pemandu dipercaya (peserta tidak bisa memalsukan skor, tetapi pemandu bisa).
- Tombol **Lanjutkan sesi** di dasbor mengandalkan penyimpanan lokal browser, jadi hanya muncul di browser yang membuat sesi. Di perangkat lain, buka `/sesi/<PIN>` langsung dengan akun guru yang sama.
- Logika kesimpulan di akhir sesi (`hitungKesimpulan`) adalah penafsiran saya atas isian `kesimpulan` pada kuis; bila hasilnya
  berbeda dari versi lama aplikasi, periksa `src/lib/skor.js`.
- `npm audit` melaporkan kerentanan pada dependensi `firebase` yang belum dinilai dampaknya.
