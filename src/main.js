import './styles/app.css';
import { route, navigate, startRouter, render } from './router.js';
import { state, onSession, pantauKoneksi } from './lib/session.js';
import { halamanLanding } from './pages/landing.js';
const halamanLogin = (...a) => import('./pages/login.js').then(m => m.halamanLogin(...a));
const halamanPanduan = (...a) => import('./pages/panduan.js').then(m => m.halamanPanduan(...a));
const halamanDasbor = (...a) => import('./pages/dasbor.js').then(m => m.halamanDasbor(...a));
const halamanKuisEditor = (...a) => import('./pages/kuisEditor.js').then(m => m.halamanKuisEditor(...a));
const halamanAdmin = (...a) => import('./pages/admin.js').then(m => m.halamanAdmin(...a));
import { halamanPeserta } from './pages/peserta.js';
const halamanSesiHost = (...a) => import('./pages/sesiHost.js').then(m => m.halamanSesiHost(...a));
const halamanRiwayat = (...a) => import('./pages/riwayat.js').then(m => m.halamanRiwayat(...a));
const halamanPollingEditor = (...a) => import('./pages/pollingEditor.js').then(m => m.halamanPollingEditor(...a));
const halamanPollingHost = (...a) => import('./pages/pollingHost.js').then(m => m.halamanPollingHost(...a));
import { halamanPesertaPolling } from './pages/pesertaPolling.js';
const halamanRoda = (...a) => import('./pages/roda.js').then(m => m.halamanRoda(...a));
const halamanTanyaHost = (...a) => import('./pages/tanyaHost.js').then(m => m.halamanTanyaHost(...a));
import { halamanPesertaTanya } from './pages/pesertaTanya.js';
const halamanKelompokKetik = (...a) => import('./pages/kelompok.js').then(m => m.halamanKelompokKetik(...a));
const halamanKelompokHost = (...a) => import('./pages/kelompok.js').then(m => m.halamanKelompokHost(...a));
const halamanKelompokTersimpan = (...a) => import('./pages/kelompok.js').then(m => m.halamanKelompokTersimpan(...a));
import { halamanPesertaKelompok } from './pages/pesertaKelompok.js';
const halamanTimer = (...a) => import('./pages/timer.js').then(m => m.halamanTimer(...a));
const halamanStopwatch = (...a) => import('./pages/stopwatch.js').then(m => m.halamanStopwatch(...a));
const halamanProfil = (...a) => import('./pages/profil.js').then(m => m.halamanProfil(...a));
const halamanPrivasi = (...a) => import('./pages/privasi.js').then(m => m.halamanPrivasi(...a));
const halamanAdminAnalisis = (...a) => import('./pages/adminAnalisis.js').then(m => m.halamanAdminAnalisis(...a));
import { pasangCfAnalytics } from './lib/cfAnalytics.js';
import { pastikanMasuk } from './lib/sesiStore.js';
import { pollingAda } from './lib/pollStore.js';
import { rodaLiveAda } from './lib/rodaLiveStore.js';
import { tanyaAda } from './lib/tanyaStore.js';
import { kelompokAda } from './lib/kelompokStore.js';
import { halamanPesertaRoda } from './pages/pesertaRoda.js';
import { app } from './lib/dom.js';
import { pasangDukung } from './lib/donasi.js';
import { catatDukung } from './lib/analitikStore.js';

// Halaman guru dan halaman umum selain layar siswa dimuat saat dibuka (import dinamis), supaya siswa yang membuka /join
// tidak mengunduh kode dasbor, editor, admin, dan lainnya. Layar siswa dan landing tetap di berkas utama.
// Setelah deploy baru, berkas hasil build lama hilang; tab yang masih terbuka memuat ulang sekali (paling cepat tiap 10 detik) untuk mengambil versi terbaru.
window.addEventListener('vite:preloadError', e => {
  let terakhir = 0;
  try { terakhir = Number(sessionStorage.getItem('kuiskan.muatUlang')) || 0; } catch (x) { /* abaikan */ }
  if (Date.now() - terakhir < 10000) return;
  try { sessionStorage.setItem('kuiskan.muatUlang', String(Date.now())); } catch (x) { /* abaikan */ }
  e.preventDefault();
  location.reload();
});

