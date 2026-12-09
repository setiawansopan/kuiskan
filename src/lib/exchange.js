// Impor dan ekspor kuis: JSON (lengkap) dan CSV (mudah dibuka di Excel).
import { normalKuis, normalSoal, HURUF } from './quiz.js';

export const FORMAT = 'kuiskan-kuis';

export const keJSON = k => JSON.stringify({ format: FORMAT, versi: 1, kuis: k }, null, 2);

export function dariJSON(teks) {
  let d;
  try { d = JSON.parse(teks); } catch (e) { throw new Error('File bukan JSON yang valid.'); }
  const k = d && d.format === FORMAT ? d.kuis : d;
  if (!k || !Array.isArray(k.questions) || !k.questions.length) throw new Error('Isi file tidak berisi soal.');
  const rusak = k.questions.findIndex(s => !s || typeof s !== 'object' || Array.isArray(s));
  if (rusak >= 0) throw new Error(`Soal nomor ${rusak + 1} tidak valid: setiap soal harus berupa objek dengan teks, opsi, dan seterusnya.`);
  return normalKuis(k);
}

/* ---------- CSV ---------- */
export function parseCSV(teks) {
  const t = teks.replace(/^﻿/, '');
  const first = t.split(/\r?\n/, 1)[0];
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(cur); cur = ''; rows.push(row); row = [];
    } else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim() !== ''));
}

const toCSV = rows => '﻿' + rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
const KOLOM = ['Soal', 'Jenis', 'A', 'B', 'C', 'D', 'E', 'F', 'Kunci', 'Waktu', 'Poin'];
const JENIS_CSV = { single: 'satu', multi: 'banyak', tf: 'benar-salah' };
const JENIS_BACA = { satu: 'single', single: 'single', banyak: 'multi', multi: 'multi', 'benar-salah': 'tf', tf: 'tf', 'benar/salah': 'tf' };
const POIN_BACA = { normal: 'normal', ganda: 'double', double: 'double', tanpa: 'none', none: 'none', '0': 'none' };

export function keCSV(k) {
  const rows = [KOLOM];
  k.questions.forEach(s => rows.push([
    s.t, JENIS_CSV[s.type], ...HURUF.split('').map((_, i) => (s.type === 'tf' ? '' : s.o[i] || '')),
    s.key.join(','), s.time, s.points === 'double' ? 'ganda' : s.points === 'none' ? 'tanpa' : 'normal'
  ]));
  return toCSV(rows);
}

export function contohCSV() {
  return toCSV([
    KOLOM,
    ['Ibu kota Indonesia adalah…', 'satu', 'Bandung', 'Jakarta', 'Surabaya', 'Medan', '', '', 'B', 30, 'normal'],
    ['Mana yang termasuk bilangan prima?', 'banyak', '2', '4', '7', '9', '11', '', 'A,C,E', 60, 'ganda'],
    ['Matahari terbit dari timur.', 'benar-salah', '', '', '', '', '', '', 'A', 10, 'normal']
  ]);
}

// Kunci pada CSV ditulis A/B/C. Untuk soal benar-salah: A = Benar, B = Salah.
export function dariCSV(teks, mode = 'kompetisi') {
  const rows = parseCSV(teks);
  if (rows.length < 2) throw new Error('CSV harus berisi baris judul dan minimal satu soal.');
  const head = rows[0].map(h => h.trim().toLowerCase());
  const idx = n => head.indexOf(n.toLowerCase());
  if (idx('soal') < 0) throw new Error('Kolom "Soal" tidak ditemukan pada baris pertama.');
  const questions = rows.slice(1).map((r, n) => {
    const get = name => (idx(name) >= 0 ? (r[idx(name)] || '').trim() : '');
    const jenisTxt = get('jenis').toLowerCase();
    const type = JENIS_BACA[jenisTxt] || 'single';
    if (jenisTxt && !JENIS_BACA[jenisTxt]) throw new Error(`Baris ${n + 2}: jenis "${get('jenis')}" tidak dikenal (pakai satu, banyak, atau benar-salah).`);
    return normalSoal({
      t: get('soal'), type, o: HURUF.split('').map(h => get(h)), key: get('kunci'),
      time: parseInt(get('waktu'), 10) || 30, points: POIN_BACA[get('poin').toLowerCase()] || 'normal'
    });
  });
  return normalKuis({ judul: 'Kuis hasil impor', mode, questions });
}
