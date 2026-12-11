// Menu aksi tiap baris: satu tombol "Kelola" yang membuka daftar tindakan (Ubah, Duplikasi, ...).
import { esc } from './dom.js';

// tetap: menu memakai posisi `fixed` supaya tidak terpotong wadah yang bisa digulir (mis. tabel admin).
export const menuAksi = (butir, { tetap = false } = {}) => `<details class="menu${tetap ? ' menu-tetap' : ''}"><summary class="btn ghost sm">Kelola <span aria-hidden="true">▾</span></summary>
  <div class="menu-isi" role="menu">${butir}</div></details>`;
export const butirMenu = (label, attr, { bahaya = false } = {}) => `<button class="menu-butir${bahaya ? ' bahaya' : ''}" role="menuitem" type="button" ${attr}>${label}</button>`;
export const tautanMenu = (label, href) => `<a class="menu-butir" role="menuitem" href="${esc(href)}" data-link>${label}</a>`;

// Menu ditutup saat memilih butir, mengetuk di luar menu, atau menekan Esc.
// Mengembalikan fungsi pembersih.
export function pasangMenu() {
  const buka = () => document.querySelectorAll('details.menu[open]');
  const tutup = kecuali => buka().forEach(m => { if (m !== kecuali) m.removeAttribute('open'); });
  const klik = e => {
    const t = e.target.closest ? e.target : e.target.parentElement;
    tutup(t && t.closest('details.menu'));
    const butir = t && t.closest('.menu-butir');
    if (butir) { const m = butir.closest('details.menu'); if (m) m.removeAttribute('open'); }
  };
  const esc_ = e => { if (e.key === 'Escape') { const m = buka()[0]; if (m) { m.removeAttribute('open'); m.querySelector('summary').focus(); } } };
  // Menu tetap (position: fixed) menempel di bawah tombolnya; dihitung ulang saat dibuka, digulir, atau jendela berubah ukuran.
  const susun = () => document.querySelectorAll('details.menu-tetap[open]').forEach(m => {
    const r = m.querySelector('summary').getBoundingClientRect(), isi = m.querySelector('.menu-isi');
    isi.style.top = `${Math.round(r.bottom + 6)}px`;
    isi.style.left = 'auto';
    isi.style.right = `${Math.max(8, Math.round(document.documentElement.clientWidth - r.right))}px`;
  });
  const letakkan = e => { if (e.target.matches && e.target.matches('details.menu-tetap')) susun(); };
  document.addEventListener('click', klik);
  document.addEventListener('keydown', esc_);
  document.addEventListener('toggle', letakkan, true);
  window.addEventListener('scroll', susun, true);
  window.addEventListener('resize', susun);
  return () => {
    document.removeEventListener('click', klik);
    document.removeEventListener('keydown', esc_);
    document.removeEventListener('toggle', letakkan, true);
    window.removeEventListener('scroll', susun, true);
    window.removeEventListener('resize', susun);
  };
}