// Halaman guru wajib login; kalau belum, arahkan ke /login
const guru = fn => params => {
  if (!state.user) { navigate('/login', true); return; }
  return fn(params);
};

route('/', halamanLanding);   // halaman awal: kotak PIN untuk siswa, tombol Masuk untuk guru
// PIN yang sama dipakai untuk sesi kuis, polling, roda langsung, dan tanya jawab; cek dulu mana yang berjalan.
route('/join/:pin', async ({ pin }) => {
  if (!/^\d{6}$/.test(pin)) return halamanPeserta(pin);
  app().innerHTML = '<div class="hp"><main class="hp-isi"><div class="hp-tengah"><p>Menghubungkan…</p></div></main></div>';
  let jenis = 'kuis';
  try {
    await pastikanMasuk();
    if (await pollingAda(pin)) jenis = 'polling'; else if (await rodaLiveAda(pin)) jenis = 'roda'; else if (await tanyaAda(pin)) jenis = 'tanya'; else if (await kelompokAda(pin)) jenis = 'kelompok';
  } catch (e) { /* halaman peserta menampilkan galatnya sendiri */ }
  return jenis === 'polling' ? halamanPesertaPolling(pin) : jenis === 'roda' ? halamanPesertaRoda(pin) : jenis === 'tanya' ? halamanPesertaTanya(pin) : jenis === 'kelompok' ? halamanPesertaKelompok(pin) : halamanPeserta(pin);
});
route('/privasi', halamanPrivasi);   // terbuka untuk siapa saja
route('/panduan', halamanPanduan);   // terbuka untuk siapa saja, tanpa login
route('/login', () => { if (state.user) { navigate('/dasbor', true); return; } return halamanLogin(); });
route('/dasbor', guru(halamanDasbor));
route('/kuis/:id/edit', guru(halamanKuisEditor));
route('/sesi/:pin', guru(({ pin }) => halamanSesiHost({ pin })));
route('/riwayat', guru(halamanRiwayat));
route('/polling/:id/edit', guru(halamanPollingEditor));
route('/polling/:pin/sesi', guru(({ pin }) => halamanPollingHost({ pin })));
route('/roda/:id', guru(halamanRoda));
route('/kelompok', guru(halamanKelompokKetik));
route('/kelompok/:pin', guru(({ pin }) => halamanKelompokHost({ pin })));
route('/kelompok-tersimpan/:id', guru(({ id }) => halamanKelompokTersimpan({ id })));
route('/tanya/:pin', guru(({ pin }) => halamanTanyaHost({ pin })));
route('/timer', guru(halamanTimer));
route('/stopwatch', guru(halamanStopwatch));
route('/profil', guru(halamanProfil));
route('/admin', guru(() => (state.isAdmin ? halamanAdmin() : navigate('/dasbor', true))));

route('/admin/analisis', guru(() => (state.isAdmin ? halamanAdminAnalisis() : navigate('/dasbor', true))));

let started = false, last = null, lastBlocked = false, lastMenunggu = false;
onSession(s => {
  const uid = s.user ? s.user.uid : null;
  if (!started) { started = true; startRouter(); } else if (uid !== last) {
    // login atau logout: tentukan halaman tujuan
    if (uid) navigate('/dasbor', true); else if (location.pathname !== '/') navigate('/login', true); else render();
  } else if (!uid && ((s.blocked && !lastBlocked) || !!s.menunggu !== lastMenunggu)) render(); // akun nonaktif atau menunggu verifikasi email: tampilkan di halaman login
  last = uid; lastBlocked = s.blocked; lastMenunggu = !!s.menunggu;
});
pantauKoneksi();
pasangDukung(catatDukung);
pasangCfAnalytics();
