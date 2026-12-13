// Pesan sambutan untuk guru yang baru pertama kali masuk: menawarkan panduan, bisa ditutup.
// Muncul hanya pada login pertama (stat/<uid>/login = 1), jadi tidak berulang di sesi berikutnya.
import { esc } from '../lib/dom.js';
import { navigate } from '../router.js';

export function tampilkanSelamatDatang(nama = '') {
  const lama = document.getElementById('selamatDlg'); if (lama) lama.remove();
  const d = document.createElement('dialog');
  d.id = 'selamatDlg'; d.className = 'modal selamat-dlg'; d.setAttribute('aria-labelledby', 'selamatJudul');
  d.innerHTML = `<div class="selamat-isi">
      <span class="selamat-ikon" aria-hidden="true">👋</span>
      <h2 id="selamatJudul">Selamat datang${nama ? `, ${esc(nama)}` : ''}!</h2>
      <p class="muted">Kuiskan sudah siap dipakai. Ingin tahu cara membuat kuis pertama, membagikan PIN ke siswa, atau memakai roda putar dan timer? Panduannya lengkap dengan gambar.</p>
      <div class="selamat-aksi">
        <button class="btn sun" id="selamatPanduan" type="button">Buka panduan</button>
        <button class="selamat-tidak" id="selamatTidak" type="button">Tidak, terima kasih</button>
      </div></div>`;
  const tutup = () => { if (d.open) d.close(); };
  d.querySelector('#selamatTidak').onclick = tutup;
  d.querySelector('#selamatPanduan').onclick = () => { tutup(); navigate('/panduan'); };
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { if (e.target === d) tutup(); });   // ketuk di luar kotak
  document.body.appendChild(d);
  d.showModal();
  return { tutup, dlg: d };
}
