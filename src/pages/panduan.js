// Panduan pemakaian Kuiskan. Halaman publik: bisa dibuka tanpa login (alamat: /panduan).
import { app, esc } from '../lib/dom.js';
import { state } from '../lib/session.js';

const DIR = '/img/panduan/';

// Gambar dibuat oleh `npm run panduan:gambar` (scripts/panduan-gambar.mjs): [lebar, tinggi] berkas aslinya.
export const GAMBAR = {
  '01-halaman-awal': [1650, 960], '02-daftar': [630, 1043], '03-cek-email': [630, 693], '04-dasbor-kosong': [1650, 780],
  '05-editor-atas': [1650, 840], '06-editor-soal': [1590, 1071], '07-dasbor-kuis': [1650, 780],
  '08-hp-gabung': [780, 1560], '09-lobi': [1650, 1050], '10-hp-menunggu': [780, 1560], '11-host-soal': [1650, 1050],
  '12-hp-soal': [780, 1560], '13-host-hasil-soal': [1650, 1050], '14-hp-benar': [780, 1560], '15-peringkat': [1650, 1050],
  '16-polling-editor': [1650, 1050], '17-hp-polling': [780, 1560], '18-polling-hasil': [1650, 1050],
  '19-roda': [1650, 1050], '20-roda-hasil': [1650, 1500], '21-roda-langsung': [1650, 1950],
  '22-hp-roda-menunggu': [780, 1560], '23-hp-terpilih': [780, 1560],
  '24-tanya-guru': [1650, 1458], '25-hp-tanya-kirim': [780, 1560], '26-timer': [1650, 1500], '27-timer-layar': [1650, 1050],
  '28-kelompok-guru': [1650, 1509], '29-hp-kelompok': [780, 1560]
};

// jenis: 'hp' (layar ponsel, sempit), 'kartu' (satu kartu, agak sempit), atau kosong (layar lebar).
// Gambar bisa diketuk untuk dibuka dalam ukuran penuh di tab baru.
const gbr = (nama, alt, teks, jenis = '') => {
  const [w, h] = GAMBAR[nama];
  const url = `${DIR}${nama}.webp`;
  return `<figure class="gbr ${jenis ? 'gbr-' + jenis : ''}"><a href="${url}" target="_blank" rel="noopener" title="Buka gambar ukuran penuh">
    <img src="${url}" width="${w}" height="${h}" alt="${esc(alt)}" loading="lazy" decoding="async"></a>
    <figcaption>${teks}</figcaption></figure>`;
};
const baris = (...f) => `<div class="gbr-baris">${f.join('')}</div>`;

