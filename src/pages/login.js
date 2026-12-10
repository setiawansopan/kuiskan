import { app, $ } from '../lib/dom.js';
import { navigate } from '../router.js';
import { medanSandi, pasangMataSandi } from '../lib/sandi.js';
import { masukGoogle, masukAkun, daftarEmail, resetSandi, emailDariUsername, pesanError, state } from '../lib/session.js';

export function halamanLogin() {
  let mode = 'masuk';
  const draw = () => {
    const daftar = mode === 'daftar';
    app().innerHTML = `<div class="center"><div class="card">
      <div class="school">Kuiskan: kuis interaktif untuk guru</div>
      <h1>${daftar ? 'Buat akun pemateri' : 'Masuk sebagai pemateri'}</h1>
      ${state.blocked ? '<p class="err" role="alert">Akun ini dinonaktifkan oleh admin.</p>' : ''}
      <button class="btn sun" id="g" type="button">Lanjut dengan Google</button>
      <div class="divider">atau dengan email</div>
      <form id="f" novalidate>
        ${daftar ? '<label for="nama">Nama</label><input id="nama" autocomplete="name" maxlength="60" required>' : ''}
        <label for="email">${daftar ? 'Email' : 'Email atau username'}</label><input id="email" type="${daftar ? 'email' : 'text'}" autocomplete="${daftar ? 'email' : 'username'}" autocapitalize="none" required>
        <label for="pw">Kata sandi</label>${medanSandi('pw', `autocomplete="${daftar ? 'new-password' : 'current-password'}" minlength="6" required`)}
        <button class="btn" type="submit">${daftar ? 'Daftar' : 'Masuk'}</button>
        <p class="err" id="er" role="alert"></p><p class="note" id="ok"></p>
      </form>
      <p style="text-align:center;margin:8px 0 0">
        <button class="link" id="sw" type="button">${daftar ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}</button>
        ${daftar ? '' : '<br><button class="link" id="rs" type="button">Lupa kata sandi</button>'}
      </p>
      <p style="text-align:center;margin:8px 0 0"><a href="/" data-link class="muted">← Kembali</a></p>
    </div></div>`;
    pasangMataSandi('pw');
    $('#sw').onclick = () => { mode = daftar ? 'masuk' : 'daftar'; draw(); };
    const er = m => { $('#er').textContent = m || ''; };
    $('#g').onclick = async () => { er(); try { await masukGoogle(); } catch (e) { er(pesanError(e)); } };
    if ($('#rs')) $('#rs').onclick = async () => {
      er(); let email = $('#email').value.trim();
      if (!email) return er('Isi email atau username dulu, lalu klik "Lupa kata sandi".');
      try {
        if (!email.includes('@')) { email = await emailDariUsername(email); if (!email) return er('Username tidak ditemukan.'); }
        await resetSandi(email); $('#ok').textContent = 'Tautan pengaturan ulang sudah dikirim ke email Anda.'; } catch (e) { er(pesanError(e)); }
    };
    $('#f').onsubmit = async e => {
      e.preventDefault(); er();
      const email = $('#email').value.trim(), pw = $('#pw').value;
      if (!email || !pw) return er(daftar ? 'Email dan kata sandi wajib diisi.' : 'Email/username dan kata sandi wajib diisi.');
      try {
        if (daftar) {
          const nama = $('#nama').value.trim();
          if (!nama) return er('Nama wajib diisi.');
          await daftarEmail(nama, email, pw);
        } else await masukAkun(email, pw);
      } catch (x) { er(pesanError(x)); }
    };
  };
  draw();
  // setelah login berhasil, router/main akan mengarahkan ke dasbor
}
