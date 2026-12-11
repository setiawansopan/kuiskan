// Operasi Firebase untuk polling: definisi (polls/<uid>/<id>) dan sesi yang berjalan (polling/<pin>).
import { ref, get, push, set, update, remove, onValue } from 'firebase/database';
import { db } from '../firebase.js';
import { catatSesi } from './analitikStore.js';
import { buatPin } from './sesi.js';
import { normalPoll, normalKata, dataPolling, STATUS_POLL } from './polling.js';
import { waktuServer } from './sesiStore.js';

const jalurSesi = (pin, ...b) => ['polling', pin, ...b].join('/');

/* ---------- definisi polling ---------- */
export const pantauPoll = (uid, cb, onErr) => onValue(ref(db, `polls/${uid}`), s => {
  const v = s.val() || {};
  cb(Object.entries(v).map(([id, p]) => ({ id, judul: p.judul, jenis: p.jenis, tanya: p.tanya, updatedAt: p.updatedAt || 0, createdAt: p.createdAt || p.updatedAt || 0 }))
    .sort((a, b) => b.createdAt - a.createdAt));
}, onErr);

export async function muatPoll(uid, id) {
  const s = await get(ref(db, `polls/${uid}/${id}`));
  return s.exists() ? { id, ...normalPoll(s.val(), true), createdAt: s.val().createdAt } : null;
}

export async function simpanPoll(uid, id, poll, dibuat) {
  const p = normalPoll(poll);
  const pid = id || push(ref(db, `polls/${uid}`)).key;
  await set(ref(db, `polls/${uid}/${pid}`), { ...p, createdAt: dibuat || Date.now(), updatedAt: Date.now() });
  return pid;
}

export const hapusPoll = (uid, id) => update(ref(db), { [`polls/${uid}/${id}`]: null });

export async function duplikasiPoll(uid, id) {
  const p = await muatPoll(uid, id);
  if (!p) throw new Error('Polling tidak ditemukan.');
  return simpanPoll(uid, null, { ...p, judul: (p.judul + ' (salinan)').slice(0, 100) });
}

/* ---------- sesi polling (guru) ---------- */
const kunciAktif = 'kuiskan-polling-aktif';
export const pollingAktifTersimpan = () => { try { return localStorage.getItem(kunciAktif); } catch (e) { return null; } };
const simpanAktif = pin => { try { pin ? localStorage.setItem(kunciAktif, pin) : localStorage.removeItem(kunciAktif); } catch (e) { /* abaikan */ } };

// PIN dipilih yang belum dipakai sesi kuis maupun polling lain.
export async function buatPolling(uid, pollId) {
  const poll = await muatPoll(uid, pollId);
  if (!poll) throw new Error('Polling tidak ditemukan.');
  const data = dataPolling(uid, poll, waktuServer());
  for (let i = 0; i < 10; i++) {
    const pin = buatPin();
    const ada = await Promise.all([get(ref(db, `sessions/${pin}/host`)), get(ref(db, jalurSesi(pin, 'host'))), get(ref(db, `rodaLive/${pin}/host`)), get(ref(db, `tanya/${pin}/host`)), get(ref(db, `kelompok/${pin}/host`))]);
    if (ada.some(x => x.exists())) continue;
    await update(ref(db), { [jalurSesi(pin)]: data, [`sesiGuru/${uid}/${pin}`]: { jenis: 'polling', dibuat: data.createdAt } });
    catatSesi('polling');
    simpanAktif(pin);
    return pin;
  }
  throw new Error('Tidak berhasil membuat PIN yang unik. Coba lagi.');
}

export async function pollingAktif(uid) {
  const pin = pollingAktifTersimpan();
  if (!pin) return null;
  try { if ((await get(ref(db, jalurSesi(pin, 'host')))).val() === uid) return pin; } catch (e) { /* abaikan */ }
  simpanAktif(null);
  return null;
}

export const pantauPollingGuru = (pin, cb, onErr) => onValue(ref(db, jalurSesi(pin)), s => cb(s.val()), onErr);
export const ubahStatusPolling = (pin, status) => set(ref(db, jalurSesi(pin, 'status')), status === STATUS_POLL.TUTUP ? STATUS_POLL.TUTUP : STATUS_POLL.BUKA);
export const hapusJawabanPolling = (pin, uid) => remove(ref(db, jalurSesi(pin, 'jawab', uid)));
export async function hapusPolling(pin, uid) {
  await update(ref(db), { [jalurSesi(pin)]: null, ...(uid ? { [`sesiGuru/${uid}/${pin}`]: null } : {}) });
  if (pollingAktifTersimpan() === pin) simpanAktif(null);
}

/* ---------- peserta ---------- */
export const pollingAda = async pin => (await get(ref(db, jalurSesi(pin, 'host')))).exists();
export const pantauPollingBagian = (pin, bagian, cb, onErr) => onValue(ref(db, jalurSesi(pin, ...bagian)), s => cb(s.val()), onErr);
export const kirimJawabanPolling = (pin, uid, jawab) => set(ref(db, jalurSesi(pin, 'jawab', uid)), jawab);
export const tarikJawabanPolling = (pin, uid) => remove(ref(db, jalurSesi(pin, 'jawab', uid)));

// Moderasi awan kata: membuang satu kata dari semua jawaban yang memuatnya (jawaban yang jadi kosong dihapus).
export function hapusKataPolling(pin, kata, jawab) {
  const u = {};
  for (const [uid, j] of Object.entries(jawab || {})) {
    const k = Object.values((j && j.k) || {});
    const sisa = k.filter(x => normalKata(x) !== kata);
    if (sisa.length === k.length) continue;
    u[jalurSesi(pin, 'jawab', uid)] = sisa.length ? { k: sisa } : null;
  }
  return Object.keys(u).length ? update(ref(db), u) : Promise.resolve();
}