export const BAGIAN = [
  { id: 'mendaftar', judul: '1. Membuat akun (dengan Google atau email)', isi: () => `
    <p>Anda perlu akun hanya untuk <b>membuat</b> kuis, polling, dan roda. Peserta tidak perlu akun: mereka cukup memasukkan PIN.</p>
    <p><b>Cara tercepat: akun Google.</b> Di halaman masuk, klik <b>Lanjut dengan Google</b>, pilih akun Google Anda, dan Anda langsung masuk ke dasbor tanpa mengisi formulir dan tanpa email aktivasi. Akun Google yang sama dipakai setiap kali Anda masuk lagi.</p>
    <p><b>Atau daftar dengan email:</b></p>
    <ol>
      <li>Buka halaman awal Kuiskan, lalu klik <b>Masuk</b> di kanan atas (atau tombol <b>Buat kuis gratis</b>).</li>
      <li>Pilih <b>Belum punya akun? Daftar</b>.</li>
      <li>Isi <b>Nama</b>, <b>Email</b>, dan <b>Kata sandi</b> (minimal 6 karakter). Klik ikon mata di kolom kata sandi untuk melihat apa yang Anda ketik, lalu klik <b>Daftar</b>.</li>
      <li>Kuiskan mengirim <b>email aktivasi</b> ke alamat tadi. Buka email itu dan klik tautannya. Bila tidak ada, periksa folder Spam atau Promosi.</li>
      <li>Kembali ke Kuiskan, klik <b>Saya sudah mengaktifkan, lanjut</b>. Anda langsung masuk ke dasbor.</li>
    </ol>
    ${gbr('01-halaman-awal', 'Halaman awal Kuiskan: kotak PIN Gabung permainan untuk siswa dan tombol Masuk untuk guru', 'Halaman awal. Guru klik “Masuk”, siswa memasukkan PIN.')}
    ${baris(
      gbr('02-daftar', 'Formulir pembuatan akun pemateri', 'Isi nama, email, dan kata sandi.', 'kartu'),
      gbr('03-cek-email', 'Layar Cek email Anda setelah mendaftar', 'Setelah mendaftar, aktifkan akun lewat email.', 'kartu')
    )}
    <p class="tip"><b>Tips:</b> lupa kata sandi? Di halaman masuk pilih <b>Lupa kata sandi</b>, lalu ikuti tautan yang dikirim ke email Anda. Akun yang dibuat dengan Google tidak memakai kata sandi Kuiskan, jadi tidak perlu mengatur ulangnya.</p>
    ${gbr('04-dasbor-kosong', 'Dasbor pemateri yang masih kosong dengan tombol Buat kuis', 'Dasbor Anda: tiga tab untuk Kuis, Polling, dan Roda Putar.')}` },

  { id: 'kuis', judul: '2. Membuat kuis', isi: () => `
    <ol>
      <li>Di dasbor, buka tab <b>Kuis</b>, lalu klik <b>+ Buat kuis</b>. Editor terbuka.</li>
      <li>Isi <b>Judul</b> dan (bila perlu) <b>Deskripsi</b>.</li>
      <li>Pilih <b>Mode kuis</b>:
        <ul><li><b>Kompetisi</b>: ada jawaban benar, skor, dan peringkat.</li>
        <li><b>Survei</b>: tanpa benar atau salah, cocok untuk mengumpulkan pendapat atau refleksi.</li></ul></li>
      <li>Tulis pertanyaan di bawah <b>Soal 1</b>. Tiap opsi jawaban ditulis satu per baris. Klik <b>+ Tambah opsi</b> untuk menambah, atau tanda × untuk menghapusnya.</li>
      <li>Pada mode Kompetisi, centang <b>benar</b> di samping jawaban yang tepat. Atur <b>Jenis soal</b> (satu jawaban, boleh lebih dari satu, atau Benar/Salah), <b>Waktu</b>, dan <b>Poin</b>.</li>
      <li>Klik <b>+ Tambah soal</b> untuk soal berikutnya. Soal bisa diduplikasi, dihapus, atau diurutkan ulang dengan menyeretnya.</li>
      <li>Klik <b>Simpan</b>. Kuis muncul di dasbor.</li>
    </ol>
    ${baris(
      gbr('05-editor-atas', 'Bagian atas editor kuis: judul, deskripsi, dan mode kuis', 'Bagian atas editor: judul, deskripsi, dan mode kuis.'),
      gbr('06-editor-soal', 'Satu soal di editor dengan empat opsi jawaban tersusun ke bawah', 'Satu soal: pertanyaan, pengaturan, dan opsi satu per baris.')
    )}
    <p class="tip"><b>Sudah punya soal di Excel?</b> Di dasbor klik <b>Impor (Excel / JSON)</b>. Kuis yang sudah jadi juga bisa diekspor lewat menu <b>Kelola → Ekspor kuis (JSON)</b>, untuk cadangan atau untuk dibagikan ke rekan guru.</p>
    <p class="tip"><b>Menu Kelola:</b> tiap kuis di dasbor hanya menampilkan tombol <b>Mainkan</b> dan <b>Kelola</b>. Menu Kelola berisi <b>Ubah soal</b>, <b>Duplikasi</b>, <b>Ekspor kuis (JSON)</b>, <b>Unduh hasil (Excel)</b> (hasil sesi terakhir kuis itu), dan <b>Hapus</b>. Polling dan daftar roda punya menu serupa.</p>
    ${gbr('07-dasbor-kuis', 'Dasbor berisi daftar kuis dengan tombol Mainkan dan menu Kelola', 'Kuis yang sudah tersimpan tampil di dasbor, kuis terbaru di atas. Tombolnya hanya Mainkan dan Kelola.')}` },

  { id: 'main', judul: '3. Memainkan kuis bersama peserta', isi: () => `
    <ol>
      <li>Di dasbor, klik <b>Mainkan</b> pada kuis yang diinginkan. Layar lobi menampilkan <b>PIN 6 angka</b> dan <b>kode QR</b>. Tampilkan layar ini lewat proyektor. Klik <b>Perbesar PIN dan QR (untuk proyektor)</b> supaya PIN dan kode QR memenuhi layar dan terbaca dari kursi paling belakang (tutup dengan <b>Esc</b> atau tombol <b>Tutup</b>).</li>
      <li>Peserta membuka Kuiskan di HP, memasukkan PIN (atau memindai kode QR), lalu mengetik nama mereka. Nama mereka muncul di lobi.</li>
      <li>Klik <b>Mulai permainan</b>. Soal tampil di layar Anda dan pilihan jawaban tampil di HP peserta.</li>
      <li>Soal ditutup otomatis saat waktu habis atau semua peserta sudah menjawab. Anda juga bisa menutupnya lebih awal dengan <b>Tutup soal</b>. Layar menampilkan jumlah jawaban dan kunci jawaban, sedangkan HP peserta menampilkan benar atau salah beserta poinnya.</li>
      <li>Klik <b>Soal berikutnya</b> sampai soal habis, lalu <b>Lihat hasil akhir</b> untuk peringkat.</li>
      <li>Klik <b>Unduh hasil (Excel)</b> bila perlu, lalu <b>Tutup sesi</b>. Hasil sesi tetap tersimpan di menu <b>Riwayat</b>.</li>
    </ol>
    ${baris(
      gbr('08-hp-gabung', 'Layar HP peserta untuk memasukkan nama setelah memasukkan PIN', 'HP peserta: masukkan PIN, lalu nama.', 'hp'),
      gbr('09-lobi', 'Layar lobi pemateri dengan PIN, kode QR, dan daftar peserta yang sudah masuk', 'Lobi pemateri: PIN, kode QR, dan peserta yang sudah masuk.'),
      gbr('10-hp-menunggu', 'Layar HP peserta yang sedang menunggu permainan dimulai', 'HP peserta menunggu permainan dimulai.', 'hp')
    )}
    ${baris(
      gbr('11-host-soal', 'Layar pemateri menampilkan soal dan empat pilihan jawaban berwarna', 'Layar pemateri saat soal ditampilkan.'),
      gbr('12-hp-soal', 'Layar HP peserta menampilkan pilihan jawaban', 'Peserta memilih jawaban dari HP.', 'hp')
    )}
    ${baris(
      gbr('13-host-hasil-soal', 'Layar pemateri menampilkan sebaran jawaban dan kunci jawaban', 'Setelah soal ditutup: sebaran jawaban dan kunci.'),
      gbr('14-hp-benar', 'Layar HP peserta menampilkan jawaban benar, poin, dan peringkat', 'Peserta langsung melihat benar atau salah dan poinnya.', 'hp')
    )}
    ${gbr('15-peringkat', 'Layar peringkat akhir dengan tiga juara dan seluruh peringkat', 'Peringkat akhir.')}` },

  { id: 'polling', judul: '4. Membuat dan menjalankan polling', isi: () => `
    <p>Polling cocok untuk mengumpulkan pendapat tanpa timer dan tanpa skor.</p>
    <ol>
      <li>Di dasbor, buka tab <b>Polling</b> lalu klik <b>+ Buat polling</b>.</li>
      <li>Pilih <b>Jenis</b>:
        <ul><li><b>Pilihan ganda</b>: peserta memilih satu dari beberapa pilihan.</li>
        <li><b>Awan kata</b>: peserta menulis satu sampai tiga kata; kata yang sering muncul tampil lebih besar.</li>
        <li><b>Skala</b>: peserta memberi nilai dari 1 sampai angka tertinggi.</li></ul></li>
      <li>Tulis <b>Pertanyaan untuk peserta</b> dan pilihannya, lalu klik <b>Simpan dan mainkan</b>.</li>
      <li>Bagikan PIN atau kode QR yang tampil (tombol <b>Perbesar PIN dan QR</b> menampilkannya sebesar layar untuk proyektor). Peserta masuk dengan cara yang sama seperti pada kuis, dan hasilnya bergerak langsung di layar Anda.</li>
      <li>Klik <b>Tutup polling</b> untuk menghentikan jawaban baru (bisa <b>Buka lagi</b>), dan <b>Unduh hasil (Excel)</b> bila perlu.</li>
    </ol>
    ${baris(
      gbr('16-polling-editor', 'Editor polling dengan pilihan jenis, pertanyaan, dan pilihan jawaban', 'Editor polling.'),
      gbr('17-hp-polling', 'Layar HP peserta untuk memilih jawaban polling', 'Peserta memilih jawaban di HP.', 'hp')
    )}
    ${gbr('18-polling-hasil', 'Layar hasil polling dengan PIN, kode QR, dan batang jumlah suara tiap pilihan', 'Hasil polling tampil langsung di layar pemateri.')}
    <p class="tip"><b>Tips:</b> tombol <b>← Dasbor</b> tidak menghentikan polling. Anda bisa kembali ke polling yang masih berjalan dari dasbor.</p>` },

  { id: 'roda', judul: '5. Roda putar untuk mengundi nama', isi: () => `
    <p>Roda putar dipakai untuk memilih secara acak dan adil, dengan cara yang seru dan terlihat jelas oleh seluruh kelas. Contoh pemakaiannya:</p>
    <ul>
      <li><b>Memilih siswa</b> yang menjawab, maju ke depan, atau membaca. Tidak ada kesan pilih kasih, dan semua siswa siap karena bisa terpilih kapan saja.</li>
      <li><b>Membagi tugas</b>: piket, pemimpin doa, ketua kelompok, atau penyaji presentasi.</li>
      <li><b>Menentukan urutan</b> tampil atau giliran dalam permainan.</li>
      <li><b>Memilih topik</b> diskusi, soal latihan, atau materi yang diulas hari itu.</li>
      <li><b>Undian hadiah kecil</b> seperti stiker, poin tambahan, atau pilihan reward bagi yang menang kuis.</li>
      <li><b>Pemecah suasana</b> di awal pelajaran atau selingan agar siswa kembali fokus.</li>
    </ul>
    <p>Langkah membuatnya:</p>
    <ol>
      <li>Di dasbor, buka tab <b>Roda Putar</b> lalu klik <b>+ Buat daftar nama</b>.</li>
      <li>Isi <b>Nama daftar</b> (misalnya nama kelas), lalu ketik atau tempel nama-nama siswa di kolom <b>Nama-nama</b>, satu nama per baris.</li>
      <li>Klik <b>Simpan daftar</b> agar daftar bisa dipakai lagi lain kali.</li>
      <li>Klik <b>Putar roda</b>. Nama yang terpilih ditampilkan besar dan masuk ke daftar <b>Terpilih</b>.</li>
      <li>Centang <b>Keluarkan nama dari roda setelah terpilih</b> bila setiap siswa hanya boleh terpilih sekali. Klik <b>Kembalikan semua nama ke roda</b> untuk mengulang.</li>
    </ol>
    <p>Untuk membagi siswa menjadi kelompok, pakai tab <b>Kelompok</b> di dasbor (lihat bagian 7).</p>
    ${baris(
      gbr('19-roda', 'Halaman roda putar dengan daftar nama dan roda berwarna', 'Daftar nama di kiri, roda di kanan.'),
      gbr('20-roda-hasil', 'Roda putar menampilkan nama yang terpilih', 'Setelah diputar, nama terpilih ditampilkan.')
    )}` },

  { id: 'roda-langsung', judul: '6. Roda langsung: peserta masuk dari HP', isi: () => `
    <p>Tidak punya daftar nama? Biarkan peserta memasukkan sendiri nama mereka.</p>
    <ol>
      <li>Di halaman roda, buka bagian <b>Daftar mandiri</b> di panel kiri, lalu klik <b>Buka roda langsung</b>. Muncul PIN dan kode QR; klik <b>Perbesar PIN dan QR (untuk proyektor)</b> agar terbaca dari belakang kelas.</li>
      <li>Peserta membuka Kuiskan di HP, memasukkan PIN (atau memindai QR), dan mengetik nama. Nama mereka langsung masuk ke roda.</li>
      <li>Klik <b>Putar roda</b>. HP peserta yang terpilih <b>berkedip dan bergetar</b> dengan tulisan “Kamu terpilih!”.</li>
      <li>Selesai? Klik <b>Akhiri roda langsung</b>.</li>
    </ol>
    ${baris(
      gbr('21-roda-langsung', 'Roda berisi nama peserta yang masuk lewat PIN, dengan PIN dan kode QR di panel kiri', 'Peserta masuk lewat PIN atau QR dan namanya muncul di roda.'),
      gbr('22-hp-roda-menunggu', 'Layar HP peserta menunggu roda diputar', 'HP peserta menunggu roda diputar.', 'hp'),
      gbr('23-hp-terpilih', 'Layar HP peserta berwarna kuning bertuliskan Kamu terpilih', 'Yang terpilih langsung tahu.', 'hp')
    )}` },

  { id: 'kelompok', judul: '7. Bagi kelompok', isi: () => `
    <p>Tab <b>Kelompok</b> di dasbor membagi siswa menjadi kelompok acak yang adil. Ada dua cara:</p>
    <p><b>Cara 1: ketik nama.</b> Klik <b>Bagi dari daftar nama</b>, lalu ketik atau tempel nama (satu per baris), atau pilih daftar yang sudah tersimpan di Roda Putar pada kotak <b>Isi dari daftar tersimpan</b>.</p>
    <p><b>Cara 2: siswa masuk sendiri.</b> Isi topik bila perlu, lalu klik <b>Buka PIN dan QR</b>. Siswa memindai QR atau memasukkan PIN, mengetik nama di HP, dan namanya muncul di layar Anda. Anda bisa mengeluarkan nama yang salah dengan tombol <b>×</b>.</p>
    <p>Pada kedua cara, pembagiannya sama:</p>
    <ol>
      <li>Pilih bagi berdasarkan <b>Jumlah kelompok</b> atau <b>Anggota per kelompok</b>, isi angkanya, dan pilih nama kelompok (angka atau hewan).</li>
      <li>Klik <b>Bagi kelompok</b>. Semua nama diacak dan dibagi rata; sisa pembagian disebar, jadi 31 siswa dalam 5 kelompok menjadi 7, 6, 6, 6, 6. Kartu kelompok berukuran besar sehingga terbaca dari belakang kelas lewat proyektor.</li>
      <li>Klik <b>Acak ulang</b> bila ingin susunan lain, atau <b>Salin sebagai teks</b> untuk menempelkannya ke grup WhatsApp kelas.</li>
    </ol>
    ${baris(
      gbr('28-kelompok-guru', 'Layar guru berisi PIN, kode QR, pengaturan pembagian, daftar peserta yang masuk, dan kartu kelompok berwarna', 'Layar guru: peserta masuk lewat PIN, lalu dibagi menjadi kelompok.'),
      gbr('29-hp-kelompok', 'Layar HP siswa menampilkan nama kelompoknya dan daftar teman sekelompok', 'HP siswa menampilkan kelompok dan teman sekelompoknya.', 'hp')
    )}
    <p><b>Menyimpan kelompok.</b> Setelah kelompok terbentuk, isi judul (misalnya <i>Proyek IPA 7A</i>) lalu klik <b>Simpan kelompok</b>. Di pertemuan berikutnya, buka tab <b>Kelompok</b> dan lihat bagian <b>Kelompok tersimpan</b>: klik <b>Buka</b> untuk melihat daftarnya lagi. Ketik sebagian nama di kolom <b>Cari nama siswa</b> untuk mengingatkan siswa yang lupa ia ada di kelompok mana. Anda juga bisa menyalin daftarnya, mengubah judul, atau menghapusnya.</p>
    <p class="tip"><b>Tips:</b> pada cara 2, hasil pembagian langsung tampil di HP tiap siswa lengkap dengan teman sekelompoknya, jadi siswa tidak perlu melihat proyektor. Siswa yang masuk setelah pembagian diberi tahu untuk menunggu; klik <b>Acak ulang</b> untuk menyertakan mereka. Sesi yang ditinggalkan dihapus otomatis setelah 24 jam, atau klik <b>Tutup sesi</b>.</p>` },

  { id: 'tanya', judul: '8. Tanya jawab anonim', isi: () => `
    <p>Siswa yang malu bertanya bisa mengirim pertanyaan <b>tanpa nama</b> dari HP. Siswa lain bisa memberi suara, sehingga pertanyaan yang paling banyak ingin diketahui naik ke atas layar guru. Cocok dipakai di akhir materi atau sebelum ulangan.</p>
    <ol>
      <li>Di dasbor, buka tab <b>Tanya Jawab</b>, isi <b>Topik</b> bila perlu (boleh dikosongkan), lalu klik <b>Mulai tanya jawab</b>. Tidak ada yang perlu disiapkan dulu.</li>
      <li>Tampilkan layar guru di proyektor. Klik <b>Perbesar PIN dan QR (untuk proyektor)</b> agar siswa di belakang bisa memindai.</li>
      <li>Siswa memasukkan PIN, menulis pertanyaan (paling banyak 200 huruf, lima pertanyaan per siswa), dan menekan <b>Kirim pertanyaan</b>. Mereka juga bisa menekan 👍 pada pertanyaan teman, atau <b>Tarik</b> pertanyaannya sendiri.</li>
      <li>Di layar guru, pertanyaan tersusun menurut jumlah suara. Klik <b>✓ Sudah dijawab</b> setelah menjawab, <b>Sembunyikan</b> bila isinya tidak pantas, atau <b>Hapus</b>. Pertanyaan yang sudah dijawab dan yang disembunyikan ada di bagian lipat di bawahnya.</li>
      <li>Klik <b>Tutup pertanyaan</b> bila ingin berhenti menerima pertanyaan baru (bisa <b>Buka lagi</b>), <b>Unduh daftar (Excel)</b> untuk menyimpannya, atau <b>Hapus sesi</b> bila selesai.</li>
    </ol>
    ${baris(
      gbr('24-tanya-guru', 'Layar guru berisi PIN, kode QR, dan tiga pertanyaan dengan jumlah suara', 'Layar guru: pertanyaan tersusun menurut suara.'),
      gbr('25-hp-tanya-kirim', 'Layar HP peserta berisi kolom menulis pertanyaan dan daftar pertanyaan teman dengan tombol suara', 'Layar HP peserta.', 'hp')
    )}
    <p class="tip"><b>Tips:</b> peserta tidak mengisi nama, dan guru hanya melihat teks pertanyaannya. Tanya jawab yang berjalan tetap tersimpan sampai Anda menghapusnya atau 24 jam berlalu; dari dasbor Anda bisa menekan <b>Lanjutkan tanya jawab</b>.</p>` },

  { id: 'timer', judul: '9. Timer kelas', isi: () => `
    <p>Hitung mundur besar untuk kegiatan diskusi atau mengerjakan soal. Buka tab <b>Timer</b> di dasbor, di samping Kuis, Polling, Roda Putar, dan Tanya Jawab. Timer berjalan di browser Anda, jadi tidak memakai kuota dan tetap jalan walau sinyal putus.</p>
    <ol>
      <li>Di tab <b>Timer</b>, pilih lama waktu dari tombol cepat (1 sampai 30 menit), atau isi <b>Menit</b> dan <b>Detik</b> lalu klik <b>Pasang waktu</b> (paling lama 180 menit).</li>
      <li>Pilih <b>Suara alarm</b> (bel sekolah, lonceng, bip-bip, fanfare, atau tanpa suara), atur <b>Volume</b>, dan tekan <b>Coba suara</b>. Centang <b>Bunyikan berulang</b> bila alarm perlu terus berbunyi sampai Anda mematikannya. Pilihan Anda diingat untuk lain kali.</li>
      <li>Klik <b>Mulai timer</b>. Layar berganti menjadi timer penuh dan langsung berjalan, sehingga cocok ditampilkan di proyektor. Anda bisa <b>Jeda</b>, <b>Lanjutkan</b>, atau <b>Atur ulang</b>. Warna angka berubah di menit terakhir dan menjelang habis.</li>
      <li>Saat waktu habis, layar berubah merah bertuliskan <b>Waktu habis!</b>; klik <b>Matikan alarm</b>. Klik <b>Keluar</b> untuk kembali ke dasbor (tombol <b>Layar penuh</b> menyalakan atau mematikan layar penuh browser).</li>
    </ol>
    ${baris(gbr('26-timer', 'Tab Timer di dasbor dengan pilihan menit, pengaturan alarm, dan tombol Mulai timer', 'Tab Timer: atur waktu dan alarm.'))}
    ${baris(gbr('27-timer-layar', 'Layar timer penuh berisi angka besar 05:00, tombol Mulai, Atur ulang, Layar penuh, dan Keluar', 'Layar timer untuk proyektor.'))}
    <p><b>Stopwatch (timer maju).</b> Di bagian bawah tab <b>Timer</b>, klik <b>Buka stopwatch</b> untuk menghitung maju dari nol, misalnya mencatat berapa lama seorang siswa menjawab atau mengerjakan tugas. Klik <b>Mulai</b>, lalu <b>Jeda</b> atau <b>Lanjutkan</b> sesuka Anda. Tombol <b>Catat waktu</b> menyimpan waktu saat itu ke daftar catatan (beserta selisihnya dari catatan sebelumnya) tanpa menghentikan stopwatch. <b>Reset</b> mengembalikan ke nol dan mengosongkan catatan, dan <b>Salin</b> menyalin catatannya sebagai teks. Tidak ada alarm.</p>
    <p class="tip"><b>Tips:</b> tekan <b>Coba suara</b> sebelum pelajaran dimulai untuk memastikan speaker kelas menyala. Di iPhone, browser tidak mengizinkan layar penuh untuk halaman web, tetapi layar timernya tetap besar dan bersih.</p>` },

  { id: 'peserta', judul: '10. Untuk peserta', isi: () => `
    <p>Peserta <b>tidak perlu membuat akun</b>. Cukup:</p>
    <ol>
      <li>Buka alamat Kuiskan yang ditampilkan guru, atau pindai kode QR di layar.</li>
      <li>Masukkan <b>PIN 6 angka</b> dari layar guru di kotak <b>Gabung permainan</b> pada halaman awal, lalu klik <b>Ayo main!</b></li>
      <li>Ketik nama, lalu tunggu guru memulai.</li>
    </ol>
    <p>PIN yang sama dipakai untuk kuis, polling, roda langsung, bagi kelompok, dan tanya jawab. Kuiskan mengenali sendiri jenis kegiatannya. Pada tanya jawab, peserta tidak diminta mengisi nama.</p>` }
];

