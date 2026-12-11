// Layar pemandu untuk polling: PIN dan QR, hasil yang bergerak langsung, tutup/buka, dan unduh Excel.
import { svgQr } from '../lib/qr.js';
import { bukaQrLayar } from '../lib/qrLayar.js';
import { app, $, esc } from '../lib/dom.js';
import { state as login } from '../lib/session.js';
import { navigate } from '../router.js';
import { HURUF } from '../lib/quiz.js';
import { normalPoll, rekapPoll, ukuranKata, hasilKeSheet, JENIS_POLL, STATUS_POLL } from '../lib/polling.js';
import { pantauPollingGuru, ubahStatusPolling, hapusPolling, hapusKataPolling } from '../lib/pollStore.js';
import { sinkronWaktu } from '../lib/sesiStore.js';
import { pelapor } from '../lib/analitikStore.js';
import { unduh, namaBerkas } from '../lib/file.js';

const excel = () => import('../lib/excel.js');
const pinTampil = pin => `${pin.slice(0, 3)} ${pin.slice(3)}`;
const MAKS_KATA = 60;

const persen = (n, total) => (total ? Math.round((n / total) * 100) : 0);

export function halamanPollingHost({ pin }) {
  const lapor = pelapor('polling', pin);
  sinkronWaktu();
  let S = null, poll = null, mati = false, sibuk = false, dibangun = false, off = null;
  const panggung = isi => { app().innerHTML = `<div class="panggung">${isi}</div>`; };
  const pesan = (judul, isi) => panggung(`<div class="p-tengah"><h1>${esc(judul)}</h1><p>${esc(isi)}</p><a class="btn sun sm" href="/dasbor" data-link>← Kembali ke dasbor</a></div>`);
  const setTeks = (sel, t) => { const el = $(sel); if (el && el.textContent !== t) el.textContent = t; };
  panggung('<p class="p-tengah">Memuat polling…</p>');

  async function jalankan(fn, el) {
    if (sibuk) return;
    sibuk = true; if (el) el.disabled = true;
    try { await fn(); } catch (e) { setTeks('#er', 'Gagal: ' + (e.message || 'coba lagi.')); }
    sibuk = false; if (el) el.disabled = false;
  }

  function hasilHtml(r) {
    if (poll.jenis === 'pilihan') {
      const maks = Math.max(1, ...r.jumlah);
      return `<div class="hasil">${Object.values(poll.opsi).map((t, j) => `<div class="baris c${j}">
        <span class="huruf">${HURUF[j]}</span><span class="teks">${esc(t)}</span>
        <span class="batang"><i style="width:${(r.jumlah[j] / maks) * 100}%"></i></span><b class="jml">${r.jumlah[j]} · ${persen(r.jumlah[j], r.total)}%</b></div>`).join('')}</div>`;
    }
    if (poll.jenis === 'skala') {
      const maks = Math.max(1, ...r.jumlah);
      return `<div class="skala-rata" aria-label="Rata-rata"><b>${r.total ? String(r.rata).replace('.', ',') : '–'}</b><span> dari ${poll.skala.maks}</span></div>
        <div class="hasil">${r.jumlah.map((n, i) => `<div class="baris c${i % 6}">
          <span class="huruf">${i + 1}</span><span class="teks">${i === 0 ? esc(poll.skala.labelMin) : i === r.jumlah.length - 1 ? esc(poll.skala.labelMaks) : ''}</span>
          <span class="batang"><i style="width:${(n / maks) * 100}%"></i></span><b class="jml">${n}</b></div>`).join('')}</div>`;
    }
    if (!r.kata.length) return '<p class="p-tengah">Menunggu kata dari peserta…</p>';
    const atas = r.kata[0].n, tampil = r.kata.slice(0, MAKS_KATA);
    return `<div class="awan" role="list">${tampil.map((x, i) => `<button type="button" class="kata c${i % 6}" role="listitem" data-k="${esc(x.k)}" style="font-size:${ukuranKata(x.n, atas, 1.6, 4.6)}rem" title="${x.n} penjawab. Klik untuk menghapus kata ini">${esc(x.k)}${x.n > 1 ? `<sup>${x.n}</sup>` : ''}</button>`).join('')}</div>
      ${r.kata.length > MAKS_KATA ? `<p class="p-tengah kecil">+${r.kata.length - MAKS_KATA} kata lain (lihat di file Excel)</p>` : ''}`;
  }

  function bangun() {
    const url = `${location.origin}/join/${pin}`;
    panggung(`
      <div class="p-atas"><a class="link-terang" href="/dasbor" data-link>← Dasbor (polling tetap berjalan)</a><span class="sp"></span>
        <span class="badge-pill" id="status"></span><span id="jml" role="status"></span></div>
      <div class="lobi lobi-kecil">
        <div class="pin-box">
          <p>Buka <b>${esc(location.host)}</b>, pilih <i>Gabung permainan</i>, lalu masukkan PIN:</p>
          <div class="pin pin-kecil" aria-label="PIN ${esc(pin)}">${pinTampil(pin)}</div>
          <button class="btn sun sm perbesar" id="perbesar" type="button">Perbesar PIN dan QR (untuk proyektor)</button>
        </div>
        <div class="qr qr-kecil" role="img" aria-label="Kode QR untuk bergabung">${svgQr(url)}</div>
      </div>
      <h1 class="soal-t">${esc(poll.tanya)}</h1>
      <p class="p-tengah kecil">${esc(JENIS_POLL[poll.jenis].judul)}</p>
      <div id="hasil"></div>
      <p class="err-terang" id="er" role="alert"></p>
      <div class="p-aksi"><button class="btn sun" id="tutup" type="button"></button>
        <button class="btn ghost-terang" id="unduh" type="button">Unduh hasil (Excel)</button>
        <button class="link-terang" id="hapus" type="button">Hapus sesi</button></div>`);
    $('#perbesar').onclick = () => bukaQrLayar({ pin, url });
    $('#tutup').onclick = e => jalankan(() => ubahStatusPolling(pin, S.status === STATUS_POLL.BUKA ? STATUS_POLL.TUTUP : STATUS_POLL.BUKA), e.currentTarget);
    $('#unduh').onclick = e => jalankan(async () => {
      const x = await excel(), r = rekapPoll(poll, S.jawab);
      unduh(`${namaBerkas(poll.judul)}.xlsx`, await x.tulisExcelSheets(hasilKeSheet(poll, r)), x.TIPE_XLSX);
    }, e.currentTarget);
    $('#hapus').onclick = () => {
      if (confirm('Hapus sesi polling ini? Hasilnya hilang. Unduh dulu bila masih dibutuhkan.')) jalankan(async () => { await hapusPolling(pin, login.user.uid); navigate('/dasbor'); });
    };
    $('#hasil').onclick = e => {
      const b = e.target.closest('.kata'); if (!b) return;
      const k = b.dataset.k;
      if (confirm(`Hapus kata "${k}" dari hasil?`)) jalankan(() => hapusKataPolling(pin, k, S.jawab));
    };
    dibangun = true;
  }

  function segarkan() {
    const r = rekapPoll(poll, S.jawab), buka = S.status === STATUS_POLL.BUKA;
    setTeks('#jml', `${r.total} penjawab`);
    setTeks('#status', buka ? 'Dibuka' : 'Ditutup');
    setTeks('#tutup', buka ? 'Tutup polling' : 'Buka lagi');
    const h = hasilHtml(r), el = $('#hasil');
    if (el && el.dataset.isi !== h) { el.innerHTML = h; el.dataset.isi = h; }
  }

  off = pantauPollingGuru(pin, v => {
    if (mati) return;
    if (!v) { S = null; dibangun = false; return pesan('Polling tidak ditemukan', 'PIN ini tidak punya polling, atau sudah dihapus.'); }
    S = v; poll = normalPoll(v.poll);
    lapor.perbarui(Object.keys(v.jawab || {}).length);
    if (!dibangun) bangun();
    segarkan();
  }, () => { if (!mati) pesan('Tidak bisa membuka polling', 'Polling ini bukan milik akun Anda, atau koneksi bermasalah.'); });

  return { cleanup: () => { mati = true; if (off) off(); lapor.henti(); } };
}
