import { app, $ } from '../lib/dom.js';
import { navigate } from '../router.js';

export function halamanMasuk() {
  app().innerHTML = `<div class="center"><div class="card center-text">
    <div class="school">Kuiskan: kuis interaktif untuk guru</div>
    <h1>Gabung permainan</h1>
    <form id="f"><label for="pin">PIN permainan (6 angka)</label>
      <input id="pin" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="123456" required>
      <button class="btn" type="submit">Gabung</button><p class="err" id="er" role="alert"></p></form>
    <div class="divider">atau</div>
    <a class="btn ghost" href="/login" data-link>Masuk sebagai pemateri</a>
    <p class="bantuan"><a href="/panduan" data-link>Panduan pemakaian aplikasi</a></p>
  </div></div>`;
  $('#f').onsubmit = e => {
    e.preventDefault();
    const pin = $('#pin').value.trim();
    if (!/^\d{6}$/.test(pin)) { $('#er').textContent = 'PIN harus 6 angka.'; return; }
    navigate('/join/' + pin);
  };
}