export function halamanPanduan() {
  const masuk = !!(state && state.user);
  app().innerHTML = `<header class="shell-top"><div class="in">
      <a class="mark" href="/" data-link aria-label="Kuiskan, ke halaman awal">K</a>
      <nav><a href="/panduan" data-link aria-current="page">Panduan</a></nav><span class="sp"></span>
      <a href="/" data-link>Gabung permainan</a>
      <a href="${masuk ? '/dasbor' : '/login'}" data-link id="pdMasuk">${masuk ? 'Dasbor' : 'Masuk'}</a>
    </div></header>
    <main class="page panduan" id="isi">
      <h1>Panduan pemakaian Kuiskan</h1>
      <p class="muted">Kuiskan membantu guru membuat kuis, polling, roda putar, bagi kelompok, dan tanya jawab interaktif untuk kelas, lengkap dengan timer. Gratis, dan peserta cukup memakai HP tanpa akun. Panduan ini terbuka untuk siapa saja, tanpa perlu masuk.</p>
      <nav class="daftar-isi" aria-label="Daftar isi"><b>Isi panduan</b>
        <ol>${BAGIAN.map(b => `<li><a href="#${b.id}" data-hal>${esc(b.judul.replace(/^\d+\.\s*/, ''))}</a></li>`).join('')}</ol></nav>
      ${BAGIAN.map(b => `<section id="${b.id}" aria-labelledby="h-${b.id}"><h2 id="h-${b.id}">${esc(b.judul)}</h2>${b.isi()}</section>`).join('')}
      <p class="penutup">Siap mencoba? <a href="${masuk ? '/dasbor' : '/login'}" data-link>${masuk ? 'Buka dasbor' : 'Buat akun atau masuk'}</a> · <a href="/" data-link>Gabung permainan dengan PIN</a></p>
    </main>`;

  // Tautan daftar isi menggulir di halaman ini saja; mengubah hash lewat replaceState tidak memicu render ulang.
  document.querySelectorAll('a[data-hal]').forEach(a => {
    a.onclick = e => {
      e.preventDefault();
      const id = a.getAttribute('href').slice(1);
      const el = document.getElementById(id);
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); history.replaceState(null, '', '#' + id); }
    };
  });
  const tujuan = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if (tujuan) tujuan.scrollIntoView(); else window.scrollTo(0, 0);
}
