// Layar pemandu Tanya Jawab: PIN dan QR, daftar pertanyaan anonim yang terurut menurut suara,
// serta tindakan guru (tandai sudah dijawab, sembunyikan, hapus, tutup/buka pertanyaan, unduh Excel).
import { svgQr } from '../lib/qr.js';
import { bukaQrLayar } from '../lib/qrLayar.js';
import { app, $, esc } from '../lib/dom.js';
import { state as login } from '../lib/session.js';
import { navigate } from '../router.js';
import { daftarPertanyaan, kelompokkan, tanyaKeSheet, STATUS_TANYA, STATUS_PERTANYAAN } from '../lib/tanya.js';
import { pantauTanyaGuru, ubahStatusTanya, tandaiPertanyaan, hapusPertanyaan, hapusTanya } from '../lib/tanyaStore.js';
import { sinkronWaktu } from '../lib/sesiStore.js';
import { pelapor } from '../lib/analitikStore.js';
import { unduh, namaBerkas } from '../lib/file.js';

const excel = () => import('../lib/excel.js');
// Peserta yang terlihat aktif: penanya dan pemberi suara (peserta yang hanya membaca tidak terlihat dari data).
const pesertaAktif = v => {
  const u = new Set(Object.keys((v && v.q) || {}));
  for (const a of Object.values((v && v.suara) || {})) for (const sl of Object.values(a || {})) for (const p of Object.keys(sl || {})) u.add(p);
  return u.size;
};
const pinTampil = pin => `${pin.slice(0, 3)} ${pin.slice(3)}`;

