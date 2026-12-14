import { app, $, esc } from '../lib/dom.js';
import { state, keluar } from '../lib/session.js';
import { navigate } from '../router.js';
import { pantauKuis, hapusKuis, duplikasiKuis, muatKuis, simpanKuis } from '../lib/quizStore.js';
import { catatGuruAktif } from '../lib/analitikStore.js';
import { tampilkanSelamatDatang } from './selamatDatang.js';
import { avatarHtml, pasangAvatar } from '../lib/avatar.js';
import { sumberFoto } from '../lib/foto.js';
import { buatSesi, sesiAktif, bersihkanSesiLama, sinkronWaktu, muatRiwayat, muatRincian } from '../lib/sesiStore.js';
import { hasilKeSheet } from '../lib/sesi.js';
import { pantauPoll, simpanPoll, hapusPoll, duplikasiPoll, buatPolling, pollingAktif } from '../lib/pollStore.js';
import { buatTanya, tanyaAktif } from '../lib/tanyaStore.js';
import { bukaKelompok, kelompokAktif } from '../lib/kelompokStore.js';
import { pantauKelompokSimpan, hapusKelompokSimpan } from '../lib/kelompokSimpanStore.js';
import { siapkanIndeks } from '../lib/indeksStore.js';
import { pantauRoda, buatRodaBaru, hapusRoda, duplikasiRoda } from '../lib/rodaStore.js';
import { pollBaru, JENIS_POLL } from '../lib/polling.js';
import { kuisBaru, MODE } from '../lib/quiz.js';
import { keJSON, dariJSON, dariBaris, contohBaris, pastikanLengkap } from '../lib/exchange.js';
// excel.js (library .xlsx) dimuat saat dipakai saja, supaya halaman awal tidak ikut berat.
const excel = () => import('../lib/excel.js');
import { unduh, bacaFile, namaBerkas } from '../lib/file.js';
import { tautanDonasiHeader, kotakDukungan } from '../lib/donasi.js';
import { catatJumlah } from '../lib/statStore.js';
import { menuAksi, butirMenu, tautanMenu, pasangMenu } from '../lib/menu.js';
import { drawTimerAtur, pasangTimerAtur } from './timerAtur.js';
import { bacaPilihan } from '../lib/timerPref.js';

// Tab yang dibuka saat dasbor muncul berikutnya (mis. kembali dari layar timer); dipakai sekali.
export const awalDasbor = { tab: null };

export function kerangka(aktif, isi) {
  const nama = esc(state.profile ? state.profile.nama : '');
  app().innerHTML = `<header class="shell-top"><div class="in">
    <span class="mark" aria-label="Kuiskan" role="img">K</span>
    <nav style="display:flex;gap:4px;flex-wrap:wrap">
      <a href="/dasbor" data-link ${aktif === 'dasbor' ? 'aria-current="page"' : ''}>Dasbor</a>
      <a href="/riwayat" data-link ${aktif === 'riwayat' ? 'aria-current="page"' : ''}>Riwayat</a>
      <a href="/panduan" data-link>Panduan</a>
      ${state.isAdmin ? `<a href="/admin" data-link ${aktif === 'admin' ? 'aria-current="page"' : ''}>Admin</a>` : ''}
    </nav><span class="sp"></span>${tautanDonasiHeader()}<a class="who" href="/profil" data-link title="Profil" ${aktif === 'profil' ? 'aria-current="page"' : ''}>${avatarHtml(sumberFoto(state.foto, state.user && state.user.photoURL), state.profile && state.profile.nama, 'avatar-kecil')}<span class="who-nama">${nama}</span></a>
    <button class="link" id="out" type="button" style="color:var(--chalk)">Keluar</button></div></header>
    <main class="page" id="isi">${isi}</main>
    <footer class="page-foot">${kotakDukungan()}</footer>`;
  pasangAvatar();
  $('#out').onclick = () => keluar();
}

const JENIS = {
  kuis: { judul: 'Kuis' },
  polling: { judul: 'Polling', kosong: 'Belum ada polling', info: 'Kumpulkan pendapat peserta tanpa timer: pilihan ganda, awan kata, atau skala.' },
  roda: { judul: 'Roda Putar', kosong: 'Belum ada daftar nama', info: 'Undi nama dengan roda putar dan simpan daftar kelas.' },
  kelompok: { judul: 'Kelompok' },
  tanya: { judul: 'Tanya Jawab' },
  timer: { judul: 'Timer' }
};

