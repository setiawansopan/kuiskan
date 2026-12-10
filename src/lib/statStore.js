import { ref, set, onValue } from 'firebase/database';
import { db } from '../firebase.js';

// Jumlah kuis, polling, dan daftar roda tiap guru disimpan di `stat/<uid>/<jenis>` supaya admin bisa
// menampilkannya tanpa membaca isi kuis. Angkanya dicatat guru sendiri saat membuka dasbor.
const terakhir = new Map();

export function catatJumlah(uid, jenis, jumlah) {
  const k = `${uid}/${jenis}`;
  if (terakhir.get(k) === jumlah) return Promise.resolve();
  terakhir.set(k, jumlah);
  return set(ref(db, `stat/${uid}/${jenis}`), jumlah).catch(() => terakhir.delete(k));
}

// Admin: { [uid]: { kuis, polling, roda } }
export function pantauStat(cb, onErr) {
  return onValue(ref(db, 'stat'), s => cb(s.val() || {}), onErr);
}
