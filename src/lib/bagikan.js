import { esc } from './dom.js';

// Alamat situs yang dibagikan: alamat tempat aplikasi ini sedang dibuka.
export const urlSitus = () => (typeof location !== 'undefined' ? `${location.origin}/` : '');

// Alamat halaman panduan (terbuka tanpa login) pada situs yang sama.
export function urlPanduan(url = urlSitus()) {
  try { return new URL('/panduan', url).href; } catch (e) { return `${String(url).replace(/\/?$/, '/')}panduan`; }
}

export function pesanBagikan(url) {
  return `Halo! Aku pakai Kuiskan untuk membuat kuis, polling, dan roda putar interaktif untuk kelas. Gratis dan mudah dipakai.\n\nCoba juga yuk: ${url}\n\nPanduan lengkap pemakaian (dengan gambar): ${urlPanduan(url)}`;
}

// Tautan WhatsApp (jalan di HP maupun WhatsApp Web) dengan pesan ajakan yang sudah terisi.
export function urlWhatsApp(url) {
  return `https://wa.me/?text=${encodeURIComponent(pesanBagikan(url))}`;
}

export function tautanBagikan(url = urlSitus()) {
  return url ? `<a class="wa" href="${esc(urlWhatsApp(url))}" target="_blank" rel="noopener noreferrer">Bagikan via WhatsApp</a>` : '';
}
