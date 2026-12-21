// Roda Putar: edit daftar nama dan undi dengan roda. Pemenang dipilih lebih dulu secara acak,
// lalu animasi diarahkan berhenti di irisan itu (lihat sudutAkhir di lib/roda.js).
import { $, esc } from '../lib/dom.js';
import { state } from '../lib/session.js';
import { setPenjaga } from '../router.js';
import { kerangka } from './dasbor.js';
import { muatRoda, simpanRoda } from '../lib/rodaStore.js';
import { svgQr } from '../lib/qr.js';
import { bukaQrLayar } from '../lib/qrLayar.js';
import { daftarPeserta } from '../lib/rodaLive.js';
import { pelapor, catatAlat } from '../lib/analitikStore.js';
import { bukaRodaLive, rodaLiveAktif, pantauRodaLiveGuru, umumkanTerpilih, keluarkanDariRoda, tutupRodaLive } from '../lib/rodaLiveStore.js';
import { jalankanPita } from '../lib/pita.js';
import { parseNama, normalRoda, periksaRoda, pilihIndeks, sudutAkhir, indeksDiPenunjuk, easeOut, warnaIrisan, acak, BATAS_RODA, DUA_PI } from '../lib/roda.js';

const DURASI_MS = 4800;
const kurangGerak = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function halamanRoda({ id }) {
  const uid = state.user.uid;
  kerangka('dasbor', '<p class="muted">Memuat daftar…</p>');
  let r;
  try { r = await muatRoda(uid, id); } catch (e) { r = null; }
  if (!r) { $('#isi').innerHTML = '<h1>Daftar tidak ditemukan</h1><a class="btn ghost sm" href="/dasbor" data-link>← Kembali ke dasbor</a>'; return; }
  const dibuat = r.createdAt;
  let judul = r.judul, manual = r.nama.slice(), nama = manual.slice(), sisa = nama.slice();
  // Roda Langsung: sisaUid sejajar dengan sisa (uid peserta pemilik nama); kosong pada roda biasa.
  let sisaUid = [], live = null, sudah = new Set(), tunda = false;
  let sudut = 0, memutar = false, hapusSetelah = true, pemenang = [], terpilih = '', kotor = false, simpan = false, rafId = 0, mati = false;

  const tandai = () => { kotor = true; const s = $('#status'); if (s) s.textContent = 'Ada perubahan yang belum disimpan'; };
  const onUnload = e => { if (kotor) { e.preventDefault(); e.returnValue = ''; } };
  window.addEventListener('beforeunload', onUnload);
  setPenjaga(() => !kotor || confirm('Ada perubahan yang belum disimpan. Tinggalkan halaman ini?'));

  $('#isi').innerHTML = `
    <div class="edbar"><a class="btn ghost sm" href="/dasbor" data-link>← Dasbor</a><span class="sp"></span>
      <span class="muted" id="status" role="status" aria-live="polite"></span>
      <button class="btn sm" id="sv" type="button">Simpan daftar</button></div>
    <p class="err" id="er" role="alert"></p>
    <div class="roda-tata">
      <section class="item roda-kiri">
        <label for="jd">Nama daftar</label>
        <input id="jd" maxlength="${BATAS_RODA.judul}" value="${esc(judul)}">
        <details class="akor" id="akLive"><summary>Daftar mandiri <small>peserta masuk lewat PIN atau QR</small></summary>
          <div class="akor-isi live-panel" id="live"></div></details>
        <details class="akor" id="akManual" open><summary>Daftar manual <small>ketik nama sendiri</small></summary>
          <div class="akor-isi"><label for="nm">Nama-nama (satu per baris)</label>
            <textarea id="nm" rows="14" spellcheck="false">${esc(nama.join('\n'))}</textarea></div></details>
        <p class="muted" id="hitung"></p>
        <label class="cek"><input type="checkbox" id="buang" checked> Keluarkan nama dari roda setelah terpilih</label>
        <button class="btn ghost sm" id="reset" type="button" style="margin-top:10px">Kembalikan semua nama ke roda</button>
      </section>
      <section class="roda-kanan">
        <div class="roda-wadah"><span class="roda-penunjuk" aria-hidden="true"></span><canvas id="kanvas" width="520" height="520" role="img" aria-label="Roda putar"></canvas></div>
        <button class="btn sun" id="putar" type="button">Putar roda</button>
        <div class="roda-hasil" id="hasil" role="status" aria-live="assertive"></div>
        <div id="riwayat"></div>
      </section>
    </div>
    <dialog class="modal menang-dlg" id="menang" aria-labelledby="menangJudul">
      <canvas class="pita-kanvas" id="pita" aria-hidden="true"></canvas>
      <div class="menang-isi">
        <div class="menang-emoji" aria-hidden="true">🎉</div>
        <h2 id="menangJudul" class="menang-label">Terpilih!</h2>
        <p class="menang-nama" id="menangNama"></p>
        <p class="muted menang-sisa" id="menangSisa"></p>
        <div class="modal-aksi menang-aksi">
          <button class="btn ghost" id="menangTutup" type="button" autofocus>Tutup</button>
          <button class="btn sun" id="menangLagi" type="button">Putar lagi</button>
        </div>
      </div>
    </dialog>
`;

  // Akordion: hanya satu bagian terbuka agar panel kiri tidak memanjang. Membuka roda langsung otomatis membuka bagian mandiri.
  const akor = { live: $('#akLive'), manual: $('#akManual') };
  Object.entries(akor).forEach(([k, el]) => el.addEventListener('toggle', () => {
    if (el.open) Object.entries(akor).forEach(([k2, o]) => { if (k2 !== k) o.open = false; });
  }));
  const bukaAkor = k => { akor[k].open = true; };

  const kanvas = $('#kanvas'), ctx = kanvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  kanvas.width = kanvas.height = Math.round(520 * dpr);
  const warna = i => getComputedStyle(document.documentElement).getPropertyValue('--c' + i).trim() || '#888';

  function gambarRoda() {
    const W = kanvas.width, R = W / 2 - 6 * dpr, n = sisa.length;
    ctx.clearRect(0, 0, W, W);
    ctx.save(); ctx.translate(W / 2, W / 2);
    if (!n) {
      ctx.fillStyle = '#e6ece9'; ctx.beginPath(); ctx.arc(0, 0, R, 0, DUA_PI); ctx.fill();
      ctx.fillStyle = '#5b6b66'; ctx.font = `700 ${20 * dpr}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText('Roda kosong', 0, 0); ctx.restore(); return;
    }
    const s = DUA_PI / n;
    for (let i = 0; i < n; i++) {
      const a0 = -Math.PI / 2 + sudut + i * s;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a0, a0 + s); ctx.closePath();
      ctx.fillStyle = warna(warnaIrisan(i, n, 6)); ctx.fill();
      if (n > 1) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = dpr; ctx.stroke(); }
      const ukuran = Math.min(20 * dpr, R * s * 0.5);
      if (ukuran >= 7 * dpr) {
        ctx.save(); ctx.rotate(a0 + s / 2);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.font = `700 ${ukuran}px sans-serif`;
        let t = sisa[i];
        while (t.length > 1 && ctx.measureText(t).width > R * 0.72) t = t.slice(0, -1);
        if (t !== sisa[i]) t = t.trimEnd() + '…';
        ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 2 * dpr;
        ctx.fillText(t, R - 14 * dpr, 0); ctx.restore();
      }
    }
    ctx.beginPath(); ctx.arc(0, 0, 18 * dpr, 0, DUA_PI); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.restore();
  }

  function segarkanInfo() {
    const t = $('#hitung');
    t.textContent = live ? `${nama.length} peserta${nama.length !== sisa.length ? ` · ${sisa.length} masih di roda` : ''} (nama dari peserta, bukan dari daftar)`
      : `${nama.length} nama di daftar${nama.length !== sisa.length ? ` · ${sisa.length} masih di roda` : ''}`;
    const b = $('#putar');
    b.disabled = memutar || sisa.length < BATAS_RODA.minimalPutar;
    b.textContent = memutar ? 'Memutar…' : 'Putar roda';
    $('#reset').disabled = memutar || sisa.length === nama.length;
    $('#nm').disabled = memutar || !!live;
    const bk = $('#buka'); if (bk) bk.disabled = memutar;
    $('#hasil').innerHTML = terpilih ? `<span class="roda-selamat">🎉</span><b>${esc(terpilih)}</b>`
      : sisa.length === 1 ? `<span class="muted">Tinggal satu nama: <b>${esc(sisa[0])}</b></span>`
        : !sisa.length ? '<span class="muted">Semua nama sudah terpilih. Kembalikan ke roda untuk mengundi lagi.</span>'
          : sisa.length < BATAS_RODA.minimalPutar ? '' : '<span class="muted">Tekan tombol untuk memutar.</span>';
    // Kartu bernomor sesuai urutan terpilih; yang terbaru di atas dan diberi tanda.
    $('#riwayat').innerHTML = pemenang.length
      ? `<div class="terpilih-kepala"><h3>Terpilih</h3><span class="terpilih-jml" aria-label="${pemenang.length} nama terpilih">${pemenang.length}</span></div>
        <ol class="terpilih-daftar">${pemenang.map((x, i) => {
          const no = pemenang.length - i;
          return `<li class="terpilih-kartu${i === 0 ? ' baru' : ''}" style="--wk:var(--c${(no - 1) % 6})"><span class="terpilih-no" aria-hidden="true">${no}</span><span class="terpilih-nama">${esc(x)}</span>${i === 0 ? '<span class="terpilih-tanda">Terbaru</span>' : ''}</li>`;
        }).join('')}</ol>` : '';
  }

  /* ---------- Modal pemenang + pita ---------- */
  const dlg = $('#menang');
  let hentiPita = () => {};
  const tutupMenang = () => { if (dlg.open) dlg.close(); };
  dlg.addEventListener('close', () => { hentiPita(); hentiPita = () => {}; const b = $('#putar'); if (b && !mati) b.focus(); });
  dlg.addEventListener('click', e => { if (e.target === dlg) tutupMenang(); });   // klik di luar kartu
  $('#menangTutup').onclick = tutupMenang;
  $('#menangLagi').onclick = () => { tutupMenang(); putar(); };
  function bukaMenang(nama1) {
    $('#menangNama').textContent = nama1;
    $('#menangSisa').textContent = !hapusSetelah ? '' : sisa.length ? `${sisa.length} nama masih di roda` : 'Semua nama sudah terpilih';
    $('#menangLagi').hidden = sisa.length < BATAS_RODA.minimalPutar;
    if (!dlg.open) dlg.showModal();
    hentiPita(); hentiPita = jalankanPita($('#pita'), { kurangGerak: kurangGerak() });
  }

  function putar() {
    if (memutar || sisa.length < BATAS_RODA.minimalPutar) return;
    memutar = true; terpilih = ''; segarkanInfo(); catatAlat('roda');
    const n = sisa.length, idx = pilihIndeks(n);
    const awal = sudut, akhir = sudutAkhir(awal, idx, n, 5 + Math.floor(acak() * 3), acak() - 0.5);
    const mulai = performance.now(), durasi = kurangGerak() ? 0 : DURASI_MS;
    const langkah = now => {
      if (mati) return;
      const t = durasi ? (now - mulai) / durasi : 1;
      sudut = awal + (akhir - awal) * easeOut(t);
      gambarRoda();
      if (t < 1) { rafId = requestAnimationFrame(langkah); return; }
      sudut = akhir % DUA_PI;
      const menang = sisa[indeksDiPenunjuk(akhir, n)];
      const uidMenang = sisaUid[idx];
      terpilih = menang; pemenang.unshift(menang);
      if (hapusSetelah) { sisa.splice(idx, 1); sisaUid.splice(idx, 1); if (uidMenang) sudah.add(uidMenang); }
      memutar = false; sudut = hapusSetelah ? 0 : sudut;
      if (live && uidMenang) {
        live.nomor += 1;
        umumkanTerpilih(live.pin, uidMenang, menang, live.nomor).catch(() => { $('#er').textContent = 'Pemenang belum terkirim ke HP peserta. Periksa koneksi.'; });
      }
      if (tunda) { tunda = false; terapkanLive(); sudut = 0; }
      gambarRoda(); segarkanInfo(); panelPeserta(); bukaMenang(menang);
    };
    rafId = requestAnimationFrame(langkah);
  }

  $('#putar').onclick = putar;
  $('#buang').onchange = e => { hapusSetelah = e.target.checked; };
  $('#reset').onclick = () => {
    if (memutar) return;
    sudah.clear(); terpilih = ''; sudut = 0;
    if (live) terapkanLive(); else { sisa = nama.slice(); sisaUid = []; }
    gambarRoda(); segarkanInfo();
  };
  $('#jd').oninput = e => { judul = e.target.value; tandai(); };
  $('#nm').oninput = e => {
    if (memutar) return;
    const h = parseNama(e.target.value);
    manual = h.nama; tandai();
    if (live) return;
    nama = manual.slice(); sisa = nama.slice(); terpilih = ''; sudut = 0;
    $('#er').textContent = h.kelebihan ? `Maksimal ${BATAS_RODA.jumlah} nama; ${h.kelebihan} nama terakhir tidak ikut.` : h.dipotong ? `Nama lebih dari ${BATAS_RODA.nama} huruf dipotong.` : '';
    gambarRoda(); segarkanInfo();
  };
  $('#sv').onclick = async () => {
    if (simpan) return; simpan = true;
    const er = $('#er'), sv = $('#sv'); er.textContent = ''; sv.disabled = true;
    try {
      const bersih = normalRoda({ judul, nama: manual });
      const masalah = periksaRoda(bersih);
      if (masalah) { er.textContent = masalah; return; }
      await simpanRoda(uid, id, bersih, dibuat);
      kotor = false; $('#status').textContent = 'Tersimpan ✓';
    } catch (x) { er.textContent = 'Gagal menyimpan. Periksa koneksi lalu coba lagi.'; } finally { simpan = false; sv.disabled = false; }
  };

  /* ---------- Roda Langsung ---------- */
  function terapkanLive() {
    const d = daftarPeserta(live.peserta), tersisa = d.filter(x => !sudah.has(x.uid));
    nama = d.map(x => x.nama); sisa = tersisa.map(x => x.nama); sisaUid = tersisa.map(x => x.uid);
  }
  function panelPeserta() {
    const el = $('#livePeserta'); if (!el || !live) return;
    const d = daftarPeserta(live.peserta);
    el.innerHTML = `<p role="status"><b>${d.length}</b> peserta sudah masuk</p>` + (d.length
      ? `<div class="chip-daftar rata" id="chipLive">${d.map(x => `<span class="chip">${esc(x.nama)}<button type="button" class="chip-x" data-uid="${esc(x.uid)}" aria-label="Keluarkan ${esc(x.nama)}">×</button></span>`).join('')}</div>`
      : '<p class="muted">Menunggu peserta. Minta mereka memindai kode QR atau memasukkan PIN.</p>');
  }
  function panelLive() {
    const el = $('#live'); if (!el) return;
    if (!live) {
      el.innerHTML = `<p class="muted">Peserta masuk sendiri lewat PIN atau QR dan namanya mengisi roda. HP peserta yang terpilih berkedip dan bergetar.</p>
        <button class="btn ghost sm" id="buka" type="button">Buka roda langsung</button><p class="err" id="erLive" role="alert"></p>`;
      $('#buka').onclick = bukaLive; segarkanInfo(); return;
    }
    const url = `${location.origin}/join/${live.pin}`;
    el.innerHTML = `<div class="live-kepala"><div><p class="muted">Buka <b>${esc(location.host)}</b> lalu masukkan PIN:</p>
        <div class="live-pin" aria-label="PIN ${esc(live.pin)}">${esc(live.pin.slice(0, 3))} ${esc(live.pin.slice(3))}</div></div>
        <div class="live-qr" role="img" aria-label="Kode QR untuk bergabung">${svgQr(url)}</div></div>
      <button class="btn sun sm" id="perbesar" type="button">Perbesar PIN dan QR (untuk proyektor)</button>
      <div id="livePeserta"></div>
      <button class="btn ghost sm" id="akhiri" type="button">Akhiri roda langsung</button><p class="err" id="erLive" role="alert"></p>`;
    $('#perbesar').onclick = () => bukaQrLayar({ pin: live.pin, url });
    $('#akhiri').onclick = akhiriLive;
    $('#livePeserta').onclick = async e => {
      const b = e.target.closest('.chip-x'); if (!b) return;
      try { await keluarkanDariRoda(live.pin, b.dataset.uid); } catch (x) { $('#erLive').textContent = 'Gagal mengeluarkan peserta.'; }
    };
    panelPeserta(); segarkanInfo();
  }
  function mulaiLive(pin) {
    live = { pin, peserta: {}, nomor: 0, off: null, lapor: pelapor('roda', pin) };
    sudah = new Set(); terpilih = ''; sudut = 0;
    live.off = pantauRodaLiveGuru(pin, v => {
      if (!live || live.pin !== pin) return;
      if (!v) { selesaiLokal(); return; }          // ditutup dari tempat lain
      live.peserta = v.peserta || {}; live.nomor = v.terpilih ? v.terpilih.no : 0;
      live.lapor.perbarui(Object.keys(live.peserta).length);
      if (memutar) { tunda = true; return; }
      terapkanLive(); sudut = 0; gambarRoda(); segarkanInfo(); panelPeserta();
    }, () => { const e = $('#erLive'); if (e) e.textContent = 'Koneksi roda langsung terputus.'; });
    terapkanLive(); gambarRoda(); panelLive(); bukaAkor('live');
  }
  function selesaiLokal() {
    if (live && live.off) live.off();
    if (live && live.lapor) live.lapor.henti();
    live = null; sudah = new Set(); tunda = false; terpilih = ''; sudut = 0;
    nama = manual.slice(); sisa = nama.slice(); sisaUid = [];
    gambarRoda(); panelLive();
  }
  async function bukaLive() {
    if (memutar) return;
    const b = $('#buka'); b.disabled = true; $('#erLive').textContent = '';
    try { mulaiLive(await bukaRodaLive(uid, id, judul)); } catch (x) { b.disabled = false; $('#erLive').textContent = 'Gagal membuka roda langsung. Periksa koneksi lalu coba lagi.'; }
  }
  async function akhiriLive() {
    if (memutar || !live) return;
    if (!confirm('Akhiri roda langsung? Peserta tidak bisa lagi menerima undian.')) return;
    const pin = live.pin;
    try { await tutupRodaLive(pin, uid); selesaiLokal(); } catch (x) { $('#erLive').textContent = 'Gagal mengakhiri. Coba lagi.'; }
  }

  gambarRoda(); segarkanInfo(); panelLive();
  rodaLiveAktif(uid, id).then(pin => { if (pin && !mati && !live) mulaiLive(pin); }).catch(() => {});

  return { cleanup: () => { mati = true; hentiPita(); if (dlg.open) dlg.close(); if (live && live.off) live.off(); if (live && live.lapor) live.lapor.henti(); cancelAnimationFrame(rafId); window.removeEventListener('beforeunload', onUnload); setPenjaga(null); } };
}
