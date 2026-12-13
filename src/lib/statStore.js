import { ref, set, get, update, onValue, increment, serverTimestamp } from 'firebase/database';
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
// Mengembalikan jumlah login setelah dicatat (1 berarti login pertama), atau null bila tidak dicatat.
export function catatLogin(uid) {
  const kunci = `kuiskan.login.${uid}`;
  try { if (sessionStorage.getItem(kunci)) return Promise.resolve(null); sessionStorage.setItem(kunci, '1'); } catch (e) { /* penyimpanan dimatikan: tetap catat */ }
  return update(ref(db, `stat/${uid}`), { login: increment(1), terakhir: serverTimestamp() })
    .then(() => get(ref(db, `stat/${uid}/login`))).then(s => (typeof s.val() === 'number' ? s.val() : null))
    .catch(() => null);
}

// Jumlah sesi yang pernah dijalankan guru (stat/<uid>/sesi), dipakai untuk ajakan dukungan tiap 25 sesi.
// `dukung` menyimpan kelipatan terakhir yang sudah diajak, supaya tidak muncul lagi di perangkat lain.
export const catatSesiGuru = uid => (uid ? update(ref(db, `stat/${uid}`), { sesi: increment(1) }).catch(() => {}) : Promise.resolve());
export async function bacaStatSaya(uid) {
  const s = await get(ref(db, `stat/${uid}`));
  const v = s.val() || {};
  return { sesi: Number(v.sesi) || 0, dukung: Number(v.dukung) || 0 };
}
export const tandaiDukung = (uid, kelipatan) => set(ref(db, `stat/${uid}/dukung`), kelipatan).catch(() => {});

// Admin: { [uid]: { kuis, polling, roda, login, terakhir } }
export function pantauStat(cb, onErr) {
  return onValue(ref(db, 'stat'), s => cb(s.val() || {}), onErr);
}
