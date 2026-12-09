// Polling: kumpulkan pendapat peserta tanpa timer dan tanpa benar/salah.
// Tiga jenis: pilihan ganda, awan kata, dan skala. Fungsi di sini murni (tanpa Firebase) supaya mudah diuji.

export const JENIS_POLL = {
  pilihan: { judul: 'Pilihan ganda', info: 'Peserta memilih satu dari beberapa pilihan.' },
  awan: { judul: 'Awan kata', info: 'Peserta menulis satu sampai tiga kata; kata yang sering muncul tampil lebih besar.' },
  skala: { judul: 'Skala', info: 'Peserta memberi nilai dari 1 sampai angka tertinggi.' }
};
export const BATAS = {
  judul: 100, tanya: 200, opsi: 80, labelSkala: 40, kata: 30, kataPerPeserta: 3,
  opsiMin: 2, opsiMaks: 6, skalaMin: 3, skalaMaks: 10, skalaAwal: 5
};
export const STATUS_POLL = { BUKA: 'buka', TUTUP: 'tutup' };

const potong = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const bulat = (v, min, maks, awal) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(maks, Math.max(min, n)) : awal;
};

// Polling baru langsung bisa disimpan (aturan database butuh minimal dua pilihan yang terisi).
export function pollBaru(jenis = 'pilihan') {
  return normalPoll({ judul: 'Polling baru', jenis, tanya: 'Apa pendapat Anda?', opsi: ['Setuju', 'Tidak setuju'] });
}

// Merapikan data polling dan membuang field yang tidak dipakai jenisnya.
// longgar = true: opsi kosong dipertahankan (untuk editor yang sedang diisi).
export function normalPoll(raw, longgar = false) {
  const r = raw || {};
  const jenis = JENIS_POLL[r.jenis] ? r.jenis : 'pilihan';
  const p = { judul: potong(r.judul, BATAS.judul), jenis, tanya: potong(r.tanya, BATAS.tanya) };
  if (jenis === 'pilihan') {
    const sumber = Array.isArray(r.opsi) ? r.opsi : Object.values(r.opsi || {});
    let o = sumber.map(x => potong(x, BATAS.opsi));
    if (!longgar) o = o.filter(Boolean);
    p.opsi = o.slice(0, BATAS.opsiMaks);
  } else if (jenis === 'skala') {
    const s = r.skala || {};
    p.skala = {
      maks: bulat(s.maks, BATAS.skalaMin, BATAS.skalaMaks, BATAS.skalaAwal),
      labelMin: potong(s.labelMin, BATAS.labelSkala),
      labelMaks: potong(s.labelMaks, BATAS.labelSkala)
    };
  }
  if (r.createdAt) p.createdAt = r.createdAt;
  if (r.updatedAt) p.updatedAt = r.updatedAt;
  return p;
}

// Pesan galat bagi pengguna, atau null bila polling siap dipakai.
export function periksaPoll(p) {
  if (!p.judul) return 'Judul polling wajib diisi.';
  if (!p.tanya) return 'Pertanyaan wajib diisi.';
  if (p.jenis === 'pilihan') {
    if (p.opsi.length < BATAS.opsiMin) return `Pilihan ganda butuh minimal ${BATAS.opsiMin} pilihan yang terisi.`;
    const unik = new Set(p.opsi.map(o => o.toLowerCase()));
    if (unik.size !== p.opsi.length) return 'Ada dua pilihan yang sama.';
  }
  return null;
}

/* ---------- jawaban ---------- */

// Kata untuk awan kata: huruf kecil, spasi dirapikan, tanda baca di ujung dibuang.
export function normalKata(s) {
  return potong(s, 200).toLowerCase()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .slice(0, BATAS.kata).trim();
}

// Angka dari isian: hanya bilangan (atau teks angka). null, '' dan lainnya ditolak, bukan dianggap 0.
const angka = x => (typeof x === 'number' ? x : typeof x === 'string' && /^\s*-?\d+(\.\d+)?\s*$/.test(x) ? Number(x) : NaN);

// Mengubah isian peserta menjadi data yang siap disimpan, atau null bila tidak sah.
// pilihan: nomor pilihan; awan: larik/teks kata; skala: angka.
export function jawabanSah(poll, isi) {
  if (poll.jenis === 'pilihan') {
    const n = angka(isi), jml = Object.values(poll.opsi || {}).length;
    return Number.isInteger(n) && n >= 0 && n < jml ? { p: n } : null;
  }
  if (poll.jenis === 'awan') {
    const sumber = Array.isArray(isi) ? isi : String(isi == null ? '' : isi).split(/[\n,]+/);
    const kata = [];
    for (const s of sumber) {
      const k = normalKata(s);
      if (k && !kata.includes(k)) kata.push(k);
      if (kata.length === BATAS.kataPerPeserta) break;
    }
    return kata.length ? { k: kata } : null;
  }
  const n = angka(isi), maks = poll.skala ? poll.skala.maks : 0;
  return Number.isInteger(n) && n >= 1 && n <= maks ? { n } : null;
}

