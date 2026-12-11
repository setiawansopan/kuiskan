import { ref, set, update, onValue, increment, serverTimestamp } from 'firebase/database';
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

// Jumlah login dan waktu terakhir masuk: dicatat sekali setiap guru membuka Kuiskan di sesi browser baru
// (tab yang dimuat ulang tidak dihitung lagi). Gagal mencatat tidak boleh mengganggu pemakaian.
export function catatLogin(uid) {
  const kunci = `kuiskan.login.${uid}`;
  try { if (sessionStorage.getItem(kunci)) return Promise.resolve(); sessionStorage.setItem(kunci, '1'); } catch (e) { /* penyimpanan dimatikan: tetap catat */ }
  return update(ref(db, `stat/${uid}`), { login: increment(1), terakhir: serverTimestamp() }).catch(() => {});
}

// Admin: { [uid]: { kuis, polling, roda, login, terakhir } }
export function pantauStat(cb, onErr) {
  return onValue(ref(db, 'stat'), s => cb(s.val() || {}), onErr);
}
