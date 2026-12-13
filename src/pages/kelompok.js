// Bagi Kelompok untuk guru: (1) ketik atau tempel nama di halaman ini, atau (2) peserta masuk sendiri lewat PIN/QR
// lalu guru membagi, dan hasilnya tampil juga di HP tiap peserta.
import { app, $, esc } from '../lib/dom.js';
import { state as login } from '../lib/session.js';
import { navigate } from '../router.js';
import { svgQr } from '../lib/qr.js';
import { bukaQrLayar } from '../lib/qrLayar.js';
import { sinkronWaktu } from '../lib/sesiStore.js';
import { pelapor, catatAlat } from '../lib/analitikStore.js';
import { kerangka, awalDasbor } from './dasbor.js';
import { pantauRoda, muatRoda } from '../lib/rodaStore.js';
import { parseNama, BATAS_RODA } from '../lib/roda.js';
import { bagiKelompok, teksKelompok } from '../lib/kelompok.js';
import { daftarPeserta, hasilKelompok, bacaHasil, belumDapat } from '../lib/kelompokLive.js';
import { pantauKelompokGuru, simpanHasil, keluarkanDariKelompok, tutupKelompok } from '../lib/kelompokStore.js';
import { simpanKelompokBaru, muatKelompokSimpan, ubahJudulKelompok, hapusKelompokSimpan } from '../lib/kelompokSimpanStore.js';
import { cariNama, jumlahNama } from '../lib/kelompokSimpan.js';

const pinTampil = pin => `${pin.slice(0, 3)} ${pin.slice(3)}`;

/* ---------- bagian bersama: pengaturan dan tampilan hasil ---------- */
const aturHtml = () => `<div class="kel-atur">
    <label>Bagi berdasarkan<select id="kelMode"><option value="jumlah">Jumlah kelompok</option><option value="anggota">Anggota per kelompok</option></select></label>
    <label>Banyaknya<input id="kelNilai" type="number" min="1" step="1" inputmode="numeric"></label>
    <label>Nama kelompok<select id="kelTema"><option value="angka">Angka (Kelompok 1, 2, 3…)</option><option value="hewan">Hewan (Elang, Harimau…)</option></select></label>
    <button class="btn sun sm" id="kelBagi" type="button">Bagi kelompok</button>
  </div>`;
const ambilAtur = () => ({ mode: $('#kelMode').value, nilai: Number($('#kelNilai').value), tema: $('#kelTema').value });
// `kata` (opsional): nama yang mengandung kata itu disorot, dan kartunya diberi tanda (untuk pencarian di kelompok tersimpan).
const hasilHtml = (kelompok, kata = '') => kelompok.map((g, i) => {
  const kena = kata ? new Set(cariNama([{ nama: g.nama, anggota: g.anggota.map(x => x.nama) }], kata).map(h => h.nama)) : new Set();
  return `<article class="kel-kartu c${i % 6}${kena.size ? ' kel-kena' : ''}"><h3>${esc(g.nama)} <small>${g.anggota.length} orang</small></h3>
  <ul>${g.anggota.map(x => `<li${kena.has(x.nama) ? ' class="kel-sorot"' : ''}>${esc(x.nama)}</li>`).join('')}</ul></article>`;
}).join('');
// Kotak "Simpan kelompok ini": hasil pembagian disimpan di akun guru supaya bisa dibuka lagi di pertemuan berikutnya.
const simpanHtml = () => `<div class="item kel-simpan" id="kelSimpanBox" hidden>
    <label for="kelSimpanJudul">Simpan kelompok ini untuk pertemuan berikutnya</label>
    <div class="kel-simpan-baris"><input id="kelSimpanJudul" maxlength="100" autocomplete="off" placeholder="mis. Proyek IPA Kelas 7A">
      <button class="btn sun sm" id="kelSimpan" type="button">Simpan kelompok</button></div>
    <p class="muted" id="kelSimpanInfo" role="status"></p></div>`;
