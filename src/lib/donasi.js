import { esc } from './dom.js';
import { tautanBagikan } from './bagikan.js';

// Gambar kode QRIS untuk donasi. Taruh berkasnya di src/assets/qris.png (atau .jpg/.jpeg/.webp): terdeteksi saat build.
// Bisa juga ditimpa lewat VITE_QRIS_URL (alamat https atau jalur seperti /img/qris.png).
// Selama tidak ada gambar, tombol "Dukung" tidak ditampilkan sama sekali.
const BERKAS = import.meta.glob('../assets/qris.{png,jpg,jpeg,webp}', { eager: true, query: '?url', import: 'default' });

export function bersihkanUrlQris(nilai) {
  const s = String(nilai || '').trim();
  if (!s) return '';
  if (/^\/(?!\/)[\w./-]+$/.test(s)) return s;                // jalur di situs ini
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) return s;   // gambar kecil yang disematkan Vite saat build
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && u.hostname.includes('.') ? u.href : '';
  } catch (e) { return ''; }
}

const dariBerkas = Object.values(BERKAS)[0] || '';
export const QRIS_URL = bersihkanUrlQris(import.meta.env && import.meta.env.VITE_QRIS_URL) || bersihkanUrlQris(dariBerkas);

// Tombol kecil di header dasbor; membuka jendela QRIS (dipasang oleh pasangDukung di main.js).
export function tautanDonasiHeader(url = QRIS_URL) {
  return url ? '<button class="donasi-top" type="button" data-dukung>♥ Dukung</button>' : '';
}

// Footer tipis di bawah halaman setelah login: satu baris teks kecil dengan tautan bagikan ke WhatsApp
// dan (bila ada gambar QRIS) tombol dukung.
export function kotakDukungan(url = QRIS_URL, situs) {
  const bagikan = tautanBagikan(situs);
  const dukung = url ? '<button class="dukung" type="button" data-dukung>♥ Dukung Kuiskan</button>' : '';
  return `<div class="dukungan-foot"><span>Kuiskan bermanfaat?</span>
    ${[bagikan, dukung].filter(Boolean).join('<span class="sep" aria-hidden="true">·</span>')}</div>`;
}

// Jendela berisi kode QRIS: dipindai dari perangkat lain atau diunduh lalu dipindai dari galeri.
export function bukaDukung(url = QRIS_URL) {
  if (!url) return null;
  const lama = document.getElementById('dukungDlg');
  if (lama) lama.remove();
  const d = document.createElement('dialog');
  d.id = 'dukungDlg'; d.className = 'modal dukung-dlg'; d.setAttribute('aria-labelledby', 'dukungJudul');
  d.innerHTML = `<div class="modal-head"><h2 id="dukungJudul">Dukung Kuiskan ♥</h2>
      <button class="link" id="dukungTutup" type="button" aria-label="Tutup">✕</button></div>
    <p class="muted">Kuiskan gratis untuk semua. Kalau bermanfaat, kamu bisa ikut membantu biaya server dan pengembangannya. Nominal bebas.</p>
    <div class="qris-kotak"><img src="${esc(url)}" alt="Kode QRIS untuk mendukung Kuiskan" id="dukungQris"></div>
    <p class="qris-ket"><b>Scan dengan e-wallet atau m-banking apa pun.</b></p>
    <a class="btn ghost sm" id="dukungUnduh" href="${esc(url)}" download="QRIS-Kuiskan">Unduh gambar QR</a>
    <p class="muted qris-kecil">Membuka dari HP? Unduh gambarnya, lalu di aplikasi bank atau e-wallet pilih scan dari galeri.</p>
    <p class="qris-terima">Terima kasih banyak! 🙏</p>`;
  const tutup = () => { if (d.open) d.close(); d.remove(); };
  d.querySelector('#dukungTutup').onclick = tutup;
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { if (e.target === d) tutup(); });   // ketuk di luar kotak
  document.body.appendChild(d);
  d.showModal();
  return d;
}

// Sumber klik tombol dukung untuk hitungan admin: tombol di header dasbor atau di bawah halaman. Tombol di kotak ajakan dihitung oleh kotak itu sendiri.
export const sumberKlikDukung = el => (!el || !el.closest ? null : el.closest('.donasi-top') ? 'klikHeader' : el.closest('.dukungan-foot') ? 'klikFooter' : null);

// Satu pendengar untuk semua tombol [data-dukung] (header dan footer dasbor). `catat(jenis)` menghitung klik (angka anonim);
// tiap tombol dihitung sekali per kali halaman dimuat supaya klik berulang tidak menggelembungkan angka.
let terpasang = false;
export function pasangDukung(catat = () => {}) {
  if (terpasang || typeof document === 'undefined') return;
  terpasang = true;
  const sudah = new Set();
  document.addEventListener('click', e => {
    const tombol = e.target.closest && e.target.closest('[data-dukung]');
    if (!tombol) return;
    const sumber = sumberKlikDukung(tombol);
    if (sumber && !sudah.has(sumber)) { sudah.add(sumber); try { catat(sumber); } catch (x) { /* mencatat tidak boleh mengganggu */ } }
    bukaDukung();
  });
}
