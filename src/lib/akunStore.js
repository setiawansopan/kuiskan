// Admin menambah akun guru. Akun dibuat lewat Auth terpisah supaya sesi admin tidak berganti.
import { createUserWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth';
import { ref, get, update } from 'firebase/database';
import { db, authSekunder } from '../firebase.js';
import { normalUsername, usernameValid } from './akun.js';

const galat = code => ({ code });

// Mengembalikan uid akun baru. Melempar error ber-`code` (lihat pesanError di session.js).
export async function buatAkunGuru({ nama, username, email, pw }) {
  const u = normalUsername(username), em = String(email || '').trim();
  if (!usernameValid(u)) throw galat('akun/username-tidak-valid');
  if ((await get(ref(db, `usernames/${u}`))).exists()) throw galat('akun/username-dipakai');
  const sekunder = authSekunder();
  const cred = await createUserWithEmailAndPassword(sekunder, em, pw);
  try {
    await update(ref(db), {
      [`users/${cred.user.uid}`]: { nama: String(nama).trim().slice(0, 60), email: em.slice(0, 120), username: u, role: 'guru', createdAt: Date.now() },
      [`usernames/${u}`]: { uid: cred.user.uid, email: em.slice(0, 120) }
    });
  } finally { await signOut(sekunder).catch(() => {}); }
  return cred.user.uid;
}

export const kirimResetSandi = email => sendPasswordResetEmail(authSekunder(), email);