function pasangSimpan(uid, ambil) {
  const info = $('#kelSimpanInfo');
  $('#kelSimpan').onclick = async e => {
    const b = e.currentTarget, k = ambil();
    if (!k.length) return;
    b.disabled = true; info.textContent = '';
    try { await simpanKelompokBaru(uid, $('#kelSimpanJudul').value, k); info.textContent = 'Tersimpan ✓ Buka lagi lewat tab Kelompok di dasbor.'; }
    catch (x) { info.textContent = 'Gagal menyimpan. Coba lagi.'; }
    b.disabled = false;
  };
  $('#kelSimpanJudul').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#kelSimpan').click(); } };
  return { tampil: ada => { $('#kelSimpanBox').hidden = !ada; }, reset: () => { info.textContent = ''; } };
}
const nilaiAwal = n => String(Math.min(Math.max(n, 1), Math.max(2, Math.round(n / 4))));
const tekskan = (kelompok, judul) => teksKelompok(kelompok.map(g => ({ nama: g.nama, anggota: g.anggota.map(a => a.nama) })), judul);
async function salinKe(tombol, teks) {
  try { await navigator.clipboard.writeText(teks); tombol.textContent = 'Tersalin ✓'; } catch (e) { tombol.textContent = 'Gagal menyalin'; }
}
// Memeriksa isian lalu mengembalikan pesan galat, atau '' bila sah.
function periksaAtur(a, n) {
  if (n < 2) return 'Perlu minimal dua nama.';
  if (!Number.isInteger(a.nilai) || a.nilai < 1) return 'Isi angka bulat minimal 1.';
  if (a.mode === 'jumlah' && a.nilai > n) return `Hanya ada ${n} nama, jadi kelompok paling banyak ${n}.`;
  return '';
}

/* ---------- 1) ketik nama: /kelompok ---------- */
const KUNCI_NAMA = 'kuiskan-kelompok-nama';
export function halamanKelompokKetik() {
  const uid = login.user.uid;
  let kelompok = [], mati = false, offRoda = null, tersimpan = '';
  try { tersimpan = localStorage.getItem(KUNCI_NAMA) || ''; } catch (e) { /* abaikan */ }

  kerangka('dasbor', `
    <p><a href="/dasbor" data-link>← Dasbor</a></p>
    <h1>Bagi kelompok</h1>
    <p class="muted">Ketik atau tempel nama (satu per baris), lalu bagi menjadi kelompok acak. Hasilnya besar dan jelas di proyektor.</p>
    <div class="item kel-ketik">
      <label for="kelDaftar">Isi dari daftar tersimpan (Roda Putar)</label>
      <select id="kelDaftar"><option value="">— pilih daftar —</option></select>
      <label for="kelNama">Nama-nama (satu per baris)</label>
      <textarea id="kelNama" rows="8" spellcheck="false" placeholder="Andi&#10;Budi&#10;Citra&#10;…">${esc(tersimpan)}</textarea>
      <p class="muted" id="kelHitung" role="status"></p>
      ${aturHtml()}
      <p class="err" id="kelEr" role="alert"></p>
    </div>
    <div class="kel-grid" id="kelHasil" aria-live="polite"></div>
    <p class="kel-aksi"><button class="btn ghost sm" id="kelSalin" type="button" hidden>Salin sebagai teks</button></p>
    ${simpanHtml()}`);
  const simpan = pasangSimpan(uid, () => kelompok);

  const daftarNama = () => parseNama($('#kelNama').value).nama;
  const hitung = () => {
    const h = parseNama($('#kelNama').value);
    $('#kelHitung').textContent = `${h.nama.length} nama${h.kelebihan ? ` (maksimal ${BATAS_RODA.jumlah}; ${h.kelebihan} nama terakhir tidak ikut)` : ''}.`;
    try { localStorage.setItem(KUNCI_NAMA, $('#kelNama').value); } catch (e) { /* abaikan */ }
  };
  function gambar() {
    $('#kelHasil').innerHTML = hasilHtml(kelompok);
    $('#kelSalin').hidden = !kelompok.length; $('#kelSalin').textContent = 'Salin sebagai teks';
    simpan.tampil(kelompok.length > 0); simpan.reset();
    $('#kelBagi').textContent = kelompok.length ? 'Acak ulang' : 'Bagi kelompok';
  }
  function bagi() {
    const n = daftarNama().length, a = ambilAtur(), er = periksaAtur(a, n);
    $('#kelEr').textContent = er;
    if (er) return;
    kelompok = bagiKelompok(daftarNama().map(nama => ({ nama })), a);
    catatAlat('kelompok');
    gambar();
  }
  $('#kelNama').oninput = () => { hitung(); if (kelompok.length) { kelompok = []; gambar(); } };
  $('#kelNilai').value = '2';
  $('#kelBagi').onclick = bagi;
  $('#kelMode').onchange = () => { kelompok = []; gambar(); $('#kelEr').textContent = ''; };
  $('#kelNilai').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); bagi(); } };
  $('#kelSalin').onclick = e => salinKe(e.currentTarget, tekskan(kelompok, ''));
  $('#kelDaftar').onchange = async e => {
    const id = e.target.value; if (!id) return;
    try {
      const r = await muatRoda(uid, id);
      if (mati || !r) return;
      $('#kelNama').value = r.nama.join('\n'); hitung(); kelompok = []; gambar();
      $('#kelNilai').value = nilaiAwal(r.nama.length);
    } catch (x) { $('#kelEr').textContent = 'Gagal memuat daftar. Coba lagi.'; }
  };
  offRoda = pantauRoda(uid, l => {
    const dd = $('#kelDaftar'); if (!dd) return;
    const dipilih = dd.value;
    dd.innerHTML = '<option value="">— pilih daftar —</option>' + l.map(r => `<option value="${esc(r.id)}">${esc(r.judul)} (${r.jumlah} nama)</option>`).join('');
    dd.value = l.some(r => r.id === dipilih) ? dipilih : '';
  }, () => {});
  hitung();
  return { cleanup: () => { mati = true; if (offRoda) offRoda(); } };
}

