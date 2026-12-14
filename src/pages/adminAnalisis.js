// Admin > Analisis: ringkasan pemakaian Kuiskan (guru aktif, sesi, peserta, jam belajar interaktif) untuk bahan proposal.
// Sumber: penghitung harian di analitik/ (lihat src/lib/analitik.js). Tidak ada nama atau data pribadi di sini.
import { ref, onValue } from 'firebase/database';
import { db } from '../firebase.js';
import { $, esc } from '../lib/dom.js';
import { kerangka } from './dasbor.js';
import { tabAdmin } from './adminTab.js';
import { pantauAnalitik } from '../lib/analitikStore.js';
import { grafikBatang } from '../lib/grafik.js';
import { cfAktif } from '../lib/cfAnalytics.js';
import { unduh } from '../lib/file.js';
import {
  JENIS_SESI, NAMA_JENIS, NAMA_ALAT, tingkatKlik, rentangHari, kunciHari, ringkas, hariPertama, tanggalPendek,
  formatAngka, formatDesimal, formatJam, analisisKeSheet
} from '../lib/analitik.js';

const PERIODE = [7, 30, 90];

function pasangTooltip(akar) {
  akar.querySelectorAll('.gf').forEach(f => {
    const tip = f.querySelector('.gf-tip'), kotak = f.querySelector('.gf-kotak');
    const tampil = e => {
      const r = e.target.closest && e.target.closest('rect[data-teks]');
      if (!r) { tip.hidden = true; return; }
      const b = kotak.getBoundingClientRect();
      tip.textContent = r.dataset.teks; tip.hidden = false;
      tip.style.left = `${Math.min(Math.max(e.clientX - b.left, 40), b.width - 40)}px`;
    };
    kotak.addEventListener('pointermove', tampil);
    kotak.addEventListener('pointerdown', tampil);
    kotak.addEventListener('pointerleave', () => { tip.hidden = true; });
  });
}

