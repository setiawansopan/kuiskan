// Status login guru: profil, admin, akun nonaktif, dan status koneksi.
import {
  onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, updateProfile, signOut, sendPasswordResetEmail
} from 'firebase/auth';
import { ref, get, set, onValue } from 'firebase/database';
import { auth, db } from '../firebase.js';
import { adalahEmail, normalUsername, usernameValid } from './akun.js';

export const state = { ready: false, user: null, profile: null, isAdmin: false, blocked: false };
const listeners = new Set();
export const onSession = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach(fn => fn(state));

export function pesanError(e) {
  const c = (e && e.code) || '';
  const m = {
    'auth/invalid-credential': 'Email/username atau kata sandi salah.',
    'auth/wrong-password': 'Email/username atau kata sandi salah.',
    'auth/user-not-found': 'Email/username atau kata sandi salah.',
    'akun/username-dipakai': 'Username itu sudah dipakai. Pilih yang lain.',
    'akun/username-tidak-valid': 'Username 3-20 karakter: huruf kecil, angka, garis bawah (_), atau strip (-).',
    'permission_denied': 'Ditolak oleh aturan database. Pastikan Anda admin dan aturan terbaru sudah dipasang.',
    'PERMISSION_DENIED': 'Ditolak oleh aturan database. Pastikan Anda admin dan aturan terbaru sudah dipasang.',
    'auth/email-already-in-use': 'Email ini sudah terdaftar. Silakan masuk.',
    'auth/weak-password': 'Kata sandi minimal 6 karakter.',
    'auth/invalid-email': 'Format email tidak valid.',
    'auth/popup-closed-by-user': 'Jendela Google ditutup sebelum selesai.',
    'auth/network-request-failed': 'Koneksi bermasalah. Coba lagi.',
    'auth/too-many-requests': 'Terlalu banyak percobaan. Tunggu sebentar.'
  }[c];
  return m || 'Terjadi kesalahan. Coba lagi.';
}

// Nama yang diketik saat daftar. Disimpan di sini karena onAuthStateChanged berjalan segera setelah
// akun dibuat, sedangkan updateProfile baru selesai belakangan; tanpa ini nama bisa jatuh ke awalan email.
let namaPendaftar = null;

async function loadProfile(user) {
  const pRef = ref(db, `users/${user.uid}`);
  let snap = await get(pRef);
  if (!snap.exists()) {
    const profile = {
      nama: (namaPendaftar || user.displayName || user.email.split('@')[0]).slice(0, 60),
      email: user.email.slice(0, 120), role: 'guru', createdAt: Date.now()
    };
    await set(pRef, profile);
    snap = await get(pRef);
  }
  const profile = snap.val();
  let isAdmin = false;
  try { isAdmin = (await get(ref(db, `admins/${user.uid}`))).val() === true; } catch (e) { /* bukan admin */ }
  return { profile, isAdmin };
}

onAuthStateChanged(auth, async user => {
  if (user && !user.isAnonymous) state.blocked = false;
  if (!user || user.isAnonymous) {
    Object.assign(state, { ready: true, user: null, profile: null, isAdmin: false });
    return emit();
  }
  try {
    const { profile, isAdmin } = await loadProfile(user);
    if (profile.disabled === true) {
      state.blocked = true;
      await signOut(auth);
      return;
    }
    Object.assign(state, { ready: true, user, profile, isAdmin });
  } catch (e) {
    Object.assign(state, { ready: true, user: null, profile: null, isAdmin: false });
  }
  emit();
});

export const masukGoogle = () => signInWithPopup(auth, new GoogleAuthProvider());
export const masukEmail = (email, pw) => signInWithEmailAndPassword(auth, email, pw);

// Email milik sebuah username (null bila tidak ada). Boleh dibaca tanpa login; hanya satu username per pembacaan.
export async function emailDariUsername(username) {
  const u = normalUsername(username);
  if (!usernameValid(u)) return null;
  const v = (await get(ref(db, `usernames/${u}`))).val();
  return v && v.email ? v.email : null;
}
// Masuk dengan email atau username.
export async function masukAkun(idAtauEmail, pw) {
  const id = String(idAtauEmail || '').trim();
  let email = id;
  if (!adalahEmail(id)) {
    email = await emailDariUsername(id);
    if (!email) throw { code: 'auth/invalid-credential' };
  }
  return masukEmail(email, pw);
}
export async function daftarEmail(nama, email, pw) {
  namaPendaftar = nama;
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, pw);
    await updateProfile(cred.user, { displayName: nama });
    return cred;
  } finally { namaPendaftar = null; }
}
export const resetSandi = email => sendPasswordResetEmail(auth, email);
export const keluar = () => signOut(auth);

// Status koneksi Realtime Database -> banner
export function pantauKoneksi() {
  const el = document.getElementById('net');
  onValue(ref(db, '.info/connected'), s => { el.hidden = s.val() === true; });
}
