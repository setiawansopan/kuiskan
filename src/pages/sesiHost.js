// Layar pemandu (guru) untuk sesi langsung: lobi, soal, kunci, dan hasil akhir.
// Seluruh keadaan berasal dari database, jadi memuat ulang halaman ini tidak menghentikan sesi.
import { svgQr } from '../lib/qr.js';
import { bukaQrLayar } from '../lib/qrLayar.js';
import { app, $, esc } from '../lib/dom.js';
import { state as login } from '../lib/session.js';
import { navigate } from '../router.js';
import { HURUF } from '../lib/quiz.js';
import { kuisDariSesi, peta, ringkasPapan, susunRiwayat, hasilKeSheet, namaKelas, belumMasuk, STATUS } from '../lib/sesi.js';
import { sahkan, rekapOpsi, hitungSkor, peringkat } from '../lib/skor.js';
import { pelapor } from '../lib/analitikStore.js';
import { ajakSetelahSesi } from './ajakanDukung.js';
import { pantauSesiGuru, bukaSoal, tutupSoal, tulisJumlah, selesaikanSesi, tutupSesi, keluarkanPeserta, sinkronWaktu, waktuServer } from '../lib/sesiStore.js';
import { simpanRoda } from '../lib/rodaStore.js';
import { unduh, namaBerkas } from '../lib/file.js';

const excel = () => import('../lib/excel.js');
const pinTampil = pin => `${pin.slice(0, 3)} ${pin.slice(3)}`;
const JARING_KONEKSI = 100; // batas koneksi bersamaan paket gratis Firebase (Spark)
const TUNGGU_TUTUP_MS = 1200; // beri waktu jawaban yang masih di jalan sebelum soal ditutup otomatis

const petunjuk = s => (s.type === 'multi' ? 'Pilih semua jawaban yang benar' : s.type === 'tf' ? 'Benar atau salah?' : 'Pilih satu jawaban');


