# Laporan Audit Firebase Kuiskan.com

Audit arsitektur dan pengiriman data Firebase (Realtime Database) di sisi guru dan siswa, dengan fokus hemat bandwidth dan operasi baca/tulis.

- **Tanggal:** 14 Desember 2026
- **Kode yang diaudit:** cabang `main`, commit `e7827d2`
- **Cakupan:** semua berkas yang berinteraksi dengan Firebase (`src/lib/*Store.js`, `src/pages/peserta*.js`, `src/pages/*Host.js`, `src/pages/dasbor.js`) dan `database.rules.json`
- **Catatan:** laporan ini hanya audit. Tidak ada kode aplikasi yang diubah.
- **Status penerapan:** semua temuan sudah dikerjakan setelah laporan ini ditulis. Indeks dasbor guru di [#47](https://github.com/setiawansopan/kuiskan/pull/47), ringkasan papan dan listener siswa hanya untuk data sendiri di [#48](https://github.com/setiawansopan/kuiskan/pull/48), pelepasan semua listener siswa saat sesi selesai di [#49](https://github.com/setiawansopan/kuiskan/pull/49), dan cache foto profil guru di [#51](https://github.com/setiawansopan/kuiskan/pull/51). Isi laporan di bawah menggambarkan kondisi **sebelum** perbaikan itu.

## Ringkasan

| # | Poin | Status |
|---|---|---|
| 1 | Gambar/media Base64 | **AMAN** |
| 2 | Listener real-time siswa | **PERLU PERBAIKAN** |
| 3 | Pembersihan listener | **AMAN** (satu catatan kecil) |
| 4 | Penulisan jawaban siswa | **AMAN** |
| 5 | Ukuran payload soal dan sesi | **AMAN** (satu catatan kecil) |
| 6 | Estimasi per siswa per sesi | sekitar 30 KB diunduh, 11 tulis |
| + | Dasbor guru (temuan tambahan) | **PERLU PERBAIKAN**, prioritas tertinggi |

Aplikasi hanya memakai Realtime Database; tidak ada Firestore. Di RTDB yang ditagih adalah bandwidth unduh, penyimpanan, dan koneksi bersamaan, bukan jumlah operasi baca atau tulis. Karena itu bandwidth menjadi ukuran utama di laporan ini.

## Metode pengukuran

Angka di bagian 2, 6, dan temuan tambahan diukur, bukan ditebak:

- Emulator Firebase (Auth dan Database) dengan Chromium lewat Playwright.
- Ukuran dihitung dari panjang teks setiap frame WebSocket (`Network.webSocketFrameReceived` dan `Sent`). Header TCP, TLS, dan WebSocket belum termasuk, kira-kira tambah 5 sampai 10%.
- Satu siswa nyata (halaman `/join/<PIN>`) bergabung ke sesi berisi 10 soal (kompetisi, 4 opsi, teks soal sekitar 100 karakter). Peserta lain (9, 29, atau 59) adalah peserta tiruan yang ditulis lewat REST, sehingga hanya sekelas dengan siswa yang diukur.
- Perilaku guru (membuka soal, menutup soal, menghitung skor) ditiru dengan bentuk data yang sama persis dengan `bukaSoal` dan `tutupSoal` di `src/lib/sesiStore.js`.
- Peserta tiruan sudah masuk sebelum siswa yang diukur bergabung. Jadi pemberitahuan "teman masuk" di lobi (sekitar 0,11 KB per peserta) tidak ikut terukur dan saya tambahkan sebagai estimasi.
- Pengukuran dilakukan di emulator. Ukuran data sama dengan Firebase sungguhan, tetapi latensi dan kompresi jaringan tidak diuji.

## 1. Base64: AMAN

- Gambar soal hanya menerima URL `https://`: `src/lib/quiz.js:40` dan aturan database (`img` wajib cocok `^https://`, maksimal 500 karakter). Tidak ada unggahan gambar, sehingga tidak ada Base64 di soal.
- Satu-satunya Base64 di database adalah foto profil guru di `fotoProfil/<uid>`: JPEG 128 px, maksimal 16.000 karakter. Hanya pemilik dan admin yang bisa membacanya; siswa tidak pernah menerimanya.
- Foto itu diunduh ulang setiap guru login (`src/lib/session.js:40`). Ukurannya paling banyak 16 KB per login.

**Opsional:** simpan foto di `localStorage` dengan nomor versi. Nomor versi disimpan di `users/<uid>` (yang memang sudah dibaca saat login), sehingga foto hanya diunduh ulang bila berganti. Perlu satu field baru `fotoV` di aturan `users`.

## 2. Listener real-time siswa: PERLU PERBAIKAN

Layar siswa (`src/pages/peserta.js:203-210`) memasang listener pada:

| Jalur | Baris | Penilaian |
|---|---|---|
| `host` | 203 | Wajar, kecil |
| `quiz` | 204 | Sekali unduh, 3,2 KB untuk 10 soal |
| `state` | 205 | Wajar |
| `jadwal` dan `reveal` utuh | 206-207 | Kecil, tumbuh satu entri per soal. Cukup |
| `kelas` dan `kursi` | 208-209 | **Peninggalan dropdown yang sudah dihapus.** Selalu kosong; biaya byte nol, tetapi tetap memakai listener dan round-trip |
| **`players` utuh** | **210** | **Pemborosan utama** |
| `answers/<i>/<uid>` (milik sendiri) | 187 | Wajar |

### Masalah `players` utuh

Setiap siswa mengunduh nama dan skor seluruh kelas, lalu menerima perubahan semuanya setiap soal ditutup. Isinya hanya dipakai untuk:

- hitungan peserta di lobi (`peserta.js:79`),
- peringkat sendiri (`urutanSaya`, baris 24),
- tiga teratas di layar akhir (baris 149).

Data ukur memperlihatkan efeknya: unduhan per soal naik seiring jumlah peserta, sekitar **0,8 KB + 0,12 KB × jumlah peserta**, sehingga total seluruh kelas tumbuh secara kuadrat.

Ada juga celah privasi: aturan `sessions/$pin/players` mengizinkan semua pengguna yang login (termasuk siswa anonim) membaca nama dan skor semua peserta.

### Perbaikan

Guru menulis ringkasan kecil; siswa hanya mendengarkan data miliknya sendiri.

```js
// src/lib/sesiStore.js: tutupSoal menerima ringkasan papan dan peringkat tiap pemain
export function tutupSoal(pin, i, reveal, skor, papan, urut) {
  const u = {
    [jalur(pin, 'state')]: { status: STATUS.KUNCI, index: i },
    [jalur(pin, 'jadwal', String(i), 'aktif')]: false,
    [jalur(pin, 'reveal', String(i))]: reveal,
    [jalur(pin, 'papan')]: papan                     // { jumlah, top: [{nama, skor} x3] }
  };
  for (const [uid, h] of Object.entries(skor || {})) {
    u[jalur(pin, 'players', uid, 'skor')] = h.skor;
    u[jalur(pin, 'players', uid, 'benar')] = h.benar;
    u[jalur(pin, 'players', uid, 'terakhir')] = h.terakhir;
    if (urut) u[jalur(pin, 'players', uid, 'urut')] = urut[uid];
  }
  return update(ref(db), u);
}
```

```js
// src/pages/sesiHost.js, sebelum await tutupSoal(...)
const gabung = Object.fromEntries(pemain().map(u => [u, { nama: nama(u), ...skor[u] }]));
const r = peringkat(gabung);
const papan = { jumlah: r.length, top: r.slice(0, 3).map(x => ({ nama: x.nama, skor: x.skor })) };
await tutupSoal(pin, i, reveal, skor, papan, Object.fromEntries(r.map(x => [x.uid, x.urut])));
```

```js
// src/pages/peserta.js: ganti baris 208-210 (kelas, kursi, players)
offs.push(pantauBagian(pin, ['players', uid], v => { data.me = v; playersMuat = true; gambar(); }, galat));
offs.push(pantauBagian(pin, ['papan'],        v => { data.papan = v; gambar(); }, galat));
offs.push(pantauBagian(pin, ['jumlah'],       v => { data.jumlah = v || 0; gambar(); }, galat));   // hitungan di lobi, ditulis guru
// saya()        -> data.me
// urutanSaya()  -> { me: data.me && { urut: data.me.urut, skor: data.me.skor }, jumlah: (data.papan || {}).jumlah || data.jumlah }
// selesai()     -> top = (data.papan || {}).top || []
```

Guru menulis `sessions/<pin>/jumlah` dari callback `pantauSesiGuru` setiap kali banyaknya pemain berubah.

```jsonc
// database.rules.json, sessions/$pin: players dibatasi ke guru dan pemilik datanya
"players": {
  ".read": "auth != null && root.child('sessions').child($pin).child('host').val() === auth.uid",
  "$uid": {
    ".read": "auth != null && auth.uid === $uid"
    // aturan tulis seperti sekarang, tambahkan validasi `urut` berupa angka
  }
},
"papan":  { ".read": "auth != null" /* tulis: hanya guru */ },
"jumlah": { ".read": "auth != null" /* tulis: hanya guru */ }
```

**Perkiraan hasil** (estimasi, belum diukur): unduhan per soal konstan sekitar 0,7 KB berapa pun jumlah siswanya, dan siswa tidak lagi bisa membaca nama atau skor temannya.

## 3. Pembersihan listener: AMAN

- Siswa: `peserta.js:217` melepas semua listener, listener jawaban, dan timer. Listener jawaban per soal juga dilepas sebelum yang baru dipasang (baris 186).
- Guru: `sesiHost.js:256` melepas listener sesi dan pelapor.
- Halaman polling, roda, tanya jawab, dan kelompok (siswa dan guru) semuanya mengembalikan fungsi `cleanup` yang melepas listener.

**Catatan kecil:** saat status `selesai`, listener siswa tetap hidup sampai halaman ditinggalkan. Setelah perbaikan poin 2, layar akhir tidak membutuhkan data baru lagi, sehingga semua listener bisa dilepas sekali di cabang `selesai()`:

```js
// peserta.js, di dalam selesai()
offs.splice(0).forEach(o => o()); if (offJawab) { offJawab(); offJawab = null; }
```

**Batas koneksi:** paket gratis Firebase (Spark) membatasi **100 koneksi bersamaan**. Satu siswa memakai satu koneksi, jadi dua kelas berisi 40 siswa yang bermain bersamaan sudah mendekati batas. Hal ini bergantung pada paket yang dipakai proyek.

## 4. Penulisan jawaban siswa: AMAN

`src/lib/sesiStore.js:128`:

```js
export const kirimJawaban = (pin, i, uid, huruf) =>
  set(ref(db, jalur(pin, 'answers', String(i), uid)), { p: kodeJawaban(huruf), t: serverTimestamp() });
```

- Langsung menulis ke satu jalur, tanpa membaca lebih dulu.
- Skor sengaja **tidak** memakai `increment()` dari sisi siswa. Skor dihitung guru sekali per soal dan ditulis dalam satu `update` multi-path (`sesiStore.js:71`). Skor yang dihitung di ponsel siswa bisa dicurangi, dan akan membutuhkan satu tulisan per siswa per soal.
- Aturan database memastikan jawaban hanya bisa ditulis sekali dan hanya saat soal aktif.

## 5. Ukuran payload soal dan sesi: AMAN

- Kunci jawaban ada di node `kunci` yang hanya bisa dibaca guru. Kunci sebuah soal baru muncul di `reveal/<i>` saat soal ditutup. Siswa tidak bisa mengintip jawaban lewat devtools.
- Seluruh soal (teks dan opsi, tanpa kunci) diunduh sekali di lobi:

  | Jumlah soal | Node `quiz` | Node `kunci` (hanya guru) |
  |---|---|---|
  | 10 | 3,2 KB | 41 B |
  | 20 | 6,3 KB | 81 B |
  | 30 | 9,4 KB | 121 B |

- Mengirim soal satu per satu hampir tidak menghemat bandwidth, karena semua soal akhirnya diunduh juga. Manfaatnya hanya menyembunyikan teks soal berikutnya dari siswa yang membuka devtools. Belum perlu.

## 6. Estimasi satu siswa, satu sesi 10 soal

Hasil pengukuran (unduh dan unggah dari sisi siswa):

| Jumlah peserta | Unduh | Unggah | Frame WebSocket (terima / kirim) |
|---|---|---|---|
| 10 | 17,5 KB | 4,8 KB | 123 / 45 |
| 30 | 25,9 KB | 4,8 KB | 123 / 45 |
| 60 | 38,5 KB | 4,8 KB | 123 / 45 |

Rincian untuk 30 peserta:

- Masuk dan lobi: 5,9 KB unduh, 1,5 KB unggah.
- Per soal (rata-rata): 2,0 KB unduh, 0,3 KB unggah.
- Layar akhir: 0,1 KB unduh.
- Ditambah sekitar 3,3 KB untuk pemberitahuan teman masuk di lobi (estimasi), sehingga totalnya sekitar 29 KB.

Operasi per siswa:

- **11 tulis:** 1 masuk (`players/<uid>`) dan 10 jawaban.
- **1 baca sekali (`get`)** untuk memeriksa PIN.
- **18 pemasangan listener:** 8 saat masuk dan 10 listener jawaban per soal.

Satu kelas 30 siswa kira-kira 1 MB total di sisi siswa, kecil dibanding kuota unduh 10 GB per bulan.

Sisi guru: satu `update` per soal dengan sekitar 3N + 4 jalur daun (N = jumlah peserta), kira-kira 4 sampai 5 KB unggah untuk 30 peserta (estimasi, tidak diukur).

## Temuan tambahan: dasbor guru, prioritas tertinggi

`src/lib/quizStore.js:7`, `src/lib/rodaStore.js:8`, dan `src/lib/kelompokSimpanStore.js:8` memasang listener pada seluruh koleksi hanya untuk menampilkan judul dan jumlah. Seluruh soal tiap kuis, serta seluruh nama di tiap daftar roda dan kelompok, ikut diunduh setiap guru membuka dasbor (`src/pages/dasbor.js:290-294`). Karena listener dilepas saat guru meninggalkan dasbor, unduhan itu terulang setiap kali guru kembali.

Hasil pengukuran, unduhan sekali membuka dasbor:

| Akun guru | Unduh |
|---|---|
| Baru (kosong) | 1,4 KB |
| 5 kuis (10 soal) dan 3 daftar roda (30 nama) | 20 KB |
| 20 kuis (10 soal) dan 10 daftar roda (30 nama) | **82 KB** |
| 50 kuis (15 soal) dan 20 daftar roda (40 nama) | **263 KB** |

Ini 3 sampai 10 kali lebih besar daripada satu siswa memainkan satu kuis penuh, dan terjadi setiap kunjungan ke dasbor.

**Gambaran skala** (asumsi di luar data ukur): 1.000 guru dengan akun "sedang", masing-masing 10 kunjungan dasbor per hari, kira-kira 820 MB per hari atau sekitar 24 GB per bulan.

### Perbaikan: indeks kecil per item

Simpan ringkasan sekitar 100 byte per item dan dengarkan ringkasan itu saja.

```js
// src/lib/quizStore.js
const indeks = (k, d) => ({ judul: k.judul, mode: k.mode, jumlah: k.questions.length, createdAt: d.createdAt, updatedAt: d.updatedAt });

// simpanKuis: tambahkan satu jalur pada update yang sudah ada
await update(ref(db), {
  [`quizzes/${uid}/${kid}`]: data,
  [`quizKeys/${uid}/${kid}`]: keys,
  [`kuisIndeks/${uid}/${kid}`]: indeks(k, data)
});
// hapusKuis: tambahkan [`kuisIndeks/${uid}/${id}`]: null

export const pantauKuis = (uid, cb, onErr) => onValue(ref(db, `kuisIndeks/${uid}`), s =>
  cb(Object.entries(s.val() || {}).map(([id, k]) => ({ id, ...k })).sort((a, b) => b.createdAt - a.createdAt)), onErr);

// Sekali per akun: isi indeks dari kuis lama (satu kali baca penuh, lalu tidak diulang)
export async function isiIndeksBila(uid) {
  const kunci = `kuiskan.indeks1.${uid}`;
  if (localStorage.getItem(kunci)) return;
  const semua = (await get(ref(db, `quizzes/${uid}`))).val() || {}, u = {};
  for (const [id, k] of Object.entries(semua))
    u[`kuisIndeks/${uid}/${id}`] = { judul: k.judul, mode: k.mode, jumlah: Object.keys(k.questions || {}).length, createdAt: k.createdAt || 0, updatedAt: k.updatedAt || 0 };
  if (Object.keys(u).length) await update(ref(db), u);
  localStorage.setItem(kunci, '1');
}
```

```jsonc
// database.rules.json
"kuisIndeks": {
  "$uid": {
    ".read": "auth != null && auth.uid === $uid",
    "$id": {
      ".write": "auth != null && auth.uid === $uid && root.child('users').child(auth.uid).child('disabled').val() !== true",
      ".validate": "newData.hasChildren(['judul','mode','jumlah'])"
    }
  }
}
```

Pola yang sama berlaku untuk daftar roda (`rodaIndeks`) dan kelompok tersimpan (`kelompokSimpanIndeks`). Daftar polling (`polls/<uid>`) kecil dan boleh dibiarkan.

**Perkiraan hasil** (estimasi): akun "berat" turun dari 263 KB menjadi sekitar 5 sampai 10 KB per kunjungan dasbor.

## Urutan pengerjaan yang disarankan

1. **Indeks dasbor guru** (temuan tambahan): penghematan terbesar dan paling sering terjadi.
2. **Ringkasan `papan` dan listener siswa hanya untuk data sendiri** (poin 2): sekaligus menutup celah privasi `players`.
3. **Pembersihan kecil:** hapus listener `kelas` dan `kursi` yang sudah mati, dan lepas semua listener saat status `selesai` (poin 3).
4. **Opsional:** cache foto profil (poin 1).

Perubahan 1 dan 2 menambah aturan database, sehingga `database.rules.json` harus dipublikasikan ulang di Firebase Console setelah di-merge. Sebaiknya satu perubahan per pull request.

## Yang tidak diaudit

- Halaman admin (daftar pengguna dan analisis) dan tab Analisis.
- Pengukuran sisi guru saat sesi berlangsung (unduhan guru untuk `pantauSesiGuru` hanya diperkirakan dari struktur data).
- Perilaku di jaringan seluler nyata dan batas koneksi pada paket Firebase yang dipakai.
