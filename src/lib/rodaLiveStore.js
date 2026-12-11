// Operasi Firebase untuk Roda Langsung: rodaLive/<pin>.
import { ref, get, set, update, onValue } from 'firebase/database';
import { db } from '../firebase.js';
import { catatSesi } from './analitikStore.js';
import { buatPin } from './sesi.js';
import { dataRodaLive, namaPeserta } from './rodaLive.js';
import { waktuServer } from './sesiStore.js';

const jalur = (pin, ...b) => ['rodaLive', pin, ...b].join('/');

/* ---------- guru ---------- */
const kunciAktif = 'kuiskan-roda-aktif';
export function rodaAktifTersimpan() {
  try { return JSON.parse(localStorage.getItem(kunciAktif) || 'null'); } catch (e) { return null; }
}
const simpanAktif = v => { try { v ? localStorage.setItem(kunciAktif, JSON.stringify(v)) : localStorage.removeItem(kunciAktif); } catch (e) { /* abaikan */ } };

// PIN dipilih yang belum dipakai sesi kuis, polling, maupun roda lain.
export async function bukaRodaLive(uid, daftarId, judul) {
  const data = dataRodaLive(uid, daftarId, judul, waktuServer());
  for (let i = 0; i < 10; i++) {
    const pin = buatPin();
    const ada = await Promise.all(['sessions', 'polling', 'rodaLive', 'tanya', 'kelompok'].map(k => get(ref(db, `${k}/${pin}/host`))));
    if (ada.some(x => x.exists())) continue;
    await update(ref(db), { [jalur(pin)]: data, [`sesiGuru/${uid}/${pin}`]: { jenis: 'roda', dibuat: data.createdAt } });
    catatSesi('roda');
    simpanAktif({ pin, daftar: daftarId });
    return pin;
  }
  throw new Error('Tidak berhasil membuat PIN yang unik. Coba lagi.');
}

// PIN roda langsung milik guru ini untuk daftar tertentu (dari penyimpanan lokal), atau null.
export async function rodaLiveAktif(uid, daftarId) {
  const t = rodaAktifTersimpan();
  if (!t || !t.pin || t.daftar !== daftarId) return null;
  try { if ((await get(ref(db, jalur(t.pin, 'host')))).val() === uid) return t.pin; } catch (e) { /* abaikan */ }
  simpanAktif(null);
  return null;
}

export const pantauRodaLiveGuru = (pin, cb, onErr) => onValue(ref(db, jalur(pin)), s => cb(s.val()), onErr);
export const umumkanTerpilih = (pin, uid, nama, no) => set(ref(db, jalur(pin, 'terpilih')), { uid, nama: namaPeserta(nama), no });
export const keluarkanDariRoda = (pin, uid) => set(ref(db, jalur(pin, 'peserta', uid)), null);
export async function tutupRodaLive(pin, uid) {
  await update(ref(db), { [jalur(pin)]: null, ...(uid ? { [`sesiGuru/${uid}/${pin}`]: null } : {}) });
  const t = rodaAktifTersimpan(); if (t && t.pin === pin) simpanAktif(null);
}

/* ---------- peserta ---------- */
export const rodaLiveAda = async pin => (await get(ref(db, jalur(pin, 'host')))).exists();
export const pantauRodaBagian = (pin, bagian, cb, onErr) => onValue(ref(db, jalur(pin, ...bagian)), s => cb(s.val()), onErr);
export const masukRoda = (pin, uid, nama) => set(ref(db, jalur(pin, 'peserta', uid)), { nama: namaPeserta(nama) });
export const keluarRoda = (pin, uid) => set(ref(db, jalur(pin, 'peserta', uid)), null);
