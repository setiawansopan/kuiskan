import { esc } from './dom.js';
import { svgQr } from './qr.js';

// Tampilan PIN dan kode QR sebesar layar, untuk proyektor atau TV di kelas supaya terbaca dari kursi paling belakang.
// Ditutup dengan tombol Tutup, tombol Esc, atau mengetuk di luar kotak QR.
export function bukaQrLayar({ pin, url, host = location.host }) {
  const lama = document.getElementById('qrLayar');
  if (lama) lama.remove();
  const d = document.createElement('dialog');
  d.id = 'qrLayar'; d.className = 'qr-layar'; d.setAttribute('aria-label', 'PIN dan kode QR untuk bergabung');
  d.innerHTML = `<button class="qr-layar-tutup" type="button" aria-label="Tutup">✕ Tutup</button>
    <div class="qr-layar-isi">
      <div class="qr-layar-teks">
        <p>Buka <b>${esc(host)}</b>, pilih <i>Gabung permainan</i>, lalu masukkan PIN:</p>
        <div class="qr-layar-pin" aria-label="PIN ${esc(pin)}">${esc(pin.slice(0, 3))} ${esc(pin.slice(3))}</div>
        <p class="qr-layar-kecil">atau pindai kode QR di samping</p>
      </div>
      <div class="qr-layar-qr" role="img" aria-label="Kode QR untuk bergabung">${svgQr(url)}</div>
    </div>`;
  const tutup = () => { window.removeEventListener('popstate', tutup); if (d.open) d.close(); d.remove(); };
  d.querySelector('.qr-layar-tutup').onclick = tutup;
  d.addEventListener('close', tutup);
  d.addEventListener('click', e => { if (e.target === d || e.target.classList.contains('qr-layar-isi')) tutup(); });
  window.addEventListener('popstate', tutup);   // tombol kembali di peramban ikut menutupnya
  document.body.appendChild(d);
  d.showModal();
  return d;
}