export function halamanAdminAnalisis() {
  kerangka('admin', `${tabAdmin('analisis')}
    <div class="admin-head"><h1>Analisis pemakaian</h1>
      <div class="admin-urut"><label for="periode">Periode</label>
        <select id="periode">${PERIODE.map(n => `<option value="${n}">${n} hari terakhir</option>`).join('')}</select></div></div>
    <p class="muted" id="catatan">Memuat…</p>
    <div id="isiAnalisis"></div>`);

  let data = null, users = null, periode = 30;
  const jumlahGuru = () => (users ? Object.keys(users).length : null);

  const gambar = () => {
    if (data === null) return;
    const kunci = rentangHari(periode), r = ringkas(data.hari, data.guru, kunci);
    const hariIni = ringkas(data.hari, data.guru, [kunciHari(Date.now())]).dukung;
    const awal = hariPertama(data.hari, data.guru);
    const baru = users ? Object.values(users).filter(u => u && u.createdAt && kunciHari(u.createdAt) >= kunci[0]).length : null;
    $('#catatan').textContent = awal
      ? `Dihitung per hari menurut WIB. Pencatatan dimulai ${tanggalPendek(awal)}; hari sebelumnya belum tercatat. Hanya angka gabungan, tanpa nama atau data pribadi.`
      : 'Belum ada data. Angka muncul setelah guru membuka dasbor dan menjalankan sesi.';
    const ubin = (k, nilai, ket) => `<div class="ubin" data-k="${k}"><div class="ubin-nilai">${nilai}</div><div class="ubin-ket">${ket}</div></div>`;
    // Lebar diagram mengikuti lebar layar supaya huruf pada sumbu tetap terbaca (1 kolom di HP, 2 kolom di layar lebar).
    const lebarIsi = Math.max(300, $('#isiAnalisis').clientWidth || 640), duaKolom = window.innerWidth >= 900;
    const wBesar = lebarIsi - 30, wKecil = duaKolom ? (lebarIsi - 18) / 2 - 30 : wBesar;
    const seri = f => r.harian.map(x => ({ k: x.k, v: x[f] }));
    const maksJenis = Math.max(1, ...JENIS_SESI.map(j => r.perJenis[j].sesi));
    $('#isiAnalisis').innerHTML = `
      <div class="ubin-baris">
        ${ubin('guru', formatAngka(r.guruAktif), `guru aktif${jumlahGuru() !== null ? ` dari ${formatAngka(jumlahGuru())} terdaftar` : ''}`)}
        ${ubin('sesi', formatAngka(r.sesi), 'sesi dimainkan')}
        ${ubin('peserta', formatAngka(r.peserta), 'peserta bergabung')}
        ${ubin('jam', formatJam(r.menitPeserta), 'waktu belajar interaktif')}
        ${ubin('rata', formatDesimal(r.rataPeserta), 'rata-rata peserta per sesi')}
        ${baru === null ? '' : ubin('baru', formatAngka(baru), 'guru baru mendaftar')}
      </div>
      <p class="muted kecil">“Waktu belajar interaktif” = jumlah menit setiap peserta berada dalam sesi yang sedang berjalan (peserta × menit).
        Peserta dihitung per kali bergabung, bukan orang unik, karena peserta memang tanpa akun.</p>
      <div class="gf-grid-halaman">
        ${grafikBatang('gfSesi', 'Sesi per hari', seri('sesi'), 'sesi', wBesar)}
        ${grafikBatang('gfPeserta', 'Peserta per hari', seri('peserta'), 'peserta', wKecil)}
        ${grafikBatang('gfGuru', 'Guru aktif per hari', seri('guruAktif'), 'guru', wKecil)}
      </div>
      <h2 class="h-kecil">Menurut jenis kegiatan</h2>
      <div class="tabel-gulung"><table class="tabel-admin" id="tabJenis"><thead><tr><th>Jenis</th><th class="bar-sel">Sesi</th><th class="num">Jumlah sesi</th><th class="num">Peserta</th></tr></thead><tbody>
        ${JENIS_SESI.map(j => `<tr><td>${NAMA_JENIS[j]}</td><td class="bar-sel"><span class="bar-dalam" style="width:${Math.round((r.perJenis[j].sesi / maksJenis) * 100)}%"></span></td>
          <td class="num">${formatAngka(r.perJenis[j].sesi)}</td><td class="num">${formatAngka(r.perJenis[j].peserta)}</td></tr>`).join('')}
      </tbody></table></div>
      <h2 class="h-kecil">Alat tanpa sesi</h2>
      <p class="muted kecil">${Object.keys(NAMA_ALAT).map(a => `${NAMA_ALAT[a]}: <b>${formatAngka(r.alat[a] || 0)}</b>`).join(' · ')}</p>
      <h2 class="h-kecil">Dukungan sukarela</h2>
      <h3 class="h-kecil2">Hari ini <span class="muted">(${tanggalPendek(kunciHari(Date.now()))}, menurut WIB)</span></h3>
      <div class="ubin-baris" id="ubinDukungHariIni">
        ${ubin('hi-tampil', formatAngka(hariIni.ajakanTampil), 'ajakan ditampilkan')}
        ${ubin('hi-klik', formatAngka(hariIni.ajakanKlik), 'klik “Dukung Kuiskan” di ajakan')}
        ${ubin('hi-tingkat', `${formatDesimal(tingkatKlik(hariIni.ajakanTampil, hariIni.ajakanKlik))}%`, 'ajakan yang diklik')}
        ${ubin('hi-nanti', formatAngka(hariIni.ajakanNanti), 'klik “Nanti saja”')}
        ${ubin('hi-header', formatAngka(hariIni.klikHeader), 'klik Dukung di header')}
        ${ubin('hi-footer', formatAngka(hariIni.klikFooter), 'klik Dukung di bawah halaman')}
      </div>
      <h3 class="h-kecil2">${periode} hari terakhir</h3>
      <div class="ubin-baris" id="ubinDukung">
        ${ubin('dk-tampil', formatAngka(r.dukung.ajakanTampil), 'ajakan ditampilkan')}
        ${ubin('dk-klik', formatAngka(r.dukung.ajakanKlik), 'klik “Dukung Kuiskan” di ajakan')}
        ${ubin('dk-tingkat', `${formatDesimal(tingkatKlik(r.dukung.ajakanTampil, r.dukung.ajakanKlik))}%`, 'ajakan yang diklik')}
        ${ubin('dk-nanti', formatAngka(r.dukung.ajakanNanti), 'klik “Nanti saja”')}
        ${ubin('dk-header', formatAngka(r.dukung.klikHeader), 'klik Dukung di header')}
        ${ubin('dk-footer', formatAngka(r.dukung.klikFooter), 'klik Dukung di bawah halaman')}
      </div>
      <p class="muted kecil">Yang dihitung hanya <b>klik</b>, bukan pembayaran: transfer lewat QRIS tidak terlihat oleh Kuiskan, jadi jumlah donatur sebenarnya bisa lebih kecil.
        Ajakan yang ditutup dengan Esc atau ketuk di luar kotak tidak masuk hitungan klik maupun “Nanti saja”. Tombol header dan bawah halaman dihitung sekali per kali halaman dimuat. Hanya angka gabungan, tanpa identitas guru.</p>
      <details class="gf-tabel"><summary>Lihat tabel harian</summary>
        <div class="tabel-gulung"><table class="tabel-admin" id="tabHarian"><thead><tr><th>Tanggal</th><th class="num">Guru aktif</th><th class="num">Sesi</th><th class="num">Peserta</th><th class="num">Menit-peserta</th></tr></thead><tbody>
          ${[...r.harian].reverse().map(x => `<tr><td>${tanggalPendek(x.k)}</td><td class="num">${x.guruAktif}</td><td class="num">${x.sesi}</td><td class="num">${x.peserta}</td><td class="num">${formatAngka(x.menitPeserta)}</td></tr>`).join('')}
        </tbody></table></div></details>
      <div class="aksi-analisis"><button class="btn sm" id="unduhAnalisis" type="button">Unduh ringkasan (Excel)</button></div>
      <div class="kartu-cf" id="kartuCf"><b>Kunjungan, wilayah, dan perangkat</b>
        ${cfAktif
          ? '<p class="muted">Cloudflare Web Analytics <b>aktif</b>. Lihat data kunjungan, wilayah, perangkat, dan lama kunjungan di dasbor Cloudflare (menu Analytics &amp; logs &rarr; Web Analytics).</p>'
          : '<p class="muted">Cloudflare Web Analytics <b>belum aktif</b>. Daftar gratis di Cloudflare (Analytics &amp; logs &rarr; Web Analytics &rarr; Add a site), salin token beacon-nya, lalu isi variabel lingkungan <code>VITE_CF_ANALYTICS_TOKEN</code> di Netlify dan deploy ulang. Data wilayah dan lama kunjungan baru terisi setelah itu.</p>'}
        <p class="muted kecil">Penjelasan untuk pengguna ada di halaman <a href="/privasi" data-link>Privasi</a>.</p></div>`;
    pasangTooltip($('#isiAnalisis'));
    $('#unduhAnalisis').onclick = async e => {
      const b = e.currentTarget; b.disabled = true;
      try {
        const x = await import('../lib/excel.js');
        unduh(`analisis-kuiskan-${kunci[0]}-${kunci[kunci.length - 1]}.xlsx`, await x.tulisExcelSheets(analisisKeSheet(r, kunci, { guruTerdaftar: jumlahGuru() })), x.TIPE_XLSX);
      } finally { b.disabled = false; }
    };
  };

  $('#periode').value = String(periode);
  $('#periode').onchange = e => { periode = +e.target.value || 30; gambar(); };
  const gagal = () => { $('#isiAnalisis').innerHTML = '<p class="err">Gagal membaca data analisis. Pastikan aturan database terbaru sudah dipublikasikan.</p>'; $('#catatan').textContent = ''; };
  let tundaUkur = null;
  const ukurUlang = () => { clearTimeout(tundaUkur); tundaUkur = setTimeout(gambar, 150); };
  window.addEventListener('resize', ukurUlang);
  const off = pantauAnalitik(d => { data = d; gambar(); }, gagal);
  const offUsers = onValue(ref(db, 'users'), s => { users = s.val() || {}; gambar(); }, () => { /* hitungan guru terdaftar tidak tersedia */ });
  return { cleanup: () => { off(); offUsers(); clearTimeout(tundaUkur); window.removeEventListener('resize', ukurUlang); } };
}
