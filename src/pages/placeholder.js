import { app } from '../lib/dom.js';
import { kerangka } from './dasbor.js';

export const segeraGuru = (aktif, judul) => kerangka(aktif, `<h1>${judul}</h1><div class="empty"><h3>Segera hadir</h3><p>Fitur ini dikerjakan pada tahap berikutnya.</p></div>`);
export const segeraPeserta = pin => { app().innerHTML = `<div class="center"><div class="card center-text"><h1>PIN ${pin}</h1><p class="muted">Halaman peserta dikerjakan pada tahap 3.</p><a class="btn ghost" href="/" data-link>Kembali</a></div></div>`; };