export function halamanTanyaHost({ pin }) {
  const lapor = pelapor('tanya', pin);
  sinkronWaktu();
  let S = null, daftar = [], mati = false, sibuk = false, dibangun = false, off = null;
  const terbuka = { dijawab: false, sembunyi: false };     // bagian yang dibuka guru tetap terbuka saat data bergerak
  const panggung = isi => { app().innerHTML = `<div class="panggung">${isi}</div>`; };
  const pesan = (judul, isi) => panggung(`<div class="p-tengah"><h1>${esc(judul)}</h1><p>${esc(isi)}</p><a class="btn sun sm" href="/dasbor" data-link>← Kembali ke dasbor</a></div>`);
  const setTeks = (sel, t) => { const el = $(sel); if (el && el.textContent !== t) el.textContent = t; };
  panggung('<p class="p-tengah">Memuat tanya jawab…</p>');

  async function jalankan(fn, el) {
    if (sibuk) return;
    sibuk = true; if (el) el.disabled = true;
    try { await fn(); } catch (e) { setTeks('#er', 'Gagal: ' + (e.message || 'coba lagi.')); }
    sibuk = false; if (el) el.disabled = false;
  }

  const kartu = (p, { aksi }) => `<article class="tj-kartu ${p.s === STATUS_PERTANYAAN.DIJAWAB ? 'selesai' : ''}">
      <span class="tj-suara" aria-label="${p.suara} suara"><b>${p.suara}</b><small>suara</small></span>
      <div class="tj-isi"><p class="tj-teks">${esc(p.t)}</p>
        <div class="tj-aksi">${aksi}</div></div></article>`;
  const tombol = (a, p, label, kelas = '') => `<button type="button" class="tj-btn ${kelas}" data-a="${a}" data-au="${esc(p.au)}" data-slot="${esc(p.slot)}">${label}</button>`;

  function daftarHtml() {
    const k = kelompokkan(daftar);
    const baru = k.baru.length ? k.baru.map(p => kartu(p, { aksi: tombol('jawab', p, '✓ Sudah dijawab') + tombol('sembunyi', p, 'Sembunyikan') + tombol('hapus', p, 'Hapus', 'bahaya') })).join('')
      : `<p class="p-tengah">${daftar.length ? 'Semua pertanyaan sudah dijawab. 🎉' : 'Belum ada pertanyaan. Minta peserta memindai kode QR atau memasukkan PIN, lalu bertanya tanpa nama.'}</p>`;
    const lipat = (kunci, judul, isi, n) => (n ? `<details class="tj-lipat" data-k="${kunci}" ${terbuka[kunci] ? 'open' : ''}><summary>${judul} (${n})</summary>${isi}</details>` : '');
    return `<h2 class="tj-judul">Menunggu dijawab (${k.baru.length})</h2><div class="tj-daftar">${baru}</div>
      ${lipat('dijawab', 'Sudah dijawab', k.dijawab.map(p => kartu(p, { aksi: tombol('baru', p, 'Kembalikan ke daftar') + tombol('hapus', p, 'Hapus', 'bahaya') })).join(''), k.dijawab.length)}
      ${lipat('sembunyi', 'Disembunyikan dari peserta', k.sembunyi.map(p => kartu(p, { aksi: tombol('baru', p, 'Tampilkan lagi') + tombol('hapus', p, 'Hapus', 'bahaya') })).join(''), k.sembunyi.length)}`;
  }

  function bangun() {
    const url = `${location.origin}/join/${pin}`;
    panggung(`
      <div class="p-atas"><a class="link-terang" href="/dasbor" data-link>← Dasbor (tanya jawab tetap berjalan)</a><span class="sp"></span>
        <span class="badge-pill" id="status"></span><span id="jml" role="status"></span></div>
      <div class="lobi lobi-kecil">
        <div class="pin-box">
          <p>Buka <b>${esc(location.host)}</b>, pilih <i>Gabung permainan</i>, lalu masukkan PIN:</p>
          <div class="pin pin-kecil" aria-label="PIN ${esc(pin)}">${pinTampil(pin)}</div>
          <button class="btn sun sm perbesar" id="perbesar" type="button">Perbesar PIN dan QR (untuk proyektor)</button>
        </div>
        <div class="qr qr-kecil" role="img" aria-label="Kode QR untuk bergabung">${svgQr(url)}</div>
      </div>
      <h1 class="soal-t" id="judul"></h1>
      <p class="p-tengah kecil">Pertanyaan anonim. Nama peserta tidak pernah terlihat, dan peserta bisa memberi suara pada pertanyaan teman.</p>
      <div id="daftar"></div>
      <p class="err-terang" id="er" role="alert"></p>
      <div class="p-aksi"><button class="btn sun" id="tutup" type="button"></button>
        <button class="btn ghost-terang" id="unduh" type="button">Unduh daftar (Excel)</button>
        <button class="link-terang" id="hapus" type="button">Hapus sesi</button></div>`);
    $('#perbesar').onclick = () => bukaQrLayar({ pin, url });
    $('#tutup').onclick = e => jalankan(() => ubahStatusTanya(pin, S.status === STATUS_TANYA.BUKA ? STATUS_TANYA.TUTUP : STATUS_TANYA.BUKA), e.currentTarget);
    $('#unduh').onclick = e => jalankan(async () => {
      const x = await excel();
      unduh(`${namaBerkas(S.judul)}.xlsx`, await x.tulisExcelSheets(tanyaKeSheet(S.judul, daftar)), x.TIPE_XLSX);
    }, e.currentTarget);
    $('#hapus').onclick = () => {
      if (confirm('Hapus sesi tanya jawab ini? Semua pertanyaan hilang. Unduh dulu bila masih dibutuhkan.')) jalankan(async () => { await hapusTanya(pin, login.user.uid); navigate('/dasbor'); });
    };
    $('#daftar').addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.k) terbuka[d.dataset.k] = d.open; }, true);
    $('#daftar').onclick = e => {
      const b = e.target.closest('.tj-btn'); if (!b) return;
      const { a, au, slot } = b.dataset;
      if (a === 'hapus') { if (!confirm('Hapus pertanyaan ini?')) return; jalankan(() => hapusPertanyaan(pin, au, slot)); }
      else jalankan(() => tandaiPertanyaan(pin, au, slot, a === 'jawab' ? STATUS_PERTANYAAN.DIJAWAB : a === 'sembunyi' ? STATUS_PERTANYAAN.SEMBUNYI : STATUS_PERTANYAAN.BARU));
    };
    dibangun = true;
  }

  function segarkan() {
    const buka = S.status === STATUS_TANYA.BUKA;
    setTeks('#judul', S.judul);
    setTeks('#jml', `${daftar.length} pertanyaan`);
    setTeks('#status', buka ? 'Menerima pertanyaan' : 'Ditutup');
    setTeks('#tutup', buka ? 'Tutup pertanyaan' : 'Buka lagi');
    const h = daftarHtml(), el = $('#daftar');
    if (el && el.dataset.isi !== h) { el.innerHTML = h; el.dataset.isi = h; }
  }

  off = pantauTanyaGuru(pin, v => {
    if (mati) return;
    if (!v) { S = null; dibangun = false; return pesan('Tanya jawab tidak ditemukan', 'PIN ini tidak punya sesi tanya jawab, atau sudah dihapus.'); }
    S = v; daftar = daftarPertanyaan(v.q, v.suara, null);
    lapor.perbarui(pesertaAktif(v));
    if (!dibangun) bangun();
    segarkan();
  }, () => { if (!mati) pesan('Tidak bisa membuka tanya jawab', 'Sesi ini bukan milik akun Anda, atau koneksi bermasalah.'); });

  return { cleanup: () => { mati = true; if (off) off(); lapor.henti(); } };
}
