// Menyusun isi menu "Detail" di halaman admin dari profil (users/<uid>) dan angka stat (stat/<uid>).
// Hanya data yang memang sudah bisa dibaca admin; isi kuis, polling, dan nama siswa tidak ikut.
const kosong = '–';
const ada = s => (typeof s === 'string' && s.trim() ? s.trim() : '');
const angka = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function formatWaktu(t) {
  if (!angka(t) || t <= 0) return kosong;
  return new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// Akun yang mendaftar lewat formulir bertanda perluVerifikasi; selain itu dibuat admin atau masuk dengan Google.
export const caraDaftar = u => (u && u.perluVerifikasi === true ? 'Mendaftar sendiri lewat formulir' : 'Dibuat admin atau masuk dengan Google');

// Mengembalikan bagian-bagian [{ judul, baris: [[label, nilai]] }]; nilai selalu teks biasa (belum di-escape).
export function susunDetail(user, stat, uid = '') {
  const u = user || {}, s = stat || {};
  const n = k => (angka(s[k]) === null ? kosong : String(s[k]));
  return [
    { judul: 'Profil', baris: [
      ['Nama', ada(u.nama) || kosong], ['Username', ada(u.username) || kosong], ['Email', ada(u.email) || kosong],
      ['Asal sekolah', ada(u.sekolah) || kosong], ['Asal daerah', ada(u.daerah) || kosong]] },
    { judul: 'Akun', baris: [
      ['Status', u.disabled ? 'Nonaktif (tidak bisa masuk)' : 'Aktif'], ['Cara daftar', caraDaftar(u)],
      ['Terdaftar', formatWaktu(u.createdAt)], ['ID akun', uid || kosong]] },
    { judul: 'Aktivitas', baris: [
      ['Jumlah login', n('login')], ['Terakhir masuk', formatWaktu(s.terakhir)], ['Sesi dijalankan', n('sesi')],
      ['Kuis dibuat', n('kuis')], ['Polling dibuat', n('polling')], ['Daftar roda dibuat', n('roda')]] }
  ];
}
