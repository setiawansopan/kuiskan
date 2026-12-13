// Memperkecil gambar pilihan guru menjadi foto profil kecil (JPEG persegi) langsung di browser. Tidak ada yang dikirim ke server lain.
import { FOTO, fotoValid, potongTengah } from './foto.js';

const BATAS_BERKAS = 15 * 1024 * 1024;

function muatGambar(berkas) {
  return new Promise((ok, gagal) => {
    const url = URL.createObjectURL(berkas), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(url); gagal(new Error('x')); };
    img.src = url;
  });
}

// Mengembalikan data URL JPEG yang sah untuk disimpan; melempar Error berpesan bila gambar tidak bisa dipakai.
export async function perkecilFoto(berkas) {
  if (!berkas || !/^image\//.test(berkas.type)) throw new Error('Pilih berkas gambar (JPG, PNG, atau WebP).');
  if (berkas.size > BATAS_BERKAS) throw new Error('Gambar terlalu besar (maksimal 15 MB).');
  let gambar;
  try { gambar = typeof createImageBitmap === 'function' ? await createImageBitmap(berkas) : await muatGambar(berkas); }
  catch (e) { try { gambar = await muatGambar(berkas); } catch (x) { throw new Error('Gambar ini tidak bisa dibuka. Coba gambar lain.'); } }
  const w = gambar.width || gambar.naturalWidth, h = gambar.height || gambar.naturalHeight;
  const p = potongTengah(w, h);
  if (!p) throw new Error('Gambar ini tidak bisa dibuka. Coba gambar lain.');
  const kanvas = document.createElement('canvas'); kanvas.width = kanvas.height = FOTO.sisi;
  const g = kanvas.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, FOTO.sisi, FOTO.sisi);   // JPEG tanpa transparansi: latar putih
  g.drawImage(gambar, p.sx, p.sy, p.sisi, p.sisi, 0, 0, FOTO.sisi, FOTO.sisi);
  if (gambar.close) gambar.close();
  for (const mutu of [0.85, 0.72, 0.58, 0.45]) {
    const d = kanvas.toDataURL('image/jpeg', mutu);
    if (fotoValid(d)) return d;
  }
  throw new Error('Gambar tidak bisa diperkecil. Coba gambar lain.');
}