/* ---------- 2) peserta masuk sendiri: /kelompok/:pin ---------- */
export function halamanKelompokHost({ pin }) {
  sinkronWaktu();
  const lapor = pelapor('kelompok', pin);
  let S = null, mati = false, sibuk = false, dibangun = false, off = null, nilaiDiisi = false, simpan = null, noTampil = -1;
  const panggung = isi => { app().innerHTML = `<div class="panggung">${isi}</div>`; };
  const pesan = (judul, isi) => panggung(`<div class="p-tengah"><h1>${esc(judul)}</h1><p>${esc(isi)}</p><a class="btn sun sm" href="/dasbor" data-link>← Kembali ke dasbor</a></div>`);
  const setTeks = (sel, t) => { const el = $(sel); if (el && el.textContent !== t) el.textContent = t; };
  panggung('<p class="p-tengah">Memuat…</p>');

  const peserta = () => daftarPeserta(S && S.peserta);
  async function jalankan(fn, el) {
    if (sibuk) return;
    sibuk = true; if (el) el.disabled = true;
    try { await fn(); } catch (e) { setTeks('#er', 'Gagal: ' + (e.message || 'coba lagi.')); }
    sibuk = false; if (el) el.disabled = false;
  }

  function bangun() {
    const url = `${location.origin}/join/${pin}`;
    panggung(`
      <div class="p-atas"><a class="link-terang" href="/dasbor" data-link>← Dasbor (sesi tetap berjalan)</a><span class="sp"></span><span id="jml" role="status"></span></div>
      <div class="lobi lobi-kecil">
        <div class="pin-box">
          <p>Buka <b>${esc(location.host)}</b>, pilih <i>Gabung permainan</i>, lalu masukkan PIN:</p>
          <div class="pin pin-kecil" aria-label="PIN ${esc(pin)}">${pinTampil(pin)}</div>
          <button class="btn sun sm perbesar" id="perbesar" type="button">Perbesar PIN dan QR (untuk proyektor)</button>
        </div>
        <div class="qr qr-kecil" role="img" aria-label="Kode QR untuk bergabung">${svgQr(url)}</div>
      </div>
      <h1 class="soal-t" id="judul"></h1>
      <div class="kel-host-atur item">${aturHtml()}<p class="muted" id="kelInfo" role="status"></p></div>
      <div class="item kel-peserta"><h3>Peserta yang sudah masuk</h3><div class="chip-daftar rata" id="chip"></div></div>
      <p class="err-terang" id="er" role="alert"></p>
      <div class="kel-grid" id="kelHasil" aria-live="polite"></div>
      ${simpanHtml()}
      <div class="p-aksi"><button class="btn ghost-terang" id="kelSalin" type="button" hidden>Salin sebagai teks</button>
        <button class="link-terang" id="tutup" type="button">Tutup sesi</button></div>`);
    $('#perbesar').onclick = () => bukaQrLayar({ pin, url });
    simpan = pasangSimpan(login.user.uid, () => bacaHasil(S.hasil).kelompok);
    if (S.judul && S.judul !== 'Bagi Kelompok') $('#kelSimpanJudul').value = S.judul;
    $('#kelBagi').onclick = e => jalankan(async () => {
      const p = peserta(), a = ambilAtur(), er = periksaAtur(a, p.length);
      if (er) { setTeks('#er', er); return; }
      setTeks('#er', '');
      const no = (S.hasil && typeof S.hasil.no === 'number' ? S.hasil.no : 0) + 1;
      await simpanHasil(pin, hasilKelompok(bagiKelompok(p, a), no));
    }, e.currentTarget);
    $('#kelMode').onchange = () => { $('#kelNilai').value = $('#kelMode').value === 'anggota' ? '4' : nilaiAwal(peserta().length); };
    $('#kelNilai').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#kelBagi').click(); } };
    $('#kelSalin').onclick = e => salinKe(e.currentTarget, tekskan(bacaHasil(S.hasil).kelompok, S.judul));
    $('#chip').onclick = e => {
      const b = e.target.closest('.chip-x'); if (!b) return;
      jalankan(() => keluarkanDariKelompok(pin, b.dataset.uid));
    };
    $('#tutup').onclick = () => {
      if (confirm('Tutup sesi ini? Peserta tidak lagi melihat kelompoknya.')) jalankan(async () => { await tutupKelompok(pin, login.user.uid); navigate('/dasbor'); });
    };
    dibangun = true;
  }

  function perbarui() {
    const p = peserta(), h = bacaHasil(S.hasil);
    setTeks('#judul', S.judul || 'Bagi Kelompok');
    setTeks('#jml', `${p.length} peserta`);
    const chip = p.map(x => `<span class="chip">${esc(x.nama)}<button type="button" class="chip-x" data-uid="${esc(x.uid)}" aria-label="Keluarkan ${esc(x.nama)}">×</button></span>`).join('')
      || '<span class="muted">Belum ada yang masuk. Minta peserta memindai kode QR atau memasukkan PIN.</span>';
    if ($('#chip').dataset.isi !== chip) { $('#chip').innerHTML = chip; $('#chip').dataset.isi = chip; }
    if (!nilaiDiisi && p.length >= 2) { $('#kelNilai').value = nilaiAwal(p.length); nilaiDiisi = true; } else if (!nilaiDiisi) $('#kelNilai').value = '2';
    const hasil = hasilHtml(h.kelompok);
    if ($('#kelHasil').dataset.isi !== hasil) { $('#kelHasil').innerHTML = hasil; $('#kelHasil').dataset.isi = hasil; }
    $('#kelSalin').hidden = !h.kelompok.length;
    simpan.tampil(h.kelompok.length > 0);
    if (h.no !== noTampil) { noTampil = h.no; simpan.reset(); }   // pembagian baru: tawarkan simpan lagi
    setTeks('#kelBagi', h.kelompok.length ? 'Acak ulang' : 'Bagi kelompok');
    const belum = h.kelompok.length ? belumDapat(p, S.hasil).length : 0;
    setTeks('#kelInfo', belum ? `${belum} peserta belum masuk kelompok (masuk setelah dibagi). Tekan Acak ulang untuk menyertakan mereka.` : h.kelompok.length ? 'Kelompok juga tampil di HP tiap peserta.' : '');
  }

  off = pantauKelompokGuru(pin, v => {
    if (mati) return;
    if (!v || v.host !== login.user.uid) { dibangun = false; return pesan('Sesi tidak ditemukan', 'PIN ini sudah ditutup atau bukan milik akun ini.'); }
    S = v;
    lapor.perbarui(Object.keys(v.peserta || {}).length);
    if (!dibangun) bangun();
    perbarui();
  }, () => { if (!mati) pesan('Tidak bisa terhubung', 'Periksa koneksi internet, lalu muat ulang halaman.'); });

  return { cleanup: () => { mati = true; if (off) off(); lapor.henti(); } };
}

