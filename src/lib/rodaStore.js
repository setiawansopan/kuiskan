// Daftar nama untuk Roda Putar, disimpan di roda/<uid>/<id>.
import { ref, get, push, update, onValue } from 'firebase/database';
import { db } from '../firebase.js';
import { normalRoda, rodaBaru } from './roda.js';
import { indeksRoda, daftarDariIndeks } from './indeks.js';

const jalur = (uid, id) => ref(db, `roda/${uid}/${id}`);

// Daftar roda di dasbor: dari indeks kecil (rodaIndeks); indeks=false memakai jalur lama.
export const pantauRoda = (uid, cb, onErr, indeks = true) => (indeks
  ? onValue(ref(db, `rodaIndeks/${uid}`), s => cb(daftarDariIndeks(s.val())), onErr)
  : onValue(ref(db, `roda/${uid}`), s => cb(Object.entries(s.val() || {}).map(([id, r]) => ({ id, ...indeksRoda(r) })).sort((a, b) => b.createdAt - a.createdAt)), onErr));

export async function muatRoda(uid, id) {
  const s = await get(jalur(uid, id));
  return s.exists() ? { id, ...normalRoda(s.val()), createdAt: s.val().createdAt } : null;
}

export async function simpanRoda(uid, id, roda, dibuat) {
  const r = normalRoda(roda);
  const rid = id || push(ref(db, `roda/${uid}`)).key;
  const data = { ...r, createdAt: dibuat || Date.now(), updatedAt: Date.now() };
  await update(ref(db), { [`roda/${uid}/${rid}`]: data, [`rodaIndeks/${uid}/${rid}`]: indeksRoda(data) });
  return rid;
}

export const buatRodaBaru = uid => simpanRoda(uid, null, rodaBaru());
export const hapusRoda = (uid, id) => update(ref(db), { [`roda/${uid}/${id}`]: null, [`rodaIndeks/${uid}/${id}`]: null });

export async function duplikasiRoda(uid, id) {
  const r = await muatRoda(uid, id);
  if (!r) throw new Error('Daftar tidak ditemukan.');
  return simpanRoda(uid, null, { ...r, judul: (r.judul + ' (salinan)').slice(0, 100) });
}
