// Foto profil di fotoProfil/<uid>: terpisah dari users/<uid> supaya halaman admin (yang membaca seluruh users) tetap ringan.
// Salinan foto disimpan di perangkat (localStorage) bersama nomor versinya, users/<uid>/fotoV. users/<uid> memang sudah dibaca
// setiap guru membuka aplikasi, jadi foto (sampai 16 KB) hanya diunduh lagi bila nomor versinya berganti, mis. fotonya diganti dari perangkat lain.
import { ref, get, set, update } from 'firebase/database';
import { db } from '../firebase.js';
import { fotoValid, versiFotoValid, fotoDariCache } from './foto.js';

const kunciCache = uid => `kuiskan.foto.${uid}`;
const bacaCache = uid => { try { return localStorage.getItem(kunciCache(uid)); } catch (e) { return null; } };
const simpanCache = (uid, v, d) => { try { localStorage.setItem(kunciCache(uid), JSON.stringify({ v, d })); } catch (e) { /* penyimpanan penuh atau diblokir: abaikan */ } };
// Dipanggil saat keluar (logout) supaya foto tidak tertinggal di komputer bersama.
export function hapusCacheFoto(uid) { if (uid) try { localStorage.removeItem(kunciCache(uid)); } catch (e) { /* abaikan */ } }

// Foto unggahan guru, atau null (belum ada, tidak sah, atau tidak bisa dibaca; tidak boleh menghalangi login).
// Dipakai juga admin untuk melihat foto akun lain, tanpa cache.
export async function bacaFoto(uid) {
  try { const v = (await get(ref(db, `fotoProfil/${uid}`))).val(); return fotoValid(v) ? v : null; } catch (e) { return null; }
}

// Foto milik guru yang sedang masuk. fotoV = users/<uid>/fotoV yang baru dibaca. Cache yang cocok dipakai tanpa mengunduh apa pun.
// Akun lama yang punya foto tapi belum punya fotoV diberi nomor versi satu kali (penulisan kecil), sehingga login berikutnya memakai cache.
export async function muatFotoSaya(uid, fotoV) {
  const cache = fotoDariCache(bacaCache(uid), fotoV);
  if (cache) return cache;
  const foto = await bacaFoto(uid);
  if (!foto) { hapusCacheFoto(uid); return null; }
  let v = versiFotoValid(fotoV) ? fotoV : null;
  if (!v) {
    v = Date.now();
    set(ref(db, `users/${uid}/fotoV`), v).catch(() => { hapusCacheFoto(uid); });   // gagal: tanpa cache, foto diunduh lagi di login berikutnya
  }
  simpanCache(uid, v, foto);
  return foto;
}

// Foto dan nomor versinya ditulis dalam satu update, jadi tidak pernah tidak sinkron.
export async function simpanFoto(uid, dataUrl) {
  if (!fotoValid(dataUrl)) throw new Error('Foto tidak sah.');
  const v = Date.now();
  await update(ref(db), { [`fotoProfil/${uid}`]: dataUrl, [`users/${uid}/fotoV`]: v });
  simpanCache(uid, v, dataUrl);
}
export async function hapusFoto(uid) {
  await update(ref(db), { [`fotoProfil/${uid}`]: null, [`users/${uid}/fotoV`]: null });
  hapusCacheFoto(uid);
}
