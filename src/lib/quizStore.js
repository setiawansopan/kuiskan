import { ref, get, push, update, onValue, serverTimestamp } from 'firebase/database';
import { db } from '../firebase.js';
import { normalKuis, pisahKunci, gabungKunci } from './quiz.js';
import { indeksKuis, daftarDariIndeks } from './indeks.js';

const pubRef = (uid, id) => ref(db, `quizzes/${uid}/${id}`);

// Daftar kuis di dasbor: dari indeks kecil (kuisIndeks). indeks=false memakai jalur lama (mengunduh seluruh kuis) bila indeks gagal disiapkan.
export function pantauKuis(uid, cb, onErr, indeks = true) {
  if (indeks) return onValue(ref(db, `kuisIndeks/${uid}`), s => cb(daftarDariIndeks(s.val())), onErr);
  return onValue(ref(db, `quizzes/${uid}`), s => cb(Object.entries(s.val() || {}).map(([id, k]) => ({ id, ...indeksKuis(k) })).sort((a, b) => b.createdAt - a.createdAt)), onErr);
}

export async function muatKuis(uid, id) {
  const [p, k] = await Promise.all([get(pubRef(uid, id)), get(ref(db, `quizKeys/${uid}/${id}`))]);
  if (!p.exists()) return null;
  const pub = p.val();
  pub.questions = Array.isArray(pub.questions) ? pub.questions : Object.values(pub.questions);
  return gabungKunci(pub, k.val());
}

// Simpan data publik dan kunci jawaban sekaligus (satu operasi, semua-atau-tidak-sama-sekali).
export async function simpanKuis(uid, id, kuis, dibuat) {
  const k = normalKuis(kuis);
  const { pub, keys } = pisahKunci(k);
  const kid = id || push(ref(db, `quizzes/${uid}`)).key;
  const data = { ...pub, createdAt: dibuat || Date.now(), updatedAt: Date.now() };
  if (!data.kesimpulan) data.kesimpulan = null;
  await update(ref(db), { [`quizzes/${uid}/${kid}`]: data, [`quizKeys/${uid}/${kid}`]: keys, [`kuisIndeks/${uid}/${kid}`]: indeksKuis(data) });
  return kid;
}

export const hapusKuis = (uid, id) =>
  update(ref(db), { [`quizzes/${uid}/${id}`]: null, [`quizKeys/${uid}/${id}`]: null, [`kuisIndeks/${uid}/${id}`]: null });

export async function duplikasiKuis(uid, id) {
  const k = await muatKuis(uid, id);
  if (!k) throw new Error('Kuis tidak ditemukan.');
  return simpanKuis(uid, null, { ...k, judul: (k.judul + ' (salinan)').slice(0, 100) });
}