/* ---------- 3) kelompok tersimpan: /kelompok-tersimpan/:id ---------- */
export function halamanKelompokTersimpan({ id }) {
  const uid = login.user.uid;
  let D = null, mati = false;
  const kePertemuan = () => { awalDasbor.tab = 'kelompok'; navigate('/dasbor'); };
  kerangka('dasbor', `<p><button class="link" id="ksKembali" type="button">← Dasbor</button></p><div id="ksIsi"><p class="muted">Memuat…</p></div>`);
  $('#ksKembali').onclick = kePertemuan;
  const kelompokObj = () => D.kelompok.map(g => ({ nama: g.nama, anggota: g.anggota.map(nama => ({ nama })) }));

  function tampil() {
    $('#ksIsi').innerHTML = `<h1 id="ksJudul"></h1>
      <p class="muted">${D.kelompok.length} kelompok, ${jumlahNama(D.kelompok)} nama. Dipakai lagi di pertemuan berikutnya, atau untuk mengingatkan siswa yang lupa kelompoknya.</p>
      <div class="item kel-cari"><label for="ksCari">Cari nama siswa</label>
        <input id="ksCari" type="search" autocomplete="off" placeholder="ketik nama, mis. Andi">
        <p class="muted" id="ksHasilCari" role="status"></p></div>
      <div class="kel-grid" id="ksGrid"></div>
      <p class="kel-aksi ks-aksi"><button class="btn ghost sm" id="ksSalin" type="button">Salin sebagai teks</button>
        <button class="btn ghost sm" id="ksUbah" type="button">Ubah judul</button>
        <button class="btn ghost sm bahaya" id="ksHapus" type="button">Hapus</button></p>
      <p class="err" id="ksEr" role="alert"></p>`;
    $('#ksJudul').textContent = D.judul;
    gambar();
    $('#ksCari').oninput = gambar;
    $('#ksSalin').onclick = e => salinKe(e.currentTarget, tekskan(kelompokObj(), D.judul));
    $('#ksUbah').onclick = async () => {
      const baru = prompt('Judul kelompok:', D.judul);
      if (baru === null) return;
      try { await ubahJudulKelompok(uid, id, baru); D = await muatKelompokSimpan(uid, id); if (!mati && D) $('#ksJudul').textContent = D.judul; }
      catch (x) { $('#ksEr').textContent = 'Gagal mengubah judul. Coba lagi.'; }
    };
    $('#ksHapus').onclick = async () => {
      if (!confirm(`Hapus kelompok "${D.judul}"? Tindakan ini tidak bisa dibatalkan.`)) return;
      try { await hapusKelompokSimpan(uid, id); if (!mati) kePertemuan(); }
      catch (x) { $('#ksEr').textContent = 'Gagal menghapus. Coba lagi.'; }
    };
  }
  function gambar() {
    const kata = $('#ksCari') ? $('#ksCari').value : '';
    $('#ksGrid').innerHTML = hasilHtml(kelompokObj(), kata);
    const ada = cariNama(D.kelompok, kata);
    $('#ksHasilCari').textContent = !kata.trim() ? '' : ada.length ? ada.map(h => `${h.nama}: ${h.kelompok}`).join(' · ') : 'Nama itu tidak ada di kelompok ini.';
    const pertama = $('#ksGrid .kel-kena'); if (pertama && pertama.scrollIntoView) pertama.scrollIntoView({ block: 'nearest' });
  }

  muatKelompokSimpan(uid, id).then(d => {
    if (mati) return;
    if (!d) { $('#ksIsi').innerHTML = '<h1>Kelompok tidak ditemukan</h1><p class="muted">Mungkin sudah dihapus.</p>'; return; }
    D = d; tampil();
  }).catch(() => { if (!mati) $('#ksIsi').innerHTML = '<p class="err" role="alert">Gagal memuat kelompok. Muat ulang halaman.</p>'; });
  return { cleanup: () => { mati = true; } };
}
