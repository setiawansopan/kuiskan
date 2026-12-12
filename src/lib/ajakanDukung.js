// Ajakan dukungan: setiap guru menjalankan kelipatan 25 sesi, muncul kartu kecil di dasbor (sekali per kelipatan).
export const LANGKAH_AJAKAN = 25;

// Kelipatan yang baru dicapai dan belum pernah diajak (0 bila tidak ada).
export function kelipatanBaru(sesi, sudahDiajak, langkah = LANGKAH_AJAKAN) {
  const s = Math.floor(Number(sesi) || 0), d = Math.floor(Number(sudahDiajak) || 0);
  const k = Math.floor(s / langkah) * langkah;
  return k >= langkah && k > d ? k : 0;
}

export function teksAjakan(kelipatan) {
  return {
    judul: `Sudah ${kelipatan} sesi seru bersama Kuiskan 🎉`,
    isi: 'Terima kasih sudah memakai Kuiskan di kelas Anda. Kuiskan gratis untuk guru dan siswa. Dukungan Anda, berapa pun nominalnya, membantu menjaga server tetap menyala dan fitur baru terus hadir.'
  };
}
