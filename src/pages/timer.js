// Layar timer penuh untuk proyektor: hitung mundur besar dengan alarm. Pengaturannya ada di tab Timer pada dasbor.
// Berjalan sepenuhnya di browser (tanpa database).
import { app, $ } from '../lib/dom.js';
import { navigate } from '../router.js';
import { formatWaktu, sisaDetik, tahapTimer, kemajuan } from '../lib/timer.js';
import { alarmBersama } from '../lib/alarm.js';
import { bacaPilihan, permintaan } from '../lib/timerPref.js';
import { awalDasbor } from './dasbor.js';
import { catatAlat } from '../lib/analitikStore.js';

export function halamanTimer() {
  const pil = bacaPilihan();
  const otomatis = permintaan.mulai; permintaan.mulai = false;
  // keadaan: 'siap' | 'jalan' | 'jeda' | 'habis'
  let keadaan = 'siap', sisaMs = pil.total * 1000, akhir = 0, tick = null, kunci = null, mati = false;
  const total = pil.total;
  const judulAsli = document.title;
  const alarm = alarmBersama();
  const bisaPenuh = !!document.documentElement.requestFullscreen;

  app().innerHTML = `
    <div class="tm-penuh tm-normal" id="layar">
      <div class="tm-tengah">
        <div class="tm-angka" id="angka" role="timer" aria-label="Sisa waktu"></div>
        <div class="tm-bar" aria-hidden="true"><i id="bar"></i></div>
        <p class="tm-info" id="info" role="status" aria-live="polite"></p>
      </div>
      <div class="tm-ctrl">
        <button class="btn sun" id="mulai" type="button"></button>
        <button class="btn ghost-terang" id="atur" type="button">Atur ulang</button>
        ${bisaPenuh ? '<button class="btn ghost-terang" id="penuh" type="button">Layar penuh</button>' : ''}
        <button class="btn ghost-terang" id="keluar" type="button">Keluar</button>
      </div>
    </div>`;

  const layar = $('#layar');
  const sisa = () => (keadaan === 'jalan' ? sisaDetik(akhir, Date.now()) : Math.ceil(sisaMs / 1000));

  function gambar() {
    if (mati) return;
    const s = sisa(), t = keadaan === 'habis' ? 'habis' : keadaan === 'jeda' ? 'jeda' : keadaan === 'siap' ? 'normal' : tahapTimer(s, total);
    layar.className = `tm-penuh tm-${t}`;
    $('#angka').textContent = keadaan === 'habis' ? 'Waktu habis!' : formatWaktu(s);
    $('#angka').classList.toggle('tm-teks', keadaan === 'habis');
    $('#bar').style.width = `${Math.round(kemajuan(keadaan === 'habis' ? 0 : s, total) * 1000) / 10}%`;
    $('#mulai').textContent = keadaan === 'jalan' ? 'Jeda' : keadaan === 'jeda' ? 'Lanjutkan' : keadaan === 'habis' ? 'Matikan alarm' : 'Mulai';
    $('#info').textContent = keadaan === 'habis' ? `Timer ${formatWaktu(total)} selesai.` : keadaan === 'jeda' ? 'Dijeda.' : keadaan === 'jalan' ? 'Timer berjalan.' : `Siap: ${formatWaktu(total)}.`;
    document.title = keadaan === 'jalan' || keadaan === 'jeda' ? `${formatWaktu(s)} · Timer Kuiskan` : judulAsli;
    $('#atur').disabled = keadaan === 'siap';
  }

  async function kunciLayar() { try { if (navigator.wakeLock) kunci = await navigator.wakeLock.request('screen'); } catch (e) { kunci = null; } }
  const lepasKunci = () => { if (kunci) { kunci.release().catch(() => {}); kunci = null; } };
  const hentikanTick = () => { clearInterval(tick); tick = null; };

  function langkah() {
    if (keadaan !== 'jalan') return;
    if (sisaDetik(akhir, Date.now()) <= 0) return habis();
    gambar();
  }
  function habis() {
    keadaan = 'habis'; sisaMs = 0; hentikanTick(); lepasKunci();
    if (pil.suara !== 'senyap') alarm.main(pil.suara, pil.volume, { ulang: pil.ulang });
    gambar();
  }
  let dicatat = false;
  function mulai() {
    if (!dicatat) { dicatat = true; catatAlat('timer'); }
    alarm.buka();                      // dalam klik pengguna, agar browser mengizinkan alarm berbunyi nanti
    akhir = Date.now() + sisaMs; keadaan = 'jalan';
    hentikanTick(); tick = setInterval(langkah, 200);
    kunciLayar(); gambar();
  }
  function jeda() { sisaMs = Math.max(0, akhir - Date.now()); keadaan = 'jeda'; hentikanTick(); lepasKunci(); gambar(); }
  function aturUlang() {
    alarm.henti(); hentikanTick(); lepasKunci();
    sisaMs = total * 1000; keadaan = 'siap'; gambar();
  }

  $('#mulai').onclick = () => { if (keadaan === 'jalan') jeda(); else if (keadaan === 'habis') aturUlang(); else mulai(); };
  $('#atur').onclick = aturUlang;
  $('#keluar').onclick = () => { awalDasbor.tab = 'timer'; navigate('/dasbor'); };
  if ($('#penuh')) $('#penuh').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
  };
  const lagiTampak = () => { if (!document.hidden && keadaan === 'jalan') langkah(); };   // timer berbasis jam: tetap akurat setelah tab sempat tersembunyi
  document.addEventListener('visibilitychange', lagiTampak);
  if (otomatis) mulai(); else gambar();

  return { cleanup: () => {
    mati = true; hentikanTick(); alarm.henti(); lepasKunci();
    document.removeEventListener('visibilitychange', lagiTampak);
    document.title = judulAsli;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  } };
}
