import { ref, onValue, update } from 'firebase/database';
import { db } from '../firebase.js';
import { $, esc } from '../lib/dom.js';
import { kerangka } from './dasbor.js';

export function halamanAdmin() {
  kerangka('admin', '<h1>Pengguna</h1><p class="muted">Memuat…</p>');
  const off = onValue(ref(db, 'users'), snap => {
    const u = snap.val() || {};
    const rows = Object.entries(u).sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
    $('#isi').innerHTML = `<h1>Pengguna</h1>
      <p class="muted">${rows.length} akun terdaftar. Akun yang dinonaktifkan tidak bisa masuk.</p>
      <table><thead><tr><th>Nama</th><th>Email</th><th>Status</th><th></th></tr></thead><tbody>
      ${rows.map(([id, v]) => `<tr><td>${esc(v.nama)}</td><td>${esc(v.email)}</td>
        <td><span class="badge-pill ${v.disabled ? 'off' : ''}">${v.disabled ? 'Nonaktif' : 'Aktif'}</span></td>
        <td><button class="btn ghost sm" data-id="${esc(id)}" data-d="${v.disabled ? 0 : 1}">${v.disabled ? 'Aktifkan' : 'Nonaktifkan'}</button></td></tr>`).join('')}
      </tbody></table>`;
    document.querySelectorAll('button[data-id]').forEach(b => {
      b.onclick = () => update(ref(db, `users/${b.dataset.id}`), { disabled: b.dataset.d === '1' });
    });
  }, () => { $('#isi').innerHTML = '<h1>Pengguna</h1><p class="err">Anda tidak punya akses admin.</p>'; });
  return { cleanup: off };
}
