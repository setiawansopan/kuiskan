// Catatan pemakaian untuk halaman Analisis admin. Semua pencatatan "api dan lupakan": gagal mencatat tidak boleh
// mengganggu guru, dan tidak ada data pribadi, nama peserta, atau isi kuis yang ikut tercatat (hanya angka).
import { ref, update, set, onValue, increment } from 'firebase/database';
import { db, auth } from '../firebase.js';
import { catatSesiGuru } from './statStore.js';
import { waktuServer } from './sesiStore.js';
import { kunciHari, selisihBaru, pecah, BATAS_LAPOR } from './analitik.js';

const hariIni = () => kunciHari(waktuServer());
const kirim = (jalur, nilai) => { try { return update(ref(db, jalur), nilai).catch(() => {}); } catch (e) { return Promise.resolve(); } };

// Satu sesi baru dibuka. jenis: kuis | polling | roda | tanya | kelompok
export const catatSesi = jenis => {
  catatSesiGuru(auth.currentUser && auth.currentUser.uid);                 // hitungan pribadi guru (untuk ajakan dukungan)
  return kirim(`analitik/hari/${hariIni()}`, { [`sesi/${jenis}`]: increment(1) });
};
// Satu pemakaian alat tanpa sesi: roda | timer | kelompok
export const catatAlat = nama => kirim(`analitik/hari/${hariIni()}`, { [`alat/${nama}`]: increment(1) });

// Hitungan dukungan sukarela (angka saja, tanpa uid): ajakanTampil | ajakanKlik | ajakanNanti | klikHeader | klikFooter.
// Hanya guru yang masuk yang bisa mencatat (aturan database); selain itu tidak melakukan apa pun.
export const catatDukung = jenis => (auth.currentUser && !auth.currentUser.isAnonymous
  ? kirim(`analitik/hari/${hariIni()}`, { [`dukung/${jenis}`]: increment(1) }) : Promise.resolve());

// Guru aktif: sekali per hari per browser (kunci disimpan di localStorage).
export function catatGuruAktif(uid) {
  const d = hariIni(), kunci = `kuiskan.aktif.${uid}`;
  try { if (localStorage.getItem(kunci) === d) return Promise.resolve(); localStorage.setItem(kunci, d); } catch (e) { /* tetap catat */ }
  try { return set(ref(db, `analitik/guru/${d}/${uid}`), true).catch(() => {}); } catch (e) { return Promise.resolve(); }
}

/* ---------- pelapor halaman pemandu ---------- */
const KUNCI_LAPOR = 'kuiskan-lapor';
const bacaLapor = () => { try { return JSON.parse(localStorage.getItem(KUNCI_LAPOR) || '{}') || {}; } catch (e) { return {}; } };
function simpanLapor(pin, n) {
  try {
    const o = bacaLapor(); delete o[pin]; o[pin] = n;                     // urutan sisip: yang terbaru di belakang
    const kunci = Object.keys(o); for (const k of kunci.slice(0, Math.max(0, kunci.length - 30))) delete o[k];
    localStorage.setItem(KUNCI_LAPOR, JSON.stringify(o));
  } catch (e) { /* abaikan */ }
}

// Dipakai halaman pemandu: `perbarui(n)` dipanggil setiap jumlah peserta berubah; tiap menit (selama halaman tampak dan ada peserta)
// dicatat satu menit sesi dan n menit-peserta. Peserta yang bertambah dicatat sekali (tidak ganda saat halaman dimuat ulang).
export function pelapor(jenis, pin, { jeda = 60_000, tundaPeserta = 3000 } = {}) {
  let n = 0, mati = false, tunda = null;
  const laporPeserta = () => {
    tunda = null;
    const sudah = bacaLapor()[pin] || 0, baru = selisihBaru(sudah, n);
    if (!baru) return;
    simpanLapor(pin, n);
    const d = hariIni();
    pecah(baru).forEach(b => kirim(`analitik/hari/${d}`, { [`peserta/${jenis}`]: increment(b) }));
  };
  const denyut = setInterval(() => {
    if (mati || n < 1 || document.hidden) return;
    kirim(`analitik/hari/${hariIni()}`, { menit: increment(1), menitPeserta: increment(Math.min(n, BATAS_LAPOR)) });
  }, jeda);
  return {
    perbarui(jumlah) {
      n = Math.max(0, Math.floor(jumlah) || 0);
      if (!tunda && n > (bacaLapor()[pin] || 0)) tunda = setTimeout(laporPeserta, tundaPeserta);
    },
    henti() { mati = true; clearInterval(denyut); if (tunda) { clearTimeout(tunda); laporPeserta(); } }
  };
}

/* ---------- admin ---------- */
export function pantauAnalitik(cb, onErr) {
  const data = { hari: {}, guru: {} }, siap = { hari: false, guru: false };
  const kirimCb = () => { if (siap.hari && siap.guru) cb({ hari: data.hari, guru: data.guru }); };
  const a = onValue(ref(db, 'analitik/hari'), s => { data.hari = s.val() || {}; siap.hari = true; kirimCb(); }, onErr);
  const b = onValue(ref(db, 'analitik/guru'), s => { data.guru = s.val() || {}; siap.guru = true; kirimCb(); }, onErr);
  return () => { a(); b(); };
}
