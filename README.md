# Kuiskan

Aplikasi web kuis interaktif untuk guru, berbahasa Indonesia. Guru membuat kuis atau survei, lalu
memainkannya langsung bersama peserta lewat PIN 6 angka atau kode QR.

Dibangun dengan JavaScript biasa + [Vite](https://vite.dev), [Firebase Authentication](https://firebase.google.com/docs/auth)
dan [Firebase Realtime Database](https://firebase.google.com/docs/database). Tidak memakai framework UI.

## Status

| Tahap | Isi | Status |
|---|---|---|
| 1 | Fondasi: Vite, login guru (Google dan email), dasbor, rules awal, halaman admin | Selesai |
| 2 | Pembuat kuis, impor/ekspor JSON dan Excel (template 7 KAIH ada sebagai contoh data, tanpa tombol di dasbor) | Selesai |
| 3 | Sesi langsung: layar pemandu (`/sesi/:pin`), halaman peserta (`/join/:pin`), skor, tombol "Mainkan", riwayat sesi (`/riwayat`) | Selesai |
| 4 | Polling (pilihan ganda, awan kata, skala) dan Roda Putar | Selesai |
| 5 | Kesiapan rilis (tes e2e Playwright, pembersihan sesi lama, batas koneksi) dan daftar kelas (peserta memilih nama, Roda Putar dari peserta) | Selesai |
| 6 | Roda Langsung: peserta masuk lewat PIN/QR, nama mengisi roda, HP yang terpilih berkedip; admin menambah akun guru (username/email) | Selesai |
| 7 | Bagi Kelompok (tab sendiri: ketik nama atau siswa masuk sendiri), Tanya Jawab anonim (`/tanya/:pin`), dan Timer kelas (tab di dasbor + layar `/timer`) | Selesai |
| 8 | Admin > Analisis (penghitung pemakaian harian untuk proposal pengiklan), Cloudflare Web Analytics opsional, dan halaman `/privasi` | Selesai |

## Fitur saat ini

- Login guru dengan Google, atau dengan **email atau username** dan kata sandi, termasuk reset kata sandi. Admin bisa menambah akun guru sendiri (lihat [Menambah pengguna](#menambah-pengguna-tanpa-google)).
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
- **Polling** dan **Roda Putar** (Tahap 4), lihat [Polling](#polling) dan [Roda Putar](#roda-putar).
- **Roda Langsung** (Tahap 6): peserta masuk lewat QR dan HP yang terpilih memberi tanda, lihat [Roda Langsung](#roda-langsung).
- **Daftar kelas** (Tahap 5): peserta memilih namanya dari daftar, lihat [Daftar kelas](#daftar-kelas).
- Halaman admin: daftar pengguna dengan jumlah kuis/polling/roda, jumlah login, dan waktu terakhir masuk; tabel bisa diurutkan
  (terbaru mendaftar, paling sering login, terakhir masuk, nama). Tindakan per akun (Reset sandi, Nonaktifkan/Aktifkan) ada di menu **Kelola**.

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

## Daftar kelas

Daftar nama di tab **Roda Putar** sekaligus berfungsi sebagai daftar kelas.

- Di dasbor, pilih daftar pada kolom **Daftar kelas** sebelum menekan **Mainkan** (pilihan diingat di browser). Tanpa daftar,
  peserta mengetik namanya sendiri seperti biasa.
- Peserta melihat daftar nama (ada kolom cari), memilih namanya, lalu mengonfirmasi. Nama yang sudah dipakai terkunci
  ("sudah masuk"), sehingga satu nama tidak bisa dipakai dua orang, juga bila dua peserta mengeklik bersamaan.
- Di lobi pemandu terlihat "n dari N siswa sudah masuk" dan **Belum masuk**. Tombol **×** di samping nama peserta
  mengeluarkannya dan membebaskan namanya, mis. bila peserta salah memilih atau berganti perangkat.
- Yang tidak masuk tercatat sebagai **Tidak ikut** di layar akhir, di **Riwayat**, dan di sheet "Tidak ikut" pada Excel hasil.
- **Undi dari peserta (Roda Putar)** di layar pemandu, dan **Buat daftar Roda Putar dari peserta** di Riwayat,
  membuat daftar baru dari nama peserta lalu membukanya di Roda Putar.

## Polling

Tab **Polling** di dasbor. Polling mengumpulkan pendapat tanpa timer dan tanpa jawaban benar/salah. Peserta tidak mengisi nama.

| Jenis | Peserta | Layar pemandu |
|---|---|---|
| Pilihan ganda (2–6 pilihan) | memilih satu | batang dan persen per pilihan |
| Awan kata | menulis 1–3 kata | kata makin besar bila makin sering muncul |
| Skala (1 sampai 3–10) | memilih angka | rata-rata dan sebaran nilai |

1. Klik **+ Buat polling**, isi jenis dan pertanyaan, lalu **Simpan dan mainkan** (atau **Mainkan** dari daftar).
2. Layar pemandu menampilkan PIN dan QR. Peserta masuk lewat alamat yang sama dengan kuis (`/join/<PIN>`); aplikasi
   otomatis mengenali apakah PIN itu sesi kuis atau polling.
3. Hasil bergerak langsung. **Tutup polling** menghentikan jawaban baru, **Buka lagi** melanjutkannya. Selama polling dibuka,
   peserta boleh mengganti jawabannya.
4. Awan kata: klik sebuah kata untuk menghapusnya dari semua jawaban (moderasi). Kata yang dihapus bisa saja ditulis ulang
   peserta selama polling masih dibuka; tutup polling bila perlu.
5. **Unduh hasil (Excel)** menyimpan hasil (lembar Ringkasan dan Hasil). **Hapus sesi** mengakhiri polling dan menghapus hasilnya.

Hasil polling **tidak** masuk ke Riwayat; unduh dulu bila masih dibutuhkan.

## Roda Putar

Tab **Roda Putar** di dasbor. Satu daftar nama (maksimal 200 nama, 40 huruf per nama) disimpan per guru, mis. satu daftar per kelas.

- Tulis nama satu per baris, lalu **Putar roda**. Pemenang dipilih acak lebih dulu (`crypto.getRandomValues`), baru animasi
  diarahkan berhenti di irisan itu. Bila sistem meminta gerak dikurangi (`prefers-reduced-motion`), roda langsung berhenti.
- **Keluarkan nama dari roda setelah terpilih** (bawaan: aktif) berguna untuk giliran maju yang tidak boleh berulang.
  **Kembalikan semua nama ke roda** mengisi ulang. Daftar yang tersimpan tidak berubah oleh undian.
- Roda perlu minimal dua nama. Perubahan nama baru tersimpan setelah **Simpan daftar**.
- Bagi kelompok tidak lagi ada di halaman ini; pakai tab **Kelompok** di dasbor (lihat [Bagi Kelompok](#bagi-kelompok)).

## Roda Langsung

Roda Putar yang namanya diambil dari peserta, bukan diketik guru.

Panel kiri halaman roda berisi dua bagian akordion, **Daftar mandiri** (peserta masuk lewat PIN/QR, di atas) dan **Daftar manual** (ketik nama, di bawah).
Hanya satu yang terbuka pada satu waktu supaya panel tidak memanjang; bagian manual terbuka saat halaman dimuat, dan membuka roda langsung
(atau memulihkan roda langsung yang masih berjalan) otomatis membuka bagian mandiri.

1. Buka sebuah daftar di tab **Roda Putar**, lalu buka bagian **Daftar mandiri** di panel kiri dan klik **Buka roda langsung**. Muncul PIN 6 angka dan kode QR.
2. Peserta memindai QR atau memasukkan PIN di halaman utama (`/join/<PIN>`), mengetik nama, lalu menunggu. Tanpa akun.
3. Nama peserta langsung mengisi roda (kotak nama pada daftar dikunci selama roda langsung berjalan, dan daftar yang tersimpan
   tidak berubah). Guru bisa mengeluarkan peserta dengan tombol **×** di samping namanya.
4. Guru menekan **Putar roda**. Layar **HP peserta yang terpilih** berkedip kuning-merah, bergetar, dan berbunyi tiga nada
   dengan tulisan "Kamu terpilih!" sampai ia menekan **Oke**. HP peserta lain hanya menampilkan "Terpilih terakhir: nama".
5. **Keluarkan nama dari roda setelah terpilih** dan **Kembalikan semua nama ke roda** bekerja seperti biasa. Peserta yang
   masuk di tengah jalan ikut undian berikutnya tanpa dikejutkan undian lama.
6. **Akhiri roda langsung** menutupnya dan peserta diberi tahu. Memuat ulang halaman guru melanjutkan roda yang sama.

Catatan: bunyi hanya terdengar bila peserta masuk lewat layar ini pada sesi itu (peramban hanya mengizinkan suara setelah
disentuh); getar tidak didukung di semua perangkat (mis. iPhone), tetapi layar tetap berkedip. Bila pengguna mengaktifkan
"kurangi gerakan" di perangkatnya, layar tidak berkedip tetapi tetap berwarna mencolok. Roda yang ditinggalkan dihapus
otomatis setelah 24 jam, seperti sesi lain. PIN dipakai bersama sesi kuis dan polling, dan aturan database mencegah bentrok.

## Bagi Kelompok

Tab **Kelompok** di dasbor punya dua cara, dengan pembagian yang sama (`src/lib/kelompok.js`): semua nama diacak (`crypto.getRandomValues`,
Fisher-Yates) lalu dibagi berdasarkan jumlah kelompok atau anggota per kelompok. Sisa disebar merata (selisih ukuran paling banyak satu),
nama kelompok berupa angka atau hewan, dan hasilnya tampil dalam kartu besar yang cocok untuk proyektor. **Acak ulang** mengocok lagi dan
**Salin sebagai teks** menyalin hasil untuk WhatsApp.

1. **Ketik nama** (`/kelompok`): ketik atau tempel nama (satu per baris, maks 200), atau isi dari daftar Roda Putar yang tersimpan.
   Nama terakhir diingat di peramban. Pembagian dihitung di browser guru dan tidak disimpan (tanpa database).
2. **Siswa masuk sendiri** (`/kelompok/:pin`): guru mengisi topik (boleh kosong) lalu **Buka PIN dan QR**. Siswa masuk lewat `/join/<PIN>`
   tanpa akun, mengetik nama, dan namanya muncul di layar guru (guru bisa mengeluarkannya dengan **×**). Saat guru membagi, hasilnya
   disimpan di `kelompok/<pin>/hasil` sehingga **HP tiap siswa menampilkan nama kelompok dan teman sekelompoknya**. Siswa yang masuk
   setelah pembagian diminta menunggu sampai guru menekan **Acak ulang**. Memuat ulang halaman guru melanjutkan sesi yang sama (juga lewat
   tombol **Lanjutkan** di dasbor); sesi yang ditinggalkan dihapus otomatis setelah 24 jam. PIN dipakai bersama jenis sesi lain dan aturan
   database mencegah bentrok.

## Tanya Jawab anonim

Peserta mengirim pertanyaan tanpa nama, teman-temannya memberi suara, dan guru menampilkan daftarnya di proyektor.

1. Di dasbor, buka tab **Tanya Jawab**, isi judul (boleh kosong), lalu klik **Mulai tanya jawab**. Muncul PIN 6 angka dan kode QR
   (ada tombol untuk memperbesarnya di proyektor).
2. Peserta masuk lewat `/join/<PIN>` tanpa akun dan tanpa nama. Setiap peserta boleh mengirim sampai **5 pertanyaan** (maks 200
   huruf), boleh menarik pertanyaannya sendiri, tetapi tidak bisa mengubahnya.
3. Peserta memberi suara pada pertanyaan teman (satu suara per pertanyaan, bisa dicabut). Pertanyaan diurutkan dari suara terbanyak.
4. Guru bisa menandai pertanyaan **Sudah dijawab**, **Sembunyikan** (hilang dari layar peserta), atau **Hapus**; **Tutup pertanyaan**
   menghentikan kiriman baru dan suara; **Unduh Excel** menyimpan daftar beserta jumlah suara; **Hapus sesi** mengakhirinya.
5. Memuat ulang halaman guru melanjutkan sesi yang sama; sesi yang ditinggalkan dihapus otomatis setelah 24 jam. PIN dipakai
   bersama sesi lain, dan aturan database mencegah bentrok.

Anonim di sini berarti guru dan teman tidak melihat siapa penanyanya di antarmuka. Setiap peserta tetap punya akun anonim Firebase
(dipakai untuk membatasi 5 pertanyaan dan satu suara), jadi ini bukan penghapusan jejak di tingkat database.

## Timer kelas

Hitung mundur besar untuk kerja kelompok atau diskusi, dengan dua bagian:

- **Tab Timer di dasbor** (`src/pages/timerAtur.js`): penjelasan dan pengaturan. Pilih cepat 1, 2, 3, 5, 10, 15, 20, 30 menit, atau isi waktu
  sendiri (1 detik sampai 3 jam). Pilih bunyi alarm (bel, lonceng, bip, fanfare, atau senyap), volume, tombol **Coba suara**, dan opsi
  mengulang alarm (berhenti sendiri setelah semenit atau saat dimatikan). Bunyi dibuat dengan Web Audio, tanpa berkas suara.
  Pilihan disimpan di peramban (`kuiskan-timer`, lewat `src/lib/timerPref.js`).
- **Layar timer** (`/timer`, `src/pages/timer.js`): halaman penuh tanpa bilah atas yang dibuka tombol **Mulai timer** dan langsung berjalan.
  Tombol **Jeda/Lanjutkan**, **Atur ulang**, **Layar penuh**, dan **Keluar** (kembali ke tab Timer). Warna berubah saat waktu hampir habis
  (seperempat terakhir, paling lama semenit) dan genting (10 detik terakhir); layar berkedip merah saat habis. Bila `/timer` dibuka langsung
  (mis. dimuat ulang), timer menunggu tombol **Mulai**.

Tombol **Mulai timer** meminta layar penuh peramban dalam klik yang sama (peramban hanya mengizinkannya setelah klik); iPhone tidak
mendukung layar penuh untuk halaman web, tetapi layarnya tetap besar dan bersih. Hitungan memakai jam perangkat (bukan sekadar ketukan),
sehingga tetap akurat bila tab sempat tidak aktif, dan layar dijaga tetap menyala bila peramban mendukung. Satu pemutar alarm
dipakai bersama tab dan layar timer agar izin bunyi dari klik **Mulai timer** terbawa. Timer tidak memakai database.

## Analisis pemakaian (admin)

Di **Admin > Analisis** (`/admin/analisis`) admin melihat ringkasan pemakaian untuk bahan proposal ke lembaga les, penerbit, atau pengiklan:
guru aktif (unik) dibanding guru terdaftar, sesi dimainkan, peserta bergabung, **waktu belajar interaktif** (peserta × menit sesi
berjalan), rata-rata peserta per sesi, guru baru, grafik batang harian (sesi, peserta, guru aktif; bisa disorot, tabelnya ada di
**Lihat tabel harian**), rincian per jenis kegiatan, pemakaian alat tanpa sesi (roda, timer, bagi kelompok), dan tombol **Unduh ringkasan (Excel)**.
Periode 7, 30, atau 90 hari terakhir; hari dihitung menurut WIB. Data baru ada sejak fitur ini dipasang.

**Yang dicatat** hanya angka gabungan, tanpa nama, jawaban, isi kuis, atau uid peserta (`src/lib/analitikStore.js`):

- Guru membuka dasbor: ditandai sekali per hari per browser (`analitik/guru/<yyyymmdd>/<uid>`).
- Sesi dibuka (kuis, polling, roda langsung, tanya jawab, kelompok): `sesi/<jenis>` + 1.
- Layar pemandu melaporkan peserta baru (`peserta/<jenis>`, sekali per PIN meski halaman dimuat ulang) dan, tiap menit selama
  halaman terbuka dan ada peserta, `menit` + 1 dan `menitPeserta` + jumlah peserta.
- Alat: putaran roda, timer dimulai (sekali per layar), bagi kelompok (`alat/<nama>`).

**Kunjungan, wilayah, perangkat, dan lama kunjungan** tidak bisa dihitung dari database, jadi memakai **Cloudflare Web Analytics**
(gratis, tanpa cookie). Cara mengaktifkan: daftar di Cloudflare, Analytics & logs > Web Analytics > Add a site, salin token beacon,
isi variabel lingkungan `VITE_CF_ANALYTICS_TOKEN` di Netlify (Site configuration > Environment variables), lalu deploy ulang. Skrip hanya
dipasang bila token diisi dan pengunjung tidak mengaktifkan Do Not Track (`src/lib/cfAnalytics.js`). Halaman `/privasi`
(`src/pages/privasi.js`) menjelaskan data yang disimpan kepada guru dan murid; isi `KONTAK_PRIVASI` di file itu bila ingin menampilkan alamat kontak.
Rencana iklan: hanya di halaman guru dan halaman awal, tidak di layar peserta.

## Ajakan dukungan

Setiap guru menjalankan kelipatan 25 sesi (25, 50, 75, ...), dasbornya menampilkan kartu kecil di sudut layar (`src/pages/ajakanDukung.js`)
dengan ajakan sopan dan dua tombol: **Berikan dukungan** (membuka jendela QRIS) dan **Tidak, terima kasih**. Kartu bisa ditutup dengan Esc
atau tombol ✕, tidak menutupi isi dasbor, dan tidak pernah muncul di layar peserta atau saat sesi berjalan. Tidak muncul bila gambar QRIS belum dipasang.

Hitungannya per akun, jadi sama di semua perangkat: `stat/<uid>/sesi` bertambah satu setiap sesi dibuka (kuis, polling, roda langsung, tanya jawab,
kelompok; dicatat dari `catatSesi` di `src/lib/analitikStore.js`), dan `stat/<uid>/dukung` menyimpan kelipatan terakhir yang sudah diajak,
dicatat saat kartu tampil agar tidak muncul lagi untuk kelipatan yang sama. Sesi sebelum fitur ini ada tidak ikut terhitung. Aturan database
perlu dipublikasikan ulang. Logika kelipatan ada di `src/lib/ajakanDukung.js`.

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

## Menambah pengguna (tanpa Google)

Guru bisa masuk sendiri dengan Google atau mendaftar dengan email. Untuk guru yang lebih mudah dibuatkan akun (mis. tanpa akun Google), admin bisa membuatkannya:

1. Masuk sebagai admin, buka menu **Admin**, klik **+ Tambah pengguna** (formulir muncul dalam modal), lalu isi nama, username, email, dan kata sandi awal.
2. Berikan username (atau email) dan kata sandi awal itu kepada guru. Guru masuk di halaman login dengan **email atau username**.
3. **Reset sandi** di daftar pengguna mengirim tautan atur ulang ke email guru. **Nonaktifkan** menutup akses akun.

Username: 3-20 karakter, huruf kecil, angka, garis bawah (`_`), dan strip (`-`). Titik tidak bisa dipakai karena Firebase melarangnya
pada kunci database. Syarat: metode **Email/Password** aktif di Firebase Console.

Catatan: pendaftaran mandiri lewat halaman login ("Belum punya akun? Daftar") masih terbuka untuk siapa pun. Pencarian username
ke email (`usernames/<username>`) bisa dibaca tanpa login, satu per satu; daftar lengkapnya tidak bisa dibaca. Artinya
orang yang menebak sebuah username bisa mengetahui email pemiliknya. Akun yang dibuat admin tetap tidak bisa dihapus dari
aplikasi (hanya dinonaktifkan); hapus lewat Firebase Console, *Authentication*, bila perlu.

Admin pertama tetap dibuat manual (bagian di atas).

Admin bisa membaca daftar pengguna dan menonaktifkan akun. Akun nonaktif langsung dikeluarkan saat masuk dan tidak bisa
menulis data.

**Jumlah login:** `stat/<uid>/login` bertambah satu setiap guru membuka Kuiskan di sesi browser baru (dijaga lewat
`sessionStorage`, jadi memuat ulang halaman atau berpindah halaman tidak menambah), dan `stat/<uid>/terakhir` menyimpan
waktu server saat itu. Aturan database membatasi `login` hanya naik satu per tulis dan `terakhir` tidak boleh di masa depan.
Angka ini hanya perkiraan keaktifan, bukan audit: guru bisa saja mengubahnya dari konsol browser.
**Setelah memperbarui kode, publikasikan ulang `database.rules.json`** supaya pencatatan ini diizinkan.

## Verifikasi email pendaftar baru

Pendaftar baru lewat formulir **Daftar** (email dan kata sandi) menerima email berisi tautan aktivasi dan baru bisa masuk
setelah mengklik tautan itu. Selama belum aktif, mereka melihat layar "Cek email Anda" dengan tombol *Saya sudah mengaktifkan,
lanjut*, *Kirim ulang email aktivasi*, dan kembali ke halaman masuk. Profil pendaftar baru bertanda `perluVerifikasi: true`;
tanda ini tidak bisa dihapus atau ditambahkan oleh pemilik profil, dan profil baru tanpa email terverifikasi wajib
membawanya. **Tidak terkena:** akun lama (tanpa tanda), akun buatan admin, dan login Google.

Penegakannya ada di aplikasi (gerbang di halaman login), bukan di semua aturan database: orang yang memanggil API Firebase
langsung masih bisa memakai akun yang belum terverifikasi. Bila nanti perlu lebih ketat, aturan tulis tiap simpul bisa
ditambah syarat `auth.token.email_verified === true`. Aturan database harus dipasang ulang sebelum atau bersamaan dengan
deploy fitur ini, karena profil pendaftar baru memuat bidang `perluVerifikasi`. Email aktivasi memakai templat bawaan
Firebase dalam bahasa Indonesia.

## Halaman awal (landing)

`/` adalah halaman awal untuk siapa saja (`src/pages/landing.js`, gaya di `src/styles/landing.css`). Kotak PIN
**Gabung permainan** untuk siswa ada di bagian atas (di HP tampil paling atas tanpa perlu menggulir), tombol **Masuk**
(atau **Dasbor** bila guru sudah masuk) dan **Buat kuis gratis** untuk guru, tautan **Panduan**, lalu bagian fitur
(kuis, polling, roda putar, bagi kelompok, tanya jawab anonim, timer), cara main untuk siswa, keunggulan untuk guru, dan tanya jawab (FAQ). Ilustrasinya dibuat dengan
CSS/SVG saja (tanpa berkas gambar) dan animasinya berhenti bila perangkat meminta gerak dikurangi.

## Halaman panduan

`/panduan` adalah halaman petunjuk pemakaian yang **terbuka tanpa login** (daftar akun manual, membuat dan memainkan kuis,
polling, Roda Putar, Roda Langsung, Bagi Kelompok, Tanya Jawab anonim, Timer, dan cara bergabung sebagai peserta), lengkap dengan tangkapan layar. Tautannya ada di
halaman PIN, halaman masuk, dan menu dasbor, dan ikut terkirim di pesan ajakan **Bagikan via WhatsApp**
(`pesanBagikan` di `src/lib/bagikan.js`). Teks halamannya ada di `src/pages/panduan.js`.

Gambarnya (`public/img/panduan/*.webp`) dibuat otomatis dari aplikasi yang berjalan di emulator, dengan data contoh fiktif:

```
npm run panduan:gambar
```

Perintah ini menyalakan emulator Auth + Database dan server Vite sendiri, lalu memainkan alurnya dengan Playwright
(butuh Java dan Python dengan Pillow; isi `PW_CHROMIUM` bila Chromium bawaan Playwright tidak terpasang). Jalankan lagi setelah
tampilan aplikasi berubah, dan bila ukuran sebuah gambar berubah, sesuaikan angkanya di `GAMBAR` pada `src/pages/panduan.js`
(tes e2e memeriksanya). Berkas gambar sengaja tidak berada di folder `panduan/` karena nama itu dipakai rute `/panduan`.

## Pengujian

| Perintah | Isi |
|---|---|
| `npm run test:unit` | Tes unit untuk logika kuis, impor/ekspor, template, penilaian, dan ringkasan sesi |
| `npm run test:rules` | Tes aturan database, berjalan di emulator Database (butuh Java) |
| `npm run test:e2e` | Tes end-to-end Playwright di `tests/e2e` (kuis, polling, Roda Putar, daftar kelas, pembersihan). Menyalakan emulator Auth + Database dan Vite mode emulator sendiri (butuh Java). Bila Chromium bawaan Playwright tidak terpasang, isi `PW_CHROMIUM` dengan jalur peramban, mis. `PW_CHROMIUM=/opt/pw-browsers/chromium npm run test:e2e`. Pertama kali: `npx playwright install chromium` |
| `npm run build` | Build produksi ke `dist/` |

Jangan jalankan `test:rules` atau `test:e2e` saat emulator lain sedang berjalan di port yang sama: tesnya diam-diam tidak jalan.

`test:rules` memakai `--no-file-parallelism` dengan sengaja. Semua file tes rules berbagi satu emulator dan memanggil
`clearDatabase()`; bila berjalan paralel, data satu file terhapus oleh file lain dan muncul `permission_denied` acak.

CI (`.github/workflows/ci.yml`) menjalankan build, `test:unit`, `test:rules`, dan `test:e2e` pada setiap push dan pull request
(laporan Playwright diunggah bila e2e gagal).

`npm audit` melaporkan sejumlah temuan, semuanya pada alat pengembangan (Vite, Firebase CLI, Vitest, dsb.) atau paket khusus
Node yang tidak ikut ke bundel browser (sudah diperiksa pada `dist/`). `npm audit fix` tidak mengubah apa pun, dan
`--force` hanya menyarankan penurunan versi yang keliru, jadi dibiarkan. Periksa ulang bila dependensi runtime berubah.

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
    polling.js         model polling, validasi jawaban, rekap hasil, lembar Excel
    pollStore.js       baca/tulis polling dan sesi polling yang berjalan
    roda.js            nama roda, pemilihan acak, dan geometri putaran
    rodaStore.js       baca/tulis daftar nama roda
    rodaLive.js        model Roda Langsung (daftar peserta, kapan HP diberi tanda)
    rodaLiveStore.js   baca/tulis roda langsung (rodaLive/<pin>)
    akun.js, akunStore.js  username guru dan penambahan akun oleh admin
    statStore.js       jumlah kuis/polling/roda, jumlah login dan waktu terakhir masuk tiap guru
    menu.js            menu aksi "Kelola" (dasbor dan admin)
    kelompok.js        bagi kelompok acak (rata, tema nama, teks salin)
    kelompokLive.js    model Bagi Kelompok dengan peserta masuk sendiri (hasil, kelompok saya, yang belum dapat)
    kelompokStore.js   baca/tulis kelompok/<pin>
    tanya.js           model tanya jawab: batas, urutan suara, pengelompokan, lembar Excel
    tanyaStore.js      baca/tulis tanya jawab (tanya/<pin>), pertanyaan, dan suara
    analitik.js        ringkasan pemakaian harian (kunci hari WIB, jumlah, format, lembar Excel)
    analitikStore.js   pencatat angka pemakaian ke analitik/ dan pembaca untuk admin
    grafik.js          diagram batang SVG halaman Analisis
    cfAnalytics.js     pemasang Cloudflare Web Analytics (opsional, lewat VITE_CF_ANALYTICS_TOKEN)
    timer.js           hitungan timer: format waktu, tahap warna, kemajuan
    timerPref.js       pilihan timer yang disimpan di peramban (lama waktu, alarm)
    alarm.js           bunyi alarm timer (Web Audio, tanpa berkas suara)
    qr.js              kode QR sebagai SVG
    session.js         status login, profil, admin, akun nonaktif, banner koneksi
    file.js, dom.js    pembantu unduh/baca berkas dan DOM
  pages/               landing (halaman awal + kotak PIN), login, panduan (publik), dasbor, editor kuis, admin, layar pemandu (sesiHost), peserta, riwayat,
                       polling (editor, pemandu, peserta), roda putar (termasuk Roda Langsung), peserta roda,
                       bagi kelompok (kelompok, pesertaKelompok), tanya jawab (tanyaHost, pesertaTanya), timer (timerAtur = tab di dasbor, timer = layar penuh)
  templates/kaih7.js   template survei 7 KAIH
  styles/              token tema dan gaya aplikasi
scripts/panduan-gambar.mjs  pembuat tangkapan layar untuk halaman panduan (public/img/panduan)
tests/
  unit/                tes unit (Vitest)
  rules/               tes aturan database (emulator)
  e2e/                 tes end-to-end (Playwright) dan pembantunya (helpers.js)
playwright.config.js   konfigurasi Playwright
database.rules.json    aturan keamanan Realtime Database
```

## Model data

Kunci jawaban sengaja dipisah dari data kuis agar peserta bisa membaca soal tanpa melihat kuncinya.

```
users/<uid>              profil guru: nama, email, role ("guru"), createdAt, username?, disabled?, perluVerifikasi? (true bagi pendaftar baru lewat formulir)
usernames/<username>     {uid, email}; hanya admin yang menulis, bisa dibaca per username tanpa login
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
sessions/<pin>/players/<uid>  nama, no? (ditulis peserta); skor, benar, terakhir (ditulis pemandu)
sessions/<pin>/kelas       daftar nama kelas (maks 200), bila sesi memakai daftar kelas
sessions/<pin>/kursi/<no>  uid peserta yang memegang nama ke-<no>; klaim pertama menang
stat/<uid>/<jenis>         jumlah kuis, polling, roda milik guru (angka bulat), dicatat guru saat membuka dasbor, dibaca admin
sesiGuru/<uid>/<pin>       indeks sesi, polling, roda langsung, tanya jawab, dan kelompok milik guru: {jenis: sesi|polling|roda|tanya|kelompok, dibuat}, dipakai untuk pembersihan
sessions/<pin>/answers/<i>/<uid>  jawaban mentah {p, t}; hanya pemandu yang bisa membaca
polls/<uid>/<id>           definisi polling: judul, jenis, tanya, opsi? atau skala?, createdAt, updatedAt
roda/<uid>/<id>            judul, nama (daftar, maks 200), createdAt, updatedAt
polling/<pin>/host         uid pemandu
polling/<pin>/poll         salinan polling yang dibaca peserta
polling/<pin>/status       buka | tutup
polling/<pin>/jawab/<uid>  {p} nomor pilihan | {k} kata (maks 3) | {n} nilai skala; hanya pemandu dan pemiliknya yang membaca
rodaLive/<pin>/host        uid pemandu; juga judul, daftar?, createdAt
rodaLive/<pin>/peserta/<uid>  {nama}; hanya pemandu dan pemiliknya yang membaca
rodaLive/<pin>/terpilih    {uid, nama, no}: undian terakhir; no naik tiap undian; ditulis pemandu, dibaca semua
kelompok/<pin>/host         uid pemandu; juga judul, createdAt
kelompok/<pin>/peserta/<uid>  {nama}; hanya pemandu dan pemiliknya yang membaca
kelompok/<pin>/hasil       {no, grup:[{nama, anggota:[{uid, nama}]}]}: pembagian terakhir; ditulis pemandu, dibaca semua yang masuk
tanya/<pin>/host           uid pemandu; juga judul, status (buka | tutup), createdAt
tanya/<pin>/q/<uid>/<0..4> pertanyaan {t, at, s?}; s (dijawab | sembunyi) hanya ditulis pemandu; maks 5 per peserta (kunci 0 sampai 4)
tanya/<pin>/suara/<uidPenanya>/<slot>/<uidPemilih>  true; pemilih hanya menulis suaranya sendiri selama status buka
analitik/hari/<yyyymmdd>/{sesi/<jenis>, peserta/<jenis>, menit, menitPeserta, alat/<nama>}  penghitung harian (hanya naik); analitik/guru/<yyyymmdd>/<uid>  true bila guru aktif hari itu
riwayat/<uid>/<pin>        ringkasan sesi selesai; riwayatRinci/<uid>/<pin> berisi peserta, soal, kesimpulan, tidakIkut?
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

Setiap kali `database.rules.json` berubah (mis. `kelas`, `kursi`, `sesiGuru`, `usernames`, `rodaLive`, `stat`, `tanya`, `kelompok`, `analitik`), pasang ulang aturannya.

Memasang aturan ke proyek Firebase sungguhan (butuh `firebase login` lebih dulu):

```bash
npx firebase deploy --only database
```

Aturan `polls` dan `roda` sama seperti `quizzes`: hanya pemilik non-anonim yang aktif, dengan bentuk data yang divalidasi.

Aturan polling berjalan (`polling`):

- Hanya guru yang bisa membuat dan mengelola; PIN tidak boleh sedang dipakai sesi kuis (dan sebaliknya).
- Peserta menulis satu jawaban di slot miliknya sendiri, hanya saat `status` adalah `buka`. Bentuk jawaban harus cocok dengan jenis
  polling (nomor pilihan harus ada, nilai skala tidak boleh melebihi maksimum, kata 1–30 huruf dan maksimal 3).
  Jawaban boleh diganti atau ditarik selama polling dibuka.
- Peserta tidak bisa membaca jawaban orang lain, hanya `host`, `poll`, dan `status`.
- Isi `polling/<pin>/poll` divalidasi sama dengan `polls`; `tests/unit/rules.test.js` menjaga keduanya tidak menyimpang.

Aturan sesi langsung (`sessions`):

- Hanya guru (bukan anonim, tidak dinonaktifkan) yang bisa membuat sesi, dan hanya atas namanya sendiri.
- Peserta hanya bisa menulis namanya sendiri sekali, dan satu jawaban per soal: harus berformat `A`..`F` (dipisah koma),
  soal harus sedang `aktif`, belum lewat `batas` + 1,5 detik, dan waktu jawaban harus waktu server.
  Jawaban tidak bisa diubah atau dihapus. Peserta tidak bisa membaca kunci maupun jawaban orang lain.
- Skor, jumlah benar, dan hasil terakhir hanya bisa ditulis pemandu.
- Daftar kelas: hanya pemandu yang menulis `kelas` dan melepas `kursi`. Peserta hanya bisa mengklaim `kursi/<no>` untuk nama
  yang ada, atas uid sendiri, dan hanya bila kursi masih kosong, sehingga dua klaim serentak tidak mungkin sama-sama berhasil.
  `players/<uid>` pada sesi berdaftar harus bernama persis sama dengan `kelas[no]` dan `kursi[no]` harus milik uid itu.
- `usernames/<username>`: hanya admin yang membuat atau menghapus, tidak bisa menimpa username yang sudah ada. Guru tidak bisa
  memberi atau mengubah `username` di profilnya sendiri.
- Roda langsung (`rodaLive`): hanya guru yang membuka dan mengelola; PIN tidak boleh dipakai sesi kuis atau polling (dan sebaliknya).
  Peserta hanya bisa menulis namanya sendiri (sekali; boleh keluar sendiri), tidak bisa membaca peserta lain, dan tidak bisa menulis `terpilih`.
- Bagi kelompok (`kelompok`): hanya guru yang membuka dan mengelola; PIN tidak boleh dipakai jenis sesi lain (dan sebaliknya). Peserta hanya bisa menulis
  namanya sendiri (sekali; boleh keluar sendiri) dan tidak bisa membaca peserta lain. `hasil` hanya bisa ditulis pemandu dengan bentuk yang divalidasi
  (nomor pembagian bilangan bulat, nama kelompok dan anggota 1–40 huruf) dan terbaca oleh peserta.
- Tanya jawab (`tanya`): hanya guru yang membuka dan mengelola; PIN tidak boleh dipakai jenis sesi lain (dan sebaliknya). Peserta hanya
  bisa menulis di slot `0`..`4` miliknya sendiri (maks 5 pertanyaan, 1–200 huruf, waktu server), dan hanya selama status `buka`;
  pertanyaan tidak bisa diubah, hanya dihapus (selama belum ditandai pemandu). Tanda `s` (`dijawab`/`sembunyi`) hanya bisa ditulis
  pemandu. Suara: pemilih hanya menulis `true` di namanya sendiri pada pertanyaan yang ada; mencabutnya selalu boleh. Seluruh `tanya/<pin>`
  hanya terbaca pemandu, sedangkan `judul`, `status`, `q`, dan `suara` terbaca peserta.
- `stat/<uid>/<jenis>` (`kuis`, `polling`, `roda`) hanya bisa ditulis guru pemilik (non-anonim, tidak dinonaktifkan) berupa angka bulat 0 sampai 100000; dibaca admin (semua) atau guru itu sendiri. Admin memakainya untuk kolom jumlah di tabel pengguna tanpa perlu membaca isi kuis siapa pun.
- Analitik (`analitik`): hanya admin yang boleh membaca. Guru non-anonim yang tidak dinonaktifkan boleh menaikkan penghitung harian
  (sesi, menit, alat: tepat +1; peserta dan menit-peserta: +1 sampai +200 sekali catat), tidak boleh menurunkan atau menghapus, dan hanya
  jenis serta kunci hari (`20yymmdd`) yang dikenal yang diterima. Penanda guru aktif hanya bisa ditulis guru itu untuk uid-nya sendiri.
- `sesiGuru/<uid>/<pin>` hanya bisa ditulis pemilik (non-anonim, tidak dinonaktifkan) dengan bentuk yang divalidasi.
- Bentuk salinan kuis di `sessions/<pin>/quiz` divalidasi sama dengan `quizzes`; `tests/unit/rules.test.js` menjaga
  agar keduanya tidak menyimpang.

## Deploy

Situs dibangun dengan `npm run build` dan dipublikasikan dari `dist/`. Konfigurasi Netlify ada di `netlify.toml`
(Node 22, semua rute dialihkan ke `index.html` agar router bekerja). Isi variabel `VITE_FIREBASE_*` pada pengaturan
lingkungan Netlify.

**Login Google** sudah aktif di situs produksi (`kuiskan.com`). Pengaturannya, bila perlu diulang untuk proyek atau domain lain:

1. Firebase Console > *Authentication* > *Sign-in method* > **Google** > Enable. Isi *Public-facing name* (mis. `Kuiskan`) dan
   *Support email*, lalu Save. Kolom Web client ID dan secret terisi otomatis; SHA-1 hanya untuk aplikasi Android dan tidak dipakai.
2. *Authentication* > *Settings* > *Authorized domains* > *Add domain*: tambahkan domain situs (`kuiskan.com`, dan `www.` bila dipakai).
   Nama domain saja, tanpa `https://`. Tanpa langkah ini jendela Google gagal dengan `auth/unauthorized-domain`.
3. Bila muncul "Access blocked", buka Google Cloud Console > *APIs & Services* > *OAuth consent screen* dan pastikan statusnya *In production*.

Jendela pilih akun menampilkan "Lanjutkan ke `<proyek>.firebaseapp.com`": itu alamat layanan login Firebase, bukan masalah, dan pengguna
tetap berada di situs Kuiskan. Domain sendiri didaftarkan lewat DNS yang mengarah ke Netlify (bukan redirect), dan domain ini dijadikan
*primary domain* di Netlify agar alamat `netlify.app` lama diarahkan ke sana.

**Tombol bagikan:** di bagian bawah halaman setelah login (dasbor, riwayat, admin; tidak di halaman PIN peserta) ada footer tipis dengan tautan "Bagikan via WhatsApp" yang membuka `wa.me` dengan kalimat ajakan dan alamat situs yang sedang dibuka (tanpa konfigurasi tambahan).

**Tombol donasi (QRIS):** pil "♥ Dukung" di header dan tombol di footer tipis halaman setelah login membuka jendela berisi gambar
QRIS (scan dengan e-wallet atau m-banking apa pun, atau unduh gambarnya lalu scan dari galeri di HP). Gambarnya diambil dari
`src/assets/qris.webp` (juga `.png`, `.jpg`, `.jpeg`) dan terdeteksi saat build. Bisa ditimpa lewat `VITE_QRIS_URL`. **Tanpa gambar, tombol Dukung
tidak ditampilkan sama sekali.** Gambar QRIS memang dibuat untuk dibagikan, jadi aman ada di repositori. Tes e2e memakai gambar pengganti
lewat `VITE_QRIS_URL` di `playwright.config.js`. Tangkapan layar panduan sudah memuat tombol Dukung; kalau gambar QRIS diganti, tidak perlu membuat ulang
gambar panduan.

## Pembersihan dan batas

- **Pembersihan sesi lama:** tidak ada Cloud Functions, jadi pembersihan berjalan di browser guru. Saat guru membuka dasbor,
  sesi kuis dan polling miliknya yang dibuat lebih dari 24 jam lalu dihapus (berdasarkan indeks `sesiGuru`). Pemandu tetap
  menghapus sesinya sendiri saat menekan **Tutup sesi**. Sesi yang ditinggalkan baru hilang saat gurunya membuka dasbor lagi.
- **Batas peserta:** paket Spark Firebase membatasi sekitar 100 koneksi serentak. Tanpa Cloud Functions, batas keras per sesi
  tidak mungkin dipasang, jadi layar pemandu hanya menampilkan peringatan ketika peserta mendekati batas itu.

## Hal yang belum ada

- Polling tidak tersimpan di Riwayat (hanya bisa diunduh sebagai Excel), dan awan kata belum punya penyaring kata kasar otomatis (moderasi manual lewat klik kata).
- Batas peserta hanya berupa peringatan (lihat di atas), bukan penolakan.
- Pada sesi berdaftar kelas, bila peserta berganti perangkat atau menghapus data browser, namanya tetap terkunci sampai pemandu
  mengeluarkannya dengan tombol **×**.
- Penilaian dihitung di browser pemandu, jadi pemandu dipercaya (peserta tidak bisa memalsukan skor, tetapi pemandu bisa).
- Tombol **Lanjutkan sesi** di dasbor mengandalkan penyimpanan lokal browser, jadi hanya muncul di browser yang membuat sesi. Di perangkat lain, buka `/sesi/<PIN>` langsung dengan akun guru yang sama.
- Logika kesimpulan di akhir sesi (`hitungKesimpulan`) adalah penafsiran saya atas isian `kesimpulan` pada kuis; bila hasilnya
  berbeda dari versi lama aplikasi, periksa `src/lib/skor.js`.
