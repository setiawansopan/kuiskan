// Operasi Firebase untuk Tanya Jawab: tanya/<pin>.
import { ref, get, set, update, onValue, serverTimestamp } from 'firebase/database';
import { db } from '../firebase.js';
import { catatSesi } from './analitikStore.js';
import { buatPin } from './sesi.js';
import { dataTanya, teksPertanyaan, STATUS_TANYA, STATUS_PERTANYAAN } from './tanya.js';
import { waktuServer } from './sesiStore.js';

const jalur = (pin, ...b) => ['tanya', pin, ...b].join('/');

/* ---------- guru ---------- */
const kunciAktif = 'kuiskan-tanya-aktif';
export const tanyaAktifTersimpan = () => { try { return localStorage.getItem(kunciAktif); } catch (e) { return null; } };
const simpanAktif = pin => { try { pin ? localStorage.setItem(kunciAktif, pin) : localStorage.removeItem(kunciAktif); } catch (e) { /* abaikan */ } };

// PIN dipilih yang belum dipakai sesi kuis, polling, roda langsung, maupun tanya jawab lain.
export async function buatTanya(uid, judul) {
  const data = dataTanya(uid, judul, waktuServer());
  for (let i = 0; i < 10; i++) {
    const pin = buatPin();
    const ada = await Promise.all(['sessions', 'polling', 'rodaLive', 'tanya', 'kelompok'].map(k => get(ref(db, `${k}/${pin}/host`))));
    if (ada.some(x => x.exists())) continue;
    await update(ref(db), { [jalur(pin)]: data, [`sesiGuru/${uid}/${pin}`]: { jenis: 'tanya', dibuat: data.createdAt } });
    catatSesi('tanya');
    simpanAktif(pin);
    return pin;
  }
  throw new Error('Tidak berhasil membuat PIN yang unik. Coba lagi.');
}

// PIN tanya jawab milik guru ini yang masih ada (dari penyimpanan lokal), atau null.
export async function tanyaAktif(uid) {
  const pin = tanyaAktifTersimpan();
  if (!pin) return null;
  try { if ((await get(ref(db, jalur(pin, 'host')))).val() === uid) return pin; } catch (e) { /* abaikan */ }
  simpanAktif(null);
  return null;
}

export const pantauTanyaGuru = (pin, cb, onErr) => onValue(ref(db, jalur(pin)), s => cb(s.val()), onErr);
export const ubahStatusTanya = (pin, status) => set(ref(db, jalur(pin, 'status')), status === STATUS_TANYA.TUTUP ? STATUS_TANYA.TUTUP : STATUS_TANYA.BUKA);
// status: 'baru' (hapus tanda), 'dijawab', atau 'sembunyi'
export const tandaiPertanyaan = (pin, au, slot, status) => set(ref(db, jalur(pin, 'q', au, slot, 's')),
  status === STATUS_PERTANYAAN.DIJAWAB || status === STATUS_PERTANYAAN.SEMBUNYI ? status : null);
export const hapusPertanyaan = (pin, au, slot) => update(ref(db), { [jalur(pin, 'q', au, slot)]: null, [jalur(pin, 'suara', au, slot)]: null });
export async function hapusTanya(pin, uid) {
  await update(ref(db), { [jalur(pin)]: null, ...(uid ? { [`sesiGuru/${uid}/${pin}`]: null } : {}) });
  if (tanyaAktifTersimpan() === pin) simpanAktif(null);
}

/* ---------- peserta ---------- */
export const tanyaAda = async pin => (await get(ref(db, jalur(pin, 'host')))).exists();
export const pantauTanyaBagian = (pin, bagian, cb, onErr) => onValue(ref(db, jalur(pin, ...bagian)), s => cb(s.val()), onErr);
export const kirimPertanyaan = (pin, uid, slot, teks) => set(ref(db, jalur(pin, 'q', uid, String(slot))), { t: teksPertanyaan(teks), at: serverTimestamp() });
export const tarikPertanyaan = (pin, uid, slot) => hapusPertanyaan(pin, uid, String(slot));
export const beriSuara = (pin, au, slot, uid, ya) => set(ref(db, jalur(pin, 'suara', au, slot, uid)), ya ? true : null);
