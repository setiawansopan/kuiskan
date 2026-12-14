// Status login guru: profil, admin, akun nonaktif, dan status koneksi.
import { muatFotoSaya, hapusCacheFoto } from './fotoStore.js';
import {
  onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, updateProfile, signOut, sendPasswordResetEmail, sendEmailVerification
} from 'firebase/auth';
import { ref, get, set, onValue } from 'firebase/database';
import { auth, db } from '../firebase.js';
import { catatLogin } from './statStore.js';
import { adalahEmail, normalUsername, usernameValid, pesanError, butuhVerifikasi } from './akun.js';

// menunggu: akun yang sudah masuk di Firebase tetapi belum memverifikasi emailnya ({ email, user }); belum dianggap login.
export const state = { ready: false, user: null, profile: null, foto: null, isAdmin: false, blocked: false, menunggu: null };
const listeners = new Set();
export const onSession = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach(fn => fn(state));

export { pesanError };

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
    // Pendaftar baru lewat email/sandi wajib memverifikasi email dulu (lihat butuhVerifikasi).
    if (!user.emailVerified && user.providerData.some(p => p.providerId === 'password')) profile.perluVerifikasi = true;
    await set(pRef, profile);
    snap = await get(pRef);
  }
  const profile = snap.val();
  let isAdmin = false;
  try { isAdmin = (await get(ref(db, `admins/${user.uid}`))).val() === true; } catch (e) { /* bukan admin */ }
  const foto = profile.disabled === true ? null : await muatFotoSaya(user.uid, profile.fotoV);
  return { profile, isAdmin, foto };
}

// Menetapkan status sesi untuk pengguna Firebase yang sudah masuk: profil, admin, akun nonaktif, atau
// menunggu verifikasi email.
async function terapkan(user) {
  try {
    const { profile, isAdmin, foto } = await loadProfile(user);
    if (profile.disabled === true) {
      state.blocked = true;
      await signOut(auth);
      return;
    }
    if (butuhVerifikasi(profile, user.emailVerified)) {
      Object.assign(state, { ready: true, user: null, profile: null, foto: null, isAdmin: false, menunggu: { email: user.email, user } });
    } else {
      Object.assign(state, { ready: true, user, profile, foto, isAdmin, menunggu: null });
      state.hitungLogin = catatLogin(user.uid);      // Promise: jumlah login setelah dicatat (1 = login pertama)
    }
  } catch (e) {
    Object.assign(state, { ready: true, user: null, profile: null, foto: null, isAdmin: false, menunggu: null });
  }
  emit();
}

onAuthStateChanged(auth, async user => {
  if (user && !user.isAnonymous) state.blocked = false;
  if (!user || user.isAnonymous) {
    Object.assign(state, { ready: true, user: null, profile: null, foto: null, isAdmin: false, menunggu: null });
    return emit();
  }
  await terapkan(user);
});

// Layar "Cek email Anda": kirim ulang tautan aktivasi, atau lanjut setelah tautannya diklik.
export function kirimUlangVerifikasi() {
  if (!state.menunggu) return Promise.reject({ code: 'akun/belum-verifikasi' });
  return sendEmailVerification(state.menunggu.user);
}
export async function lanjutSetelahVerifikasi() {
  const u = state.menunggu && state.menunggu.user;
  if (!u) return;
  await u.reload();
  if (!u.emailVerified) throw { code: 'akun/belum-verifikasi' };
  await u.getIdToken(true);
  await terapkan(u);
}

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
    // Tautan aktivasi dikirim saat daftar; akun baru bisa masuk setelah tautannya diklik.
    try { await sendEmailVerification(cred.user); } catch (e) { /* bisa dikirim ulang dari layar "Cek email Anda" */ }
    return cred;
  } finally { namaPendaftar = null; }
}
export const resetSandi = email => sendPasswordResetEmail(auth, email);
export const keluar = () => { hapusCacheFoto(auth.currentUser && auth.currentUser.uid); return signOut(auth); };

// Status koneksi Realtime Database -> banner
// Spanduk "Koneksi terputus" hanya muncul bila koneksi terputus lebih dari TUNDA_NET_MS.
// Saat halaman dimuat ulang, koneksi ke database baru tersambung beberapa saat kemudian; itu tidak perlu mengganggu.
export const TUNDA_NET_MS = 10000;
export function pantauKoneksi(tunda = TUNDA_NET_MS) {
  const el = document.getElementById('net');
  let timer = null;
  const sembunyi = () => { clearTimeout(timer); timer = null; el.hidden = true; };
  onValue(ref(db, '.info/connected'), s => {
    if (s.val() === true) return sembunyi();
    if (timer === null && el.hidden) timer = setTimeout(() => { timer = null; el.hidden = false; }, tunda);
  });
}
