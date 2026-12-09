// Template contoh: survei "Kebiasaan Baik di Sekolah" (7 KAIH), diambil dari versi pertama.
const multi = (t, o) => ({ t, img: '', type: 'multi', o, time: 30, points: 'none', key: [] });

export const KAIH7 = {
  judul: 'Kebiasaan Baik di Sekolah (7 KAIH)',
  deskripsi: 'Survei kesiapan sekolah menjalankan 7 Kebiasaan Anak Indonesia Hebat.',
  mode: 'survei', tampilNama: true, streak: false,
  questions: [
    multi('Kebiasaan baik apa yang sudah berjalan di sekolah?', ['Datang tepat waktu', 'Berdoa sebelum dan sesudah belajar', 'Sopan dan menyapa guru', 'Ibadah bersama', 'Aktif ekstrakurikuler', 'Piket kelas']),
    multi('Kebiasaan apa yang masih sering tidak jalan?', ['Datang tepat waktu', 'Piket kelas', 'Literasi pagi', 'Membuang sampah pada tempatnya', 'Tertib memakai HP', 'Sarapan sebelum sekolah']),
    multi('Dari 7 KAIH, mana yang paling sulit dilakukan siswa?', ['Bangun pagi', 'Berolahraga', 'Makan sehat', 'Gemar belajar', 'Bermasyarakat', 'Tidur cepat']),
    multi('Apa penyebab kebiasaan baik tidak bertahan lama?', ['Program tidak berlanjut', 'Pengawasan kurang', 'Kurang contoh dari guru/karyawan', 'Kegiatan siswa terlalu padat', 'Pengaruh HP dan media sosial', 'Kurang dukungan dari rumah']),
    multi('Sikap siswa yang paling sering terlihat?', ['Sopan', 'Disiplin', 'Aktif dan kreatif', 'Mau jika diawasi saja', 'Mudah terdistraksi HP', 'Kurang peduli lingkungan']),
    multi('Apa kekurangan sekolah dalam mendukung kebiasaan baik?', ['Aturan belum jelas', 'Belum ada pemantauan rutin', 'Belum ada apresiasi', 'Koordinasi guru kurang', 'Sarana kurang memadai', 'Komunikasi dengan orang tua kurang']),
    multi('Faktor lingkungan apa yang paling berpengaruh?', ['Lingkungan sekolah', 'Jajanan di sekitar sekolah', 'Jarak dan perjalanan ke sekolah', 'Teman sebaya', 'Kebiasaan di rumah', 'Kegiatan di luar sekolah']),
    multi('Kebiasaan baik apa yang ingin dilaksanakan ke depan?', ['Literasi pagi 15 menit', 'Senam/olahraga bersama', 'Hari bawa bekal', 'Tertib HP saat pelajaran', 'Jumat bersih', 'Kegiatan sosial/berbagi']),
    multi('Apa yang perlu dibenahi lebih dulu?', ['Aturan yang jelas', 'Teladan guru dan karyawan', 'Penanggung jawab tiap kelas', 'Jurnal kebiasaan siswa', 'Apresiasi rutin', 'Kerja sama dengan orang tua']),
    { t: 'Bagaimana kondisi kebiasaan baik di sekolah saat ini?', img: '', type: 'single', time: 30, points: 'none', key: [],
      o: ['Sangat baik', 'Baik', 'Cukup', 'Kurang', 'Sangat kurang', 'Belum bisa menilai'] }
  ],
  // Logika kesimpulan: persentase jawaban positif pada soal penilaian (soal terakhir).
  kesimpulan: {
    aktif: true, instansi: 'SMAN 1 Sanden', satuan: 'guru',
    soalNilai: 9, positif: ['A', 'B', 'C'], negatif: ['D', 'E'], ambangSiap: 60, ambangHampir: 40,
    hasil: {
      siap: ['SUDAH SIAP', 'menjalankan 7 Kebiasaan Anak Indonesia Hebat'],
      hampir: ['HAMPIR SIAP', 'menjalankan 7 Kebiasaan Anak Indonesia Hebat, dengan beberapa hal yang perlu dibenahi lebih dulu'],
      perlu: ['PERLU PENGUATAN', 'sebelum menjalankan 7 Kebiasaan Anak Indonesia Hebat'],
      none: ['DATA BELUM CUKUP', 'Belum ada jawaban pada soal terakhir untuk menarik kesimpulan']
    },
    label: ['Bangun Pagi', 'Beribadah', 'Berolahraga', 'Makan Sehat', 'Gemar Belajar', 'Bermasyarakat', 'Tidur Cepat'],
    kartu: [
      { soal: 0, n: 3, judul: 'Sudah berjalan (Soal 1)', kalimat: 'Kebiasaan yang sudah berjalan' },
      { soal: 1, n: 3, judul: 'Masih kendor (Soal 2)', kalimat: 'Yang masih sering kendor' },
      { soal: 2, n: 3, judul: 'KAIH tersulit (Soal 3)', kalimat: 'Kebiasaan siswa yang paling sulit', nKalimat: 2 },
      { soal: 3, n: 3, judul: 'Penyebab tidak bertahan (Soal 4)', kalimat: 'Penyebab utama kebiasaan tidak bertahan', nKalimat: 2 },
      { soal: 5, n: 3, judul: 'Kekurangan sekolah (Soal 6)', kalimat: 'Kekurangan sekolah yang paling disorot', nKalimat: 2 },
      { soal: 7, n: 3, judul: 'Ingin dijalankan (Soal 8)', kalimat: 'Kebiasaan yang ingin dijalankan' },
      { soal: 8, n: 3, judul: 'Dibenahi lebih dulu (Soal 9)', kalimat: 'Yang perlu dibenahi lebih dulu', nKalimat: 2 }
    ]
  }
};
