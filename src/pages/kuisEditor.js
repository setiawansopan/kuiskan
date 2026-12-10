import { $, esc } from '../lib/dom.js';
import { state } from '../lib/session.js';
import { navigate, setPenjaga } from '../router.js';
import { kerangka } from './dasbor.js';
import { muatKuis, simpanKuis } from '../lib/quizStore.js';
import { soalBaru, normalSoal, normalKuis, periksaKuis, petaPindah, petaSisip, petaHapus, petakanKesimpulan, HURUF, WAKTU, JENIS, POIN, MODE } from '../lib/quiz.js';
import { keJSON, kuisKeBaris } from '../lib/exchange.js';
const excel = () => import('../lib/excel.js'); // library .xlsx dimuat saat dipakai saja
import { unduh, namaBerkas } from '../lib/file.js';

const opt = (map, cur) => Object.entries(map).map(([v, t]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${t}</option>`).join('');

export async function halamanKuisEditor({ id }) {
  const uid = state.user.uid;
  kerangka('dasbor', '<p class="muted">Memuat kuis…</p>');
  let k;
  try { k = await muatKuis(uid, id); } catch (e) { k = null; }
  if (!k) { $('#isi').innerHTML = '<h1>Kuis tidak ditemukan</h1><a class="btn ghost sm" href="/dasbor" data-link>← Kembali ke dasbor</a>'; return; }
  const dibuat = k.createdAt;
  k = normalKuis(k);
  let kotor = false, simpan = false, catatan = '';
  const tandai = () => { kotor = true; const s = $('#status'); if (s) s.textContent = 'Ada perubahan yang belum disimpan'; };
  const onUnload = e => { if (kotor) { e.preventDefault(); e.returnValue = ''; } };
  window.addEventListener('beforeunload', onUnload);
  // Pindah halaman lewat tautan atau tombol kembali: minta konfirmasi bila ada perubahan belum disimpan.
  setPenjaga(() => !kotor || confirm('Ada perubahan yang belum disimpan. Tinggalkan halaman ini?'));

  const kartuSoal = (s, i) => {
    const tf = s.type === 'tf';
    return `<section class="qcard" draggable="false" data-i="${i}" aria-label="Soal ${i + 1}">
      <div class="qtop">
        <span class="grip" draggable="true" title="Seret untuk mengurutkan" aria-hidden="true">⠿</span>
        <b>Soal ${i + 1}</b><span class="sp"></span>
        <button class="btn ghost sm" data-act="up" ${i === 0 ? 'disabled' : ''} aria-label="Naikkan soal ${i + 1}">▲</button>
        <button class="btn ghost sm" data-act="down" ${i === k.questions.length - 1 ? 'disabled' : ''} aria-label="Turunkan soal ${i + 1}">▼</button>
        <button class="btn ghost sm" data-act="dup">Duplikasi</button>
        <button class="btn ghost sm" data-act="del" ${k.questions.length === 1 ? 'disabled' : ''}>Hapus</button>
      </div>
      <label for="t${i}">Teks soal</label>
      <textarea id="t${i}" rows="2" maxlength="300" data-f="t">${esc(s.t)}</textarea>
      <label for="img${i}">Gambar (opsional, alamat https)</label>
      <input id="img${i}" data-f="img" value="${esc(s.img)}" placeholder="https://…/gambar.png" inputmode="url">
      <div class="row3">
        <div><label for="ty${i}">Jenis soal</label><select id="ty${i}" data-f="type">${opt(JENIS, s.type)}</select></div>
        <div><label for="tm${i}">Waktu</label><select id="tm${i}" data-f="time">${WAKTU.map(w => `<option value="${w}" ${w === s.time ? 'selected' : ''}>${w} detik</option>`).join('')}</select></div>
        <div><label for="pn${i}">Poin</label><select id="pn${i}" data-f="points" ${k.mode === 'survei' ? 'disabled' : ''}>${opt(POIN, k.mode === 'survei' ? 'none' : s.points)}</select></div>
      </div>
      <div class="opsi-edit" role="group" aria-label="Opsi jawaban soal ${i + 1}">
        ${s.o.map((txt, j) => `<div class="orow c${j}">
          <span class="badge">${HURUF[j]}</span>
          <input data-f="o" data-j="${j}" value="${esc(txt)}" maxlength="120" aria-label="Opsi ${HURUF[j]}" ${tf ? 'readonly' : ''}>
          ${k.mode === 'kompetisi' ? `<label class="kunci"><input type="${s.type === 'multi' ? 'checkbox' : 'radio'}" name="kunci${i}" data-f="key" data-j="${j}" ${s.key.includes(HURUF[j]) ? 'checked' : ''}> benar</label>` : ''}
          ${!tf && s.o.length > 2 ? `<button class="link" data-act="rmo" data-j="${j}" aria-label="Hapus opsi ${HURUF[j]}">✕</button>` : ''}
        </div>`).join('')}
        ${!tf && s.o.length < 6 ? '<button class="btn ghost sm" data-act="addo" type="button">+ Tambah opsi</button>' : ''}
      </div></section>`;
  };

  const kesim = () => {
    const c = k.kesimpulan;
    if (!c) return '';
    return `<section class="qcard"><div class="qtop"><b>Kesimpulan akhir</b><span class="sp"></span>
      <label class="kunci"><input type="checkbox" data-c="aktif" ${c.aktif ? 'checked' : ''}> tampilkan di akhir sesi</label></div>
      <p class="muted">Dihitung dari soal ${c.soalNilai + 1}: jawaban ${c.positif.join(', ')} dianggap positif, ${c.negatif.join(', ')} negatif.</p>
      <div class="row3"><div><label for="cn">Nama instansi</label><input id="cn" data-c="instansi" value="${esc(c.instansi)}" maxlength="60"></div>
      <div><label for="cs">Batas "siap" (%)</label><input id="cs" type="number" min="0" max="100" data-c="ambangSiap" value="${c.ambangSiap}"></div>
      <div><label for="ch">Batas "hampir siap" (%)</label><input id="ch" type="number" min="0" max="100" data-c="ambangHampir" value="${c.ambangHampir}"></div></div></section>`;
  };

  function draw(fokus) {
    $('#isi').innerHTML = `
      <div class="edbar"><a class="link" href="/dasbor" data-link>← Dasbor</a><span class="sp"></span>
        <span id="status" class="muted" role="status"></span>
        <button class="btn ghost sm" id="ej" type="button">Ekspor JSON</button>
        <button class="btn ghost sm" id="ec" type="button">Ekspor Excel</button>
        <button class="btn sun sm" id="sv" type="button">Simpan</button></div>
      <p class="err" id="er" role="alert"></p>
      ${catatan ? `<p class="note" role="status">${esc(catatan)}</p>` : ''}
      <section class="qcard"><div class="qtop"><b>Pengaturan kuis</b></div>
        <label for="jd">Judul</label><input id="jd" data-m="judul" value="${esc(k.judul)}" maxlength="100">
        <label for="ds">Deskripsi</label><textarea id="ds" rows="2" data-m="deskripsi" maxlength="500">${esc(k.deskripsi)}</textarea>
        <div class="row3"><div><label for="md">Mode kuis</label><select id="md" data-m="mode">${opt(MODE, k.mode)}</select></div>
        <div><label class="kunci" style="margin-top:34px"><input type="checkbox" data-m="tampilNama" ${k.tampilNama ? 'checked' : ''}> tampilkan nama penjawab per opsi</label></div>
        <div>${k.mode === 'kompetisi' ? `<label class="kunci" style="margin-top:34px"><input type="checkbox" data-m="streak" ${k.streak ? 'checked' : ''}> bonus beruntun (streak)</label>` : ''}</div></div>
      </section>
      <div id="daftar">${k.questions.map(kartuSoal).join('')}</div>
      <button class="btn ghost sm" id="tambah" type="button" style="margin:8px 0 20px">+ Tambah soal</button>
      ${kesim()}`;
    if (fokus) { const el = $(fokus); if (el) el.focus(); }
  }
  draw();

  const root = $('#isi');
  const idx = el => Number(el.closest('.qcard').dataset.i);

  root.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.m && el.type !== 'checkbox' && el.tagName !== 'SELECT') { k[el.dataset.m] = el.value; return tandai(); }
    if (el.dataset.c) { k.kesimpulan[el.dataset.c] = el.type === 'number' ? Number(el.value) : el.value; return tandai(); }
    if (el.dataset.f && el.type !== 'checkbox' && el.type !== 'radio' && el.tagName !== 'SELECT') {
      const s = k.questions[idx(el)];
      if (el.dataset.f === 'o') s.o[Number(el.dataset.j)] = el.value; else s[el.dataset.f] = el.value;
      tandai();
    }
  });

  root.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.m) {
      k[el.dataset.m] = el.type === 'checkbox' ? el.checked : el.value;
      if (el.dataset.m === 'mode') { k.streak = k.streak && el.value === 'kompetisi'; draw(); }
      return tandai();
    }
    if (el.dataset.c) { if (el.type === 'checkbox') k.kesimpulan[el.dataset.c] = el.checked; return tandai(); }
    if (!el.dataset.f) return;
    const i = idx(el), s = k.questions[i], f = el.dataset.f;
    if (f === 'o') return;   // teks opsi sudah dicatat oleh peristiwa 'input'; jangan menimpa daftar opsi
    if (f === 'key') {
      const h = HURUF[Number(el.dataset.j)];
      s.key = s.type === 'multi' ? (el.checked ? [...new Set([...s.key, h])].sort() : s.key.filter(x => x !== h)) : [h];
      return tandai();
    }
    if (f === 'type') {
      k.questions[i] = normalSoal({ ...s, type: el.value, o: el.value === 'tf' ? [] : (s.type === 'tf' ? ['', '', '', ''] : s.o), key: el.value === 'multi' ? s.key : s.key.slice(0, 1) });
      if (el.value === 'tf') k.questions[i].o = ['Benar', 'Salah'];
      else if (s.type === 'tf') k.questions[i].o = ['', '', '', ''];
      tandai(); return draw(`#ty${i}`);
    }
    s[f] = f === 'time' ? Number(el.value) : el.value; tandai();
  });

  // Setiap perubahan urutan soal harus menggeser penunjuk kesimpulan juga.
  const geser = peta => {
    const h = petakanKesimpulan(k.kesimpulan, peta);
    k.kesimpulan = h.kesimpulan;
    if (h.hilang) catatan = 'Soal penilaian untuk kesimpulan akhir dihapus, jadi kesimpulan akhir dinonaktifkan.';
  };
  const pindah = (a, b) => { const [x] = k.questions.splice(a, 1); k.questions.splice(b, 0, x); geser(petaPindah(a, b)); tandai(); draw(); };

  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'tambah') { k.questions.push(soalBaru()); tandai(); draw(); return; }
    if (b.id === 'sv') return simpanSemua();
    if (b.id === 'ej') return unduh(`${namaBerkas(k.judul)}.json`, keJSON(normalKuis(k)), 'application/json');
    if (b.id === 'ec') return excel().then(async x => unduh(`${namaBerkas(k.judul)}.xlsx`, await x.tulisExcel(kuisKeBaris(normalKuis(k))), x.TIPE_XLSX))
      .catch(() => { $('#er').textContent = 'Gagal membuat file Excel. Coba lagi.'; });
    const a = b.dataset.act; if (!a) return;
    const i = idx(b), s = k.questions[i];
    if (a === 'up' && i > 0) pindah(i, i - 1);
    else if (a === 'down' && i < k.questions.length - 1) pindah(i, i + 1);
    else if (a === 'dup') { k.questions.splice(i + 1, 0, JSON.parse(JSON.stringify(s))); geser(petaSisip(i + 1)); tandai(); draw(); }
    else if (a === 'del' && k.questions.length > 1) { k.questions.splice(i, 1); geser(petaHapus(i)); tandai(); draw(); }
    else if (a === 'addo' && s.o.length < 6) { s.o.push(''); tandai(); draw(); }
    else if (a === 'rmo' && s.o.length > 2) {
      const j = Number(b.dataset.j); s.o.splice(j, 1);
      s.key = s.key.filter(x => HURUF.indexOf(x) !== j).map(x => (HURUF.indexOf(x) > j ? HURUF[HURUF.indexOf(x) - 1] : x));
      tandai(); draw();
    }
  });

  // seret-lepas: pegangan ⠿ menggeser kartu soal
  let dari = null;
  root.addEventListener('dragstart', e => {
    const g = e.target.closest('.grip'); if (!g) return;
    dari = idx(g); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(dari));
    g.closest('.qcard').classList.add('dragging');
  });
  root.addEventListener('dragover', e => { if (dari === null) return; const c = e.target.closest('.qcard[data-i]'); if (c) { e.preventDefault(); document.querySelectorAll('.over').forEach(x => x.classList.remove('over')); c.classList.add('over'); } });
  root.addEventListener('drop', e => {
    const c = e.target.closest('.qcard[data-i]'); if (dari === null || !c) return;
    e.preventDefault(); const ke = Number(c.dataset.i), d = dari; dari = null;
    if (d !== ke) pindah(d, ke); else draw();
  });
  root.addEventListener('dragend', () => { dari = null; document.querySelectorAll('.dragging,.over').forEach(x => x.classList.remove('dragging', 'over')); });

  async function simpanSemua() {
    if (simpan) return; simpan = true;
    const er = $('#er'), sv = $('#sv'); er.textContent = ''; sv.disabled = true;
    try {
      const bersih = normalKuis(k);
      const masalah = periksaKuis(bersih);
      if (masalah.length) { er.innerHTML = 'Lengkapi dulu:<br>' + masalah.slice(0, 6).map(esc).join('<br>') + (masalah.length > 6 ? `<br>…dan ${masalah.length - 6} lagi.` : ''); return; }
      await simpanKuis(uid, id, { ...bersih, kesimpulan: k.kesimpulan }, dibuat);
      kotor = false; $('#status').textContent = 'Tersimpan ✓';
    } catch (x) { er.textContent = 'Gagal menyimpan. Periksa koneksi lalu coba lagi.'; }
    finally { simpan = false; sv.disabled = false; }
  }

  return { cleanup: () => { window.removeEventListener('beforeunload', onUnload); setPenjaga(null); } };
}
