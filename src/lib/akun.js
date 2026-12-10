// Username guru: huruf kecil, angka, garis bawah, strip; 3-20 karakter.
export const POLA_USERNAME = /^[a-z0-9_-]{3,20}$/;
export const normalUsername = s => String(s == null ? '' : s).trim().toLowerCase();
export const usernameValid = s => POLA_USERNAME.test(s);
export const adalahEmail = s => String(s || '').includes('@');
// Akun yang mendaftar sendiri lewat formulir (bertanda perluVerifikasi di profil) baru boleh masuk setelah
// emailnya diverifikasi lewat tautan aktivasi. Akun lama, buatan admin, dan login Google tidak terkena.
export const butuhVerifikasi = (profil, emailTerverifikasi) =>
  !!profil && profil.perluVerifikasi === true && emailTerverifikasi !== true;

// Pesan galat untuk pengguna dari kode galat Firebase Auth/Database. Kode yang tidak dikenal ikut ditampilkan
// supaya penyebabnya bisa dilacak tanpa membuka konsol.
const PESAN = {
  'auth/invalid-credential': 'Email/username atau kata sandi salah.',
  'auth/wrong-password': 'Email/username atau kata sandi salah.',
  'auth/user-not-found': 'Email/username atau kata sandi salah.',
  'auth/email-already-in-use': 'Email ini sudah terdaftar. Silakan masuk.',
  'auth/weak-password': 'Kata sandi minimal 6 karakter.',
  'auth/invalid-email': 'Format email tidak valid.',
  'auth/popup-closed-by-user': 'Jendela Google ditutup sebelum selesai.',
  'auth/network-request-failed': 'Koneksi bermasalah. Coba lagi.',
  'auth/too-many-requests': 'Terlalu banyak percobaan. Tunggu sebentar.',
  'akun/belum-verifikasi': 'Email belum diaktifkan. Klik tautan di email aktivasi dulu, lalu coba lagi.',
  'auth/operation-not-allowed': 'Metode masuk ini belum diaktifkan di Firebase (Authentication, Sign-in method, aktifkan Email/Password dan Anonymous).',
  'auth/admin-restricted-operation': 'Metode masuk ini belum diaktifkan di Firebase (Authentication, Sign-in method).',
  'auth/configuration-not-found': 'Firebase Authentication belum diaktifkan. Buka Authentication di Firebase Console lalu klik Get started.',
  'auth/password-does-not-meet-requirements': 'Kata sandi belum memenuhi syarat proyek (biasanya huruf besar, huruf kecil, angka, dan simbol).',
  'auth/invalid-api-key': 'Kunci API Firebase tidak valid. Periksa VITE_FIREBASE_API_KEY lalu deploy ulang.',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'Kunci API Firebase tidak valid. Periksa VITE_FIREBASE_API_KEY lalu deploy ulang.',
  'auth/unauthorized-domain': 'Domain situs ini belum didaftarkan di Firebase (Authentication, Settings, Authorized domains).',
  'auth/popup-blocked': 'Jendela Google diblokir peramban. Izinkan pop-up lalu coba lagi.',
  'akun/username-dipakai': 'Username itu sudah dipakai. Pilih yang lain.',
  'akun/username-tidak-valid': 'Username 3-20 karakter: huruf kecil, angka, garis bawah (_), atau strip (-).',
  permission_denied: 'Ditolak oleh aturan database. Pastikan Anda admin dan aturan terbaru sudah dipasang.',
  PERMISSION_DENIED: 'Ditolak oleh aturan database. Pastikan Anda admin dan aturan terbaru sudah dipasang.'
};
export function pesanError(e) {
  const c = (e && e.code) || '';
  return PESAN[c] || `Terjadi kesalahan${c ? ` (${c})` : ''}. Coba lagi.`;
}
