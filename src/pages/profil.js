// Profil guru: ganti nama, dan (tidak wajib) isi asal sekolah dan asal daerah.
import { $, esc } from '../lib/dom.js';
import { state } from '../lib/session.js';
import { kerangka } from './dasbor.js';
import { BATAS_PROFIL } from '../lib/profil.js';
import { simpanProfil } from '../lib/profilStore.js';

export function halamanProfil() {
  const p = state.profile || {}, uid = state.user.uid;
  kerangka('profil', `
    <p><a href="/dasbor" data-link>← Dasbor</a></p>
    <h1>Profil</h1>
    <p class="muted">Nama dipakai pada sapaan di dasbor. Asal sekolah dan asal daerah <b>tidak wajib</b>; boleh dikosongkan.</p>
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
      const who = document.querySelector('.shell-top .who'); if (who) who.textContent = data.nama;
      $('#pInfo').textContent = 'Tersimpan ✓';
    } catch (x) {
      $('#pEr').textContent = x.message === 'Nama tidak boleh kosong.' ? x.message : 'Gagal menyimpan. Coba lagi.';
    }
    tombol.disabled = false;
  };
  return {};
}
