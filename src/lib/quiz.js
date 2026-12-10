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

// Kuis baru langsung disimpan sebagai draf, dan aturan database menolak teks soal atau pilihan yang kosong.
// Karena itu soal pertamanya diberi isi awal yang sah, yang tinggal diubah di editor.
export const kuisBaru = () => ({
  judul: 'Kuis tanpa judul', deskripsi: '', mode: 'survei', tampilNama: true, streak: false,
  kesimpulan: null,
  questions: [{ ...soalBaru(), t: 'Tulis pertanyaan di sini', o: ['Pilihan A', 'Pilihan B', '', ''] }]
});

const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const bound = (n, a, b) => Math.min(b, Math.max(a, n));

// Rapikan satu soal dari sumber apa pun (impor, editor) menjadi bentuk baku.
export function normalSoal(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) s = {};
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

const bulat = (v, a, b, d) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? bound(Math.round(Number(v)), a, b) : d);
const daftarStr = (a, maks, n) => (Array.isArray(a) ? a.slice(0, n).map(x => str(x, maks)) : []);
const daftarHuruf = a => [...new Set((Array.isArray(a) ? a : []).map(x => String(x).toUpperCase()).filter(x => x.length === 1 && HURUF.includes(x)))].sort();

// Logika kesimpulan akhir: hanya bidang yang dikenal, dengan tipe dan batas yang pasti.
// Batas di sini harus sama dengan aturan "kesimpulan" di database.rules.json.
export function normalKesimpulan(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const hasil = {};
  for (const n of ['siap', 'hampir', 'perlu', 'none']) {
    const h = c.hasil && c.hasil[n];
    hasil[n] = [str(h && h[0], 200), str(h && h[1], 200)];
  }
  const kartu = (Array.isArray(c.kartu) ? c.kartu : []).slice(0, 20)
    .filter(x => x && typeof x === 'object')
    .map(x => {
      const o = { soal: bulat(x.soal, 0, 98, 0), n: bulat(x.n, 1, 6, 3), judul: str(x.judul, 60), kalimat: str(x.kalimat, 120) };
      if (x.nKalimat !== undefined && x.nKalimat !== null) o.nKalimat = bulat(x.nKalimat, 1, 6, 1);
      return o;
    });
  return {
    aktif: c.aktif !== false, instansi: str(c.instansi, 60), satuan: str(c.satuan, 30),
    soalNilai: bulat(c.soalNilai, 0, 98, 0), positif: daftarHuruf(c.positif), negatif: daftarHuruf(c.negatif),
    ambangSiap: bulat(c.ambangSiap, 0, 100, 60), ambangHampir: bulat(c.ambangHampir, 0, 100, 40),
    hasil, label: daftarStr(c.label, 40, 10), kartu
  };
}

export function normalKuis(k) {
  const mode = k.mode === 'kompetisi' ? 'kompetisi' : 'survei';
  const qs = (Array.isArray(k.questions) ? k.questions : []).slice(0, 99).map(normalSoal);
  return {
    judul: str(k.judul, 100) || 'Kuis tanpa judul', deskripsi: str(k.deskripsi, 500), mode,
    tampilNama: k.tampilNama !== false, streak: mode === 'kompetisi' && k.streak === true,
    kesimpulan: normalKesimpulan(k.kesimpulan),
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
  const c = k.kesimpulan;
  if (c && c.aktif) {
    const jml = k.questions.length;
    if (c.soalNilai >= jml) m.push(`Kesimpulan: soal penilaian (soal ${c.soalNilai + 1}) tidak ada.`);
    (c.kartu || []).forEach(x => { if (x.soal >= jml) m.push(`Kesimpulan: kartu "${x.judul}" menunjuk soal ${x.soal + 1} yang tidak ada.`); });
  }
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

// Kesimpulan menunjuk soal lewat nomor urut. Saat soal dipindah, disisipkan, atau dihapus, penunjuknya
// harus ikut bergeser. Setiap "peta" mengubah nomor lama menjadi nomor baru (null = soalnya dihapus).
export const petaPindah = (dari, ke) => i => {
  if (i === dari) return ke;
  if (dari < ke) return i > dari && i <= ke ? i - 1 : i;
  return i >= ke && i < dari ? i + 1 : i;
};
export const petaSisip = di => i => (i >= di ? i + 1 : i);
export const petaHapus = at => i => (i === at ? null : i > at ? i - 1 : i);

// Terapkan peta ke kesimpulan. Kartu yang soalnya dihapus ikut dibuang. Bila soal penilaiannya yang
// dihapus, kesimpulan dinonaktifkan (hilang: true) agar tidak menghitung dari soal yang salah.
export function petakanKesimpulan(c, peta) {
  if (!c) return { kesimpulan: c, hilang: false };
  const kartu = (c.kartu || []).flatMap(x => { const n = peta(x.soal); return n === null ? [] : [{ ...x, soal: n }]; });
  const nilai = peta(c.soalNilai);
  if (nilai === null) return { kesimpulan: { ...c, kartu, aktif: false }, hilang: true };
  return { kesimpulan: { ...c, kartu, soalNilai: nilai }, hilang: false };
}
