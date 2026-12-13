// Layar stopwatch (timer maju) penuh untuk proyektor: mulai, jeda, catat waktu, dan reset. Tanpa alarm, tanpa database.
import { app, $, esc } from '../lib/dom.js';
import { navigate } from '../router.js';
import { hitungMs, bagiWaktu, formatMs, tambahCatatan, teksCatatan, BATAS_CATATAN } from '../lib/stopwatch.js';
import { awalDasbor } from './dasbor.js';
import { catatAlat } from '../lib/analitikStore.js';

export function halamanStopwatch() {
  // keadaan: 'siap' | 'jalan' | 'jeda'
  let keadaan = 'siap', terkumpul = 0, mulaiMs = 0, tick = null, kunci = null, mati = false, catatan = [], dicatat = false;
  const judulAsli = document.title;
  const bisaPenuh = !!document.documentElement.requestFullscreen;

  app().innerHTML = `
    <div class="tm-penuh tm-normal sw-layar" id="layar">
      <div class="tm-tengah">
        <div class="tm-angka sw-angka" id="angka" role="timer" aria-label="Waktu berjalan"></div>
        <p class="tm-info" id="info" role="status" aria-live="polite"></p>
      </div>
      <div class="tm-ctrl">
        <button class="btn sun" id="mulai" type="button"></button>
        <button class="btn ghost-terang" id="catat" type="button">Catat waktu</button>
        <button class="btn ghost-terang" id="atur" type="button">Reset</button>
        ${bisaPenuh ? '<button class="btn ghost-terang" id="penuh" type="button">Layar penuh</button>' : ''}
        <button class="btn ghost-terang" id="keluar" type="button">Keluar</button>
      </div>
      <div class="sw-catatan" id="catatanBox" hidden>
        <div class="sw-catatan-kepala"><h2>Catatan waktu</h2><button class="btn ghost-terang sm" id="salin" type="button">Salin</button></div>
        <ol id="daftar" reversed></ol>
      </div>
    </div>`;

  const sekarang = () => hitungMs(terkumpul, keadaan === 'jalan' ? mulaiMs : 0, Date.now());

  function gambar() {
    if (mati) return;
    const ms = sekarang(), w = bagiWaktu(ms);
    $('#angka').innerHTML = `${esc(w.utama)}<small>.${w.persepuluh}</small>`;
    $('#layar').className = `tm-penuh tm-${keadaan === 'jeda' ? 'jeda' : 'normal'} sw-layar`;
    $('#mulai').textContent = keadaan === 'jalan' ? 'Jeda' : keadaan === 'jeda' ? 'Lanjutkan' : 'Mulai';
    $('#info').textContent = keadaan === 'jalan' ? 'Berjalan.' : keadaan === 'jeda' ? 'Dijeda.' : 'Siap dimulai.';
    $('#catat').disabled = keadaan === 'siap' || catatan.length >= BATAS_CATATAN;
    $('#atur').disabled = keadaan === 'siap';
    document.title = keadaan === 'siap' ? judulAsli : `${formatMs(ms)} · Stopwatch Kuiskan`;
  }
  function gambarCatatan() {
    $('#catatanBox').hidden = !catatan.length;
    $('#daftar').innerHTML = catatan.slice().reverse().map(c =>
      `<li value="${c.no}"><b>${esc(formatMs(c.total))}</b> <span>+${esc(formatMs(c.selisih))}</span></li>`).join('');
    $('#salin').textContent = 'Salin';
  }

  async function kunciLayar() { try { if (navigator.wakeLock) kunci = await navigator.wakeLock.request('screen'); } catch (e) { kunci = null; } }
  const lepasKunci = () => { if (kunci) { kunci.release().catch(() => {}); kunci = null; } };
  const hentikanTick = () => { clearInterval(tick); tick = null; };

  function mulai() {
    if (!dicatat) { dicatat = true; catatAlat('timer'); }
    mulaiMs = Date.now(); keadaan = 'jalan';
    hentikanTick(); tick = setInterval(gambar, 100);
    kunciLayar(); gambar();
  }
  function jeda() { terkumpul = sekarang(); mulaiMs = 0; keadaan = 'jeda'; hentikanTick(); lepasKunci(); gambar(); }
  function atur() {
    hentikanTick(); lepasKunci();
    terkumpul = 0; mulaiMs = 0; keadaan = 'siap'; catatan = [];
    gambar(); gambarCatatan();
  }
  function catat() {
    if (keadaan === 'siap') return;
    catatan = tambahCatatan(catatan, sekarang());
    gambar(); gambarCatatan();
  }

  $('#mulai').onclick = () => { if (keadaan === 'jalan') jeda(); else mulai(); };
  $('#catat').onclick = catat;
  $('#atur').onclick = atur;
  $('#salin').onclick = async e => {
    const tombol = e.currentTarget;   // currentTarget kosong sesudah await, jadi disimpan dulu
    try { await navigator.clipboard.writeText(teksCatatan(catatan)); tombol.textContent = 'Tersalin ✓'; } catch (x) { tombol.textContent = 'Gagal menyalin'; }
  };
  $('#keluar').onclick = () => { awalDasbor.tab = 'timer'; navigate('/dasbor'); };
  if ($('#penuh')) $('#penuh').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
  };
  const lagiTampak = () => { if (!document.hidden && keadaan === 'jalan') gambar(); };
  document.addEventListener('visibilitychange', lagiTampak);
  gambar();

  return { cleanup: () => {
    mati = true; hentikanTick(); lepasKunci();
    document.removeEventListener('visibilitychange', lagiTampak);
    document.title = judulAsli;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  } };
}
