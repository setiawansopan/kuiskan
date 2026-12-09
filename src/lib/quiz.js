// Model kuis: bentuk data, normalisasi, validasi, pemisahan kunci jawaban.
export const HURUF = 'ABCDEF';
export const WAKTU = [10, 20, 30, 60, 90];
export const JENIS = { single: 'Pilihan ganda (satu jawaban)', multi: 'Pilihan ganda (boleh lebih dari satu)', tf: 'Benar / Salah' };
export const POIN = { normal: 'Poin normal', double: 'Poin ganda', none: 'Tanpa poin' };
export const MODE = { survei: 'Survei (tanpa jawaban benar)', kompetisi: 'Kompetisi (skor dan ranking)' };

export const soalBaru = (type = 'single') => ({
  t: '', img: '', type, time: 30, points: 'normal', key: [],
  o: type === 'tf' ? ['Benar', 'Salah'] : ['', '', '', '']
});

export const kuisBaru = () => ({
  judul: 'Kuis tanpa judul', deskripsi: '', mode: 'survei', tampilNama: true, streak: false,
  kesimpulan: null, questions: [soalBaru()]
});

const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const bound = (n, a, b) => Math.min(b, Math.max(a, n));

// Rapikan satu soal dari sumber apa pun (impor, editor) menjadi bentuk baku.
export function normalSoal(s) {
  const type = ['single', 'multi', 'tf'].includes(s.type) ? s.type : 'single';
  let o = type === 'tf' ? ['Benar', 'Salah'] : (Array.isArray(s.o) ? s.o.map(x => str(x, 120)) : []);
  if (type !== 'tf') {
    while (o.length > 2 && o[o.length - 1] === '') o.pop();
    o = o.slice(0, 6);
    while (o.length < 2) o.push('');
  }
  let key = (Array.isArray(s.key) ? s.key : String(s.key || '').split(/[,+\s]+/))
    .map(k => String(k).toUpperCase()).filter(k => k.length === 1 && HURUF.indexOf(k) >= 0 &&HURUF.indexOf(k) < o.length);
  key = [...new Set(key)].sort();
  if (type !== 'multi') key = key.slice(0, 1);
  const time = WAKTU.includes(Number(s.time)) ? Number(s.time) : 30;
  const points = POIN[s.points] ? s.points : 'normal';
  const img = /^https:\/\//.test(String(s.img || '')) ? str(s.img, 500) : '';
  return { t: str(s.t, 300), img, type, o, time, points, key };
}

export function normalKuis(k) {
  const mode = k.mode === 'kompetisi' ? 'kompetisi' : 'survei';
  const qs = (Array.isArray(k.questions) ? k.questions : []).slice(0, 99).map(normalSoal);
  return {
    judul: str(k.judul, 100) || 'Kuis tanpa judul', deskripsi: str(k.deskripsi, 500), mode,
    tampilNama: k.tampilNama !== false, streak: mode === 'kompetisi' && k.streak === true,
    kesimpulan: k.kesimpulan && typeof k.kesimpulan === 'object' ? k.kesimpulan : null,
    questions: qs.length ? qs : [soalBaru()]
  };
}

// Daftar masalah yang menghalangi kuis dimainkan. Kosong = aman.
export function periksaKuis(k) {
  const m = [];
  k.questions.forEach((s, i) => {
    const n = i + 1;
    if (!s.t) m.push(`Soal ${n}: teks soal masih kosong.`);
    if (s.o.some(x => !x)) m.push(`Soal ${n}: ada opsi yang masih kosong.`);
    if (k.mode === 'kompetisi' && s.key.length === 0) m.push(`Soal ${n}: kunci jawaban belum dipilih.`);
  });
  return m;
}

// Pisahkan data publik dan kunci jawaban (kunci disimpan di node berbeda).
export function pisahKunci(k) {
  const pub = { ...k, questions: k.questions.map(({ key, ...s }) => ({ ...s, img: s.img || null })) };
  if (!pub.kesimpulan) delete pub.kesimpulan;
  const keys = k.mode === 'kompetisi' ? k.questions.map(s => s.key.join(',')) : null;
  return { pub, keys };
}

export function gabungKunci(pub, keys) {
  const qs = Object.values(pub.questions || {}).map((s, i) => ({
    ...s, img: s.img || '', key: keys && keys[i] ? String(keys[i]).split(',') : []
  }));
  return { ...pub, questions: qs, kesimpulan: pub.kesimpulan || null };
}
