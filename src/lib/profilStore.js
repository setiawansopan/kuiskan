// Menyimpan profil guru di users/<uid>. Isian opsional yang dikosongkan dihapus dari database (bukan disimpan sebagai teks kosong).
import { ref, update } from 'firebase/database';
import { db } from '../firebase.js';
import { normalProfil } from './profil.js';

// Mengembalikan data yang tersimpan; melempar Error bila nama kosong.
export async function simpanProfil(uid, isian) {
  const { data, galat } = normalProfil(isian);
  if (galat) throw new Error(galat);
  await update(ref(db, `users/${uid}`), { nama: data.nama, sekolah: data.sekolah || null, daerah: data.daerah || null });
  return data;
}
