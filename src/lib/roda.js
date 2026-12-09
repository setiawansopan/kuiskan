// Roda Putar: daftar nama yang diundi. Fungsi di sini murni (tanpa DOM dan Firebase) supaya mudah diuji.
export const BATAS_RODA = { judul: 100, nama: 40, jumlah: 200, minimalPutar: 2 };
export const DUA_PI = Math.PI * 2;

const rapikan = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

// Teks (satu nama per baris) menjadi larik nama. Baris kosong dibuang; nama yang sama dipertahankan
// karena di kelas bisa ada dua siswa bernama sama.
export function parseNama(teks) {
  const semua = String(teks == null ? '' : teks).split(/\r?\n/).map(rapikan).filter(Boolean);
  const nama = semua.slice(0, BATAS_RODA.jumlah).map(n => n.slice(0, BATAS_RODA.nama));
  return {
    nama,
    kelebihan: Math.max(0, semua.length - BATAS_RODA.jumlah),
    dipotong: semua.slice(0, BATAS_RODA.jumlah).filter(n => n.length > BATAS_RODA.nama).length
  };
}

export function rodaBaru() {
  return { judul: 'Daftar baru', nama: ['Siswa 1', 'Siswa 2', 'Siswa 3'] };
}

export function normalRoda(raw) {
  const r = raw || {};
  const sumber = Array.isArray(r.nama) ? r.nama : Object.values(r.nama || {});
  const nama = sumber.map(rapikan).filter(Boolean).slice(0, BATAS_RODA.jumlah).map(n => n.slice(0, BATAS_RODA.nama));
  const d = { judul: rapikan(r.judul).slice(0, BATAS_RODA.judul), nama };
  if (r.createdAt) d.createdAt = r.createdAt;
  if (r.updatedAt) d.updatedAt = r.updatedAt;
  return d;
}

export function periksaRoda(r) {
  if (!r.judul) return 'Judul daftar wajib diisi.';
  if (!r.nama.length) return 'Isi minimal satu nama.';
  return null;
}

// Bilangan acak [0,1) yang kuat; dipakai agar undian tidak bisa ditebak.
export function acak() {
  const g = typeof crypto !== 'undefined' && crypto.getRandomValues;
  if (g) return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  return Math.random();
}

export const pilihIndeks = (n, r = acak()) => Math.min(n - 1, Math.floor(r * n));

const mod = (a, b) => ((a % b) + b) % b;

// Roda diputar searah jarum jam sebesar `sudut`. Irisan ke-i mengisi sudut [i*s, (i+1)*s) dihitung
// dari penunjuk (atas) sebelum roda diputar. Mengembalikan irisan yang sedang di bawah penunjuk.
export function indeksDiPenunjuk(sudut, n) {
  const s = DUA_PI / n;
  return Math.min(n - 1, Math.floor(mod(-sudut, DUA_PI) / s));
}

// Sudut akhir agar irisan `indeks` berhenti di penunjuk setelah `putaran` putaran penuh.
// geser (-0.5..0.5) menggeser titik berhenti dari tengah irisan; dibatasi supaya tetap di dalam irisan.
export function sudutAkhir(sudutSekarang, indeks, n, putaran = 5, geser = 0) {
  const s = DUA_PI / n;
  const g = Math.max(-0.45, Math.min(0.45, geser));
  const tujuan = -(indeks + 0.5 + g) * s;
  const tambah = mod(tujuan - sudutSekarang, DUA_PI);
  return sudutSekarang + putaran * DUA_PI + tambah;
}

export const easeOut = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4);

// Warna irisan: berputar di palet, dan irisan terakhir tidak sama dengan yang pertama.
export function warnaIrisan(i, n, jml) {
  if (n > 1 && i === n - 1 && i % jml === 0) return (i + 1) % jml;
  return i % jml;
}
