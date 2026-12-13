// Foto profil di fotoProfil/<uid>: terpisah dari users/<uid> supaya halaman admin (yang membaca seluruh users) tetap ringan.
import { ref, get, set } from 'firebase/database';
import { db } from '../firebase.js';
import { fotoValid } from './foto.js';

// Foto unggahan guru, atau null (belum ada, tidak sah, atau tidak bisa dibaca; tidak boleh menghalangi login).
export async function bacaFoto(uid) {
  try { const v = (await get(ref(db, `fotoProfil/${uid}`))).val(); return fotoValid(v) ? v : null; } catch (e) { return null; }
}
export function simpanFoto(uid, dataUrl) {
  if (!fotoValid(dataUrl)) return Promise.reject(new Error('Foto tidak sah.'));
  return set(ref(db, `fotoProfil/${uid}`), dataUrl);
}
export const hapusFoto = uid => set(ref(db, `fotoProfil/${uid}`), null);
