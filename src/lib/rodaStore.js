// Daftar nama untuk Roda Putar, disimpan di roda/<uid>/<id>.
import { ref, get, push, set, update, onValue } from 'firebase/database';
import { db } from '../firebase.js';
import { normalRoda, rodaBaru } from './roda.js';

const jalur = (uid, id) => ref(db, `roda/${uid}/${id}`);

export const pantauRoda = (uid, cb, onErr) => onValue(ref(db, `roda/${uid}`), s => {
  const v = s.val() || {};
  cb(Object.entries(v).map(([id, r]) => ({
    id, judul: r.judul, jumlah: Object.keys(r.nama || {}).length, updatedAt: r.updatedAt || 0, createdAt: r.createdAt || r.updatedAt || 0
  })).sort((a, b) => b.createdAt - a.createdAt));
}, onErr);

export async function muatRoda(uid, id) {
  const s = await get(jalur(uid, id));
  return s.exists() ? { id, ...normalRoda(s.val()), createdAt: s.val().createdAt } : null;
}

export async function simpanRoda(uid, id, roda, dibuat) {
  const r = normalRoda(roda);
  const rid = id || push(ref(db, `roda/${uid}`)).key;
  await set(jalur(uid, rid), { ...r, createdAt: dibuat || Date.now(), updatedAt: Date.now() });
  return rid;
}

export const buatRodaBaru = uid => simpanRoda(uid, null, rodaBaru());
export const hapusRoda = (uid, id) => update(ref(db), { [`roda/${uid}/${id}`]: null });

export async function duplikasiRoda(uid, id) {
  const r = await muatRoda(uid, id);
  if (!r) throw new Error('Daftar tidak ditemukan.');
  return simpanRoda(uid, null, { ...r, judul: (r.judul + ' (salinan)').slice(0, 100) });
}
