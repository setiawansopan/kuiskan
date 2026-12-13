import { ref, onValue, update } from 'firebase/database';
import { ringkasProfil } from '../lib/profil.js';
import { db } from '../firebase.js';
import { $, esc } from '../lib/dom.js';
import { kerangka } from './dasbor.js';
import { buatAkunGuru, kirimResetSandi } from '../lib/akunStore.js';
import { pantauStat } from '../lib/statStore.js';
import { pesanError } from '../lib/session.js';
import { tabAdmin } from './adminTab.js';
import { menuAksi, butirMenu, pasangMenu } from '../lib/menu.js';
import { susunDetail } from '../lib/detailAkun.js';
import { bacaFoto } from '../lib/fotoStore.js';
import { avatarHtml, pasangAvatar } from '../lib/avatar.js';

export function halamanAdmin() {
  kerangka('admin', `${tabAdmin('pengguna')}<div class="admin-head"><h1>Pengguna</h1>
      <button class="btn sun sm" id="buka" type="button">+ Tambah pengguna</button></div>
    <p class="note" id="info" role="status"></p>
    <div class="admin-urut"><label for="urut">Urutkan</label>
      <select id="urut"><option value="baru">Terbaru mendaftar</option><option value="login">Paling sering login</option>
        <option value="terakhir">Terakhir masuk</option><option value="nama">Nama (A–Z)</option></select></div>
    <dialog id="dlg" class="modal" aria-labelledby="dlgJudul">
      <form id="tambah" novalidate>
        <div class="modal-head"><h2 id="dlgJudul">Tambah pengguna</h2>
          <button class="link" id="tutup" type="button" aria-label="Tutup">✕</button></div>
        <label for="tNama">Nama</label><input id="tNama" maxlength="60" autocomplete="off" required>
        <label for="tUser">Username</label><input id="tUser" maxlength="20" autocomplete="off" autocapitalize="none" placeholder="mis. bu_sari" required>
        <label for="tEmail">Email</label><input id="tEmail" type="email" autocomplete="off" required>
        <label for="tPw">Kata sandi awal</label><input id="tPw" type="text" minlength="6" autocomplete="off" placeholder="minimal 6 karakter" required>
        <p class="err" id="tEr" role="alert"></p>
        <div class="modal-aksi"><button class="btn ghost" id="batal" type="button">Batal</button>
          <button class="btn" type="submit">Tambah</button></div>
      </form>
    </dialog>
    <dialog id="dlgDetail" class="modal modal-lebar" aria-labelledby="detJudul">
      <div class="modal-head"><h2 id="detJudul">Detail pengguna</h2>
        <button class="link" id="detTutup" type="button" aria-label="Tutup">✕</button></div>
      <div id="detIsi"></div>
      <div class="modal-aksi"><button class="btn ghost" id="detSelesai" type="button">Tutup</button></div>
    </dialog>
    <div id="daftar"><p class="muted">Memuat…</p></div>`);

  const dlg = $('#dlg'), info = $('#info');
  const tutup = () => dlg.close();
  $('#buka').onclick = () => { $('#tambah').reset(); $('#tEr').textContent = ''; dlg.showModal(); $('#tNama').focus(); };
  $('#tutup').onclick = tutup;
  $('#batal').onclick = tutup;
  dlg.addEventListener('click', e => { if (e.target === dlg) tutup(); });   // klik di luar kotak menutup

  $('#tambah').onsubmit = async e => {
    e.preventDefault();
    const er = $('#tEr'); er.textContent = '';
    const nama = $('#tNama').value.trim(), username = $('#tUser').value, email = $('#tEmail').value.trim(), pw = $('#tPw').value;
    if (!nama || !email || !pw) return void (er.textContent = 'Nama, username, email, dan kata sandi wajib diisi.');
    const btn = e.submitter; if (btn) btn.disabled = true;
    try {
      await buatAkunGuru({ nama, username, email, pw });
      info.textContent = `Akun ${nama} dibuat. Berikan username/email dan kata sandi awal itu kepadanya.`;
      tutup();
    } catch (x) { er.textContent = pesanError(x); }
    if (btn) btn.disabled = false;
  };

  // Detail satu pengguna: profil, status, dan angka aktivitas. Foto dibaca terpisah saat dibuka.
  const dlgDet = $('#dlgDetail');
  let idDetail = null, fotoDetail = null;
  const isiDetail = () => {
    const u = users && users[idDetail];
    if (!u) { $('#detIsi').innerHTML = '<p class="muted">Data pengguna ini tidak ditemukan.</p>'; return; }
    $('#detIsi').innerHTML = `<div class="detail-atas">${avatarHtml(fotoDetail, u.nama, 'avatar-besar')}
        <div><strong>${esc(u.nama)}</strong><br><span class="badge-pill ${u.disabled ? 'off' : ''}">${u.disabled ? 'Nonaktif' : 'Aktif'}</span></div></div>
      ${susunDetail(u, stat[idDetail], idDetail).map(b => `<h3 class="detail-judul">${esc(b.judul)}</h3>
        <dl class="detail-daftar">${b.baris.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`).join('')}
      <p class="muted detail-cat">Isi kuis, polling, dan nama siswa tidak ditampilkan di sini.</p>`;
    pasangAvatar($('#detIsi'));
  };
  const bukaDetail = async id => {
    idDetail = id; fotoDetail = null; isiDetail(); dlgDet.showModal();
    const foto = await bacaFoto(id);
    if (idDetail === id && foto) { fotoDetail = foto; isiDetail(); }
  };
  const tutupDetail = () => { idDetail = null; dlgDet.close(); };
  $('#detTutup').onclick = tutupDetail;
  $('#detSelesai').onclick = tutupDetail;
  dlgDet.addEventListener('click', e => { if (e.target === dlgDet) tutupDetail(); });
  dlgDet.addEventListener('close', () => { idDetail = null; });

  let users = null, stat = {};
  const jml = (uid, k) => { const n = stat[uid] && stat[uid][k]; return typeof n === 'number' ? n : '–'; };
  const angka = (uid, k) => { const n = stat[uid] && stat[uid][k]; return typeof n === 'number' ? n : 0; };
  const waktu = uid => {
    const t = angka(uid, 'terakhir');
    return t ? new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '–';
  };
  const urutan = {
    baru: (a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0),
    login: (a, b) => angka(b[0], 'login') - angka(a[0], 'login') || angka(b[0], 'terakhir') - angka(a[0], 'terakhir') || urutan.baru(a, b),
    terakhir: (a, b) => angka(b[0], 'terakhir') - angka(a[0], 'terakhir') || urutan.baru(a, b),
    nama: (a, b) => String(a[1].nama || '').localeCompare(String(b[1].nama || ''), 'id') || urutan.baru(a, b)
  };
  const gambar = () => {
    if (users === null) return;
    const rows = Object.entries(users).sort(urutan[$('#urut').value] || urutan.baru);
    const terbuka = document.querySelector('#daftar details.menu[open] [data-id]');   // menu yang sedang terbuka tetap terbuka
    const idTerbuka = terbuka && terbuka.dataset.id;
    $('#daftar').innerHTML = `<p class="muted">${rows.length} akun terdaftar. Akun yang dinonaktifkan tidak bisa masuk.
        Jumlah kuis, polling, dan roda diperbarui saat pengguna membuka dasbor. "Login" bertambah satu setiap guru membuka Kuiskan
        di sesi browser baru (memuat ulang halaman tidak dihitung). Tanda "–" berarti belum tercatat.</p>
      <div class="tabel-gulung"><table class="tabel-admin"><thead><tr><th>Nama</th><th>Username</th><th>Email</th><th>Status</th>
        <th class="num">Kuis</th><th class="num">Polling</th><th class="num">Roda</th><th class="num">Login</th><th>Terakhir masuk</th><th></th></tr></thead><tbody>
      ${rows.map(([id, v]) => `<tr><td>${esc(v.nama)}${ringkasProfil(v) ? `<br><small class="muted">${esc(ringkasProfil(v))}</small>` : ''}</td><td>${esc(v.username || '–')}</td><td>${esc(v.email)}</td>
        <td><span class="badge-pill ${v.disabled ? 'off' : ''}">${v.disabled ? 'Nonaktif' : 'Aktif'}</span></td>
        <td class="num" data-k="kuis">${jml(id, 'kuis')}</td><td class="num" data-k="polling">${jml(id, 'polling')}</td><td class="num" data-k="roda">${jml(id, 'roda')}</td>
        <td class="num" data-k="login">${jml(id, 'login')}</td><td class="waktu" data-k="terakhir">${waktu(id)}</td>
        <td class="aksi-sel">${menuAksi(
          butirMenu('Detail', `data-detail="${esc(id)}"`) +
          butirMenu('Reset sandi', `data-reset="${esc(v.email)}"`) +
          butirMenu(v.disabled ? 'Aktifkan' : 'Nonaktifkan', `data-id="${esc(id)}" data-d="${v.disabled ? 0 : 1}"`, { bahaya: !v.disabled }), { tetap: true })}</td></tr>`).join('')}
      </tbody></table></div>`;
    if (dlgDet.open && idDetail) isiDetail();   // angka di kotak detail ikut diperbarui
    if (idTerbuka) { const b = document.querySelector(`#daftar button[data-id="${CSS.escape(idTerbuka)}"]`); if (b) b.closest('details.menu').setAttribute('open', ''); }
    document.querySelectorAll('button[data-id]').forEach(b => {
      b.onclick = () => update(ref(db, `users/${b.dataset.id}`), { disabled: b.dataset.d === '1' });
    });
    document.querySelectorAll('button[data-detail]').forEach(b => { b.onclick = () => bukaDetail(b.dataset.detail); });
    document.querySelectorAll('button[data-reset]').forEach(b => {
      b.onclick = async () => {
        try { await kirimResetSandi(b.dataset.reset); info.textContent = `Tautan atur ulang kata sandi dikirim ke ${b.dataset.reset}.`; } catch (x) { info.textContent = pesanError(x); }
      };
    });
  };
  $('#urut').onchange = gambar;
  const lepasMenu = pasangMenu();
  const off = onValue(ref(db, 'users'), snap => { users = snap.val() || {}; gambar(); },
    () => { $('#daftar').innerHTML = '<p class="err">Anda tidak punya akses admin.</p>'; });
  const offStat = pantauStat(s => { stat = s; gambar(); }, () => { /* jumlah tak tersedia: kolom tampil "–" */ });
  return { cleanup: () => { off(); offStat(); lepasMenu(); if (dlg.open) dlg.close(); if (dlgDet.open) dlgDet.close(); } };
}
