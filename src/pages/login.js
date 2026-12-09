import { app, $ } from '../lib/dom.js';
import { navigate } from '../router.js';
import { masukGoogle, masukEmail, daftarEmail, resetSandi, pesanError, state } from '../lib/session.js';

export function halamanLogin() {
  let mode = 'masuk';
  const draw = () => {
    const daftar = mode === 'daftar';
    app().innerHTML = `<div class="center"><div class="card">
      <div class="school">Kuis Interaktif untuk Guru</div>
      <h1>${daftar ? 'Buat akun pemateri' : 'Masuk sebagai pemateri'}</h1>
      ${state.blocked ? '<p class="err" role="alert">Akun ini dinonaktifkan oleh admin.</p>' : ''}
      <button class="btn sun" id="g" type="button">Lanjut dengan Google</button>
      <div class="divider">atau dengan email</div>
      <form id="f" novalidate>
        ${daftar ? '<label for="nama">Nama</label><input id="nama" autocomplete="name" maxlength="60" required>' : ''}
        <label for="email">Email</label><input id="email" type="email" autocomplete="email" required>
        <label for="pw">Kata sandi</label><input id="pw" type="password" autocomplete="${daftar ? 'new-password' : 'current-password'}" minlength="6" required>
        <button class="btn" type="submit">${daftar ? 'Daftar' : 'Masuk'}</button>
        <p class="err" id="er" role="alert"></p><p class="note" id="ok"></p>
      </form>
      <p style="text-align:center;margin:8px 0 0">
        <button class="link" id="sw" type="button">${daftar ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}</button>
        ${daftar ? '' : '<br><button class="link" id="rs" type="button">Lupa kata sandi</button>'}
      </p>
      <p style="text-align:center;margin:8px 0 0"><a href="/" data-link class="muted">← Kembali</a></p>
    </div></div>`;
    $('#sw').onclick = () => { mode = daftar ? 'masuk' : 'daftar'; draw(); };
    const er = m => { $('#er').textContent = m || ''; };
    $('#g').onclick = async () => { er(); try { await masukGoogle(); } catch (e) { er(pesanError(e)); } };
    if ($('#rs')) $('#rs').onclick = async () => {
      er(); const email = $('#email').value.trim();
      if (!email) return er('Isi email dulu, lalu klik "Lupa kata sandi".');
      try { await resetSandi(email); $('#ok').textContent = 'Tautan pengaturan ulang sudah dikirim ke email Anda.'; } catch (e) { er(pesanError(e)); }
    };
    $('#f').onsubmit = async e => {
      e.preventDefault(); er();
      const email = $('#email').value.trim(), pw = $('#pw').value;
      if (!email || !pw) return er('Email dan kata sandi wajib diisi.');
      try {
        if (daftar) {
          const nama = $('#nama').value.trim();
          if (!nama) return er('Nama wajib diisi.');
          await daftarEmail(nama, email, pw);
        } else await masukEmail(email, pw);
      } catch (x) { er(pesanError(x)); }
    };
  };
  draw();
  // setelah login berhasil, router/main akan mengarahkan ke dasbor
}
