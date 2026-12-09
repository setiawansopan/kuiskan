// Editor polling: judul, jenis, pertanyaan, pilihan atau skala. Bisa langsung dimainkan setelah disimpan.
import { $, esc } from '../lib/dom.js';
import { state } from '../lib/session.js';
import { navigate, setPenjaga } from '../router.js';
import { kerangka } from './dasbor.js';
import { muatPoll, simpanPoll, buatPolling } from '../lib/pollStore.js';
import { normalPoll, periksaPoll, JENIS_POLL, BATAS } from '../lib/polling.js';
import { HURUF } from '../lib/quiz.js';

export async function halamanPollingEditor({ id }) {
  const uid = state.user.uid;
  kerangka('dasbor', '<p class="muted">Memuat polling…</p>');
  let p;
  try { p = await muatPoll(uid, id); } catch (e) { p = null; }
  if (!p) { $('#isi').innerHTML = '<h1>Polling tidak ditemukan</h1><a class="btn ghost sm" href="/dasbor" data-link>← Kembali ke dasbor</a>'; return; }
  const dibuat = p.createdAt;
  p = normalPoll(p, true);
  if (p.jenis === 'pilihan') while (p.opsi.length < BATAS.opsiMin) p.opsi.push('');
  let kotor = false, simpan = false;
  const tandai = () => { kotor = true; const s = $('#status'); if (s) s.textContent = 'Ada perubahan yang belum disimpan'; };
  const onUnload = e => { if (kotor) { e.preventDefault(); e.returnValue = ''; } };
  window.addEventListener('beforeunload', onUnload);
  setPenjaga(() => !kotor || confirm('Ada perubahan yang belum disimpan. Tinggalkan halaman ini?'));

  function bagianJenis() {
    if (p.jenis === 'pilihan') {
      return `<fieldset class="opsi-form"><legend>Pilihan (${BATAS.opsiMin}–${BATAS.opsiMaks})</legend>
        ${p.opsi.map((o, i) => `<div class="orow c${i}"><span class="badge">${HURUF[i]}</span>
          <input data-f="o" data-i="${i}" maxlength="${BATAS.opsi}" value="${esc(o)}" aria-label="Pilihan ${HURUF[i]}" placeholder="Teks pilihan ${HURUF[i]}">
          <button class="btn ghost sm" type="button" data-act="hapus" data-i="${i}" ${p.opsi.length <= BATAS.opsiMin ? 'disabled' : ''} aria-label="Hapus pilihan ${HURUF[i]}">Hapus</button></div>`).join('')}
        <button class="btn ghost sm" type="button" id="tambah" ${p.opsi.length >= BATAS.opsiMaks ? 'disabled' : ''} style="margin-top:10px">+ Tambah pilihan</button></fieldset>`;
    }
    if (p.jenis === 'skala') {
      return `<div class="row3"><div><label for="maks">Nilai tertinggi</label><select id="maks" data-f="maks">
          ${Array.from({ length: BATAS.skalaMaks - BATAS.skalaMin + 1 }, (_, i) => i + BATAS.skalaMin).map(n => `<option value="${n}" ${n === p.skala.maks ? 'selected' : ''}>1 sampai ${n}</option>`).join('')}</select></div>
        <div><label for="lmin">Arti nilai 1</label><input id="lmin" data-f="labelMin" maxlength="${BATAS.labelSkala}" value="${esc(p.skala.labelMin)}" placeholder="mis. Sangat tidak setuju"></div>
        <div><label for="lmaks">Arti nilai tertinggi</label><input id="lmaks" data-f="labelMaks" maxlength="${BATAS.labelSkala}" value="${esc(p.skala.labelMaks)}" placeholder="mis. Sangat setuju"></div></div>`;
    }
    return `<p class="muted">Peserta menulis ${BATAS.kataPerPeserta} kata atau kurang. Kata yang sama dihitung satu per peserta; huruf besar-kecil diabaikan.</p>`;
  }

  function draw() {
    $('#isi').innerHTML = `
      <div class="edbar"><a class="btn ghost sm" href="/dasbor" data-link>← Dasbor</a><span class="sp"></span>
        <span class="muted" id="status" role="status" aria-live="polite">${kotor ? 'Ada perubahan yang belum disimpan' : ''}</span>
        <button class="btn sm" id="sv" type="button">Simpan</button>
        <button class="btn sun sm" id="main" type="button">Simpan dan mainkan</button></div>
      <p class="err" id="er" role="alert"></p>
      <label for="jd">Judul polling (hanya Anda yang melihat)</label>
      <input id="jd" data-f="judul" maxlength="${BATAS.judul}" value="${esc(p.judul)}">
      <label for="jenis">Jenis</label>
      <select id="jenis" data-f="jenis">${Object.entries(JENIS_POLL).map(([v, j]) => `<option value="${v}" ${v === p.jenis ? 'selected' : ''}>${esc(j.judul)}</option>`).join('')}</select>
      <p class="muted" style="margin:6px 0 0">${esc(JENIS_POLL[p.jenis].info)}</p>
      <label for="tanya">Pertanyaan untuk peserta</label>
      <textarea id="tanya" rows="2" maxlength="${BATAS.tanya}" data-f="tanya">${esc(p.tanya)}</textarea>
      ${bagianJenis()}`;
    $('#sv').onclick = () => simpanSemua(false);
    $('#main').onclick = () => simpanSemua(true);
    $('#jenis').onchange = e => {
      const lama = p;
      p = normalPoll({ ...lama, jenis: e.target.value, opsi: lama.opsi && lama.opsi.length ? lama.opsi : ['', ''], skala: lama.skala }, true);
      if (p.jenis === 'pilihan') while (p.opsi.length < BATAS.opsiMin) p.opsi.push('');
      tandai(); draw();
    };
    $('#jd').oninput = e => { p.judul = e.target.value; tandai(); };
    $('#tanya').oninput = e => { p.tanya = e.target.value; tandai(); };
    document.querySelectorAll('[data-f=o]').forEach(el => { el.oninput = () => { p.opsi[Number(el.dataset.i)] = el.value; tandai(); }; });
    document.querySelectorAll('[data-act=hapus]').forEach(el => { el.onclick = () => { p.opsi.splice(Number(el.dataset.i), 1); tandai(); draw(); }; });
    const t = $('#tambah'); if (t) t.onclick = () => { p.opsi.push(''); tandai(); draw(); const o = document.querySelectorAll('[data-f=o]'); o[o.length - 1].focus(); };
    for (const f of ['maks', 'labelMin', 'labelMaks']) {
      const el = document.querySelector(`[data-f=${f}]`);
      if (el) el.oninput = el.onchange = () => { p.skala = { ...p.skala, [f]: f === 'maks' ? Number(el.value) : el.value }; tandai(); };
    }
  }
  draw();

  async function simpanSemua(mainkan) {
    if (simpan) return; simpan = true;
    const er = $('#er'), sv = $('#sv'), mn = $('#main'); er.textContent = ''; sv.disabled = mn.disabled = true;
    try {
      const bersih = normalPoll(p);
      const masalah = periksaPoll(bersih);
      if (masalah) { er.textContent = masalah; return; }
      await simpanPoll(uid, id, bersih, dibuat);
      kotor = false; $('#status').textContent = 'Tersimpan ✓';
      if (mainkan) { const pin = await buatPolling(uid, id); navigate(`/polling/${pin}/sesi`); }
    } catch (x) { er.textContent = 'Gagal: ' + (x.message || 'periksa koneksi lalu coba lagi.'); }
    finally { simpan = false; sv.disabled = mn.disabled = false; }
  }

  return { cleanup: () => { window.removeEventListener('beforeunload', onUnload); setPenjaga(null); } };
}
