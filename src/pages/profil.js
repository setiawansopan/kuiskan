// Profil guru: foto, ganti nama, dan (tidak wajib) isi asal sekolah dan asal daerah.
import { $, esc } from '../lib/dom.js';
import { state } from '../lib/session.js';
import { kerangka } from './dasbor.js';
import { BATAS_PROFIL } from '../lib/profil.js';
import { simpanProfil } from '../lib/profilStore.js';
import { avatarHtml, pasangAvatar } from '../lib/avatar.js';
import { sumberFoto } from '../lib/foto.js';
import { perkecilFoto } from '../lib/fotoBrowser.js';
import { simpanFoto, hapusFoto } from '../lib/fotoStore.js';

export function halamanProfil() {
  const p = state.profile || {}, uid = state.user.uid;
  kerangka('profil', `
    <p><a href="/dasbor" data-link>← Dasbor</a></p>
    <h1>Profil</h1>
    <p class="muted">Nama dipakai pada sapaan di dasbor. Asal sekolah dan asal daerah <b>tidak wajib</b>; boleh dikosongkan.</p>
    <div class="item profil-foto">
      <div id="pFotoBox"></div>
      <div class="profil-foto-aksi">
        <button class="btn ghost sm" id="pGanti" type="button">Ganti foto</button>
        <button class="btn ghost sm" id="pHapusFoto" type="button">Hapus foto</button>
        <input id="pBerkas" type="file" accept="image/*" hidden>
        <p class="muted" id="pFotoInfo" role="status"></p>
        <p class="err" id="pFotoEr" role="alert"></p>
      </div>
    </div>
    <form class="item profil-form" id="pf" novalidate>
      <label for="pNama">Nama</label>
      <input id="pNama" maxlength="${BATAS_PROFIL.nama}" autocomplete="name" value="${esc(p.nama || '')}">
      <label for="pSekolah">Asal sekolah <span class="muted">(tidak wajib)</span></label>
      <input id="pSekolah" maxlength="${BATAS_PROFIL.sekolah}" autocomplete="organization" placeholder="mis. SMPN 1 Contoh" value="${esc(p.sekolah || '')}">
      <label for="pDaerah">Asal daerah <span class="muted">(tidak wajib)</span></label>
      <input id="pDaerah" maxlength="${BATAS_PROFIL.daerah}" autocomplete="off" placeholder="mis. Kabupaten Contoh" value="${esc(p.daerah || '')}">
      <dl class="profil-akun">
        <dt>Email</dt><dd>${esc(p.email || '')}</dd>
        ${p.username ? `<dt>Username</dt><dd>${esc(p.username)}</dd>` : ''}
      </dl>
      <p class="err" id="pEr" role="alert"></p>
      <div class="profil-aksi"><button class="btn sun sm" id="pSimpan" type="submit">Simpan</button>
        <span class="muted" id="pInfo" role="status"></span></div>
    </form>`);

  // Foto: unggahan sendiri (disimpan kecil di database) atau foto akun Google bila ada.
  const adaGoogle = () => !!sumberFoto(null, state.user && state.user.photoURL);
  function gambarFoto() {
    const src = sumberFoto(state.foto, state.user && state.user.photoURL);
    $('#pFotoBox').innerHTML = avatarHtml(src, state.profile && state.profile.nama, 'avatar-besar');
    pasangAvatar($('#pFotoBox'));
    $('#pHapusFoto').hidden = !state.foto;
    $('#pGanti').textContent = state.foto || adaGoogle() ? 'Ganti foto' : 'Unggah foto';
    $('#pFotoInfo').textContent = state.foto ? '' : adaGoogle() ? 'Memakai foto akun Google Anda.' : 'Belum ada foto. Foto bersifat tidak wajib.';
    const kecil = document.querySelector('.shell-top .who .avatar');
    if (kecil) kecil.outerHTML = avatarHtml(src, state.profile && state.profile.nama, 'avatar-kecil');
    pasangAvatar(document.querySelector('.shell-top'));
  }
  const kabarFoto = (ok, er = '') => { $('#pFotoEr').textContent = er; if (ok) $('#pFotoInfo').textContent = ok; };
  $('#pGanti').onclick = () => $('#pBerkas').click();
  $('#pBerkas').onchange = async e => {
    const berkas = e.target.files && e.target.files[0]; e.target.value = '';
    if (!berkas) return;
    $('#pGanti').disabled = true; kabarFoto('Memproses…');
    try {
      const d = await perkecilFoto(berkas);
      await simpanFoto(uid, d);
      state.foto = d; gambarFoto(); kabarFoto('Foto tersimpan ✓');
    } catch (x) { $('#pFotoInfo').textContent = ''; $('#pFotoEr').textContent = /^(Pilih|Gambar)/.test(x.message) ? x.message : 'Gagal menyimpan foto. Coba lagi.'; }
    $('#pGanti').disabled = false;
  };
  $('#pHapusFoto').onclick = async () => {
    $('#pHapusFoto').disabled = true; kabarFoto('', '');
    try { await hapusFoto(uid); state.foto = null; gambarFoto(); kabarFoto(adaGoogle() ? 'Foto dihapus. Kembali memakai foto akun Google.' : 'Foto dihapus ✓'); }
    catch (x) { $('#pFotoEr').textContent = 'Gagal menghapus foto. Coba lagi.'; }
    $('#pHapusFoto').disabled = false;
  };
  gambarFoto();

  const isian = () => ({ nama: $('#pNama').value, sekolah: $('#pSekolah').value, daerah: $('#pDaerah').value });
  const bersihkanInfo = () => { $('#pInfo').textContent = ''; $('#pEr').textContent = ''; };
  ['#pNama', '#pSekolah', '#pDaerah'].forEach(s => { $(s).oninput = bersihkanInfo; });
  $('#pf').onsubmit = async e => {
    e.preventDefault();
    const tombol = $('#pSimpan'); tombol.disabled = true; bersihkanInfo();
    try {
      const data = await simpanProfil(uid, isian());
      Object.assign(state.profile, { nama: data.nama });
      for (const k of ['sekolah', 'daerah']) { if (data[k]) state.profile[k] = data[k]; else delete state.profile[k]; }
      $('#pNama').value = data.nama; $('#pSekolah').value = data.sekolah; $('#pDaerah').value = data.daerah;
      const who = document.querySelector('.shell-top .who-nama'); if (who) who.textContent = data.nama;
      gambarFoto();   // huruf awal ikut berubah bila nama berubah
      $('#pInfo').textContent = 'Tersimpan ✓';
    } catch (x) {
      $('#pEr').textContent = x.message === 'Nama tidak boleh kosong.' ? x.message : 'Gagal menyimpan. Coba lagi.';
    }
    tombol.disabled = false;
  };
  return {};
}
