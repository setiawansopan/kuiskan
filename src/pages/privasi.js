// Kebijakan privasi (publik, alamat: /privasi). Menjelaskan data apa yang disimpan dan apa yang tidak.
import { app } from '../lib/dom.js';
import { state } from '../lib/session.js';

// Alamat kontak untuk pertanyaan privasi. Kosongkan bila belum ada; baris kontak otomatis tidak ditampilkan.
export const KONTAK_PRIVASI = '';

export function halamanPrivasi() {
  const masuk = !!(state && state.user);
  app().innerHTML = `<header class="shell-top"><div class="in">
      <a class="mark" href="/" data-link aria-label="Kuiskan, ke halaman awal">K</a>
      <nav><a href="/panduan" data-link>Panduan</a><a href="/privasi" data-link aria-current="page">Privasi</a></nav><span class="sp"></span>
      <a href="/" data-link>Gabung permainan</a>
      <a href="${masuk ? '/dasbor' : '/login'}" data-link>${masuk ? 'Dasbor' : 'Masuk'}</a>
    </div></header>
    <main class="page panduan" id="isi">
      <h1>Kebijakan privasi</h1>
      <p class="muted">Kuiskan dipakai di kelas, jadi sebagian penggunanya anak-anak. Karena itu Kuiskan sengaja menyimpan data seminimal mungkin. Halaman ini menjelaskannya dengan bahasa sederhana.</p>
      <section id="guru"><h2>Guru</h2>
        <p>Untuk guru, Kuiskan menyimpan nama, alamat email, dan kata sandi (disimpan terenkripsi oleh Firebase Authentication, tidak terbaca oleh siapa pun, termasuk pengelola). Guru juga boleh mengisi asal sekolah, asal daerah, dan foto profil di halaman Profil; semuanya tidak wajib dan bisa dikosongkan atau dihapus kapan saja. Foto yang diunggah diperkecil di browser menjadi gambar kecil dan hanya terlihat oleh guru itu sendiri dan pengelola, tidak pernah oleh siswa; jika masuk dengan Google, foto akun Google dipakai sebagai gantinya. Kuis, polling, dan daftar nama roda yang dibuat guru hanya bisa dilihat dan diubah oleh guru itu sendiri.</p></section>
      <section id="peserta"><h2>Peserta (siswa)</h2>
        <p>Peserta <b>tidak membuat akun</b> dan tidak memberikan email atau nomor telepon. Nama panggilan yang diketik peserta hanya tampil di layar guru pada sesi itu. Pada tanya jawab, peserta tidak diminta nama sama sekali. Seluruh data sesi (peserta, jawaban, pertanyaan, hasil kelompok) <b>dihapus otomatis dalam 24 jam</b> setelah sesi dibuka, kecuali ringkasan hasil yang diunduh atau disimpan guru sebagai riwayat milik guru itu.</p></section>
      <section id="angka"><h2>Angka pemakaian</h2>
        <p>Untuk mengetahui seberapa banyak Kuiskan dipakai, Kuiskan mencatat <b>angka gabungan per hari</b>: jumlah guru aktif, jumlah sesi, jumlah peserta, lama sesi berjalan, dan berapa kali ajakan dukungan ditampilkan atau diklik. Angka ini tidak memuat nama, jawaban, isi kuis, atau identitas peserta mana pun, dan tidak bisa dipakai untuk mengenali seseorang. Ringkasannya dapat dibagikan kepada mitra atau pengiklan dalam bentuk angka total.</p></section>
      <section id="kunjungan"><h2>Statistik kunjungan</h2>
        <p>Kuiskan dapat memakai Cloudflare Web Analytics untuk mengetahui jumlah kunjungan, perkiraan wilayah (tingkat negara atau provinsi), jenis perangkat, dan lama kunjungan. Layanan ini <b>tidak memakai cookie</b>, tidak menyimpan alamat IP lengkap, dan tidak melacak seseorang antarsitus. Pengunjung yang mengaktifkan pengaturan “Do Not Track” di browser tidak dihitung.</p></section>
      <section id="iklan"><h2>Iklan</h2>
        <p>Bila suatu hari Kuiskan menampilkan iklan atau informasi sponsor, itu hanya muncul di halaman untuk guru dan halaman awal, <b>tidak pernah di layar peserta saat bermain</b>. Kuiskan tidak menjual data pribadi dan tidak membagikan data guru maupun peserta kepada pengiklan.</p></section>
      <section id="hak"><h2>Hak Anda</h2>
        <p>Guru dapat menghapus kuis, polling, dan daftar nama miliknya kapan saja. Untuk menghapus akun atau menanyakan hal lain tentang data, hubungi pengelola${KONTAK_PRIVASI ? ` di <a href="mailto:${KONTAK_PRIVASI}">${KONTAK_PRIVASI}</a>` : ' melalui sekolah atau lembaga yang mengundang Anda memakai Kuiskan'}.</p></section>
      <p class="penutup"><a href="/" data-link>← Kembali ke halaman awal</a></p>
    </main>`;
}
