// Operasi Firebase untuk sesi langsung. Bentuk datanya dijelaskan di sesi.js.
import { ref, get, set, update, remove, onValue, serverTimestamp } from 'firebase/database';
import { signInAnonymously } from 'firebase/auth';
import { auth, db } from '../firebase.js';
import { catatSesi } from './analitikStore.js';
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
// kelas (opsional): daftar nama siswa; peserta lalu memilih namanya dari daftar itu.
// Indeks sesiGuru ditulis bersamaan agar sesi yang ditinggalkan bisa dibersihkan (lihat bersihkanSesiLama).
export async function buatSesi(uid, kuisId, kelas = null) {
  const kuis = await muatKuis(uid, kuisId);
  if (!kuis) throw new Error('Kuis tidak ditemukan.');
  const sekarang = waktuServer();
  const data = dataSesi(uid, kuisId, kuis, sekarang, kelas);
  for (let i = 0; i < 10; i++) {
    const pin = buatPin();
    const ada = await Promise.all([get(ref(db, jalur(pin, 'host'))), ...['polling', 'rodaLive', 'tanya', 'kelompok'].map(k => get(ref(db, `${k}/${pin}/host`)))]);
    if (ada.some(x => x.exists())) continue;
    await update(ref(db), { [jalur(pin)]: data, [`sesiGuru/${uid}/${pin}`]: { jenis: 'sesi', dibuat: sekarang } });
    catatSesi('kuis');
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
// papan = {jumlah, top:[{nama, skor, urut}]} dan urut = {uid: peringkat}: ringkasan untuk layar peserta, supaya HP peserta
// cukup mendengarkan datanya sendiri dan papan kecil ini (tidak perlu mengunduh seluruh daftar pemain).
export function tutupSoal(pin, i, reveal, skor, papan = null, urut = null) {
  const u = {
    [jalur(pin, 'state')]: { status: STATUS.KUNCI, index: i },
    [jalur(pin, 'jadwal', String(i), 'aktif')]: false,
    [jalur(pin, 'reveal', String(i))]: reveal
  };
  for (const [uid, h] of Object.entries(skor || {})) {
    u[jalur(pin, 'players', uid, 'skor')] = h.skor;
    u[jalur(pin, 'players', uid, 'benar')] = h.benar;
    u[jalur(pin, 'players', uid, 'terakhir')] = h.terakhir;
    if (urut && Number.isInteger(urut[uid])) u[jalur(pin, 'players', uid, 'urut')] = urut[uid];
  }
  if (papan) u[jalur(pin, 'papan')] = papan;
  return update(ref(db), u);
}

// Banyaknya peserta di lobi, ditulis guru; HP peserta membacanya untuk teks "N peserta sudah masuk".
export const tulisJumlah = (pin, n) => set(ref(db, jalur(pin, 'jumlah')), n).catch(() => {});

// Mengakhiri sesi dan menyimpan riwayatnya dalam satu operasi.
export function selesaikanSesi(pin, uid, indexTerakhir, meta, rinci) {
  return update(ref(db), {
    [jalur(pin, 'state')]: { status: STATUS.SELESAI, index: indexTerakhir },
    [`riwayat/${uid}/${pin}`]: meta,
    [`riwayatRinci/${uid}/${pin}`]: rinci
  });
}

export async function tutupSesi(pin, uid) {
  await update(ref(db), { [jalur(pin)]: null, ...(uid ? { [`sesiGuru/${uid}/${pin}`]: null } : {}) });
  if (sesiAktifTersimpan() === pin) simpanSesiAktif(null);
}

/* ---------- riwayat ---------- */
export const pantauRiwayat = (uid, cb, onErr) => onValue(ref(db, `riwayat/${uid}`), s => {
  const v = s.val() || {};
  cb(Object.entries(v).map(([pin, m]) => ({ pin, ...m })).sort((a, b) => b.selesai - a.selesai));
}, onErr);
// Sekali baca daftar riwayat sesi (terbaru dulu), tanpa memasang pemantau.
export const muatRiwayat = async uid => Object.entries((await get(ref(db, `riwayat/${uid}`))).val() || {})
  .map(([pin, m]) => ({ pin, ...m })).sort((a, b) => b.selesai - a.selesai);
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
// no: nomor nama di daftar kelas (bila sesi memakai daftar kelas). Kursi harus diklaim lebih dulu.
export const daftarPeserta = (pin, uid, nama, no) => set(ref(db, jalur(pin, 'players', uid)), no === undefined ? { nama } : { nama, no });
// Guru mengeluarkan peserta dan membebaskan namanya di daftar kelas.
export const keluarkanPeserta = (pin, uid, no) => update(ref(db), {
  [jalur(pin, 'players', uid)]: null,
  ...(Number.isInteger(no) ? { [jalur(pin, 'kursi', String(no))]: null } : {})
});
export const pantauBagian = (pin, bagian, cb, onErr) => onValue(ref(db, jalur(pin, ...bagian)), s => cb(s.val()), onErr);
export const kirimJawaban = (pin, i, uid, huruf) => set(ref(db, jalur(pin, 'answers', String(i), uid)), { p: kodeJawaban(huruf), t: serverTimestamp() });

/* ---------- pembersihan ---------- */
export const UMUR_SESI_MS = 24 * 60 * 60 * 1000;

// Menghapus sesi kuis, polling, roda langsung, dan tanya jawab milik guru yang dibuat lebih dari `umur` lalu (default 24 jam).
// Tidak ada Cloud Functions, jadi pembersihan dilakukan di browser guru saat membuka dasbor.
// Mengembalikan jumlah yang dihapus; kegagalan tidak dilempar karena ini hanya perapian.
export async function bersihkanSesiLama(uid, umur = UMUR_SESI_MS) {
  try {
    const indeks = (await get(ref(db, `sesiGuru/${uid}`))).val() || {};
    const batas = waktuServer() - umur, u = {};
    for (const [pin, m] of Object.entries(indeks)) {
      if (!m || typeof m.dibuat !== 'number' || m.dibuat > batas) continue;
      u[`${{ polling: 'polling', roda: 'rodaLive', tanya: 'tanya', kelompok: 'kelompok' }[m.jenis] || 'sessions'}/${pin}`] = null;
      u[`sesiGuru/${uid}/${pin}`] = null;
    }
    const n = Object.keys(u).length / 2;
    if (n) await update(ref(db), u);
    return n;
  } catch (e) { return 0; }
}
