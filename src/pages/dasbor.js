import { app, $, esc } from '../lib/dom.js';
import { state, keluar } from '../lib/session.js';
import { navigate } from '../router.js';
import { pantauKuis, hapusKuis, duplikasiKuis, muatKuis, simpanKuis } from '../lib/quizStore.js';
import { buatSesi, sesiAktif } from '../lib/sesiStore.js';
import { kuisBaru, normalKuis, MODE } from '../lib/quiz.js';
import { keJSON, dariJSON, dariBaris, contohBaris, pastikanLengkap } from '../lib/exchange.js';
// excel.js (library .xlsx) dimuat saat dipakai saja, supaya halaman awal tidak ikut berat.
const excel = () => import('../lib/excel.js');
import { KAIH7 } from '../templates/kaih7.js';
import { unduh, bacaFile, namaBerkas } from '../lib/file.js';

export function kerangka(aktif, isi) {
  const nama = esc(state.profile ? state.profile.nama : '');
  app().innerHTML = `<header class="shell-top"><div class="in">
    <span class="mark">7</span><b>Kuis Interaktif</b>
    <nav style="display:flex;gap:4px;flex-wrap:wrap">
      <a href="/dasbor" data-link ${aktif === 'dasbor' ? 'aria-current="page"' : ''}>Dasbor</a>
      <a href="/riwayat" data-link ${aktif === 'riwayat' ? 'aria-current="page"' : ''}>Riwayat</a>
      ${state.isAdmin ? `<a href="/admin" data-link ${aktif === 'admin' ? 'aria-current="page"' : ''}>Admin</a>` : ''}
    </nav><span class="sp"></span><span class="who">${nama}</span>
    <button class="link" id="out" type="button" style="color:var(--chalk)">Keluar</button></div></header>
    <main class="page" id="isi">${isi}</main>`;
  $('#out').onclick = () => keluar();
}

const JENIS = {
  kuis: { judul: 'Kuis' },
  polling: { judul: 'Polling', kosong: 'Belum ada polling', info: 'Kumpulkan pendapat peserta tanpa timer: pilihan ganda, awan kata, atau skala. Tersedia di tahap berikutnya.' },
  roda: { judul: 'Roda Putar', kosong: 'Belum ada daftar nama', info: 'Undi nama dengan roda putar dan simpan daftar kelas. Tersedia di tahap berikutnya.' }
};

export function halamanDasbor() {
  let tab = 'kuis', daftar = null, off = null, pesan = '', pinAktif = null;
  const uid = state.user.uid;

  const aksiKuis = async (fn, ok) => {
    try { await fn(); pesan = ok || ''; } catch (e) { pesan = 'Gagal: ' + (e.message || 'coba lagi.'); }
    if (tab === 'kuis') drawIsi();
  };
  const buatDariKuis = k => aksiKuis(async () => { const id = await simpanKuis(uid, null, k); navigate(`/kuis/${id}/edit`); });

  function drawKuis() {
    const head = `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px">
      <button class="btn sun sm" id="baru" type="button">+ Buat kuis</button>
      <button class="btn ghost sm" id="tpl" type="button">Pakai template 7 KAIH</button>
      <button class="btn ghost sm" id="imp" type="button">Impor (Excel / JSON)</button>
      <button class="link" id="contoh" type="button">Unduh contoh Excel</button>
      <input id="file" type="file" accept=".xlsx,.json" hidden></div>
      ${pinAktif ? `<div class="item sesi-aktif"><b>Ada sesi yang sedang berjalan</b> <span class="badge-pill">PIN ${esc(pinAktif)}</span> <a class="btn sun sm" href="/sesi/${esc(pinAktif)}" data-link>Lanjutkan sesi</a></div>` : ''}
      <p class="err" role="alert">${esc(pesan.startsWith('Gagal') ? pesan : '')}</p>
      <p class="note" role="status">${esc(pesan.startsWith('Gagal') ? '' : pesan)}</p>`;
    if (daftar === null) return head + '<p class="muted">Memuat…</p>';
    if (!daftar.length) return head + `<div class="empty"><h3>Belum ada kuis</h3><p>Mulai dari nol, atau pakai template 7 KAIH sebagai contoh.</p></div>`;
    return head + `<div class="grid">${daftar.map(k => `<div class="item">
      <h3 style="margin:0 0 4px">${esc(k.judul)}</h3>
      <p class="muted" style="margin:0 0 12px"><span class="badge-pill">${k.mode === 'kompetisi' ? 'Kompetisi' : 'Survei'}</span> ${k.jumlah} soal</p>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <a class="btn sm" href="/kuis/${esc(k.id)}/edit" data-link>Ubah</a>
        <button class="btn sun sm" data-a="main" data-id="${esc(k.id)}">Mainkan</button>
        <button class="btn ghost sm" data-a="dup" data-id="${esc(k.id)}">Duplikasi</button>
        <button class="btn ghost sm" data-a="exp" data-id="${esc(k.id)}" data-j="${esc(k.judul)}">Ekspor</button>
        <button class="btn ghost sm" data-a="del" data-id="${esc(k.id)}" data-j="${esc(k.judul)}">Hapus</button>
      </div></div>`).join('')}</div>`;
  }

  function drawIsi() {
    const j = JENIS[tab];
    // Halaman bisa sudah berganti (mis. setelah membuat kuis lalu pindah ke editor).
    if (!$('#tabisi')) return;
    $('#tabisi').innerHTML = tab === 'kuis' ? drawKuis()
      : `<div class="empty"><h3>${j.kosong}</h3><p>${j.info}</p></div>`;
    if (tab !== 'kuis') return;
    $('#baru').onclick = () => buatDariKuis(kuisBaru());
    $('#tpl').onclick = () => buatDariKuis(normalKuis(KAIH7));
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
        if (a === 'main') aksiKuis(async () => { const pin = await buatSesi(uid, id); navigate(`/sesi/${pin}`); });
        else if (a === 'dup') aksiKuis(() => duplikasiKuis(uid, id), 'Kuis diduplikasi.');
        else if (a === 'exp') aksiKuis(async () => {
          const k = await muatKuis(uid, id);
          unduh(`${namaBerkas(b.dataset.j)}.json`, keJSON(k), 'application/json');
        });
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
  sesiAktif(uid).then(p => { pinAktif = p; if (p && tab === 'kuis' && $('#tabisi')) drawIsi(); });
  off = pantauKuis(uid, l => { daftar = l; if (tab === 'kuis' && $('#tabisi')) drawIsi(); }, () => { daftar = []; pesan = 'Gagal: tidak bisa membaca daftar kuis.'; if (tab === 'kuis') drawIsi(); });
  return { cleanup: () => off && off() };
}