export function halamanDasbor() {
  let tab = awalDasbor.tab && JENIS[awalDasbor.tab] ? awalDasbor.tab : 'kuis', daftar = null, off = null, pesan = '', pinAktif = null;
  awalDasbor.tab = null;
  const pilTimer = bacaPilihan(); let hentiTimer = null;
  let daftarPoll = null, daftarRoda = null, offPoll = null, offRoda = null, pollAktif = null, tanyaPin = null, judulTanya = '', kelompokPin = null, judulKelompok = '', daftarKelSimpan = null, offKelSimpan = null;
  const uid = state.user.uid;

  const aksiKuis = async (fn, ok) => {
    try { await fn(); pesan = ok || ''; } catch (e) { pesan = 'Gagal: ' + (e.message || 'coba lagi.'); }
    if (tab === 'kuis') drawIsi();
  };
  const buatDariKuis = k => aksiKuis(async () => { const id = await simpanKuis(uid, null, k); navigate(`/kuis/${id}/edit`); });

  function drawKuis() {
    const head = `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px">
      <button class="btn sun sm" id="baru" type="button">+ Buat kuis</button>
      <button class="btn ghost sm" id="imp" type="button">Impor (Excel / JSON)</button>
      <button class="link" id="contoh" type="button">Unduh contoh Excel</button>
      <input id="file" type="file" accept=".xlsx,.json" hidden></div>
      ${pinAktif ? `<div class="item sesi-aktif"><b>Ada sesi yang sedang berjalan</b> <span class="badge-pill">PIN ${esc(pinAktif)}</span> <a class="btn sun sm" href="/sesi/${esc(pinAktif)}" data-link>Lanjutkan sesi</a></div>` : ''}
      <p class="err" role="alert">${esc(pesan.startsWith('Gagal') ? pesan : '')}</p>
      <p class="note" role="status">${esc(pesan.startsWith('Gagal') ? '' : pesan)}</p>`;
    if (daftar === null) return head + '<p class="muted">Memuat…</p>';
    if (!daftar.length) return head + `<div class="empty"><h3>Belum ada kuis</h3><p>Mulai dari nol dengan tombol "+ Buat kuis", atau impor dari Excel/JSON.</p></div>`;
    return head + `<div class="daftar">${daftar.map(k => `<div class="item baris">
      <div class="info"><h3>${esc(k.judul)}</h3>
      <p class="muted"><span class="badge-pill">${k.mode === 'kompetisi' ? 'Kompetisi' : 'Survei'}</span> ${k.jumlah} soal</p></div>
      <div class="aksi">
        <button class="btn sun sm" data-a="main" data-id="${esc(k.id)}">Mainkan</button>
        ${menuAksi(
          tautanMenu('Ubah soal', `/kuis/${k.id}/edit`) +
          butirMenu('Duplikasi', `data-a="dup" data-id="${esc(k.id)}"`) +
          butirMenu('Ekspor kuis (JSON)', `data-a="exp" data-id="${esc(k.id)}" data-j="${esc(k.judul)}"`) +
          butirMenu('Unduh hasil (Excel)', `data-a="hasil" data-id="${esc(k.id)}" data-j="${esc(k.judul)}"`) +
          butirMenu('Hapus', `data-a="del" data-id="${esc(k.id)}" data-j="${esc(k.judul)}"`, { bahaya: true }))}
      </div></div>`).join('')}</div>`;
  }

  const aksiTab = async (nama, fn, ok) => {
    try { await fn(); pesan = ok || ''; } catch (e) { pesan = 'Gagal: ' + (e.message || 'coba lagi.'); }
    if (tab === nama) drawIsi();
  };

  function drawPolling() {
    const pesanHtml = pesan ? `<p class="${pesan.startsWith('Gagal') ? 'err' : 'note'}" role="status">${esc(pesan)}</p>` : '';
    const head = `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px">
      <button class="btn sun sm" id="baruPoll" type="button">+ Buat polling</button></div>${pesanHtml}
      ${pollAktif ? `<div class="item sesi-aktif"><b>Ada polling yang sedang berjalan</b> <span class="badge-pill">PIN ${esc(pollAktif)}</span> <a class="btn sun sm" href="/polling/${esc(pollAktif)}/sesi" data-link>Lanjutkan polling</a></div>` : ''}`;
    if (daftarPoll === null) return head + '<p class="muted">Memuat…</p>';
    if (!daftarPoll.length) return head + `<div class="empty"><h3>${JENIS.polling.kosong}</h3><p>${JENIS.polling.info}</p></div>`;
    return head + `<div class="daftar">${daftarPoll.map(p => `<div class="item baris">
      <div class="info"><h3>${esc(p.judul)}</h3>
      <p class="muted"><span class="badge-pill">${esc((JENIS_POLL[p.jenis] || JENIS_POLL.pilihan).judul)}</span> <span class="tanya">${esc(p.tanya)}</span></p></div>
      <div class="aksi">
        <button class="btn sun sm" data-p="main" data-id="${esc(p.id)}">Mainkan</button>
        ${menuAksi(
          tautanMenu('Ubah polling', `/polling/${p.id}/edit`) +
          butirMenu('Duplikasi', `data-p="dup" data-id="${esc(p.id)}"`) +
          butirMenu('Hapus', `data-p="del" data-id="${esc(p.id)}" data-j="${esc(p.judul)}"`, { bahaya: true }))}
      </div></div>`).join('')}</div>`;
  }

  function drawRoda() {
    const pesanHtml = pesan ? `<p class="${pesan.startsWith('Gagal') ? 'err' : 'note'}" role="status">${esc(pesan)}</p>` : '';
    const head = `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px">
      <button class="btn sun sm" id="baruRoda" type="button">+ Buat daftar nama</button></div>${pesanHtml}`;
    if (daftarRoda === null) return head + '<p class="muted">Memuat…</p>';
    if (!daftarRoda.length) return head + `<div class="empty"><h3>${JENIS.roda.kosong}</h3><p>${JENIS.roda.info}</p></div>`;
    return head + `<div class="daftar">${daftarRoda.map(r => `<div class="item baris">
      <div class="info"><h3>${esc(r.judul)}</h3>
      <p class="muted">${r.jumlah} nama</p></div>
      <div class="aksi">
        <a class="btn sun sm" href="/roda/${esc(r.id)}" data-link>Buka roda</a>
        ${menuAksi(
          butirMenu('Duplikasi', `data-r="dup" data-id="${esc(r.id)}"`) +
          butirMenu('Hapus', `data-r="del" data-id="${esc(r.id)}" data-j="${esc(r.judul)}"`, { bahaya: true }))}
      </div></div>`).join('')}</div>`;
  }

  function drawTanya() {
    const pesanHtml = pesan ? `<p class="${pesan.startsWith('Gagal') ? 'err' : 'note'}" role="status">${esc(pesan)}</p>` : '';
    return `${tanyaPin ? `<div class="item sesi-aktif"><b>Ada tanya jawab yang sedang berjalan</b> <span class="badge-pill">PIN ${esc(tanyaPin)}</span> <a class="btn sun sm" href="/tanya/${esc(tanyaPin)}" data-link>Lanjutkan tanya jawab</a></div>` : ''}
      <div class="item tj-mulai"><h3>Mulai tanya jawab</h3>
        <p class="muted">Peserta memasukkan PIN lalu mengirim pertanyaan tanpa nama. Teman bisa memberi suara, sehingga pertanyaan yang paling banyak ditanyakan naik ke atas layar. Tidak ada yang perlu disiapkan dulu.</p>
        <label for="tjJudul">Topik (boleh dikosongkan)</label>
        <input id="tjJudul" maxlength="100" autocomplete="off" placeholder="mis. Pecahan, Bab 3" value="${esc(judulTanya)}">
        <button class="btn sun sm" id="mulaiTanya" type="button" style="width:auto;margin-top:12px">Mulai tanya jawab</button></div>${pesanHtml}`;
  }
  function pasangTanya() {
    $('#tjJudul').oninput = e => { judulTanya = e.target.value; };
    $('#tjJudul').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#mulaiTanya').click(); } };
    $('#mulaiTanya').onclick = () => aksiTab('tanya', async () => { const pin = await buatTanya(uid, judulTanya); judulTanya = ''; navigate(`/tanya/${pin}`); });
  }

  function drawKelompok() {
    const pesanHtml = pesan ? `<p class="${pesan.startsWith('Gagal') ? 'err' : 'note'}" role="status">${esc(pesan)}</p>` : '';
    return `${kelompokPin ? `<div class="item sesi-aktif"><b>Ada sesi bagi kelompok yang sedang berjalan</b> <span class="badge-pill">PIN ${esc(kelompokPin)}</span> <a class="btn sun sm" href="/kelompok/${esc(kelompokPin)}" data-link>Lanjutkan</a></div>` : ''}
      <div class="grid kel-pilihan">
        <div class="item"><h3>Ketik nama</h3>
          <p class="muted">Ketik atau tempel daftar nama, atau ambil dari daftar Roda Putar yang sudah tersimpan. Lalu bagi menjadi kelompok acak dan tampilkan di proyektor.</p>
          <a class="btn sun sm" id="kelKetik" href="/kelompok" data-link style="width:auto">Bagi dari daftar nama</a></div>
        <div class="item"><h3>Siswa masuk sendiri</h3>
          <p class="muted">Siswa memindai QR atau memasukkan PIN lalu mengetik namanya. Setelah semua masuk, Anda membagi kelompok dan hasilnya tampil juga di HP tiap siswa.</p>
          <label for="kelJudul">Topik (boleh dikosongkan)</label>
          <input id="kelJudul" maxlength="100" autocomplete="off" placeholder="mis. Diskusi Bab 3" value="${esc(judulKelompok)}">
          <button class="btn sun sm" id="kelBuka" type="button" style="width:auto;margin-top:12px">Buka PIN dan QR</button></div>
      </div>${kelompokTersimpanHtml()}${pesanHtml}`;
  }
  // Kelompok yang pernah disimpan guru, untuk dibuka lagi di pertemuan berikutnya.
  function kelompokTersimpanHtml() {
    const kepala = '<h2 class="kel-simpan-judul">Kelompok tersimpan</h2>';
    if (daftarKelSimpan === null) return `${kepala}<p class="muted">Memuat…</p>`;
    if (!daftarKelSimpan.length) return `${kepala}<div class="empty"><h3>Belum ada kelompok tersimpan</h3><p>Setelah membagi kelompok, tekan <b>Simpan kelompok</b> agar daftarnya bisa dibuka lagi di pertemuan berikutnya.</p></div>`;
    return `${kepala}<div class="daftar" id="kelTersimpan">${daftarKelSimpan.map(k => `<div class="item baris">
      <div class="info"><h3>${esc(k.judul)}</h3><p class="muted">${k.jumlahKelompok} kelompok, ${k.jumlahNama} nama</p></div>
      <div class="aksi">
        <a class="btn sun sm" href="/kelompok-tersimpan/${esc(k.id)}" data-link>Buka</a>
        ${menuAksi(butirMenu('Hapus', `data-ks="del" data-id="${esc(k.id)}" data-j="${esc(k.judul)}"`, { bahaya: true }))}
      </div></div>`).join('')}</div>`;
  }
  function pasangKelompok() {
    document.querySelectorAll('[data-ks]').forEach(b => {
      b.onclick = () => {
        if (confirm(`Hapus kelompok "${b.dataset.j}"? Tindakan ini tidak bisa dibatalkan.`)) aksiTab('kelompok', () => hapusKelompokSimpan(uid, b.dataset.id), 'Kelompok dihapus.');
      };
    });
    $('#kelJudul').oninput = e => { judulKelompok = e.target.value; };
    $('#kelJudul').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#kelBuka').click(); } };
    $('#kelBuka').onclick = () => aksiTab('kelompok', async () => { const pin = await bukaKelompok(uid, judulKelompok); judulKelompok = ''; navigate(`/kelompok/${pin}`); });
  }

  function pasangPolling() {
    $('#baruPoll').onclick = () => aksiTab('polling', async () => { const id = await simpanPoll(uid, null, pollBaru()); navigate(`/polling/${id}/edit`); });
    document.querySelectorAll('[data-p]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.id, a = b.dataset.p;
        if (a === 'main') aksiTab('polling', async () => { const pin = await buatPolling(uid, id); navigate(`/polling/${pin}/sesi`); });
        else if (a === 'dup') aksiTab('polling', () => duplikasiPoll(uid, id), 'Polling diduplikasi.');
        else if (a === 'del' && confirm(`Hapus polling "${b.dataset.j}"? Tindakan ini tidak bisa dibatalkan.`)) aksiTab('polling', () => hapusPoll(uid, id), 'Polling dihapus.');
      };
    });
  }
  function pasangRoda() {
    $('#baruRoda').onclick = () => aksiTab('roda', async () => { const id = await buatRodaBaru(uid); navigate(`/roda/${id}`); });
    document.querySelectorAll('[data-r]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.id, a = b.dataset.r;
        if (a === 'dup') aksiTab('roda', () => duplikasiRoda(uid, id), 'Daftar diduplikasi.');
        else if (a === 'del' && confirm(`Hapus daftar "${b.dataset.j}"? Tindakan ini tidak bisa dibatalkan.`)) aksiTab('roda', () => hapusRoda(uid, id), 'Daftar dihapus.');
      };
    });
  }

  const lepasMenu = pasangMenu();   // menu "Kelola": tutup saat memilih butir, klik di luar, atau Esc

  function drawIsi() {
    // Halaman bisa sudah berganti (mis. setelah membuat kuis lalu pindah ke editor).
    if (!$('#tabisi')) return;
    if (hentiTimer) { hentiTimer(); hentiTimer = null; }
    $('#tabisi').innerHTML = tab === 'kuis' ? drawKuis() : tab === 'polling' ? drawPolling() : tab === 'tanya' ? drawTanya() : tab === 'kelompok' ? drawKelompok() : tab === 'timer' ? drawTimerAtur() : drawRoda();
    if (tab === 'timer') { hentiTimer = pasangTimerAtur(pilTimer); return; }
    if (tab === 'tanya') return pasangTanya();
    if (tab === 'kelompok') return pasangKelompok();
    if (tab === 'polling') return pasangPolling();
    if (tab === 'roda') return pasangRoda();
    $('#baru').onclick = () => buatDariKuis(kuisBaru());
    $('#contoh').onclick = () => aksiKuis(async () => { const x = await excel(); unduh('contoh-kuis.xlsx', await x.tulisExcel(contohBaris()), x.TIPE_XLSX); });
    $('#imp').onclick = () => $('#file').click();
    $('#file').onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      aksiKuis(async () => {
        const nama = f.name.toLowerCase();
        let k;
        if (nama.endsWith('.xlsx')) {
          k = dariBaris(await (await excel()).bacaExcel(f));
          k.judul = f.name.replace(/\.xlsx$/i, '').slice(0, 100) || k.judul;
        } else if (nama.endsWith('.json')) k = dariJSON(await bacaFile(f));
        else if (/\.(csv|xls)$/.test(nama)) throw new Error('Format ini tidak didukung. Simpan filenya sebagai Excel (.xlsx), lalu impor lagi.');
        else throw new Error('Format file tidak dikenal. Pakai file Excel (.xlsx) atau JSON.');
        const id = await simpanKuis(uid, null, pastikanLengkap(k)); navigate(`/kuis/${id}/edit`);
      });
    };
    document.querySelectorAll('[data-a]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.id, a = b.dataset.a;
        if (a === 'main') {
          aksiKuis(async () => {
            const pin = await buatSesi(uid, id);
            navigate(`/sesi/${pin}`);
          });
        }
        else if (a === 'dup') aksiKuis(() => duplikasiKuis(uid, id), 'Kuis diduplikasi.');
        else if (a === 'exp') aksiKuis(async () => {
          const k = await muatKuis(uid, id);
          unduh(`${namaBerkas(b.dataset.j)}.json`, keJSON(k), 'application/json');
        });
        else if (a === 'hasil') aksiKuis(async () => {
          // Hasil sesi terakhir yang selesai untuk kuis berjudul ini (riwayat dicocokkan lewat judul).
          const meta = (await muatRiwayat(uid)).find(m => m.judul === b.dataset.j);
          if (!meta) throw new Error('belum ada sesi yang selesai untuk kuis ini. Mainkan dulu sampai sesi diakhiri.');
          const rinci = await muatRincian(uid, meta.pin);
          if (!rinci) throw new Error('rincian hasil tidak ditemukan.');
          const x = await excel();
          unduh(`hasil-${namaBerkas(meta.judul)}-${meta.pin}.xlsx`, await x.tulisExcelSheets(hasilKeSheet(meta, rinci)), x.TIPE_XLSX);
        }, 'Hasil sesi terakhir diunduh. Hasil semua sesi ada di menu Riwayat.');
        else if (a === 'del' && confirm(`Hapus kuis "${b.dataset.j}"? Tindakan ini tidak bisa dibatalkan.`)) aksiKuis(() => hapusKuis(uid, id), 'Kuis dihapus.');
      };
    });
  }

  function draw() {
    kerangka('dasbor', `
      <h1>Halo, ${esc(state.profile.nama)} 👋</h1>
      <p class="muted">Semua kuis, polling, dan daftar roda di sini hanya bisa dilihat dan diubah oleh Anda.</p>
      <div class="tabs" role="tablist">
        ${Object.keys(JENIS).map(k => `<button class="tab" role="tab" data-t="${k}" aria-selected="${k === tab}">${JENIS[k].judul}</button>`).join('')}
      </div><div id="tabisi"></div>`);
    document.querySelectorAll('.tab').forEach(b => { b.onclick = () => { tab = b.dataset.t; pesan = ''; draw(); }; });
    drawIsi();
  }
  draw();
  // Sesi dan polling lama (lebih dari 24 jam) dibersihkan dulu, baru dicari yang masih berjalan.
  sinkronWaktu();
  catatGuruAktif(uid);
  // Guru yang baru pertama kali masuk melihat sambutan dan tawaran panduan (sekali seumur hidup akun).
  let sambutan = null, masihDibuka = true;
  // Hasil hitung login dipakai sekali saja: kembali ke dasbor dari halaman lain dalam sesi yang sama tidak menampilkannya lagi.
  const hitung = state.hitungLogin; state.hitungLogin = null;
  Promise.resolve(hitung).then(n => { if (n === 1 && masihDibuka && $('#isi')) sambutan = tampilkanSelamatDatang(state.profile && state.profile.nama); }).catch(() => {});
  const bersih = bersihkanSesiLama(uid);
  bersih.then(() => pollingAktif(uid)).then(p => { pollAktif = p; if (p && tab === 'polling' && $('#tabisi')) drawIsi(); });
  bersih.then(() => kelompokAktif(uid)).then(p => { kelompokPin = p; if (p && tab === 'kelompok' && $('#tabisi')) drawIsi(); });
  bersih.then(() => tanyaAktif(uid)).then(p => { tanyaPin = p; if (p && tab === 'tanya' && $('#tabisi')) drawIsi(); });
  offPoll = pantauPoll(uid, l => { daftarPoll = l; catatJumlah(uid, 'polling', l.length); if (tab === 'polling' && $('#tabisi')) drawIsi(); }, () => { daftarPoll = []; });
  bersih.then(() => sesiAktif(uid)).then(p => { pinAktif = p; if (p && tab === 'kuis' && $('#tabisi')) drawIsi(); });
  // Daftar kuis, roda, dan kelompok tersimpan dibaca dari indeks kecil. Akun lama diisi indeksnya sekali dulu; bila gagal, jalur lama dipakai.
  siapkanIndeks(uid).then(pakai => {
    if (!masihDibuka) return;
    offRoda = pantauRoda(uid, l => { daftarRoda = l; catatJumlah(uid, 'roda', l.length); if ((tab === 'roda' || tab === 'kuis') && $('#tabisi')) drawIsi(); }, () => { daftarRoda = []; }, pakai);
    offKelSimpan = pantauKelompokSimpan(uid, l => { daftarKelSimpan = l; if (tab === 'kelompok' && $('#tabisi')) drawIsi(); }, () => { daftarKelSimpan = []; }, pakai);
    off = pantauKuis(uid, l => { daftar = l; catatJumlah(uid, 'kuis', l.length); if (tab === 'kuis' && $('#tabisi')) drawIsi(); }, () => { daftar = []; pesan = 'Gagal: tidak bisa membaca daftar kuis.'; if (tab === 'kuis') drawIsi(); }, pakai);
  });
  return { cleanup: () => { masihDibuka = false; if (sambutan) sambutan.tutup(); lepasMenu(); if (hentiTimer) hentiTimer(); if (off) off(); if (offPoll) offPoll(); if (offRoda) offRoda(); if (offKelSimpan) offKelSimpan(); } };
}
