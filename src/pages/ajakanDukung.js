// Ajakan dukungan sukarela. Muncul sebagai kotak kecil di tengah layar SETELAH sesi kuis selesai (layar hasil akhir),
// hanya pada kelipatan 25 sesi, dan tepat sekali per kelipatan. Tidak pernah muncul sebelum atau saat sesi berlangsung.
import { esc } from '../lib/dom.js';
import { QRIS_URL } from '../lib/donasi.js';
import { bacaStatSaya, tandaiDukung } from '../lib/statStore.js';
import { catatDukung } from '../lib/analitikStore.js';
import { kelipatanBaru, teksAjakan } from '../lib/ajakanDukung.js';

const TUNDA_MS = 1500;   // beri guru sebentar melihat hasil sebelum kotak muncul

export function tampilkanAjakan(kelipatan, { akhir = () => {} } = {}) {
  const lama = document.getElementById('ajakanDukung'); if (lama) lama.remove();
  const t = teksAjakan(kelipatan);
  const d = document.createElement('dialog');
  d.id = 'ajakanDukung'; d.className = 'modal ajakan-dlg'; d.setAttribute('aria-labelledby', 'ajakanJudul');
  d.innerHTML = `<span class="ajakan-ikon" aria-hidden="true">♥</span>
    <h2 id="ajakanJudul">${esc(t.judul)}</h2><p>${esc(t.isi)}</p>
    <div class="ajakan-aksi"><button class="btn sun" type="button" id="ajakanYa" data-dukung>${esc(t.tombolYa)}</button>
      <button class="btn ghost" type="button" id="ajakanTidak">${esc(t.tombolNanti)}</button></div>`;
  let selesai = false;
  const tutup = () => { if (selesai) return; selesai = true; if (d.open) d.close(); d.remove(); akhir(); };
  d.querySelector('#ajakanYa').addEventListener('click', () => { catatDukung('ajakanKlik'); tutup(); });   // jendela QRIS dibuka oleh pendengar [data-dukung] global
  d.querySelector('#ajakanTidak').onclick = () => { catatDukung('ajakanNanti'); tutup(); };
  d.addEventListener('cancel', e => { e.preventDefault(); tutup(); }); // Esc
  d.addEventListener('click', e => { if (e.target === d) tutup(); });  // ketuk di luar kotak
  document.body.appendChild(d);
  d.showModal();
  d.querySelector('#ajakanTidak').focus();
  return tutup;
}

// Dipanggil saat layar hasil akhir sebuah sesi tampil. Satu kali baca ke stat/<uid> (beberapa angka kecil), dan
// penanda `dukung` ditulis saat kotak tampil, sehingga memuat ulang halaman hasil tidak memunculkannya lagi
// (juga tidak di perangkat lain). Tidak melakukan apa pun bila QRIS belum dipasang. Mengembalikan fungsi pembersih.
export function ajakSetelahSesi(uid, url = QRIS_URL) {
  if (!url || !uid) return () => {};
  let mati = false, timer = null;
  bacaStatSaya(uid).then(({ sesi, dukung }) => {
    const k = kelipatanBaru(sesi, dukung);
    if (!k || mati) return;
    timer = setTimeout(() => {
      if (mati) return;
      tandaiDukung(uid, k);
      catatDukung('ajakanTampil');
      tampilkanAjakan(k);
    }, TUNDA_MS);
  }).catch(() => {});
  return () => { mati = true; clearTimeout(timer); const e = document.getElementById('ajakanDukung'); if (e) { if (e.open) e.close(); e.remove(); } };
}
