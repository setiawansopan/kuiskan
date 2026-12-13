// Tab "Timer" di dasbor: penjelasan dan pengaturan (lama waktu, alarm). Tombol "Mulai timer" membuka layar timer penuh.
import { $, esc } from '../lib/dom.js';
import { PRESET_MENIT, formatWaktu, hitungDetik } from '../lib/timer.js';
import { DAFTAR_SUARA, suaraValid, alarmBersama } from '../lib/alarm.js';
import { simpanPilihan, permintaan } from '../lib/timerPref.js';
import { navigate } from '../router.js';

export function drawTimerAtur() {
  return `<div class="item tm-atur">
    <h3>Timer kelas</h3>
    <p class="muted">Hitung mundur besar untuk diskusi atau latihan soal. Atur lama waktu dan alarm di bawah, lalu tekan <b>Mulai timer</b>: layar berganti menjadi timer penuh yang terbaca dari belakang kelas. Tidak memakai kuota data setelah halaman terbuka.</p>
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
    <div class="tm-mulai">
      <p class="tm-pilih">Waktu terpilih: <b id="pilih"></b></p>
      <button class="btn sun" id="mulaiTimer" type="button">Mulai timer</button>
    </div>
  </div>
  <div class="item tm-atur sw-kartu">
    <h3>Stopwatch (timer maju)</h3>
    <p class="muted">Menghitung maju dari nol untuk mencatat berapa lama siswa menjawab atau mengerjakan sesuatu. Ada tombol <b>Mulai</b>, <b>Jeda</b>, <b>Catat waktu</b>, dan <b>Reset</b>. Tidak ada alarm.</p>
    <button class="btn sun" id="mulaiStopwatch" type="button">Buka stopwatch</button>
  </div>`;
}

// `pil` diubah langsung dan disimpan. Mengembalikan fungsi pembersih (menghentikan suara contoh).
export function pasangTimerAtur(pil) {
  const alarm = alarmBersama();
  const tampil = () => {
    $('#pilih').textContent = formatWaktu(pil.total);
    document.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.m) * 60 === pil.total)));
  };
  const pasangWaktu = d => { pil.total = d; simpanPilihan(pil); $('#er').textContent = ''; tampil(); };
  document.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => pasangWaktu(Number(b.dataset.m) * 60); });
  $('#khusus').onsubmit = e => {
    e.preventDefault();
    const d = hitungDetik($('#kMenit').value, $('#kDetik').value);
    if (d === null) { $('#er').textContent = 'Isi menit dan/atau detik dengan angka bulat; paling lama 180 menit.'; return; }
    pasangWaktu(d);
  };
  $('#suara').value = pil.suara; $('#volume').value = String(pil.volume); $('#ulang').checked = pil.ulang;
  $('#suara').onchange = e => { pil.suara = suaraValid(e.target.value); simpanPilihan(pil); };
  $('#volume').oninput = e => { pil.volume = Number(e.target.value); simpanPilihan(pil); };
  $('#ulang').onchange = e => { pil.ulang = e.target.checked; simpanPilihan(pil); };
  $('#coba').onclick = () => { alarm.buka(); alarm.main(pil.suara, pil.volume); };
  $('#mulaiTimer').onclick = () => {
    alarm.henti(); alarm.buka();   // dalam klik pengguna: peramban mengizinkan alarm berbunyi di layar timer
    const el = document.documentElement;
    if (el.requestFullscreen) el.requestFullscreen().catch(() => { /* layar timer tetap tampil tanpa layar penuh */ });
    permintaan.mulai = true;
    navigate('/timer');
  };
  $('#mulaiStopwatch').onclick = () => {
    const el = document.documentElement;
    if (el.requestFullscreen) el.requestFullscreen().catch(() => { /* layar tetap tampil tanpa layar penuh */ });
    navigate('/stopwatch');
  };
  tampil();
  return () => alarm.henti();
}
