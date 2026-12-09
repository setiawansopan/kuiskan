// Riwayat sesi: daftar sesi yang sudah selesai, hasilnya, dan unduhan Excel.
import { $, esc } from '../lib/dom.js';
import { navigate } from '../router.js';
import { simpanRoda } from '../lib/rodaStore.js';
import { state } from '../lib/session.js';
import { kerangka } from './dasbor.js';
import { pantauRiwayat, muatRincian, hapusRiwayat } from '../lib/sesiStore.js';
import { hasilKeSheet } from '../lib/sesi.js';
import { unduh, namaBerkas } from '../lib/file.js';

const excel = () => import('../lib/excel.js');
const tanggal = ms => new Date(ms).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

export function halamanRiwayat() {
  const uid = state.user.uid;
  kerangka('riwayat', '<h1>Riwayat sesi</h1><p class="muted">Memuat…</p>');
  let daftar = null, pesan = '', detail = null;

  function rincianHtml(meta, rinci) {
    const peserta = Object.values(rinci.peserta || {}).sort((a, b) => b.skor - a.skor || a.nama.localeCompare(b.nama, 'id'));
    const k = rinci.kesimpulan;
    return `<div class="item" id="detail"><h3>${esc(meta.judul)} <span class="muted">· PIN ${esc(meta.pin)}</span></h3>
      ${k ? `<p><b>${k.status === 'none' ? esc(`${k.judul}. ${k.kalimat}`) : esc(`${k.instansi} ${k.judul} ${k.kalimat}`.trim())}</b>${k.persen === undefined ? '' : ` <span class="muted">(${k.persen}% positif dari ${k.responden} ${esc(k.satuan || 'responden')})</span>`}</p>` : ''}
      ${peserta.length ? `<table><thead><tr><th>#</th><th>Nama</th>${meta.mode === 'kompetisi' ? '<th>Skor</th><th>Benar</th>' : ''}</tr></thead><tbody>
        ${peserta.map((p, i) => `<tr><td>${meta.mode === 'kompetisi' ? 1 + peserta.filter(x => x.skor > p.skor).length : i + 1}</td><td>${esc(p.nama)}</td>${meta.mode === 'kompetisi' ? `<td>${p.skor}</td><td>${p.benar || 0}</td>` : ''}</tr>`).join('')}</tbody></table>` : '<p class="muted">Tidak ada peserta.</p>'}
      ${(rinci.tidakIkut && Object.keys(rinci.tidakIkut).length) ? `<p class="muted"><b>Tidak ikut (${Object.keys(rinci.tidakIkut).length}):</b> ${esc(Object.values(rinci.tidakIkut).join(', '))}</p>` : ''}
      <p><button class="btn ghost sm" id="rodaRiwayat" type="button" ${peserta.length ? '' : 'disabled'}>Buat daftar Roda Putar dari peserta</button>
        <button class="link" id="tutupDetail" type="button">Tutup rincian</button></p></div>`;
  }

  function draw() {
    const baris = (daftar || []).map(m => `<tr>
      <td>${esc(tanggal(m.selesai))}</td><td>${esc(m.judul)}</td>
      <td><span class="badge-pill">${m.mode === 'kompetisi' ? 'Kompetisi' : 'Survei'}</span></td>
      <td>${m.jumlahPeserta}</td><td>${m.jumlahSoal}</td>
      <td><div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn ghost sm" data-a="lihat" data-pin="${esc(m.pin)}">Lihat</button>
        <button class="btn ghost sm" data-a="xlsx" data-pin="${esc(m.pin)}">Unduh Excel</button>
        <button class="btn ghost sm" data-a="hapus" data-pin="${esc(m.pin)}">Hapus</button></div></td></tr>`).join('');
    $('#isi').innerHTML = `<h1>Riwayat sesi</h1>
      <p class="muted">Hasil setiap sesi yang diselesaikan tersimpan di sini.</p>
      <p class="err" role="alert">${esc(pesan)}</p><div id="slotDetail">${detail ? rincianHtml(detail.meta, detail.rinci) : ''}</div>
      ${daftar === null ? '<p class="muted">Memuat…</p>' : !daftar.length ? '<div class="empty"><h3>Belum ada riwayat</h3><p>Mainkan kuis dari dasbor. Setelah sesi selesai, hasilnya muncul di sini.</p></div>'
        : `<table><thead><tr><th>Selesai</th><th>Kuis</th><th>Mode</th><th>Peserta</th><th>Soal</th><th></th></tr></thead><tbody>${baris}</tbody></table>`}`;
    const t = $('#tutupDetail'); if (t) t.onclick = () => { detail = null; draw(); };
    const rr = $('#rodaRiwayat');
    if (rr) rr.onclick = async () => {
      rr.disabled = true;
      try {
        const nama = Object.values(detail.rinci.peserta || {}).map(p => p.nama);
        const id = await simpanRoda(uid, null, { judul: `Peserta ${detail.meta.judul}`.slice(0, 100), nama });
        navigate(`/roda/${id}`);
      } catch (e) { pesan = 'Gagal: ' + (e.message || 'coba lagi.'); draw(); }
    };
    document.querySelectorAll('button[data-a]').forEach(b => {
      b.onclick = async () => {
        const pin = b.dataset.pin, meta = daftar.find(x => x.pin === pin);
        pesan = '';
        try {
          if (b.dataset.a === 'hapus') {
            if (!confirm(`Hapus riwayat "${meta.judul}"? Tindakan ini tidak bisa dibatalkan.`)) return;
            await hapusRiwayat(uid, pin); if (detail && detail.meta.pin === pin) detail = null;
          } else {
            const rinci = await muatRincian(uid, pin);
            if (!rinci) throw new Error('Rincian tidak ditemukan.');
            if (b.dataset.a === 'lihat') { detail = { meta, rinci }; draw(); window.scrollTo(0, 0); }
            else {
              const x = await excel();
              unduh(`hasil-${namaBerkas(meta.judul)}-${pin}.xlsx`, await x.tulisExcelSheets(hasilKeSheet(meta, rinci)), x.TIPE_XLSX);
            }
          }
        } catch (e) { pesan = 'Gagal: ' + (e.message || 'coba lagi.'); draw(); }
      };
    });
  }
  draw();
  const off = pantauRiwayat(uid, l => { daftar = l; draw(); }, () => { daftar = []; pesan = 'Gagal: tidak bisa membaca riwayat.'; draw(); });
  return { cleanup: off };
}
