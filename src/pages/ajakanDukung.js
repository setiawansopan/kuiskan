// Kartu ajakan dukungan di dasbor. Kecil, di sudut layar, tidak menutupi isi, dan hanya muncul sekali per kelipatan 25 sesi.
import { esc } from '../lib/dom.js';
import { QRIS_URL } from '../lib/donasi.js';
import { bacaStatSaya, tandaiDukung } from '../lib/statStore.js';
import { kelipatanBaru, teksAjakan } from '../lib/ajakanDukung.js';

const TUNDA_MS = 2500;

export function tampilkanAjakan(kelipatan, { akhir = () => {} } = {}) {
  const lama = document.getElementById('ajakanDukung'); if (lama) lama.remove();
  const t = teksAjakan(kelipatan);
  const el = document.createElement('aside');
  el.id = 'ajakanDukung'; el.className = 'ajakan'; el.setAttribute('aria-labelledby', 'ajakanJudul');
  el.innerHTML = `<span class="ajakan-ikon" aria-hidden="true">♥</span>
    <div class="ajakan-isi"><h2 id="ajakanJudul">${esc(t.judul)}</h2><p>${esc(t.isi)}</p>
      <div class="ajakan-aksi"><button class="btn sun sm" type="button" id="ajakanYa" data-dukung>Berikan dukungan ♥</button>
        <button class="ajakan-tidak" type="button" id="ajakanTidak">Tidak, terima kasih <span aria-hidden="true">🥺</span></button></div></div>
    <button class="ajakan-x" type="button" id="ajakanX" aria-label="Tutup">✕</button>`;
  const tutup = () => { el.remove(); document.removeEventListener('keydown', onKey); akhir(); };
  const onKey = e => { if (e.key === 'Escape') tutup(); };
  el.querySelector('#ajakanYa').addEventListener('click', tutup);     // jendela QRIS dibuka oleh pendengar [data-dukung] global
  el.querySelector('#ajakanTidak').onclick = tutup;
  el.querySelector('#ajakanX').onclick = tutup;
  document.addEventListener('keydown', onKey);
  document.body.appendChild(el);
  return tutup;
}

// Dipanggil saat dasbor dibuka. Mengembalikan fungsi pembersih. Tidak melakukan apa pun bila QRIS belum dipasang.
export function periksaAjakan(uid, url = QRIS_URL) {
  if (!url || !uid) return () => {};
  let mati = false, timer = null, tutup = null;
  bacaStatSaya(uid).then(({ sesi, dukung }) => {
    const k = kelipatanBaru(sesi, dukung);
    if (!k || mati) return;
    timer = setTimeout(() => {
      if (mati) return;
      tandaiDukung(uid, k);                                          // dicatat saat tampil, jadi tidak muncul lagi di perangkat lain
      tutup = tampilkanAjakan(k);
    }, TUNDA_MS);
  }).catch(() => {});
  return () => { mati = true; clearTimeout(timer); const e = document.getElementById('ajakanDukung'); if (e) e.remove(); };
}
