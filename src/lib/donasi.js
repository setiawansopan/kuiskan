import { esc } from './dom.js';
import { tautanBagikan } from './bagikan.js';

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

// Footer tipis di bawah halaman setelah login: satu baris teks kecil dengan tautan bagikan ke WhatsApp
// dan (bila ada tautan donasi) tautan dukung.
export function kotakDukungan(url = URL_DONASI, situs) {
  const label = url && new URL(url).hostname.includes('trakteer') ? '♥ Dukung di Trakteer' : '♥ Dukung Kuiskan';
  const bagikan = tautanBagikan(situs);
  const dukung = url ? `<a class="dukung" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label}</a>` : '';
  return `<div class="dukungan-foot"><span>Kuiskan bermanfaat?</span>
    ${[bagikan, dukung].filter(Boolean).join('<span class="sep" aria-hidden="true">·</span>')}</div>`;
}