export function halamanSesiHost({ pin }) {
  const lapor = pelapor('kuis', pin);
  sinkronWaktu();
  const uid = login.user.uid;
  let S = null, kuis = null, tampilan = '', menutup = false, sibuk = false, pensiun = false, lepasAjakan = null, timerJumlah = null;
  const panggung = isi => { app().innerHTML = `<div class="panggung">${isi}</div>`; };
  const pesan = (judul, isi) => panggung(`<div class="p-tengah"><h1>${esc(judul)}</h1><p>${esc(isi)}</p><a class="btn sun sm" href="/dasbor" data-link>← Kembali ke dasbor</a></div>`);
  panggung('<p class="p-tengah">Memuat sesi…</p>');

  const nama = u => (peta(S.players)[u] && peta(S.players)[u].nama) || '?';
  const pemain = () => Object.keys(peta(S.players));
  const hasil = () => susunRiwayat(kuis, { players: S.players, jadwal: S.jadwal, answers: S.answers, kelas: S.kelas }, waktuServer());
  const NAMA_BELUM_MAKS = 40;
  const daftarBelum = judul => {
    const b = belumMasuk(S.kelas, S.players);
    return b.length ? `<p class="p-tengah kecil" id="belum">${judul} (${b.length}): ${esc(b.slice(0, NAMA_BELUM_MAKS).join(', '))}${b.length > NAMA_BELUM_MAKS ? ` dan ${b.length - NAMA_BELUM_MAKS} lainnya` : ''}</p>` : '';
  };
  const setTeks = (sel, t) => { const el = $(sel); if (el && el.textContent !== t) el.textContent = t; };

  async function jalankan(fn, el) {
    if (sibuk) return;
    sibuk = true; if (el) el.disabled = true;
    try { await fn(); } catch (e) { const er = $('#er'); if (er) er.textContent = 'Gagal: ' + (e.message || 'coba lagi.'); if (el) el.disabled = false; }
    sibuk = false;
  }

  /* ---------- aksi ---------- */
  const mulaiSoal = i => bukaSoal(pin, i, kuis.questions[i].time);

  async function tutup(i) {
    if (menutup) return;
    menutup = true;
    try {
      const soal = kuis.questions[i], jd = peta(S.jadwal)[i];
      const rekap = rekapOpsi(soal.o.length, sahkan(peta(S.answers)[i], jd));
      const reveal = { jumlah: rekap.jumlah, total: rekap.total };
      const kompetisi = kuis.mode === 'kompetisi';
      if (kompetisi && soal.key.length) reveal.kunci = soal.key.join(',');
      const skor = kompetisi ? hitungSkor({
        soal: kuis.questions, kunci: kuis.questions.map(q => q.key.join(',')), jadwal: peta(S.jadwal),
        jawaban: peta(S.answers), pemain: pemain(), sampai: i, runtun: kuis.streak
      }) : null;
      let papan = null, urut = null;
      if (skor) ({ papan, urut } = ringkasPapan(Object.fromEntries(Object.entries(skor).map(([u, h]) => [u, { nama: nama(u), skor: h.skor, benar: h.benar }]))));
      await tutupSoal(pin, i, reveal, skor, papan, urut);
    } catch (e) {
      menutup = false;
      const er = $('#er'); if (er) er.textContent = 'Gagal menutup soal: ' + (e.message || 'coba lagi.');
    }
  }

  async function lanjut() {
    const i = S.state.index;
    if (i + 1 < kuis.questions.length) return mulaiSoal(i + 1);
    const r = hasil();
    await selesaikanSesi(pin, uid, kuis.questions.length - 1, r.meta, r.rinci);
  }

  /* ---------- tampilan ---------- */
  const tombolKeluar = '<a class="link-terang" href="/dasbor" data-link>← Dasbor (sesi tetap berjalan)</a>';

  function lobi() {
    const url = `${location.origin}/join/${pin}`;
    panggung(`
      <div class="p-atas"><b>${esc(kuis.judul)}</b><span class="sp"></span>${tombolKeluar}</div>
      <div class="lobi">
        <div class="pin-box">
          <p>Buka <b>${esc(location.host)}</b>, pilih <i>Gabung permainan</i>, lalu masukkan PIN:</p>
          <div class="pin" id="pin" aria-label="PIN permainan ${esc(pin)}">${pinTampil(pin)}</div>
          <p class="kecil">atau pindai kode QR di samping (${esc(url)})</p>
          <button class="btn sun sm perbesar" id="perbesar" type="button">Perbesar PIN dan QR (untuk proyektor)</button>
        </div>
        <div class="qr" role="img" aria-label="Kode QR untuk bergabung">${svgQr(url)}</div>
      </div>
      <p class="p-tengah" id="jml" role="status"></p>
      <p class="p-tengah kecil" id="batasPeserta" hidden>Paket gratis Firebase membatasi sekitar ${JARING_KONEKSI} koneksi bersamaan. Peserta di atas batas itu bisa gagal masuk.</p>
      <div class="chip-daftar" id="daftar"></div>
      <div id="belumSlot"></div>
      <p class="err-terang" id="er" role="alert"></p>
      <div class="p-aksi"><button class="btn sun" id="mulai" type="button" disabled>Mulai permainan</button>
        <button class="link-terang" id="batal" type="button">Batalkan sesi</button></div>`);
    $('#daftar').onclick = e => {
      const x = e.target.closest('[data-u]'); if (!x) return;
      const no = x.dataset.no === '' ? undefined : Number(x.dataset.no);
      jalankan(() => keluarkanPeserta(pin, x.dataset.u, no));
    };
    $('#perbesar').onclick = () => bukaQrLayar({ pin, url });
    $('#mulai').onclick = e => jalankan(() => mulaiSoal(0), e.currentTarget);
    $('#batal').onclick = () => { if (confirm('Batalkan sesi ini? Peserta yang sudah masuk akan dikeluarkan.')) jalankan(async () => { await tutupSesi(pin, uid); navigate('/dasbor'); }); };
  }
  function segarkanLobi() {
    const nm = pemain().map(nama), total = namaKelas(S.kelas).length;
    setTeks('#jml', total ? `${nm.length} dari ${total} siswa sudah masuk` : nm.length ? `${nm.length} peserta sudah masuk` : 'Menunggu peserta bergabung…');
    const d = $('#daftar'), isi = pemain().map(u => {
      const p = peta(S.players)[u], no = p && Number.isInteger(p.no) ? p.no : '';
      return `<span class="chip">${esc(nama(u))}<button class="chip-x" type="button" data-u="${esc(u)}" data-no="${no}" aria-label="Keluarkan ${esc(nama(u))}" title="Keluarkan">×</button></span>`;
    }).join('');
    if (d && d.dataset.isi !== isi) { d.innerHTML = isi; d.dataset.isi = isi; }
    const slot = $('#belumSlot'), belum = total ? daftarBelum('Belum masuk') : '';
    if (slot && slot.dataset.isi !== belum) { slot.innerHTML = belum; slot.dataset.isi = belum; }
    const batas = $('#batasPeserta'), banyak = nm.length > JARING_KONEKSI;
    if (batas) batas.hidden = !banyak;
    const m = $('#mulai'); if (m && !sibuk) m.disabled = nm.length === 0;
  }

  function soal(i) {
    const s = kuis.questions[i];
    panggung(`
      <div class="p-atas"><span class="no">Soal ${i + 1} dari ${kuis.questions.length}</span><span class="sp"></span>
        <span id="terjawab" role="status"></span>
        <button class="btn sun sm" id="tutup" type="button">Tutup soal</button></div>
      <div class="bar" aria-hidden="true"><i id="bar"></i></div>
      <div class="soal-kepala"><div class="detik" id="detik" aria-label="Sisa waktu (detik)">${s.time}</div><p class="petunjuk">${petunjuk(s)}</p></div>
      <h1 class="soal-t">${esc(s.t)}</h1>
      ${s.img ? `<img class="soal-img" src="${esc(s.img)}" alt="">` : ''}
      <div class="tiles">${s.o.map((t, j) => `<div class="tile c${j}"><span class="huruf">${HURUF[j]}</span><span class="teks">${esc(t)}</span></div>`).join('')}</div>
      <p class="err-terang" id="er" role="alert"></p>`);
    $('#tutup').onclick = () => tutup(i);
  }
  function segarkanSoal(i) {
    const jd = peta(S.jadwal)[i]; if (!jd) return;
    const sisa = jd.batas - waktuServer(), total = jd.batas - jd.mulai;
    setTeks('#detik', String(Math.max(0, Math.ceil(sisa / 1000))));
    const bar = $('#bar'); if (bar) bar.style.width = Math.max(0, Math.min(100, (sisa / total) * 100)) + '%';
    const n = Object.keys(sahkan(peta(S.answers)[i], jd)).length, tot = pemain().length;
    setTeks('#terjawab', `${n} dari ${tot} sudah menjawab`);
    if (!menutup && (sisa <= -TUNGGU_TUTUP_MS || (tot > 0 && n >= tot))) tutup(i);
  }

  function daftarNama(uids) {
    if (!kuis.tampilNama || !uids.length) return '';
    const nm = uids.map(nama), tampil = nm.slice(0, 10).map(n => `<span class="chip kecil">${esc(n)}</span>`).join('');
    return `<div class="chip-daftar rata">${tampil}${nm.length > 10 ? `<span class="chip kecil">+${nm.length - 10} lainnya</span>` : ''}</div>`;
  }
  function papanPeringkat(maks) {
    const r = peringkat(S.players).slice(0, maks);
    if (!r.length) return '';
    return `<ol class="papan">${r.map(x => `<li><span class="urut">${x.urut}</span><span class="nm">${esc(x.nama)}</span><b>${x.skor}</b></li>`).join('')}</ol>`;
  }

  function kunci(i) {
    const s = kuis.questions[i], jd = peta(S.jadwal)[i], kompetisi = kuis.mode === 'kompetisi';
    const rekap = rekapOpsi(s.o.length, sahkan(peta(S.answers)[i], jd));
    const maks = Math.max(1, ...rekap.jumlah);
    const terakhir = i + 1 >= kuis.questions.length;
    panggung(`
      <div class="p-atas"><span class="no">Soal ${i + 1} dari ${kuis.questions.length}</span><span class="sp"></span>
        <span role="status">${rekap.total} dari ${pemain().length} menjawab</span></div>
      <h1 class="soal-t">${esc(s.t)}</h1>
      <div class="hasil">${s.o.map((t, j) => {
    const benar = kompetisi && s.key.includes(HURUF[j]);
    return `<div class="baris c${j} ${kompetisi ? (benar ? 'benar' : 'salah') : ''}">
          <span class="huruf">${HURUF[j]}</span><span class="teks">${esc(t)}${benar ? ' <b class="tanda">✓ benar</b>' : ''}</span>
          <span class="batang"><i style="width:${(rekap.jumlah[j] / maks) * 100}%"></i></span><b class="jml">${rekap.jumlah[j]}</b>
          ${daftarNama(rekap.penjawab[j])}</div>`;
  }).join('')}</div>
      ${kompetisi ? `<h2 class="p-judul">Peringkat sementara</h2>${papanPeringkat(5)}` : ''}
      <p class="err-terang" id="er" role="alert"></p>
      <div class="p-aksi"><button class="btn sun" id="lanjut" type="button">${terakhir ? 'Lihat hasil akhir' : 'Soal berikutnya'}</button></div>`);
    $('#lanjut').onclick = e => jalankan(lanjut, e.currentTarget);
  }

  function selesai() {
    if (!lepasAjakan) lepasAjakan = ajakSetelahSesi(uid);   // sekali per kunjungan ke layar hasil; penandanya ada di database
    const r = hasil(), kompetisi = kuis.mode === 'kompetisi', k = r.kesimpulan;
    const podium = kompetisi ? r.urut.slice(0, 3) : [];
    panggung(`
      <div class="p-atas"><b>${esc(kuis.judul)}</b><span class="sp"></span>${tombolKeluar}</div>
      <h1 class="p-judul besar">Permainan selesai</h1>
      <p class="p-tengah">${r.urut.length} peserta, ${kuis.questions.length} soal. Hasil sudah tersimpan di Riwayat.</p>
      ${daftarBelum('Tidak ikut')}
      ${k ? kesimpulanHtml(k) : ''}
      ${kompetisi ? `<div class="podium">${podium.map(x => `<div class="pod p${x.urut}"><span class="medali">${x.urut}</span><b>${esc(x.nama)}</b><span>${x.skor} poin</span></div>`).join('')}</div>
        <h2 class="p-judul">Seluruh peringkat</h2>${papanPeringkat(100)}` : ''}
      <h2 class="p-judul">Ringkasan jawaban</h2>
      <div class="ringkas">${kuis.questions.map((s, i) => {
    const rk = r.rekap[i], maks = Math.max(1, ...rk.jumlah);
    return `<div class="rk"><p><b>${i + 1}.</b> ${esc(s.t)} <span class="kecil">(${rk.total} menjawab)</span></p>${s.o.map((t, j) => `<div class="baris mini c${j} ${kompetisi && s.key.includes(HURUF[j]) ? 'benar' : ''}"><span class="huruf">${HURUF[j]}</span><span class="teks">${esc(t)}</span><span class="batang"><i style="width:${(rk.jumlah[j] / maks) * 100}%"></i></span><b class="jml">${rk.jumlah[j]}</b></div>`).join('')}</div>`;
  }).join('')}</div>
      <p class="err-terang" id="er" role="alert"></p>
      <div class="p-aksi"><button class="btn sun" id="unduh" type="button">Unduh hasil (Excel)</button>
        <button class="btn ghost-terang" id="roda" type="button" ${r.urut.length ? '' : 'disabled'}>Undi dari peserta (Roda Putar)</button>
        <button class="btn ghost-terang" id="akhir" type="button">Tutup sesi</button></div>`);
    $('#roda').onclick = e => jalankan(async () => {
      const id = await simpanRoda(uid, null, { judul: `Peserta ${kuis.judul}`.slice(0, 100), nama: r.urut.map(x => x.nama) });
      navigate(`/roda/${id}`);
    }, e.currentTarget);
    $('#unduh').onclick = async e => {
      const b = e.currentTarget;
      await jalankan(async () => {
        const x = await excel();
        unduh(`hasil-${namaBerkas(kuis.judul)}.xlsx`, await x.tulisExcelSheets(hasilKeSheet(r.meta, r.rinci)), x.TIPE_XLSX);
      }, b);
      b.disabled = false;
    };
    $('#akhir').onclick = () => { if (confirm('Tutup sesi? Peserta tidak lagi bisa melihat hasil. Riwayat tetap tersimpan.')) jalankan(async () => { await tutupSesi(pin, uid); navigate('/dasbor'); }); };
  }

  function kesimpulanHtml(k) {
    const kalimat = k.status === 'none' ? `${k.judul}. ${k.kalimat}.` : `${k.instansi} ${k.judul} ${k.kalimat}`;
    return `<section class="kesimpulan s-${k.status}" aria-label="Kesimpulan"><h2>Kesimpulan</h2>
      <p class="besar">${esc(kalimat.trim())}</p>
      ${k.persen === null ? '' : `<p class="kecil">${k.persen}% penilaian positif dari ${k.positif + k.negatif} ${esc(k.satuan || 'responden')}.</p>`}
      <ul>${k.kartu.filter(c => c.ringkas).map(c => `<li>${esc(c.ringkas)}</li>`).join('')}</ul></section>`;
  }

  /* ---------- sinkron dengan database ---------- */
  function sinkron() {
    const { status, index } = S.state;
    if (status !== STATUS.SOAL) menutup = false;
    const kunciTampil = `${status}:${index}`;
    if (kunciTampil !== tampilan) {
      tampilan = kunciTampil;
      if (status === STATUS.LOBI) lobi();
      else if (status === STATUS.SOAL) soal(index);
      else if (status === STATUS.KUNCI) kunci(index);
      else selesai();
    }
    if (status === STATUS.LOBI) segarkanLobi();
  }

  const off = pantauSesiGuru(pin, v => {
    if (pensiun) return;
    if (!v) { pesan('Sesi tidak ditemukan', 'Sesi ini sudah ditutup atau PIN-nya tidak ada.'); S = null; return; }
    S = v;
    lapor.perbarui(pemain().length);
    if (v.state && v.state.status === STATUS.LOBI && (v.jumlah || 0) !== pemain().length) {   // hitungan untuk teks di HP peserta, ditulis paling cepat tiap detik
      clearTimeout(timerJumlah);
      timerJumlah = setTimeout(() => {
        if (pensiun || !S || S.state.status !== STATUS.LOBI) return;
        const n = pemain().length;
        if ((S.jumlah || 0) !== n) tulisJumlah(pin, n);
      }, 1000);
    }
    if (!kuis) kuis = kuisDariSesi(v.quiz, v.kunci);
    sinkron();
  }, () => pesan('Tidak bisa membuka sesi', 'Anda tidak punya akses ke sesi ini, atau koneksi bermasalah.'));

  const jam = setInterval(() => {
    if (!S || !kuis || S.state.status !== STATUS.SOAL) return;
    segarkanSoal(S.state.index);
  }, 250);

  return { cleanup: () => { pensiun = true; clearTimeout(timerJumlah); if (lepasAjakan) lepasAjakan(); clearInterval(jam); off(); lapor.henti(); } };
}
