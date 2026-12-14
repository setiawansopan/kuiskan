// Analisis pemakaian untuk admin: penghitung harian yang dicatat browser guru (analitik/hari, analitik/guru).
// Fungsi di sini murni (tanpa DOM dan Firebase) supaya mudah diuji.
//
// Bentuk data:
//   analitik/hari/<yyyymmdd>/sesi/<jenis>     jumlah sesi dibuka (kuis, polling, roda, tanya, kelompok)
//   analitik/hari/<yyyymmdd>/peserta/<jenis>  jumlah peserta yang bergabung (polling: jumlah penjawab)
//   analitik/hari/<yyyymmdd>/menit            menit sesi berjalan dengan setidaknya satu peserta
//   analitik/hari/<yyyymmdd>/menitPeserta     menit dikali jumlah peserta ("menit-peserta", ukuran waktu belajar interaktif)
//   analitik/hari/<yyyymmdd>/alat/<nama>      pemakaian alat tanpa sesi (roda, timer, kelompok)
//   analitik/hari/<yyyymmdd>/dukung/<jenis>   hitungan ajakan dukungan: ditampilkan, diklik, ditolak, dan klik tombol Dukung (tanpa uid)
//   analitik/guru/<yyyymmdd>/<uid>            true bila guru itu membuka dasbor pada hari itu
// Hari dihitung menurut WIB (UTC+7).

export const JENIS_SESI = ['kuis', 'polling', 'roda', 'tanya', 'kelompok'];
export const NAMA_JENIS = { kuis: 'Kuis', polling: 'Polling', roda: 'Roda langsung', tanya: 'Tanya jawab', kelompok: 'Bagi kelompok' };
export const NAMA_ALAT = { roda: 'Roda putar (putaran)', timer: 'Timer kelas', kelompok: 'Bagi kelompok (ketik nama)' };
// Hitungan dukungan sukarela. Hanya KLIK yang terhitung; pembayaran QRIS tidak terlihat oleh aplikasi.
export const JENIS_DUKUNG = ['ajakanTampil', 'ajakanKlik', 'ajakanNanti', 'klikHeader', 'klikFooter'];
export const NAMA_DUKUNG = {
  ajakanTampil: 'Ajakan ditampilkan', ajakanKlik: 'Klik “Dukung Kuiskan” di ajakan', ajakanNanti: 'Klik “Nanti saja” di ajakan',
  klikHeader: 'Klik tombol Dukung di header dasbor', klikFooter: 'Klik tombol Dukung di bawah halaman'
};
// Persen ajakan yang diklik (0 bila belum ada ajakan yang tampil).
export const tingkatKlik = (tampil, klik) => (angka(tampil) ? Math.min(100, (angka(klik) / angka(tampil)) * 100) : 0);
export const BATAS_LAPOR = 200;       // paling banyak per satu catatan peserta atau menit-peserta (juga dijaga aturan database)
const WIB = 7 * 3600 * 1000;
const HARI = 24 * 3600 * 1000;

// 'yyyymmdd' menurut WIB untuk waktu `ms`.
export function kunciHari(ms) {
  const d = new Date(ms + WIB);
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
}
// Kunci 'yyyymmdd' menjadi waktu (UTC tengah hari WIB, aman dari pergeseran zona).
export const waktuDariKunci = k => Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8), 5) ;
export function tanggalPendek(k) {
  return new Date(waktuDariKunci(k) + WIB).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}
// n hari terakhir (termasuk hari ini), urut dari yang terlama.
export function rentangHari(n, sekarang = Date.now()) {
  const hasil = [];
  for (let i = n - 1; i >= 0; i--) hasil.push(kunciHari(sekarang - i * HARI));
  return hasil;
}

const angka = v => (typeof v === 'number' && isFinite(v) && v > 0 ? v : 0);
const jumlahNilai = o => (o && typeof o === 'object' ? Object.values(o).reduce((a, v) => a + angka(v), 0) : 0);

