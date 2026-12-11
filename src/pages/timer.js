// Timer kelas: hitung mundur besar untuk proyektor, dengan pilihan suara alarm. Berjalan sepenuhnya di browser (tanpa database).
import { $, esc } from '../lib/dom.js';
import { kerangka } from './dasbor.js';
import { PRESET_MENIT, formatWaktu, hitungDetik, sisaDetik, tahapTimer, kemajuan } from '../lib/timer.js';
import { DAFTAR_SUARA, suaraValid, pemutarAlarm } from '../lib/alarm.js';

const KUNCI = 'kuiskan-timer';
const bacaPilihan = () => { try { return JSON.parse(localStorage.getItem(KUNCI) || '{}') || {}; } catch (e) { return {}; } };
const simpanPilihan = p => { try { localStorage.setItem(KUNCI, JSON.stringify(p)); } catch (e) { /* abaikan */ } };
const kurangGerak = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function halamanTimer() {
  const awal = bacaPilihan();
  const pil = {
    suara: suaraValid(awal.suara), ulang: awal.ulang === true,
    volume: typeof awal.volume === 'number' ? Math.min(1, Math.max(0, awal.volume)) : 0.7,
    total: Number.isInteger(awal.total) && hitungDetik(0, awal.total) ? awal.total : 300
  };
  // keadaan: 'siap' | 'jalan' | 'jeda' | 'habis'
  let keadaan = 'siap', total = pil.total, sisaMs = total * 1000, akhir = 0, tick = null, kunci = null, mati = false;
  const judulAsli = document.title;
  const alarm = pemutarAlarm(() => new (window.AudioContext || window.webkitAudioContext)());

  kerangka('timer', `
    <h1>Timer kelas</h1>
    <p class="muted">Hitung mundur besar yang terbaca dari belakang kelas. Pilih lama waktu, tekan Mulai, dan alarm berbunyi saat habis. Tidak perlu internet setelah halaman terbuka.</p>
    <div class="tm-wadah" id="wadah">
      <div class="tm-layar tm-normal" id="layar">
        <div class="tm-angka" id="angka" role="timer" aria-label="Sisa waktu"></div>
        <div class="tm-bar" aria-hidden="true"><i id="bar"></i></div>
        <p class="tm-info" id="info" role="status" aria-live="polite"></p>
      </div>
      <div class="tm-ctrl">
        <button class="btn sun" id="mulai" type="button"></button>
        <button class="btn ghost-terang" id="atur" type="button">Atur ulang</button>
        <button class="btn ghost-terang" id="penuh" type="button">Layar penuh</button>
      </div>
    </div>
    <section class="item tm-atur" aria-label="Pengaturan timer">
      <h3>Lama waktu</h3>
      <div class="tm-preset" role="group" aria-label="Pilihan cepat">
        ${PRESET_MENIT.map(m => `<button class="chip-btn" type="button" data-m="${m}" aria-pressed="false">${m} menit</button>`).join('')}
      </div>
      <form id="khusus" class="tm-khusus" novalidate>
        <label>Menit<input id="kMenit" type="number" min="0" max="180" step="1" inputmode="numeric"></label>
        <label>Detik<input id="kDetik" type="number" min="0" max="59" step="1" inputmode="numeric"></label>
        <button class="btn ghost sm" type="submit">Pasang waktu</button>
      </form>
      <p class="err" id="er" role="alert"></p>
      <h3>Alarm</h3>
      <div class="tm-alarm">
        <label>Suara alarm<select id="suara">${DAFTAR_SUARA.map(s => `<option value="${esc(s.id)}">${esc(s.nama)}</option>`).join('')}</select></label>
        <label>Volume<input id="volume" type="range" min="0" max="1" step="0.05"></label>
        <button class="btn ghost sm" id="coba" type="button">Coba suara</button>
      </div>
      <label class="cek"><input type="checkbox" id="ulang"> Bunyikan berulang sampai dimatikan (paling lama satu menit)</label>
    </section>`);

  const layar = $('#layar'), tampilTahap = t => { layar.className = `tm-layar tm-${t}`; };
  const sisa = () => (keadaan === 'jalan' ? sisaDetik(akhir, Date.now()) : Math.ceil(sisaMs / 1000));

  function gambar() {
    if (mati) return;
    const s = sisa(), t = keadaan === 'habis' ? 'habis' : tahapTimer(s, total);
    $('#angka').textContent = keadaan === 'habis' ? 'Waktu habis!' : formatWaktu(s);
    $('#angka').classList.toggle('tm-teks', keadaan === 'habis');
    $('#bar').style.width = `${Math.round(kemajuan(keadaan === 'habis' ? 0 : s, total) * 1000) / 10}%`;
    tampilTahap(keadaan === 'siap' || keadaan === 'jeda' ? (keadaan === 'jeda' ? 'jeda' : 'normal') : t);
    $('#mulai').textContent = keadaan === 'jalan' ? 'Jeda' : keadaan === 'jeda' ? 'Lanjutkan' : keadaan === 'habis' ? 'Matikan alarm' : 'Mulai';
    $('#info').textContent = keadaan === 'habis' ? `Timer ${formatWaktu(total)} selesai.` : keadaan === 'jeda' ? 'Dijeda.' : keadaan === 'jalan' ? 'Timer berjalan.' : `Siap: ${formatWaktu(total)}.`;
    document.title = keadaan === 'jalan' || keadaan === 'jeda' ? `${formatWaktu(s)} · Timer Kuiskan` : judulAsli;
    document.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.m) * 60 === total)));
    $('#atur').disabled = keadaan === 'siap' && sisaMs === total * 1000;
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
  function mulai() {
    alarm.buka();                      // dalam klik pengguna, agar browser mengizinkan alarm berbunyi nanti
    akhir = Date.now() + sisaMs; keadaan = 'jalan';
    hentikanTick(); tick = setInterval(langkah, 200);
    kunciLayar(); gambar();
  }
  function jeda() { sisaMs = Math.max(0, akhir - Date.now()); keadaan = 'jeda'; hentikanTick(); lepasKunci(); gambar(); }
  function aturUlang(detik = total) {
    alarm.henti(); hentikanTick(); lepasKunci();
    total = detik; sisaMs = total * 1000; keadaan = 'siap';
    pil.total = total; simpanPilihan(pil); gambar();
  }

  $('#mulai').onclick = () => { if (keadaan === 'jalan') jeda(); else if (keadaan === 'habis') aturUlang(); else mulai(); };
  $('#atur').onclick = () => aturUlang();
  document.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { $('#er').textContent = ''; aturUlang(Number(b.dataset.m) * 60); }; });
  $('#khusus').onsubmit = e => {
    e.preventDefault();
    const d = hitungDetik($('#kMenit').value, $('#kDetik').value);
    if (d === null) { $('#er').textContent = 'Isi menit dan/atau detik dengan angka bulat; paling lama 180 menit.'; return; }
    $('#er').textContent = ''; aturUlang(d);
  };
  $('#suara').value = pil.suara; $('#volume').value = String(pil.volume); $('#ulang').checked = pil.ulang;
  $('#suara').onchange = e => { pil.suara = suaraValid(e.target.value); simpanPilihan(pil); };
  $('#volume').oninput = e => { pil.volume = Number(e.target.value); simpanPilihan(pil); };
  $('#ulang').onchange = e => { pil.ulang = e.target.checked; simpanPilihan(pil); };
  $('#coba').onclick = () => { alarm.buka(); alarm.main(pil.suara, pil.volume); };
  $('#penuh').onclick = () => {
    const w = $('#wadah');
    if (document.fullscreenElement) document.exitFullscreen(); else if (w.requestFullscreen) w.requestFullscreen().catch(() => { $('#er').textContent = 'Browser ini tidak mengizinkan layar penuh.'; });
    else $('#er').textContent = 'Browser ini tidak mendukung layar penuh.';
  };
  const lagiTampak = () => { if (!document.hidden && keadaan === 'jalan') langkah(); };   // timer berbasis jam: tetap akurat setelah tab sempat tersembunyi
  document.addEventListener('visibilitychange', lagiTampak);
  gambar();

  return { cleanup: () => {
    mati = true; hentikanTick(); alarm.henti(); lepasKunci();
    document.removeEventListener('visibilitychange', lagiTampak);
    document.title = judulAsli;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  } };
}
