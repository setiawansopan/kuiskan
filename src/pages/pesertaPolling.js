// Layar peserta untuk polling: tanpa nama dan tanpa timer. Jawaban bisa diganti selama polling dibuka.
import { app, $, esc } from '../lib/dom.js';
import { HURUF } from '../lib/quiz.js';
import { normalPoll, jawabanSah, BATAS, STATUS_POLL } from '../lib/polling.js';
import { pastikanMasuk } from '../lib/sesiStore.js';
import { pollingAda, pantauPollingBagian, kirimJawabanPolling } from '../lib/pollStore.js';

export function halamanPesertaPolling(pin) {
  let mati = false, uid = null, poll = null, status = null, jawabanku = null, ditutup = false, tampilanKunci = '', mengirim = false;
  const offs = [];
  const layar = (isi, kelas = '') => { app().innerHTML = `<div class="hp ${kelas}"><header class="hp-kepala"><b>Kuiskan</b><span class="sp"></span><span class="hp-pin">PIN ${esc(pin)}</span></header><main class="hp-isi">${isi}</main></div>`; };
  const pesan = (judul, isi) => layar(`<div class="hp-tengah"><h1>${esc(judul)}</h1><p>${esc(isi)}</p><a class="btn" href="/" data-link>Kembali</a></div>`);
  const setTeks = (sel, t) => { const el = $(sel); if (el && el.textContent !== t) el.textContent = t; };

  // Teks biasa (dipasang lewat textContent, jadi tidak perlu di-escape).
  const ringkasJawaban = () => {
    if (!jawabanku || !poll) return '';
    if (poll.jenis === 'pilihan') return `Jawabanmu: ${HURUF[jawabanku.p]}. ${Object.values(poll.opsi)[jawabanku.p] || ''}`;
    if (poll.jenis === 'awan') return `Jawabanmu: ${Object.values(jawabanku.k || {}).join(', ')}`;
    return `Jawabanmu: ${jawabanku.n} dari ${poll.skala.maks}`;
  };
  const infoKirim = () => (status === STATUS_POLL.TUTUP ? 'Polling sudah ditutup.'
    : jawabanku ? 'Jawabanmu sudah terkirim ✓ Kamu masih bisa mengubahnya selama polling dibuka.' : '');

  async function kirim(isi) {
    if (mengirim || status !== STATUS_POLL.BUKA) return;
    const j = jawabanSah(poll, isi);
    if (!j) { setTeks('#er', poll.jenis === 'awan' ? 'Tulis minimal satu kata.' : 'Jawaban tidak sah.'); return; }
    mengirim = true; setTeks('#er', '');
    document.querySelectorAll('.opsi,.skala-tombol,#kirim').forEach(b => { b.disabled = true; });
    try { await kirimJawabanPolling(pin, uid, j); jawabanku = j; } catch (e) {
      setTeks('#er', 'Jawaban tidak diterima. Polling mungkin sudah ditutup.');
    }
    mengirim = false;
    document.querySelectorAll('.opsi,.skala-tombol,#kirim').forEach(b => { b.disabled = status !== STATUS_POLL.BUKA; });
    segarkan();
  }

  function pilihan() {
    return `<div class="hp-opsi">${Object.values(poll.opsi).map((t, j) => `<button class="opsi c${j}" type="button" data-i="${j}" aria-pressed="false">
      <span class="huruf">${HURUF[j]}</span><span class="teks">${esc(t)}</span></button>`).join('')}</div>`;
  }
  function skalaHtml() {
    const s = poll.skala;
    return `<div class="skala-baris">${Array.from({ length: s.maks }, (_, i) => `<button class="skala-tombol" type="button" data-n="${i + 1}" aria-pressed="false">${i + 1}</button>`).join('')}</div>
      <div class="skala-label"><span>${esc(s.labelMin)}</span><span>${esc(s.labelMaks)}</span></div>`;
  }
  function awanHtml() {
    const lama = jawabanku && jawabanku.k ? Object.values(jawabanku.k) : [];
    return `<form id="fk" class="awan-form"><label for="k0">Tulis satu sampai ${BATAS.kataPerPeserta} kata</label>
      ${Array.from({ length: BATAS.kataPerPeserta }, (_, i) => `<input id="k${i}" maxlength="${BATAS.kata}" autocomplete="off" value="${esc(lama[i] || '')}" ${i === 0 ? 'required' : ''}>`).join('')}
      <button class="btn sun" id="kirim" type="submit">${jawabanku ? 'Perbarui jawaban' : 'Kirim'}</button></form>`;
  }

  // Seluruh layar digambar ulang hanya saat jenis tampilan berubah; selebihnya hanya bagian yang bergerak.
  function gambar() {
    if (mati || !poll || status === null) return;
    if (ditutup) { tampilanKunci = 'hapus'; return pesan('Sesi polling ditutup', 'Terima kasih sudah berpartisipasi!'); }
    const kunci = status;
    if (kunci !== tampilanKunci) {
      tampilanKunci = kunci;
      layar(`<h1 class="hp-soal">${esc(poll.tanya)}</h1>
        <p class="petunjuk" id="info"></p>
        ${status === STATUS_POLL.TUTUP ? '<div class="hp-tengah"><p class="besar">Polling ditutup</p><p>Terima kasih sudah berpartisipasi!</p></div><p id="saya" class="muted"></p>'
          : poll.jenis === 'pilihan' ? pilihan() : poll.jenis === 'skala' ? skalaHtml() : awanHtml()}
        <p class="err" id="er" role="alert"></p>`);
      if (status === STATUS_POLL.BUKA) {
        document.querySelectorAll('.opsi').forEach(b => { b.onclick = () => kirim(b.dataset.i); });
        document.querySelectorAll('.skala-tombol').forEach(b => { b.onclick = () => kirim(b.dataset.n); });
        const f = $('#fk');
        if (f) f.onsubmit = e => { e.preventDefault(); kirim([0, 1, 2].map(i => $('#k' + i).value)); };
      }
    }
    segarkan();
  }
  function segarkan() {
    setTeks('#info', infoKirim());
    const saya = $('#saya'); if (saya) saya.textContent = ringkasJawaban();
    document.querySelectorAll('.opsi').forEach(b => { const on = !!jawabanku && Number(b.dataset.i) === jawabanku.p; b.classList.toggle('dipilih', on); b.setAttribute('aria-pressed', String(on)); });
    document.querySelectorAll('.skala-tombol').forEach(b => { const on = !!jawabanku && Number(b.dataset.n) === jawabanku.n; b.classList.toggle('dipilih', on); b.setAttribute('aria-pressed', String(on)); });
    // Isian awan kata diisi dari jawaban lama (mis. setelah halaman dimuat ulang), kecuali sedang diketik.
    if (jawabanku && jawabanku.k) Object.values(jawabanku.k).forEach((w, i) => { const el = $('#k' + i); if (el && !el.value && document.activeElement !== el) el.value = w; });
    const k = $('#kirim'); if (k) k.textContent = jawabanku ? 'Perbarui jawaban' : 'Kirim';
  }

  (async () => {
    layar('<div class="hp-tengah"><p>Menghubungkan…</p></div>');
    try { uid = (await pastikanMasuk()).uid; } catch (e) { return pesan('Tidak bisa terhubung', 'Periksa koneksi internet, lalu coba lagi.'); }
    if (mati) return;
    try { if (!(await pollingAda(pin))) return pesan('PIN tidak ditemukan', 'Periksa lagi PIN yang tampil di layar pemandu.'); } catch (e) {
      return pesan('Tidak bisa terhubung', 'Periksa koneksi internet, lalu coba lagi.');
    }
    const galat = () => { if (!mati) pesan('Tidak bisa membaca polling', 'Koneksi bermasalah atau polling sudah ditutup.'); };
    offs.push(pantauPollingBagian(pin, ['host'], v => { if (v === null && poll) { ditutup = true; gambar(); } }, galat));
    offs.push(pantauPollingBagian(pin, ['poll'], v => { if (v && !poll) { poll = normalPoll(v); gambar(); } }, galat));
    offs.push(pantauPollingBagian(pin, ['status'], v => { status = v; gambar(); }, galat));
    offs.push(pantauPollingBagian(pin, ['jawab', uid], v => { jawabanku = v ? { ...v } : null; segarkan(); }, () => {}));
  })();

  return { cleanup: () => { mati = true; offs.forEach(o => o()); } };
}
