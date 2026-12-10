// Layar peserta untuk Roda Langsung: masuk dengan nama, menunggu, dan diberi tanda bila terpilih.
import { app, $, esc } from '../lib/dom.js';
import { pastikanMasuk } from '../lib/sesiStore.js';
import { BATAS_RODA } from '../lib/roda.js';
import { namaPeserta, perluTandai } from '../lib/rodaLive.js';
import { rodaLiveAda, pantauRodaBagian, masukRoda, keluarRoda } from '../lib/rodaLiveStore.js';

export function halamanPesertaRoda(pin) {
  let mati = false, uid = null, judul = '', saya = null, terpilih = null, ada = true, tampilan = '', audio = null;
  let nomorTerlihat = 0, terpilihMuat = false, sayaMuat = false, hostMuat = false, tanda = null; // tanda: undian yang sedang ditampilkan ke saya
  const offs = [];
  const layar = (isi, kelas = '') => { app().innerHTML = `<div class="hp ${kelas}"><header class="hp-kepala"><b>Kuiskan</b><span class="sp"></span><span class="hp-pin">PIN ${esc(pin)}</span></header><main class="hp-isi">${isi}</main></div>`; };
  const pesan = (j, isi) => layar(`<div class="hp-tengah"><h1>${esc(j)}</h1><p>${esc(isi)}</p><a class="btn" href="/" data-link>Kembali</a></div>`);

  // Bunyi tiga nada pendek. AudioContext baru boleh dibuat setelah peserta menekan tombol, jadi dibuat saat masuk.
  function bunyi() {
    try {
      if (!audio) return;
      if (audio.state === 'suspended') audio.resume();
      [0, 0.28, 0.56].forEach(t => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = 880; g.gain.value = 0.25; o.connect(g); g.connect(audio.destination);
        o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.16);
      });
    } catch (e) { /* bunyi hanya pelengkap */ }
  }
  function getar() { try { if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 800]); } catch (e) { /* abaikan */ } }

  function formNama() {
    layar(`<h1>Masuk ke roda</h1><p class="muted">${esc(judul)}</p>
      <form id="f" novalidate><label for="nm">Namamu</label>
      <input id="nm" maxlength="${BATAS_RODA.nama}" autocomplete="off" required>
      <button class="btn sun" type="submit">Masuk</button><p class="err" id="er" role="alert"></p></form>`);
    $('#f').onsubmit = async e => {
      e.preventDefault();
      const nama = namaPeserta($('#nm').value);
      if (!nama) { $('#er').textContent = 'Nama wajib diisi.'; return; }
      try { const AC = window.AudioContext || window.webkitAudioContext; if (AC && !audio) audio = new AC(); } catch (x) { /* tanpa bunyi */ }
      $('#er').textContent = '';
      try { await masukRoda(pin, uid, nama); } catch (x) { $('#er').textContent = 'Tidak bisa masuk. Periksa PIN atau coba lagi.'; }
    };
  }
  function tunggu() {
    layar(`<div class="hp-tengah"><h1>Kamu sudah masuk 🎉</h1><p class="besar">${esc(saya.nama)}</p>
      <p class="muted">Menunggu roda diputar. Layar ini akan berkedip bila kamu terpilih.</p>
      <p id="terakhir" role="status" aria-live="polite"></p>
      <button class="link" id="keluar" type="button">Bukan kamu? Keluar</button></div>`);
    $('#keluar').onclick = () => { keluarRoda(pin, uid).catch(() => {}); };
  }
  function pemberitahuan() {
    layar(`<div class="hp-tengah terpilih-isi" role="alert"><p class="terpilih-emoji" aria-hidden="true">🎉</p>
      <h1>Kamu terpilih!</h1><p class="besar">${esc(saya.nama)}</p>
      <button class="btn sun" id="oke" type="button">Oke</button></div>`, 'hp-terpilih');
    $('#oke').onclick = () => { tanda = null; gambar(); };
  }
  const infoTerakhir = () => {
    const el = $('#terakhir'); if (!el) return;
    const t = terpilih && terpilih.uid !== uid ? `Terpilih terakhir: ${terpilih.nama}` : terpilih ? 'Kamu terpilih terakhir.' : '';
    if (el.textContent !== t) el.textContent = t;
  };

  function gambar() {
    if (mati || !hostMuat || !sayaMuat || !terpilihMuat) return;
    if (!ada) { tampilan = 'tutup'; return pesan('Roda sudah ditutup', 'Terima kasih sudah ikut!'); }
    const kunci = !saya ? 'nama' : tanda ? `tanda:${tanda}` : 'tunggu';
    if (kunci !== tampilan) {
      tampilan = kunci;
      if (kunci === 'nama') formNama(); else if (kunci === 'tunggu') tunggu(); else { pemberitahuan(); getar(); bunyi(); }
    }
    if (kunci === 'tunggu') infoTerakhir();
  }

  (async () => {
    layar('<div class="hp-tengah"><p>Menghubungkan…</p></div>');
    try { uid = (await pastikanMasuk()).uid; if (!(await rodaLiveAda(pin))) return pesan('PIN tidak ditemukan', 'Periksa lagi PIN yang tampil di layar pemandu.'); } catch (e) {
      return pesan('Tidak bisa terhubung', 'Periksa koneksi internet, lalu coba lagi.');
    }
    if (mati) return;
    const galat = () => pesan('Tidak bisa terhubung', 'Periksa koneksi internet, lalu coba lagi.');
    offs.push(pantauRodaBagian(pin, ['host'], v => { ada = v !== null; hostMuat = true; gambar(); }, galat));
    offs.push(pantauRodaBagian(pin, ['judul'], v => { judul = v || ''; }, galat));
    offs.push(pantauRodaBagian(pin, ['peserta', uid], v => {
      saya = v && v.nama ? { nama: v.nama } : null; sayaMuat = true;
      if (!saya) tanda = null;
      gambar();
    }, galat));
    offs.push(pantauRodaBagian(pin, ['terpilih'], v => {
      terpilih = v || null;
      // Undian yang sudah ada saat halaman dibuka tidak dianggap baru; hanya undian sesudahnya.
      if (!terpilihMuat) { nomorTerlihat = v ? v.no : 0; terpilihMuat = true; } else {
        if (perluTandai(v, uid, nomorTerlihat)) tanda = v.no;
        if (v && typeof v.no === 'number') nomorTerlihat = Math.max(nomorTerlihat, v.no);
      }
      gambar();
    }, galat));
  })();

  return { cleanup: () => { mati = true; offs.forEach(f => f()); if (audio) { try { audio.close(); } catch (e) { /* abaikan */ } } } };
}
