// Operasi Firebase untuk Bagi Kelompok dengan peserta masuk sendiri: kelompok/<pin>.
import { ref, get, set, update, onValue } from 'firebase/database';
import { db } from '../firebase.js';
import { catatSesi } from './analitikStore.js';
import { buatPin } from './sesi.js';
import { dataKelompok, namaPeserta } from './kelompokLive.js';
import { waktuServer } from './sesiStore.js';

const jalur = (pin, ...b) => ['kelompok', pin, ...b].join('/');

/* ---------- guru ---------- */
const kunciAktif = 'kuiskan-kelompok-aktif';
export const kelompokAktifTersimpan = () => { try { return localStorage.getItem(kunciAktif); } catch (e) { return null; } };
const simpanAktif = pin => { try { pin ? localStorage.setItem(kunciAktif, pin) : localStorage.removeItem(kunciAktif); } catch (e) { /* abaikan */ } };

// PIN dipilih yang belum dipakai jenis sesi lain.
export async function bukaKelompok(uid, judul) {
  const data = dataKelompok(uid, judul, waktuServer());
  for (let i = 0; i < 10; i++) {
    const pin = buatPin();
    const ada = await Promise.all(['sessions', 'polling', 'rodaLive', 'tanya', 'kelompok'].map(k => get(ref(db, `${k}/${pin}/host`))));
    if (ada.some(x => x.exists())) continue;
    await update(ref(db), { [jalur(pin)]: data, [`sesiGuru/${uid}/${pin}`]: { jenis: 'kelompok', dibuat: data.createdAt } });
    catatSesi('kelompok');
    simpanAktif(pin);
    return pin;
  }
  throw new Error('Tidak berhasil membuat PIN yang unik. Coba lagi.');
}

// PIN kelompok milik guru ini yang masih ada (dari penyimpanan lokal), atau null.
export async function kelompokAktif(uid) {
  const pin = kelompokAktifTersimpan();
  if (!pin) return null;
  try { if ((await get(ref(db, jalur(pin, 'host')))).val() === uid) return pin; } catch (e) { /* abaikan */ }
  simpanAktif(null);
  return null;
}

export const pantauKelompokGuru = (pin, cb, onErr) => onValue(ref(db, jalur(pin)), s => cb(s.val()), onErr);
export const simpanHasil = (pin, hasil) => set(ref(db, jalur(pin, 'hasil')), hasil);
export const keluarkanDariKelompok = (pin, uid) => set(ref(db, jalur(pin, 'peserta', uid)), null);
export async function tutupKelompok(pin, uid) {
  await update(ref(db), { [jalur(pin)]: null, ...(uid ? { [`sesiGuru/${uid}/${pin}`]: null } : {}) });
  if (kelompokAktifTersimpan() === pin) simpanAktif(null);
}

/* ---------- peserta ---------- */
export const kelompokAda = async pin => (await get(ref(db, jalur(pin, 'host')))).exists();
export const pantauKelompokBagian = (pin, bagian, cb, onErr) => onValue(ref(db, jalur(pin, ...bagian)), s => cb(s.val()), onErr);
export const masukKelompok = (pin, uid, nama) => set(ref(db, jalur(pin, 'peserta', uid)), { nama: namaPeserta(nama) });
export const keluarKelompok = (pin, uid) => set(ref(db, jalur(pin, 'peserta', uid)), null);
