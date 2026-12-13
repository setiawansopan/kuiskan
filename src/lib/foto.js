// Foto profil guru: gambar kecil (JPEG persegi) disimpan sebagai data URL di fotoProfil/<uid>, atau foto akun Google bila ada.
// Fungsi murni (tanpa DOM dan Firebase) supaya mudah diuji.
export const FOTO = { sisi: 128, maxChar: 16000, awalan: 'data:image/jpeg;base64,' };
const POLA = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;

export const fotoValid = s => typeof s === 'string' && s.length <= FOTO.maxChar && POLA.test(s);

// Bagian tengah yang dipotong persegi dari gambar w x h: { sx, sy, sisi }, atau null bila ukuran tidak sah.
export function potongTengah(w, h) {
  if (!(w > 0) || !(h > 0)) return null;
  const sisi = Math.min(w, h);
  return { sx: Math.floor((w - sisi) / 2), sy: Math.floor((h - sisi) / 2), sisi };
}

// Huruf awal untuk lingkaran pengganti foto: "Bu Sari Dewi" -> "BD", "Andi" -> "A", kosong -> "?".
export function inisial(nama) {
  const k = String(nama == null ? '' : nama).trim().split(/\s+/).filter(Boolean);
  if (!k.length) return '?';
  const huruf = s => [...s][0];
  return (huruf(k[0]) + (k.length > 1 ? huruf(k[k.length - 1]) : '')).toUpperCase();
}

// Foto yang ditampilkan: unggahan sendiri lebih dulu, lalu foto akun Google (hanya alamat https), selain itu null.
export function sumberFoto(unggahan, photoURL) {
  if (fotoValid(unggahan)) return unggahan;
  return typeof photoURL === 'string' && /^https:\/\//.test(photoURL) && photoURL.length <= 500 ? photoURL : null;
}
