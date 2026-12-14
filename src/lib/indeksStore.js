// Mengisi indeks dasbor untuk akun yang datanya dibuat sebelum indeks ada. Dijalankan sekali per akun:
// penandanya `indeksSiap/<uid>` di database, dan disalin ke localStorage supaya kunjungan berikutnya tanpa membaca apa pun.
import { ref, get, update } from 'firebase/database';
import { db } from '../firebase.js';
import { indeksKuis, indeksRoda, indeksKelompok } from './indeks.js';

const kunci = uid => `kuiskan.indeks1.${uid}`;

// Mengembalikan true bila indeks siap dipakai. Tidak pernah melempar galat: bila gagal (false), dasbor memakai jalur lama.
export async function siapkanIndeks(uid) {
  if (!uid) return false;
  try { if (localStorage.getItem(kunci(uid))) return true; } catch (e) { /* lanjut */ }
  try {
    if ((await get(ref(db, `indeksSiap/${uid}`))).val() !== true) {
      const [q, r, g] = await Promise.all(['quizzes', 'roda', 'kelompokSimpan'].map(k => get(ref(db, `${k}/${uid}`))));
      const u = { [`indeksSiap/${uid}`]: true };
      for (const [id, k] of Object.entries(q.val() || {})) u[`kuisIndeks/${uid}/${id}`] = indeksKuis(k);
      for (const [id, x] of Object.entries(r.val() || {})) u[`rodaIndeks/${uid}/${id}`] = indeksRoda(x);
      for (const [id, x] of Object.entries(g.val() || {})) u[`kelompokIndeks/${uid}/${id}`] = indeksKelompok(x);
      await update(ref(db), u);
    }
    try { localStorage.setItem(kunci(uid), '1'); } catch (e) { /* abaikan */ }
    return true;
  } catch (e) { return false; }
}
