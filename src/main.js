import './styles/app.css';
import { route, navigate, startRouter, render } from './router.js';
import { state, onSession, pantauKoneksi } from './lib/session.js';
import { halamanLanding } from './pages/landing.js';
import { halamanLogin } from './pages/login.js';
import { halamanPanduan } from './pages/panduan.js';
import { halamanDasbor } from './pages/dasbor.js';
import { halamanKuisEditor } from './pages/kuisEditor.js';
import { halamanAdmin } from './pages/admin.js';
import { halamanPeserta } from './pages/peserta.js';
import { halamanSesiHost } from './pages/sesiHost.js';
import { halamanRiwayat } from './pages/riwayat.js';
import { halamanPollingEditor } from './pages/pollingEditor.js';
import { halamanPollingHost } from './pages/pollingHost.js';
import { halamanPesertaPolling } from './pages/pesertaPolling.js';
import { halamanRoda } from './pages/roda.js';
import { halamanTanyaHost } from './pages/tanyaHost.js';
import { halamanPesertaTanya } from './pages/pesertaTanya.js';
import { halamanKelompokKetik, halamanKelompokHost, halamanKelompokTersimpan } from './pages/kelompok.js';
import { halamanPesertaKelompok } from './pages/pesertaKelompok.js';
import { halamanTimer } from './pages/timer.js';
import { halamanStopwatch } from './pages/stopwatch.js';
import { halamanProfil } from './pages/profil.js';
import { halamanPrivasi } from './pages/privasi.js';
import { halamanAdminAnalisis } from './pages/adminAnalisis.js';
import { pasangCfAnalytics } from './lib/cfAnalytics.js';
import { pastikanMasuk } from './lib/sesiStore.js';
import { pollingAda } from './lib/pollStore.js';
import { rodaLiveAda } from './lib/rodaLiveStore.js';
import { tanyaAda } from './lib/tanyaStore.js';
import { kelompokAda } from './lib/kelompokStore.js';
import { halamanPesertaRoda } from './pages/pesertaRoda.js';
import { app } from './lib/dom.js';
import { pasangDukung } from './lib/donasi.js';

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
route('/login', () => { if (state.user) { navigate('/dasbor', true); return; } halamanLogin(); });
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
pasangDukung();
pasangCfAnalytics();
