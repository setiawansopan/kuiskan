import { ref, get, push, update, onValue, serverTimestamp } from 'firebase/database';
import { db } from '../firebase.js';
import { normalKuis, pisahKunci, gabungKunci } from './quiz.js';

const pubRef = (uid, id) => ref(db, `quizzes/${uid}/${id}`);

export function pantauKuis(uid, cb, onErr) {
  return onValue(ref(db, `quizzes/${uid}`), s => {
    const v = s.val() || {};
    cb(Object.entries(v).map(([id, k]) => ({
      id, judul: k.judul, mode: k.mode, jumlah: Object.keys(k.questions || {}).length, updatedAt: k.updatedAt || 0, createdAt: k.createdAt || k.updatedAt || 0
    })).sort((a, b) => b.createdAt - a.createdAt));
  }, onErr);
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
  await update(ref(db), { [`quizzes/${uid}/${kid}`]: data, [`quizKeys/${uid}/${kid}`]: keys });
  return kid;
}

export const hapusKuis = (uid, id) =>
  update(ref(db), { [`quizzes/${uid}/${id}`]: null, [`quizKeys/${uid}/${id}`]: null });

export async function duplikasiKuis(uid, id) {
  const k = await muatKuis(uid, id);
  if (!k) throw new Error('Kuis tidak ditemukan.');
  return simpanKuis(uid, null, { ...k, judul: (k.judul + ' (salinan)').slice(0, 100) });
}
