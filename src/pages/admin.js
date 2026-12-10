import { ref, onValue, update } from 'firebase/database';
import { db } from '../firebase.js';
import { $, esc } from '../lib/dom.js';
import { kerangka } from './dasbor.js';
import { buatAkunGuru, kirimResetSandi } from '../lib/akunStore.js';
import { pesanError } from '../lib/session.js';

export function halamanAdmin() {
  kerangka('admin', `<h1>Pengguna</h1>
    <form id="tambah" class="card" novalidate style="margin-bottom:16px">
      <h2 style="margin-top:0">Tambah pengguna</h2>
      <label for="tNama">Nama</label><input id="tNama" maxlength="60" autocomplete="off" required>
      <label for="tUser">Username</label><input id="tUser" maxlength="20" autocomplete="off" autocapitalize="none" placeholder="mis. bu_sari" required>
      <label for="tEmail">Email</label><input id="tEmail" type="email" autocomplete="off" required>
      <label for="tPw">Kata sandi awal</label><input id="tPw" type="text" minlength="6" autocomplete="off" placeholder="minimal 6 karakter" required>
      <button class="btn" type="submit">Tambah</button>
      <p class="err" id="tEr" role="alert"></p><p class="note" id="tOk" role="status"></p>
    </form>
    <div id="daftar"><p class="muted">Memuat…</p></div>`);
  $('#tambah').onsubmit = async e => {
    e.preventDefault();
    const er = $('#tEr'), ok = $('#tOk'); er.textContent = ''; ok.textContent = '';
    const nama = $('#tNama').value.trim(), username = $('#tUser').value, email = $('#tEmail').value.trim(), pw = $('#tPw').value;
    if (!nama || !email || !pw) return void (er.textContent = 'Nama, username, email, dan kata sandi wajib diisi.');
    const btn = e.submitter; if (btn) btn.disabled = true;
    try {
      await buatAkunGuru({ nama, username, email, pw });
      ok.textContent = `Akun ${nama} dibuat. Berikan username/email dan kata sandi awal itu kepadanya.`;
      $('#tambah').reset();
    } catch (x) { er.textContent = pesanError(x); }
    if (btn) btn.disabled = false;
  };
  const off = onValue(ref(db, 'users'), snap => {
    const u = snap.val() || {};
    const rows = Object.entries(u).sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
    $('#daftar').innerHTML = `<p class="muted">${rows.length} akun terdaftar. Akun yang dinonaktifkan tidak bisa masuk.</p>
      <table><thead><tr><th>Nama</th><th>Username</th><th>Email</th><th>Status</th><th></th></tr></thead><tbody>
      ${rows.map(([id, v]) => `<tr><td>${esc(v.nama)}</td><td>${esc(v.username || '–')}</td><td>${esc(v.email)}</td>
        <td><span class="badge-pill ${v.disabled ? 'off' : ''}">${v.disabled ? 'Nonaktif' : 'Aktif'}</span></td>
        <td><button class="btn ghost sm" data-id="${esc(id)}" data-d="${v.disabled ? 0 : 1}">${v.disabled ? 'Aktifkan' : 'Nonaktifkan'}</button>
        <button class="btn ghost sm" data-reset="${esc(v.email)}">Reset sandi</button></td></tr>`).join('')}
      </tbody></table><p class="note" id="rOk" role="status"></p>`;
    document.querySelectorAll('button[data-id]').forEach(b => {
      b.onclick = () => update(ref(db, `users/${b.dataset.id}`), { disabled: b.dataset.d === '1' });
    });
    document.querySelectorAll('button[data-reset]').forEach(b => {
      b.onclick = async () => {
        try { await kirimResetSandi(b.dataset.reset); $('#rOk').textContent = `Tautan atur ulang kata sandi dikirim ke ${b.dataset.reset}.`; } catch (x) { $('#rOk').textContent = pesanError(x); }
      };
    });
  }, () => { $('#daftar').innerHTML = '<p class="err">Anda tidak punya akses admin.</p>'; });
  return { cleanup: off };
}
