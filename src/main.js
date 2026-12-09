import './styles/app.css';
import { route, navigate, startRouter, render } from './router.js';
import { state, onSession, pantauKoneksi } from './lib/session.js';
import { halamanMasuk } from './pages/masuk.js';
import { halamanLogin } from './pages/login.js';
import { halamanDasbor } from './pages/dasbor.js';
import { halamanKuisEditor } from './pages/kuisEditor.js';
import { halamanAdmin } from './pages/admin.js';
import { halamanPeserta } from './pages/peserta.js';
import { halamanSesiHost } from './pages/sesiHost.js';
import { halamanRiwayat } from './pages/riwayat.js';

// Halaman guru wajib login; kalau belum, arahkan ke /login
const guru = fn => params => {
  if (!state.user) { navigate('/login', true); return; }
  return fn(params);
};

route('/', halamanMasuk);
route('/join/:pin', ({ pin }) => halamanPeserta(pin));
route('/login', () => { if (state.user) { navigate('/dasbor', true); return; } halamanLogin(); });
route('/dasbor', guru(halamanDasbor));
route('/kuis/:id/edit', guru(halamanKuisEditor));
route('/sesi/:pin', guru(({ pin }) => halamanSesiHost({ pin })));
route('/riwayat', guru(halamanRiwayat));
route('/admin', guru(() => (state.isAdmin ? halamanAdmin() : navigate('/dasbor', true))));

let started = false, last = null;
onSession(s => {
  const uid = s.user ? s.user.uid : null;
  if (!started) { started = true; startRouter(); } else if (uid !== last) {
    // login atau logout: tentukan halaman tujuan
    if (uid) navigate('/dasbor', true); else if (location.pathname !== '/') navigate('/login', true); else render();
  }
  last = uid;
});
pantauKoneksi();
