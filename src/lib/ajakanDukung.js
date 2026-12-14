// Ajakan dukungan: tiap guru mencapai kelipatan 25 sesi, kotak ajakan muncul setelah sesi selesai (sekali per kelipatan).
export const LANGKAH_AJAKAN = 25;

// Kelipatan yang baru dicapai dan belum pernah diajak (0 bila tidak ada).
export function kelipatanBaru(sesi, sudahDiajak, langkah = LANGKAH_AJAKAN) {
  const s = Math.floor(Number(sesi) || 0), d = Math.floor(Number(sudahDiajak) || 0);
  const k = Math.floor(s / langkah) * langkah;
  return k >= langkah && k > d ? k : 0;
}

export function teksAjakan(kelipatan) {
  return {
    judul: `Sudah ${kelipatan} sesi bersama Kuiskan 🎉`,
    isi: `Selamat, Anda sudah menjalankan ${kelipatan} sesi di Kuiskan.com, semuanya gratis. Kuiskan dibuat untuk pendidikan Indonesia. Dukungan sukarela Anda, berapa pun nominalnya, membantu menutup biaya server supaya Kuiskan tetap gratis bagi guru dan siswa.`,
    tombolYa: 'Dukung Kuiskan ♥',
    tombolNanti: 'Nanti saja, lanjutkan'
  };
}
