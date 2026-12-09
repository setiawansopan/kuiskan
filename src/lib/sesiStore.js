// Operasi Firebase untuk sesi langsung. Bentuk datanya dijelaskan di sesi.js.
import { ref, get, set, update, remove, onValue, serverTimestamp } from 'firebase/database';
import { signInAnonymously } from 'firebase/auth';
import { auth, db } from '../firebase.js';
import { muatKuis } from './quizStore.js';
import { buatPin, dataSesi, STATUS } from './sesi.js';
import { kodeJawaban } from './skor.js';

const jalur = (pin, ...bagian) => ['sessions', pin, ...bagian].join('/');

/* ---------- waktu server ---------- */
let selisih = 0, sinkron = false;
export function sinkronWaktu() {
  if (sinkron) return;
  sinkron = true;
  onValue(ref(db, '.info/serverTimeOffset'), s => { selisih = Number(s.val()) || 0; });
}
export const waktuServer = () => Date.now() + selisih;

/* ---------- guru ---------- */
const kunciSesiAktif = 'kuiskan-sesi-aktif';
export const sesiAktifTersimpan = () => { try { return localStorage.getItem(kunciSesiAktif); } catch (e) { return null; } };
const simpanSesiAktif = pin => { try { pin ? localStorage.setItem(kunciSesiAktif, pin) : localStorage.removeItem(kunciSesiAktif); } catch (e) { /* abaikan */ } };

// Membuat sesi dari salah satu kuis milik guru. PIN dicoba ulang bila sudah dipakai sesi lain.
export async function buatSesi(uid, kuisId) {
  const kuis = await muatKuis(uid, kuisId);
  if (!kuis) throw new Error('Kuis tidak ditemukan.');
  const data = dataSesi(uid, kuisId, kuis, waktuServer());
  for (let i = 0; i < 10; i++) {
    const pin = buatPin();
    if ((await get(ref(db, jalur(pin, 'host')))).exists()) continue;
    await set(ref(db, jalur(pin)), data);
    simpanSesiAktif(pin);
    return pin;
  }
  throw new Error('Tidak berhasil membuat PIN yang unik. Coba lagi.');
}

// Sesi yang masih ada milik guru ini (untuk tombol "lanjutkan"), atau null.
export async function sesiAktif(uid) {
  const pin = sesiAktifTersimpan();
  if (!pin) return null;
  try {
    const s = await get(ref(db, jalur(pin, 'host')));
    if (s.val() === uid) return pin;
  } catch (e) { /* abaikan */ }
  simpanSesiAktif(null);
  return null;
}

// Guru mendengarkan seluruh sesi (termasuk kunci dan semua jawaban).
export const pantauSesiGuru = (pin, cb, onErr) => onValue(ref(db, jalur(pin)), s => cb(s.val()), onErr);

export async function bukaSoal(pin, i, detik) {
  const mulai = waktuServer(), batas = mulai + detik * 1000;
  await update(ref(db), {
    [jalur(pin, 'state')]: { status: STATUS.SOAL, index: i },
    [jalur(pin, 'jadwal', String(i))]: { mulai, batas, aktif: true }
  });
}

// Menutup soal: status, hasil soal, dan skor semua pemain ditulis sekaligus (semua-atau-tidak-sama-sekali).
// reveal = {jumlah, total, kunci?}; skor = {uid: {skor, benar, terakhir}} atau null untuk survei.
export function tutupSoal(pin, i, reveal, skor) {
  const u = {
    [jalur(pin, 'state')]: { status: STATUS.KUNCI, index: i },
    [jalur(pin, 'jadwal', String(i), 'aktif')]: false,
    [jalur(pin, 'reveal', String(i))]: reveal
  };
  for (const [uid, h] of Object.entries(skor || {})) {
    u[jalur(pin, 'players', uid, 'skor')] = h.skor;
    u[jalur(pin, 'players', uid, 'benar')] = h.benar;
    u[jalur(pin, 'players', uid, 'terakhir')] = h.terakhir;
  }
  return update(ref(db), u);
}

// Mengakhiri sesi dan menyimpan riwayatnya dalam satu operasi.
export function selesaikanSesi(pin, uid, indexTerakhir, meta, rinci) {
  return update(ref(db), {
    [jalur(pin, 'state')]: { status: STATUS.SELESAI, index: indexTerakhir },
    [`riwayat/${uid}/${pin}`]: meta,
    [`riwayatRinci/${uid}/${pin}`]: rinci
  });
}

export async function tutupSesi(pin) {
  await remove(ref(db, jalur(pin)));
  if (sesiAktifTersimpan() === pin) simpanSesiAktif(null);
}

/* ---------- riwayat ---------- */
export const pantauRiwayat = (uid, cb, onErr) => onValue(ref(db, `riwayat/${uid}`), s => {
  const v = s.val() || {};
  cb(Object.entries(v).map(([pin, m]) => ({ pin, ...m })).sort((a, b) => b.selesai - a.selesai));
}, onErr);
export const muatRincian = async (uid, pin) => (await get(ref(db, `riwayatRinci/${uid}/${pin}`))).val();
export const hapusRiwayat = (uid, pin) => update(ref(db), { [`riwayat/${uid}/${pin}`]: null, [`riwayatRinci/${uid}/${pin}`]: null });

/* ---------- peserta ---------- */
// Peserta tidak perlu akun: masuk anonim. Guru yang sedang login ikut sebagai dirinya sendiri.
export async function pastikanMasuk() {
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser;
  return (await signInAnonymously(auth)).user;
}

export const sesiAda = async pin => (await get(ref(db, jalur(pin, 'host')))).exists();
export const daftarPeserta = (pin, uid, nama) => set(ref(db, jalur(pin, 'players', uid)), { nama });
export const pantauBagian = (pin, bagian, cb, onErr) => onValue(ref(db, jalur(pin, ...bagian)), s => cb(s.val()), onErr);
export const kirimJawaban = (pin, i, uid, huruf) => set(ref(db, jalur(pin, 'answers', String(i), uid)), { p: kodeJawaban(huruf), t: serverTimestamp() });