// Menjumlahkan catatan harian pada daftar kunci hari. `hari` dan `guru` adalah isi analitik/hari dan analitik/guru.
export function ringkas(hari, guru, kunci) {
  const h = hari && typeof hari === 'object' ? hari : {}, g = guru && typeof guru === 'object' ? guru : {};
  const r = { sesi: 0, peserta: 0, menit: 0, menitPeserta: 0, perJenis: {}, alat: {}, dukung: {}, guruAktif: 0, harian: [] };
  for (const j of JENIS_DUKUNG) r.dukung[j] = 0;
  for (const j of JENIS_SESI) r.perJenis[j] = { sesi: 0, peserta: 0 };
  const unik = new Set();
  for (const k of kunci) {
    const d = h[k] || {};
    const sesi = jumlahNilai(d.sesi), peserta = jumlahNilai(d.peserta);
    r.sesi += sesi; r.peserta += peserta; r.menit += angka(d.menit); r.menitPeserta += angka(d.menitPeserta);
    for (const j of JENIS_SESI) { r.perJenis[j].sesi += angka(d.sesi && d.sesi[j]); r.perJenis[j].peserta += angka(d.peserta && d.peserta[j]); }
    for (const [a, v] of Object.entries(d.alat || {})) r.alat[a] = (r.alat[a] || 0) + angka(v);
    for (const j of JENIS_DUKUNG) r.dukung[j] += angka(d.dukung && d.dukung[j]);
    const aktif = g[k] && typeof g[k] === 'object' ? Object.keys(g[k]) : [];
    aktif.forEach(u => unik.add(u));
    r.harian.push({ k, sesi, peserta, menit: angka(d.menit), menitPeserta: angka(d.menitPeserta), guruAktif: aktif.length });
  }
  r.guruAktif = unik.size;
  r.rataPeserta = r.sesi ? r.peserta / r.sesi : 0;
  r.jamBelajar = r.menitPeserta / 60;
  return r;
}

// Hari pertama yang punya catatan (untuk keterangan "dicatat sejak"), atau null.
export function hariPertama(hari, guru) {
  const semua = [...Object.keys(hari || {}), ...Object.keys(guru || {})].filter(k => /^\d{8}$/.test(k)).sort();
  return semua[0] || null;
}

// Selisih jumlah peserta yang belum dilaporkan (dipecah per BATAS_LAPOR); 0 bila tidak bertambah.
export const selisihBaru = (tercatat, sekarang) => Math.max(0, Math.floor(Number(sekarang) || 0) - Math.floor(Number(tercatat) || 0));
export function pecah(n, batas = BATAS_LAPOR) {
  const hasil = [];
  while (n > 0) { hasil.push(Math.min(n, batas)); n -= batas; }
  return hasil;
}

export const formatAngka = n => Math.round(n).toLocaleString('id-ID');
export const formatDesimal = n => (Math.round(n * 10) / 10).toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
export function formatJam(menit) {
  const jam = menit / 60;
  return jam >= 10 ? `${formatAngka(jam)} jam` : jam >= 1 ? `${formatDesimal(jam)} jam` : `${formatAngka(menit)} menit`;
}

// Lembar Excel untuk dilampirkan pada proposal: ringkasan periode dan rincian harian.
export function analisisKeSheet(r, kunci, { guruTerdaftar = null } = {}) {
  const awal = kunci[0], akhir = kunci[kunci.length - 1];
  return [
    { nama: 'Ringkasan', baris: [['Keterangan', 'Nilai'],
      ['Periode', `${awal} s.d. ${akhir} (${kunci.length} hari, WIB)`],
      ...(guruTerdaftar === null ? [] : [['Guru terdaftar (total)', guruTerdaftar]]),
      ['Guru aktif (unik)', r.guruAktif], ['Sesi dimainkan', r.sesi], ['Peserta bergabung', r.peserta],
      ['Rata-rata peserta per sesi', Math.round(r.rataPeserta * 10) / 10], ['Menit sesi berjalan', r.menit],
      ['Menit-peserta (waktu belajar interaktif)', r.menitPeserta], ['Jam belajar interaktif', Math.round(r.jamBelajar * 10) / 10],
      ...JENIS_SESI.map(j => [`Sesi ${NAMA_JENIS[j]}`, r.perJenis[j].sesi]),
      ...Object.entries(r.alat).map(([a, v]) => [`Pemakaian ${NAMA_ALAT[a] || a}`, v]),
      ...JENIS_DUKUNG.map(j => [NAMA_DUKUNG[j], r.dukung[j]]),
      ['Tingkat klik ajakan dukungan (%)', Math.round(tingkatKlik(r.dukung.ajakanTampil, r.dukung.ajakanKlik) * 10) / 10]] },
    { nama: 'Harian', baris: [['Tanggal', 'Guru aktif', 'Sesi', 'Peserta', 'Menit sesi', 'Menit-peserta'],
      ...r.harian.map(x => [x.k, x.guruAktif, x.sesi, x.peserta, x.menit, x.menitPeserta])] }
  ];
}
