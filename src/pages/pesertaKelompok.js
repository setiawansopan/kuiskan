// Layar peserta untuk Bagi Kelompok: masuk dengan nama, menunggu guru membagi, lalu melihat kelompoknya dan teman sekelompok.
import { app, $, esc } from '../lib/dom.js';
import { pastikanMasuk } from '../lib/sesiStore.js';
import { BATAS_KELOMPOK, namaPeserta, kelompokSaya, bacaHasil } from '../lib/kelompokLive.js';
import { kelompokAda, pantauKelompokBagian, masukKelompok, keluarKelompok } from '../lib/kelompokStore.js';

export function halamanPesertaKelompok(pin) {
  let mati = false, uid = null, judul = '', saya = null, hasil = null, ada = true, tampilan = '';
  let hostMuat = false, sayaMuat = false, hasilMuat = false, noTerlihat = 0;
  const offs = [];
  const layar = (isi, kelas = '') => { app().innerHTML = `<div class="hp ${kelas}"><header class="hp-kepala"><b>Kuiskan</b><span class="sp"></span><span class="hp-pin">PIN ${esc(pin)}</span></header><main class="hp-isi">${isi}</main></div>`; };
  const pesan = (j, isi) => layar(`<div class="hp-tengah"><h1>${esc(j)}</h1><p>${esc(isi)}</p><a class="btn" href="/" data-link>Kembali</a></div>`);
  const getar = () => { try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) { /* abaikan */ } };

  function formNama() {
    layar(`<h1>Masuk ke kelompok</h1><p class="muted">${esc(judul)}</p>
      <form id="f" novalidate><label for="nm">Namamu</label>
      <input id="nm" maxlength="${BATAS_KELOMPOK.nama}" autocomplete="off" required>
      <button class="btn sun" type="submit">Masuk</button><p class="err" id="er" role="alert"></p></form>`);
    $('#f').onsubmit = async e => {
      e.preventDefault();
      const nama = namaPeserta($('#nm').value);
      if (!nama) { $('#er').textContent = 'Nama wajib diisi.'; return; }
      $('#er').textContent = '';
      try { await masukKelompok(pin, uid, nama); } catch (x) { $('#er').textContent = 'Tidak bisa masuk. Periksa PIN atau coba lagi.'; }
    };
  }
  function keluarTombol() { $('#keluar').onclick = () => { keluarKelompok(pin, uid).catch(() => {}); }; }
  function tunggu() {
    layar(`<div class="hp-tengah"><h1>Kamu sudah masuk 🎉</h1><p class="besar">${esc(saya.nama)}</p>
      <p class="muted">Menunggu guru membagi kelompok. Layar ini akan berubah sendiri.</p>
      <button class="link" id="keluar" type="button">Bukan kamu? Keluar</button></div>`);
    keluarTombol();
  }
  function belumTercantum() {
    layar(`<div class="hp-tengah"><h1>Guru sudah membagi kelompok</h1><p class="besar">${esc(saya.nama)}</p>
      <p class="muted">Namamu belum tercantum karena kamu masuk sesudah pembagian. Tunggu guru membagi ulang.</p>
      <button class="link" id="keluar" type="button">Bukan kamu? Keluar</button></div>`);
    keluarTombol();
  }
  function tampilKelompok(k) {
    layar(`<div class="hp-tengah kel-saya"><p class="muted">Kamu ada di</p>
      <h1 class="kel-nama c${k.indeks % 6}">${esc(k.nama)}</h1>
      <p class="besar">${esc(saya.nama)}</p>
      <h2 class="kel-teman-judul">${k.teman.length ? `Teman sekelompokmu (${k.teman.length})` : 'Kamu sendirian di kelompok ini'}</h2>
      <ul class="kel-teman">${k.teman.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
      <button class="link" id="keluar" type="button">Bukan kamu? Keluar</button></div>`);
    keluarTombol();
  }

  function gambar() {
    if (mati || !hostMuat || !sayaMuat || !hasilMuat) return;
    if (!ada) { tampilan = 'tutup'; return pesan('Sesi ditutup', 'Terima kasih sudah ikut!'); }
    const h = bacaHasil(hasil), k = saya ? kelompokSaya(hasil, uid) : null;
    const kunci = !saya ? 'nama' : k ? `kel:${h.no}:${k.indeks}` : h.no ? `belum:${h.no}` : 'tunggu';
    if (kunci === tampilan) return;
    const lama = tampilan; tampilan = kunci;
    if (kunci === 'nama') formNama(); else if (kunci === 'tunggu') tunggu();
    else if (k) { tampilKelompok(k); if (h.no > noTerlihat && lama && lama !== kunci) getar(); } else belumTercantum();
    noTerlihat = Math.max(noTerlihat, h.no);
  }

  (async () => {
    layar('<div class="hp-tengah"><p>Menghubungkan…</p></div>');
    try { uid = (await pastikanMasuk()).uid; if (!(await kelompokAda(pin))) return pesan('PIN tidak ditemukan', 'Periksa lagi PIN yang tampil di layar guru.'); } catch (e) {
      return pesan('Tidak bisa terhubung', 'Periksa koneksi internet, lalu coba lagi.');
    }
    if (mati) return;
    const galat = () => pesan('Tidak bisa terhubung', 'Periksa koneksi internet, lalu coba lagi.');
    offs.push(pantauKelompokBagian(pin, ['host'], v => { ada = v !== null; hostMuat = true; gambar(); }, galat));
    offs.push(pantauKelompokBagian(pin, ['judul'], v => { judul = v || ''; }, galat));
    offs.push(pantauKelompokBagian(pin, ['peserta', uid], v => { saya = v && v.nama ? { nama: v.nama } : null; sayaMuat = true; gambar(); }, galat));
    offs.push(pantauKelompokBagian(pin, ['hasil'], v => { hasil = v || null; hasilMuat = true; gambar(); }, galat));
  })();

  return { cleanup: () => { mati = true; offs.forEach(f => f()); } };
}
