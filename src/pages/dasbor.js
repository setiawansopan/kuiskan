import { app, $, esc } from '../lib/dom.js';
import { state, keluar } from '../lib/session.js';

export function kerangka(aktif, isi) {
  const nama = esc(state.profile ? state.profile.nama : '');
  app().innerHTML = `<header class="shell-top"><div class="in">
    <span class="mark">7</span><b>Kuis Interaktif</b>
    <nav style="display:flex;gap:4px;flex-wrap:wrap">
      <a href="/dasbor" data-link ${aktif === 'dasbor' ? 'aria-current="page"' : ''}>Dasbor</a>
      <a href="/riwayat" data-link ${aktif === 'riwayat' ? 'aria-current="page"' : ''}>Riwayat</a>
      ${state.isAdmin ? `<a href="/admin" data-link ${aktif === 'admin' ? 'aria-current="page"' : ''}>Admin</a>` : ''}
    </nav><span class="sp"></span><span class="who">${nama}</span>
    <button class="link" id="out" type="button">Keluar</button></div></header>
    <main class="page" id="isi">${isi}</main>`;
  $('#out').onclick = () => keluar();
}

const JENIS = {
  kuis: { judul: 'Kuis', kosong: 'Belum ada kuis', tombol: 'Buat kuis', info: 'Buat kuis mode Survei atau Kompetisi, lalu mainkan bersama peserta.' },
  polling: { judul: 'Polling', kosong: 'Belum ada polling', tombol: 'Buat polling', info: 'Kumpulkan pendapat peserta tanpa timer: pilihan ganda, awan kata, atau skala.' },
  roda: { judul: 'Roda Putar', kosong: 'Belum ada daftar nama', tombol: 'Buat daftar nama', info: 'Undi nama dengan roda putar. Simpan daftar kelas agar bisa dipakai lagi.' }
};

export function halamanDasbor() {
  let tab = 'kuis';
  const draw = () => {
    const j = JENIS[tab];
    kerangka('dasbor', `
      <h1>Halo, ${esc(state.profile.nama)} 👋</h1>
      <p class="muted">Semua kuis, polling, dan daftar roda di sini hanya bisa dilihat dan diubah oleh Anda.</p>
      <div class="tabs" role="tablist">
        ${Object.keys(JENIS).map(k => `<button class="tab" role="tab" data-t="${k}" aria-selected="${k === tab}">${JENIS[k].judul}</button>`).join('')}
      </div>
      <div class="empty"><h3>${j.kosong}</h3><p>${j.info}</p>
        <button class="btn sun sm" type="button" disabled title="Tersedia di tahap berikutnya">${j.tombol}</button></div>`);
    document.querySelectorAll('.tab').forEach(b => { b.onclick = () => { tab = b.dataset.t; draw(); }; });
  };
  draw();
}
