// Operasi Firebase untuk kelompok tersimpan: kelompokSimpan/<uid>/<id>.
import { ref, get, push, update, onValue } from 'firebase/database';
import { db } from '../firebase.js';
import { normalSimpan, bacaSimpan } from './kelompokSimpan.js';
import { indeksKelompok, daftarDariIndeks } from './indeks.js';

const jalur = (uid, id) => `kelompokSimpan/${uid}/${id}`;

// Daftar kelompok tersimpan di dasbor: dari indeks kecil (kelompokIndeks); indeks=false memakai jalur lama.
export const pantauKelompokSimpan = (uid, cb, onErr, indeks = true) => (indeks
  ? onValue(ref(db, `kelompokIndeks/${uid}`), s => cb(daftarDariIndeks(s.val())), onErr)
  : onValue(ref(db, `kelompokSimpan/${uid}`), s => cb(Object.entries(s.val() || {}).map(([id, r]) => ({ id, ...indeksKelompok(r) })).sort((a, b) => b.createdAt - a.createdAt)), onErr));

export async function muatKelompokSimpan(uid, id) {
  const s = await get(ref(db, jalur(uid, id)));
  return s.exists() ? { id, ...bacaSimpan(s.val()) } : null;
}

export async function simpanKelompokBaru(uid, judul, kelompok) {
  const data = normalSimpan(judul, kelompok);
  if (!data.kelompok.length) throw new Error('Belum ada kelompok untuk disimpan.');
  const id = push(ref(db, `kelompokSimpan/${uid}`)).key, sekarang = Date.now();
  const isi = { ...data, createdAt: sekarang, updatedAt: sekarang };
  await update(ref(db), { [jalur(uid, id)]: isi, [`kelompokIndeks/${uid}/${id}`]: indeksKelompok(isi) });
  return id;
}

// Mengganti judul. Indeks dibangun ulang dari datanya (bukan hanya judul) supaya tetap utuh walau indeks akun ini belum terisi.
export async function ubahJudulKelompok(uid, id, judul) {
  const baru = normalSimpan(judul, [{ nama: 'x', anggota: ['x'] }]).judul, sekarang = Date.now();
  const s = await get(ref(db, jalur(uid, id)));
  if (!s.exists()) throw new Error('Kelompok tidak ditemukan.');
  const data = { ...s.val(), judul: baru, updatedAt: sekarang };
  return update(ref(db), { [`${jalur(uid, id)}/judul`]: baru, [`${jalur(uid, id)}/updatedAt`]: sekarang, [`kelompokIndeks/${uid}/${id}`]: indeksKelompok(data) });
}
export const hapusKelompokSimpan = (uid, id) => update(ref(db), { [jalur(uid, id)]: null, [`kelompokIndeks/${uid}/${id}`]: null });
