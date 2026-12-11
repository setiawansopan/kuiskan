// Layar peserta untuk Tanya Jawab: kirim pertanyaan tanpa nama, beri suara pada pertanyaan teman.
import { app, $, esc } from '../lib/dom.js';
import { pastikanMasuk } from '../lib/sesiStore.js';
import { daftarPertanyaan, kelompokkan, slotKosong, jumlahMilik, teksPertanyaan, BATAS_TANYA, STATUS_TANYA } from '../lib/tanya.js';
import { tanyaAda, pantauTanyaBagian, kirimPertanyaan, tarikPertanyaan, beriSuara } from '../lib/tanyaStore.js';

export function halamanPesertaTanya(pin) {
  let mati = false, uid = null, judul = '', status = null, q = null, suara = null, ditutup = false, mengirim = false, dibangun = false;
  const offs = [];
  const layar = (isi, kelas = '') => { app().innerHTML = `<div class="hp ${kelas}"><header class="hp-kepala"><b>Kuiskan</b><span class="sp"></span><span class="hp-pin">PIN ${esc(pin)}</span></header><main class="hp-isi">${isi}</main></div>`; };
  const pesan = (j, isi) => layar(`<div class="hp-tengah"><h1>${esc(j)}</h1><p>${esc(isi)}</p><a class="btn" href="/" data-link>Kembali</a></div>`);
  const setTeks = (sel, t) => { const el = $(sel); if (el && el.textContent !== t) el.textContent = t; };
  const buka = () => status === STATUS_TANYA.BUKA;

  async function kirim() {
    if (mengirim || !buka()) return;
    const teks = teksPertanyaan($('#tt').value);
    if (!teks) { setTeks('#er', 'Tulis pertanyaanmu dulu.'); return; }
    const slot = slotKosong(q, uid);
    if (slot < 0) { setTeks('#er', `Kamu sudah mengirim ${BATAS_TANYA.perPeserta} pertanyaan. Tarik salah satu bila ingin mengirim yang baru.`); return; }
    mengirim = true; setTeks('#er', ''); $('#kirim').disabled = true;
    // Kosongkan isian sekarang (bukan setelah server membalas) agar ketikan berikutnya tidak ikut terhapus.
    $('#tt').value = ''; hitung();
    try { await kirimPertanyaan(pin, uid, slot, teks); }
    catch (e) {
      setTeks('#er', 'Pertanyaan tidak terkirim. Sesi mungkin sudah ditutup.');
      if ($('#tt') && !$('#tt').value) { $('#tt').value = teks; hitung(); }   // kembalikan teks agar tidak hilang
    }
    mengirim = false; segarkan();
  }
  const hitung = () => { const n = $('#tt') ? $('#tt').value.length : 0; setTeks('#hitung', `${n}/${BATAS_TANYA.teks}`); };

  function bangun() {
    layar(`<h1 class="hp-soal" id="judul"></h1>
      <p class="petunjuk">Pertanyaanmu <b>anonim</b>: guru dan teman tidak melihat namamu.</p>
      <form id="form" class="tj-form">
        <label for="tt">Tulis pertanyaanmu</label>
        <textarea id="tt" rows="3" maxlength="${BATAS_TANYA.teks}" placeholder="Apa yang ingin kamu tanyakan?"></textarea>
        <div class="tj-form-bawah"><span class="muted" id="hitung" aria-hidden="true">0/${BATAS_TANYA.teks}</span><span class="muted" id="sisa" role="status"></span></div>
        <button class="btn sun" id="kirim" type="submit">Kirim pertanyaan</button>
      </form>
      <p class="tj-tutup" id="tutupInfo" hidden>Pertanyaan sudah ditutup. Terima kasih!</p>
      <p class="err" id="er" role="alert"></p>
      <div id="daftar"></div>`);
    $('#tt').oninput = hitung;
    $('#form').onsubmit = e => { e.preventDefault(); kirim(); };
    $('#daftar').onclick = async e => {
      const b = e.target.closest('[data-a]'); if (!b || !buka()) return;
      const { a, au, slot } = b.dataset;
      b.disabled = true;
      try {
        if (a === 'suara') await beriSuara(pin, au, slot, uid, b.getAttribute('aria-pressed') !== 'true');
        else if (a === 'tarik' && confirm('Tarik pertanyaan ini?')) await tarikPertanyaan(pin, uid, slot);
      } catch (x) { setTeks('#er', 'Gagal. Sesi mungkin sudah ditutup.'); }
      b.disabled = false;
    };
    dibangun = true;
  }

  const kartu = p => `<article class="tj-p ${p.s === 'dijawab' ? 'selesai' : ''} ${p.milikku ? 'milikku' : ''}">
      <div class="tj-p-isi"><p>${esc(p.t)}</p>
        ${p.milikku ? `<span class="tj-tag">Pertanyaanmu</span>` : ''}${p.s === 'dijawab' ? '<span class="tj-tag ok">✓ Sudah dijawab</span>' : ''}</div>
      <div class="tj-p-aksi">
        <button type="button" class="tj-vote" data-a="suara" data-au="${esc(p.au)}" data-slot="${esc(p.slot)}" aria-pressed="${p.sudahVote}" aria-label="Beri suara, saat ini ${p.suara} suara" ${buka() ? '' : 'disabled'}>👍 <b>${p.suara}</b></button>
        ${p.milikku && p.s === 'baru' && buka() ? `<button type="button" class="link tj-tarik" data-a="tarik" data-slot="${esc(p.slot)}" data-au="${esc(p.au)}">Tarik</button>` : ''}
      </div></article>`;

  function segarkan() {
    if (mati || status === null || q === undefined) return;
    if (ditutup) return pesan('Sesi tanya jawab selesai', 'Terima kasih sudah bertanya!');
    if (!dibangun) bangun();
    setTeks('#judul', judul);
    const b = buka();
    $('#form').hidden = !b; $('#tutupInfo').hidden = b;
    const dipakai = jumlahMilik(q, uid);
    setTeks('#sisa', `Sisa kesempatan: ${Math.max(0, BATAS_TANYA.perPeserta - dipakai)} dari ${BATAS_TANYA.perPeserta}`);
    $('#kirim').disabled = mengirim || !b;
    const k = kelompokkan(daftarPertanyaan(q, suara, uid), { termasukSembunyi: false });
    const html = (k.baru.length ? `<h2 class="tj-sub">Pertanyaan teman (${k.baru.length})</h2>${k.baru.map(kartu).join('')}`
      : '<p class="muted tj-kosong">Belum ada pertanyaan. Jadilah yang pertama bertanya!</p>')
      + (k.dijawab.length ? `<h2 class="tj-sub">Sudah dijawab (${k.dijawab.length})</h2>${k.dijawab.map(kartu).join('')}` : '');
    const el = $('#daftar'); if (el && el.dataset.isi !== html) { el.innerHTML = html; el.dataset.isi = html; }
  }

  (async () => {
    layar('<div class="hp-tengah"><p>Menghubungkan…</p></div>');
    try { uid = (await pastikanMasuk()).uid; } catch (e) { return pesan('Tidak bisa terhubung', 'Periksa koneksi internet, lalu coba lagi.'); }
    if (mati) return;
    try { if (!(await tanyaAda(pin))) return pesan('PIN tidak ditemukan', 'Periksa lagi PIN yang tampil di layar pemandu.'); } catch (e) {
      return pesan('Tidak bisa terhubung', 'Periksa koneksi internet, lalu coba lagi.');
    }
    const galat = () => { if (!mati) pesan('Tidak bisa membaca tanya jawab', 'Koneksi bermasalah atau sesi sudah ditutup.'); };
    q = {}; suara = {};
    offs.push(pantauTanyaBagian(pin, ['host'], v => { if (v === null && status !== null) { ditutup = true; segarkan(); } }, galat));
    offs.push(pantauTanyaBagian(pin, ['judul'], v => { judul = v || ''; segarkan(); }, galat));
    offs.push(pantauTanyaBagian(pin, ['status'], v => { status = v; segarkan(); }, galat));
    offs.push(pantauTanyaBagian(pin, ['q'], v => { q = v || {}; segarkan(); }, galat));
    offs.push(pantauTanyaBagian(pin, ['suara'], v => { suara = v || {}; segarkan(); }, () => {}));
  })();

  return { cleanup: () => { mati = true; offs.forEach(o => o()); } };
}