const daftarJawab = jawab => Object.values(jawab || {}).filter(Boolean);

// Rekap jawaban semua peserta. jawab = { uid: {p} | {k:[..]} | {n} }.
export function rekapPoll(poll, jawab) {
  const semua = daftarJawab(jawab);
  if (poll.jenis === 'pilihan') {
    const jml = Object.values(poll.opsi || {}).length, jumlah = Array(jml).fill(0);
    let total = 0;
    for (const j of semua) {
      const n = Number(j.p);
      if (Number.isInteger(n) && n >= 0 && n < jml) { jumlah[n]++; total++; }
    }
    return { jenis: 'pilihan', jumlah, total };
  }
  if (poll.jenis === 'awan') {
    const hitung = new Map();
    let total = 0;
    for (const j of semua) {
      const kata = new Set(Object.values(j.k || {}).map(normalKata).filter(Boolean));
      if (!kata.size) continue;
      total++;
      for (const k of kata) hitung.set(k, (hitung.get(k) || 0) + 1);
    }
    const kata = [...hitung].map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n || a.k.localeCompare(b.k, 'id'));
    return { jenis: 'awan', kata, total };
  }
  const maks = poll.skala ? poll.skala.maks : BATAS.skalaAwal, jumlah = Array(maks).fill(0);
  let total = 0, jml = 0;
  for (const j of semua) {
    const n = Number(j.n);
    if (Number.isInteger(n) && n >= 1 && n <= maks) { jumlah[n - 1]++; total++; jml += n; }
  }
  return { jenis: 'skala', jumlah, total, rata: total ? Math.round((jml / total) * 10) / 10 : 0 };
}

// Ukuran huruf (rem) tiap kata di awan: terbanyak terbesar. Selalu antara min dan maks.
export function ukuranKata(n, terbanyak, min = 1, maks = 4.2) {
  if (terbanyak <= 1) return n >= 1 ? (min + maks) / 2 : min;
  return Math.round((min + ((n - 1) / (terbanyak - 1)) * (maks - min)) * 100) / 100;
}

/* ---------- sesi polling ---------- */

// Salinan polling yang dibaca peserta (hanya field yang dikenal aturan database).
export const salinanPublik = poll => {
  const p = normalPoll(poll);
  delete p.createdAt; delete p.updatedAt;
  return p;
};

export const dataPolling = (uid, poll, sekarang) => ({
  host: uid, poll: salinanPublik(poll), status: STATUS_POLL.BUKA, createdAt: sekarang
});

const persen = (n, total) => (total ? Math.round((n / total) * 100) + '%' : '0%');

// Isi lembar Excel untuk hasil polling: [{ nama, baris }].
export function hasilKeSheet(poll, rekap) {
  const ringkas = [['Polling', poll.judul], ['Pertanyaan', poll.tanya], ['Jenis', JENIS_POLL[poll.jenis].judul], ['Jumlah penjawab', rekap.total]];
  const sheets = [];
  if (poll.jenis === 'pilihan') {
    sheets.push({ nama: 'Hasil', baris: [['Pilihan', 'Teks', 'Jumlah', 'Persen'],
      ...Object.values(poll.opsi).map((t, i) => ['ABCDEF'[i], t, rekap.jumlah[i], persen(rekap.jumlah[i], rekap.total)])] });
  } else if (poll.jenis === 'awan') {
    sheets.push({ nama: 'Hasil', baris: [['Kata', 'Jumlah penyebut', 'Persen penjawab'],
      ...rekap.kata.map(x => [x.k, x.n, persen(x.n, rekap.total)])] });
  } else {
    const s = poll.skala;
    sheets.push({ nama: 'Hasil', baris: [['Nilai', 'Keterangan', 'Jumlah', 'Persen'],
      ...rekap.jumlah.map((n, i) => [i + 1, i === 0 ? s.labelMin : i === rekap.jumlah.length - 1 ? s.labelMaks : '', n, persen(n, rekap.total)]),
      [], ['Rata-rata', '', rekap.rata, '']] });
  }
  sheets.push({ nama: 'Ringkasan', baris: [['Keterangan', 'Isi'], ...ringkas] });
  return sheets.reverse();
}
