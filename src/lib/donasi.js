import { esc } from './dom.js';

// Tautan donasi bawaan. Bisa diganti lewat VITE_DONASI_URL; diisi kosong ("") untuk menyembunyikan tombol.
// Tautan kosong atau bukan https: tombol donasi tidak ditampilkan sama sekali.
const BAWAAN = 'https://trakteer.id/sopan_setiawan';
export function bersihkanUrlDonasi(nilai) {
  const s = String(nilai || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && u.hostname.includes('.') ? u.href : '';
  } catch (e) { return ''; }
}

export const URL_DONASI = bersihkanUrlDonasi(
  import.meta.env && import.meta.env.VITE_DONASI_URL !== undefined ? import.meta.env.VITE_DONASI_URL : BAWAAN);

// Tombol kecil di header dasbor.
export function tautanDonasiHeader(url = URL_DONASI) {
  return url ? `<a class="donasi-top" href="${esc(url)}" target="_blank" rel="noopener noreferrer">♥ Dukung</a>` : '';
}

// Kalimat ajakan + tombol di bagian bawah halaman.
export function kotakDonasi(url = URL_DONASI) {
  return url ? `<div class="donasi-box">
    <p>Kuiskan gratis dipakai. Dukunganmu membantu biaya server saat pemakaian makin ramai.</p>
    <a class="btn sun sm" href="${esc(url)}" target="_blank" rel="noopener noreferrer">♥ Dukung Kuiskan</a></div>` : '';
}
