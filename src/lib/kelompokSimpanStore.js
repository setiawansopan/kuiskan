// Operasi Firebase untuk kelompok tersimpan: kelompokSimpan/<uid>/<id>.
import { ref, get, push, set, update, onValue } from 'firebase/database';
import { db } from '../firebase.js';
import { normalSimpan, bacaSimpan, jumlahNama } from './kelompokSimpan.js';

const jalur = (uid, id) => `kelompokSimpan/${uid}/${id}`;

export const pantauKelompokSimpan = (uid, cb, onErr) => onValue(ref(db, `kelompokSimpan/${uid}`), s => {
  const v = s.val() || {};
  cb(Object.entries(v).map(([id, r]) => {
    const b = bacaSimpan(r);
    return { id, judul: b.judul, jumlahKelompok: b.kelompok.length, jumlahNama: jumlahNama(b.kelompok), createdAt: r.createdAt || 0 };
  }).sort((a, b) => b.createdAt - a.createdAt));
}, onErr);

export async function muatKelompokSimpan(uid, id) {
  const s = await get(ref(db, jalur(uid, id)));
  return s.exists() ? { id, ...bacaSimpan(s.val()) } : null;
}

export async function simpanKelompokBaru(uid, judul, kelompok) {
  const data = normalSimpan(judul, kelompok);
  if (!data.kelompok.length) throw new Error('Belum ada kelompok untuk disimpan.');
  const id = push(ref(db, `kelompokSimpan/${uid}`)).key, sekarang = Date.now();
  await set(ref(db, jalur(uid, id)), { ...data, createdAt: sekarang, updatedAt: sekarang });
  return id;
}

export const ubahJudulKelompok = (uid, id, judul) =>
  update(ref(db), { [`${jalur(uid, id)}/judul`]: normalSimpan(judul, [{ nama: 'x', anggota: ['x'] }]).judul, [`${jalur(uid, id)}/updatedAt`]: Date.now() });
export const hapusKelompokSimpan = (uid, id) => update(ref(db), { [jalur(uid, id)]: null });
