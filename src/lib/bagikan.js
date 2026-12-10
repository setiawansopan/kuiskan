import { esc } from './dom.js';

// Alamat situs yang dibagikan: alamat tempat aplikasi ini sedang dibuka.
export const urlSitus = () => (typeof location !== 'undefined' ? `${location.origin}/` : '');

export function pesanBagikan(url) {
  return `Halo! Aku pakai Kuiskan untuk membuat kuis, polling, dan roda putar interaktif untuk kelas. Gratis dan mudah dipakai. Coba juga yuk: ${url}`;
}

// Tautan WhatsApp (jalan di HP maupun WhatsApp Web) dengan pesan ajakan yang sudah terisi.
export function urlWhatsApp(url) {
  return `https://wa.me/?text=${encodeURIComponent(pesanBagikan(url))}`;
}

export function tombolBagikan(url = urlSitus()) {
  return url ? `<a class="btn wa sm" href="${esc(urlWhatsApp(url))}" target="_blank" rel="noopener noreferrer">Bagikan ke WhatsApp</a>` : '';
}
