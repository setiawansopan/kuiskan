// Lingkaran foto profil: foto bila ada, selain itu huruf awal nama (huruf digambar lewat CSS dari data-i, bukan teks halaman).
import { esc } from './dom.js';
import { inisial } from './foto.js';

export const avatarHtml = (src, nama, kelas = '') =>
  `<span class="avatar ${kelas}" data-i="${esc(inisial(nama))}" aria-hidden="true">${src ? `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer" decoding="async">` : ''}</span>`;

// Foto yang gagal dimuat (mis. alamat foto Google kedaluwarsa) dibuang supaya huruf awal yang tampil.
export const pasangAvatar = (akar = document) => akar.querySelectorAll('.avatar img').forEach(i => { i.onerror = () => i.remove(); });
